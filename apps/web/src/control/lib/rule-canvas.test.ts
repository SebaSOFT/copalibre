import {
  addAction,
  addCondition,
  addRule,
  createEmptyRule,
  duplicateRule,
  elementOptionsKey,
  formatRuleSentence,
  fromHookScriptAttachments,
  invalidRuleDraft,
  matchesSchema,
  moveAction,
  optionsFrom,
  parameterValueKey,
  removeAction,
  removeCondition,
  removeRule,
  renderRulePhrase,
  setRuleHook,
  toHookScriptAttachments,
  updateAction,
  updateCondition,
  validateRules,
  valueFromSchema,
  type HookScriptVocabulary,
  type RuleCardDraft,
  type RuleValidationLabels,
} from './rule-canvas.js';

const VOCABULARY: HookScriptVocabulary = {
  hooks: ['event.recorded', 'match.completed'],
  entries: [
    {
      kind: 'condition',
      type: 'event_is',
      description: 'Event matches code',
      phraseTemplate: 'event is {{code}}',
      authoring: {
        parameters: [
          {
            name: 'code',
            description: 'Event code',
            required: true,
            parameterTypes: ['simple_select'],
            allowExpression: false,
            valueSchema: { enum: ['goal', 'red_card'] },
          },
        ],
      },
    },
    {
      kind: 'condition',
      type: 'minute_gt',
      description: 'Minute threshold',
      phraseTemplate: 'minute > {{minute}}',
      authoring: {
        parameters: [
          {
            name: 'minute',
            description: 'Minute',
            required: false,
            parameterTypes: ['simple_number'],
            allowExpression: true,
            valueSchema: { type: 'number', minimum: 0 },
          },
        ],
        optionsSchema: {
          type: 'object',
          properties: { inclusive: { type: 'boolean' } },
          additionalProperties: false,
        },
      },
    },
    {
      kind: 'action',
      type: 'notify',
      description: 'Send notification',
      phraseTemplate: 'Notify: {{title}}',
      authoring: {
        parameters: [
          {
            name: 'title',
            description: 'Notification title',
            required: true,
            parameterTypes: ['simple_string'],
            allowExpression: true,
            valueSchema: { type: 'string', minLength: 1 },
          },
        ],
      },
    },
    {
      kind: 'action',
      type: 'audit',
      description: 'Record audit event',
    },
  ],
};

const VALIDATION_LABELS: RuleValidationLabels = {
  missingAction: 'Add at least one action.',
  invalidHook: (hook) => `Unsupported hook: ${hook}`,
  unregisteredCondition: (type) => `Unknown condition: ${type}`,
  unregisteredAction: (type) => `Unknown action: ${type}`,
  missingParameter: (name) => `Missing required ${name}`,
  invalidParameter: (name) => `Invalid ${name}`,
  invalidOptions: 'Invalid options JSON',
};

describe('rule-canvas state helpers', () => {
  it('adds, duplicates, switches hooks, and removes rules immutably', () => {
    const empty = createEmptyRule(VOCABULARY);
    expect(empty).toEqual({ hook: 'event.recorded', conditions: [], actions: [] });

    let rules = addRule([], VOCABULARY);
    expect(rules).toHaveLength(1);
    rules = setRuleHook(rules, 0, 'match.completed');
    expect(rules[0]?.hook).toBe('match.completed');

    rules = addCondition(rules, 0, 'event_is');
    rules = addAction(rules, 0, { type: 'audit', values: {}, options: {} });
    const duplicated = duplicateRule(rules, 0);
    expect(duplicated).toHaveLength(2);
    expect(duplicated[1]).toEqual(duplicated[0]);
    expect(duplicated[1]).not.toBe(duplicated[0]);

    // Out-of-bounds operations leave the array unchanged.
    expect(setRuleHook(rules, 5, 'event.recorded')).toBe(rules);
    expect(duplicateRule(rules, -1)).toBe(rules);
    expect(removeRule(rules, 99)).toBe(rules);

    const removed = removeRule(duplicated, 0);
    expect(removed).toHaveLength(1);
  });

  it('adds, updates, resets stale param values on type change, and removes conditions/actions', () => {
    let rules = addRule([], VOCABULARY);
    rules = addCondition(rules, 0);
    rules = updateCondition(rules, 0, 0, {
      type: 'event_is',
      values: { [parameterValueKey('condition', 'event_is', 'code')]: 'goal' },
    });
    expect(rules[0]?.conditions[0]?.values).toEqual({ 'condition:event_is:code': 'goal' });

    // Switching condition type resets stale values/options unless explicitly supplied.
    rules = updateCondition(rules, 0, 0, { type: 'minute_gt' });
    expect(rules[0]?.conditions[0]).toEqual({ type: 'minute_gt', values: {}, options: {} });

    // Functional update preserves existing fields.
    rules = updateCondition(rules, 0, 0, (current) => ({
      ...current,
      values: { [parameterValueKey('condition', 'minute_gt', 'minute')]: '60' },
    }));
    expect(rules[0]?.conditions[0]?.values['condition:minute_gt:minute']).toBe('60');

    rules = addAction(rules, 0, 'notify');
    rules = addAction(rules, 0, 'audit');
    expect(rules[0]?.actions.map((a) => a.type)).toEqual(['notify', 'audit']);

    // Move action up/down + out-of-bounds guards
    rules = moveAction(rules, 0, 1, -1);
    expect(rules[0]?.actions.map((a) => a.type)).toEqual(['audit', 'notify']);
    expect(moveAction(rules, 0, 0, -1)).toBe(rules);
    expect(moveAction(rules, 0, 1, 1)).toBe(rules);
    expect(moveAction(rules, 4, 0, 1)).toBe(rules);

    rules = updateAction(rules, 0, 1, { type: 'audit' });
    expect(rules[0]?.actions[1]?.type).toBe('audit');

    rules = removeAction(rules, 0, 0);
    expect(rules[0]?.actions).toHaveLength(1);
    rules = removeCondition(rules, 0, 0);
    expect(rules[0]?.conditions).toHaveLength(0);

    // Out-of-bounds guards
    expect(addCondition(rules, 9)).toBe(rules);
    expect(addAction(rules, 9)).toBe(rules);
    expect(updateCondition(rules, 0, 9, { type: 'event_is' })).toBe(rules);
    expect(updateAction(rules, 0, 9, { type: 'audit' })).toBe(rules);
    expect(removeCondition(rules, 0, 9)).toBe(rules);
    expect(removeAction(rules, 0, 9)).toBe(rules);
  });

  it('formats live sentences across empty, partial, and multi-clause rules', () => {
    const labels = {
      alwaysLabel: 'Siempre',
      andLabel: 'Y',
      chooseActionLabel: 'Elegir acción',
      chooseConditionLabel: 'Elegir condición',
    };
    const emptyRule: RuleCardDraft = { conditions: [], actions: [] };
    expect(formatRuleSentence(emptyRule, VOCABULARY, labels)).toBe('Siempre → Elegir acción');

    const partialRule: RuleCardDraft = {
      conditions: [{ type: '', values: {}, options: {} }],
      actions: [{ type: '', values: {}, options: {} }],
    };
    expect(formatRuleSentence(partialRule, VOCABULARY, labels)).toBe(
      'Elegir condición → Elegir acción',
    );

    const fullRule: RuleCardDraft = {
      conditions: [
        {
          type: 'event_is',
          values: { [parameterValueKey('condition', 'event_is', 'code')]: 'red_card' },
          options: {},
        },
        {
          type: 'minute_gt',
          values: { [parameterValueKey('condition', 'minute_gt', 'minute')]: '70' },
          options: {},
        },
      ],
      actions: [
        {
          type: 'notify',
          values: { [parameterValueKey('action', 'notify', 'title')]: 'Expulsion' },
          options: {},
        },
        { type: 'audit', values: {}, options: {} },
      ],
    };
    expect(formatRuleSentence(fullRule, VOCABULARY, labels)).toBe(
      'event is red_card Y minute > 70 → Notify: Expulsion; audit — Record audit event',
    );
    expect(
      renderRulePhrase('action', 'unknown', undefined, {
        type: 'unknown',
        values: {},
        options: {},
      }),
    ).toBe('unknown');
    expect(
      renderRulePhrase('condition', 'minute_gt', VOCABULARY.entries[1], {
        type: 'minute_gt',
        values: {},
        options: {},
      }),
    ).toBe('minute > …');
    expect(
      formatRuleSentence(fullRule, VOCABULARY, {
        ...labels,
        renderPhrase: (_kind, type) => `custom:${type}`,
      }),
    ).toBe('custom:event_is Y custom:minute_gt → custom:notify; custom:audit');
  });

  it('validates hooks, unregistered elements, parameters, expressions, and options schemas', () => {
    const invalidRules: RuleCardDraft[] = [
      {
        hook: 'unknown.hook',
        conditions: [
          { type: 'missing_cond', values: {}, options: {} },
          { type: 'event_is', values: {}, options: {} },
          {
            type: 'minute_gt',
            values: { [parameterValueKey('condition', 'minute_gt', 'minute')]: '-5' },
            options: { [elementOptionsKey('condition', 'minute_gt')]: '{bad-json' },
          },
        ],
        actions: [],
      },
      {
        hook: 'event.recorded',
        conditions: [
          {
            type: 'minute_gt',
            values: {
              [parameterValueKey('condition', 'minute_gt', 'minute')]: '{{ event.minute }}',
            },
            options: { [elementOptionsKey('condition', 'minute_gt')]: '{"extra":true}' },
          },
        ],
        actions: [{ type: 'stale_action', values: {}, options: {} }],
      },
    ];
    const errors = validateRules(invalidRules, VOCABULARY, VALIDATION_LABELS);
    expect(errors).toEqual([
      { ruleIndex: 0, lane: 'hook', clauseIndex: 0, message: 'Unsupported hook: unknown.hook' },
      {
        ruleIndex: 0,
        lane: 'condition',
        clauseIndex: 0,
        message: 'Unknown condition: missing_cond',
      },
      {
        ruleIndex: 0,
        lane: 'condition',
        clauseIndex: 1,
        message: 'Missing required Event code',
      },
      {
        ruleIndex: 0,
        lane: 'condition',
        clauseIndex: 2,
        message: 'Invalid Minute',
      },
      { ruleIndex: 0, lane: 'action', clauseIndex: 0, message: 'Add at least one action.' },
      { ruleIndex: 1, lane: 'condition', clauseIndex: 0, message: 'Invalid options JSON' },
      { ruleIndex: 1, lane: 'action', clauseIndex: 0, message: 'Unknown action: stale_action' },
    ]);

    const firstInvalid = invalidRules[0];
    if (!firstInvalid) throw new Error('Missing first rule');
    expect(invalidRuleDraft(firstInvalid, VOCABULARY)).toBe(true);
    expect(
      invalidRuleDraft(
        {
          hook: 'event.recorded',
          conditions: [],
          actions: [{ type: 'audit', values: {}, options: {} }],
        },
        VOCABULARY,
      ),
    ).toBe(false);
  });

  it('round-trips rules through HookScriptAttachment[] and handles schema edge cases', () => {
    const rules: RuleCardDraft[] = [
      {
        hook: 'event.recorded',
        conditions: [
          {
            type: 'minute_gt',
            values: { [parameterValueKey('condition', 'minute_gt', 'minute')]: '45' },
            options: { [elementOptionsKey('condition', 'minute_gt')]: '{"inclusive":true}' },
          },
        ],
        actions: [
          {
            type: 'notify',
            values: {
              [parameterValueKey('action', 'notify', 'title')]: '{{ event.definitionCode }}',
            },
            options: {},
          },
        ],
      },
    ];

    const attachments = toHookScriptAttachments(rules, VOCABULARY, 'apertura');
    expect(attachments).toHaveLength(1);
    expect(attachments[0]?.hook).toBe('event.recorded');
    expect(attachments[0]?.script['id']).toBe('apertura-event-recorded');

    const restored = fromHookScriptAttachments(attachments);
    expect(restored).toEqual(rules);
    expect(toHookScriptAttachments([], VOCABULARY)).toEqual([]);

    // Malformed attachment entries are ignored without throwing.
    expect(
      fromHookScriptAttachments([
        {
          hook: 'event.recorded',
          script: { rules: [null, { conditions: [null], actions: 'bad' }] },
        },
      ]),
    ).toEqual([{ hook: 'event.recorded', conditions: [], actions: [] }]);

    expect(optionsFrom(undefined)).toEqual({});
    expect(optionsFrom('[1,2]')).toEqual({});
    expect(optionsFrom('{broken')).toEqual({});
    expect(valueFromSchema('42', { type: 'integer' })).toBe(42);
    expect(valueFromSchema('true', { type: 'boolean' })).toBe(true);
    expect(valueFromSchema('abc', { type: 'string' })).toBe('abc');
    expect(matchesSchema(true, 123)).toBe(true);
    expect(matchesSchema(null, 123)).toBe(true);
  });
});
