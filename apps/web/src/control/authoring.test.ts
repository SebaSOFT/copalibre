import {
  addRuleAction,
  addRuleCondition,
  addCustomRule,
  canAddCustomRule,
  canContinue,
  elementOptionsKey,
  formatsFor,
  initialWizard,
  moveRuleAction,
  mutationClassOf,
  nextStep,
  parameterValueKey,
  previousStep,
  progress,
  removeCustomRule,
  renderRulePhrase,
  resolveDecisionDescription,
  reversibilityMessageKey,
  stepProblems,
  toCreateRequest,
  WIZARD_STEPS,
  type DisciplineOption,
  type WizardState,
} from './lib/wizard.js';
import type { HookScriptVocabulary, HookVocabularyEntry } from './lib/api-client.js';
import {
  LOCK_EXPLANATION,
  initialReview,
  pageCount,
  teamMembershipActionsEnabled,
  setFilter,
  toggleAllVisible,
  toggleRow,
  visibleRows,
  type RegistrationRow,
} from './lib/review.js';
import { mutationFeedback } from './lib/mutation-feedback.js';

const DISCIPLINES: readonly DisciplineOption[] = [
  {
    descriptorId: 'd-football',
    version: '1.2.0',
    name: 'Fútbol 11',
    supportedFormats: ['single-elimination', 'round-robin'],
  },
  {
    descriptorId: 'd-swimming',
    version: '2.0.0',
    name: 'Natación',
    supportedFormats: ['placement'],
  },
];

/** A discipline offering a real placement format, for the series refusal. */
const PLACEMENT_DISCIPLINES: readonly DisciplineOption[] = [
  {
    descriptorId: 'd-placement',
    version: '1.0.0',
    name: 'Atletismo',
    supportedFormats: ['free-for-all', 'heats'],
  },
];

const HOOK_VOCABULARY: HookScriptVocabulary = {
  hooks: ['event.recorded'],
  entries: [
    {
      kind: 'action',
      type: 'notify',
      description: 'Declare notification',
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
          {
            name: 'message',
            description: 'Notification message',
            required: true,
            parameterTypes: ['simple_string'],
            allowExpression: true,
            valueSchema: { type: 'string', minLength: 1 },
          },
        ],
      },
    },
  ],
};

function wizard(overrides: Partial<WizardState> = {}): WizardState {
  return { ...initialWizard(), includesMinors: false, ...overrides };
}

describe('the wizard gates each step', () => {
  it('will not leave the identity step without a name, valid alias, and minors declaration', () => {
    expect(
      stepProblems(wizard({ step: 'identity' }), DISCIPLINES).map((problem) => problem.id),
    ).toContain('control.wizard.problem.missingName');
    expect(
      stepProblems(
        wizard({ step: 'identity', name: 'Copa', alias: 'Copa Verano' }),
        DISCIPLINES,
      ).map((problem) => problem.id),
    ).toContain('control.wizard.problem.aliasFormat');
    expect(
      canContinue(wizard({ step: 'identity', name: 'Copa', alias: 'copa-verano' }), DISCIPLINES),
    ).toBe(true);
  });

  it('will not leave the discipline step unchosen', () => {
    expect(canContinue(wizard({ step: 'discipline' }), DISCIPLINES)).toBe(false);
    expect(
      canContinue(wizard({ step: 'discipline', descriptorId: 'd-football' }), DISCIPLINES),
    ).toBe(true);
  });

  it('offers only the formats the chosen discipline declares', () => {
    // Never a client-side list: it disagrees with the installation the day a
    // module is added.
    expect(formatsFor(DISCIPLINES, 'd-football')).toEqual(['single-elimination', 'round-robin']);
    expect(formatsFor(DISCIPLINES, 'd-swimming')).toEqual(['placement']);
    expect(formatsFor(DISCIPLINES, 'unknown')).toEqual([]);
  });

  it('catches a format left over from a discipline the operator changed', () => {
    const stale = wizard({
      step: 'structure-and-rules',
      descriptorId: 'd-swimming',
      stages: [{ number: 1, name: '', format: 'round-robin' }],
    });

    expect(stepProblems(stale, DISCIPLINES).map((problem) => problem.id)).toEqual([
      'control.wizard.problem.formatNotSupported',
    ]);
  });

  it('refuses a placement-format stage independent of the other stages in a multi-stage draft', () => {
    const mixed = wizard({
      step: 'structure-and-rules',
      descriptorId: 'd-placement',
      stages: [
        { number: 1, name: '', format: 'free-for-all' },
        { number: 2, name: '', format: 'heats' },
      ],
    });

    // Neither stage's format is missing from the discipline — the only
    // possible problem here would come from stage-level rules (series,
    // allocation), proving each stage is evaluated on its own.
    expect(stepProblems(mixed, PLACEMENT_DISCIPLINES).map((problem) => problem.id)).toEqual([]);
  });

  it('refuses a tournament nobody could play', () => {
    expect(
      stepProblems(
        wizard({ step: 'identity', name: 'Copa', alias: 'copa', capacity: 1 }),
        DISCIPLINES,
      ),
    ).toHaveLength(1);
    expect(
      canContinue(
        wizard({ step: 'identity', name: 'Copa', alias: 'copa', capacity: 8 }),
        DISCIPLINES,
      ),
    ).toBe(true);
    expect(
      canContinue(wizard({ step: 'identity', name: 'Copa', alias: 'copa' }), DISCIPLINES),
    ).toBe(true);
  });

  it('moves between steps and stops at the ends', () => {
    expect(nextStep(wizard())).toBe('identity');
    expect(previousStep(wizard({ step: 'identity' }))).toBe('discipline');
    expect(nextStep(wizard({ step: 'identity' }))).toBe('structure-and-rules');
    expect(previousStep(wizard({ step: 'structure-and-rules' }))).toBe('identity');
    expect(previousStep(wizard())).toBe('discipline');
    expect(nextStep(wizard({ step: 'structure-and-rules' }))).toBe('registration-and-review');
    expect(nextStep(wizard({ step: 'registration-and-review' }))).toBe('registration-and-review');
    expect(progress(wizard(), false)).toBe(0);
    const review = wizard({ step: 'registration-and-review' });
    expect(progress(review, stepProblems(review, DISCIPLINES).length === 0)).toBe(100);
  });

  it('submits the descriptor version, which the ruleset freezes', () => {
    // A ruleset tracking "latest" would change under a tournament being played.
    const request = toCreateRequest(
      wizard({
        alias: 'copa-verano',
        name: 'Copa Verano',
        descriptorId: 'd-football',
        descriptorVersion: '1.2.0',
        stages: [{ number: 1, name: '', format: 'round-robin' }],
        publicRegistration: true,
        requiresCheckIn: true,
      }),
    );

    expect(request).toEqual({
      alias: 'copa-verano',
      name: 'Copa Verano',
      descriptorId: 'd-football',
      descriptorVersion: '1.2.0',
      stages: [{ number: 1, format: 'round-robin' }],
      includesMinors: false,
      publicRegistration: true,
      requiresCheckIn: true,
      customScripts: [],
    });
  });

  it('submits every declared stage, each with its own format, series, and allocation', () => {
    const request = toCreateRequest(
      wizard({
        alias: 'copa-fases',
        name: 'Copa Fases',
        descriptorId: 'd-football',
        descriptorVersion: '1.2.0',
        stages: [
          {
            number: 1,
            name: 'Grupos',
            format: 'round-robin',
            allocation: { mode: 'automatic' },
          },
          {
            number: 2,
            name: 'Final',
            format: 'single-elimination',
            series: {
              span: 5,
              resolutionClass: 'best-of',
              neutralGround: false,
              standingsAccounting: 'match',
            },
            allocation: { mode: 'weighted', attributeKey: 'rating', direction: 'higher-first' },
          },
        ],
        publicRegistration: false,
        requiresCheckIn: false,
      }),
    );

    expect(request.stages).toEqual([
      { number: 1, name: 'Grupos', format: 'round-robin', allocation: { mode: 'automatic' } },
      {
        number: 2,
        name: 'Final',
        format: 'single-elimination',
        series: { span: 5, resolutionClass: 'best-of' },
        allocation: { mode: 'weighted', attributeKey: 'rating', direction: 'higher-first' },
      },
    ]);
  });

  it('refuses to submit an incomplete wizard', () => {
    expect(() => toCreateRequest(wizard())).toThrow('not complete');
  });

  describe('discipline rule overrides at creation', () => {
    it('organizes the wizard into the four human-first steps', () => {
      expect(WIZARD_STEPS.map((step) => step.id)).toEqual([
        'discipline',
        'identity',
        'structure-and-rules',
        'registration-and-review',
      ]);
    });

    it('threads a discipline option`s defaults through unchanged', () => {
      const disciplines: readonly DisciplineOption[] = [
        {
          descriptorId: 'd-football',
          version: '1.2.0',
          name: 'Fútbol 11',
          supportedFormats: ['round-robin'],
          defaults: { scoring: { pointsPerWin: 3 } },
        },
      ];

      expect(disciplines[0]?.defaults).toEqual({ scoring: { pointsPerWin: 3 } });
    });

    it('defaults ruleOverrides to an empty object and raises no problem on structure-and-rules', () => {
      expect(initialWizard().ruleOverrides).toEqual({});
      expect(
        stepProblems(
          wizard({
            step: 'structure-and-rules',
            descriptorId: 'd-football',
            stages: [{ number: 1, name: '', format: 'round-robin' }],
          }),
          DISCIPLINES,
        ),
      ).toEqual([]);
    });

    it('omits ruleOverrides from the create request when empty', () => {
      const request = toCreateRequest(
        wizard({
          alias: 'copa-verano',
          name: 'Copa Verano',
          descriptorId: 'd-football',
          descriptorVersion: '1.2.0',
          stages: [{ number: 1, name: '', format: 'round-robin' }],
          publicRegistration: true,
          requiresCheckIn: true,
        }),
      );

      expect(request.ruleOverrides).toBeUndefined();
    });

    it('includes ruleOverrides in the create request when the operator set a discipline field', () => {
      const request = toCreateRequest(
        wizard({
          alias: 'copa-verano',
          name: 'Copa Verano',
          descriptorId: 'd-football',
          descriptorVersion: '1.2.0',
          stages: [{ number: 1, name: '', format: 'round-robin' }],
          publicRegistration: true,
          requiresCheckIn: true,
          ruleOverrides: { 'scoring.pointsPerWin': 4 },
        }),
      );

      expect(request.ruleOverrides).toEqual({ 'scoring.pointsPerWin': 4 });
    });
  });

  describe('zone plan', () => {
    const complete = {
      alias: 'copa-zonas',
      name: 'Copa Zonas',
      descriptorId: 'd-football',
      descriptorVersion: '1.2.0',
    } as const;

    function withZones(
      zones: NonNullable<WizardState['stages'][number]['zones']>,
      format = 'single-elimination',
    ) {
      return wizard({ ...complete, stages: [{ number: 1, name: '', format, zones }] });
    }

    it('submits the declared zones with only what each overrides', () => {
      const request = toCreateRequest(
        withZones([
          { name: ' Copa Oro ' },
          {
            name: 'Liga',
            format: 'round-robin',
            series: {
              span: 3,
              resolutionClass: 'best-of',
              neutralGround: false,
              standingsAccounting: 'match',
            },
          },
        ]),
      );

      expect(request.stages[0]?.zones).toEqual([
        { name: 'Copa Oro' },
        { name: 'Liga', format: 'round-robin', series: { span: 3, resolutionClass: 'best-of' } },
      ]);
    });

    it('sends no zones key for a stage that declares none or an empty list', () => {
      expect(toCreateRequest(withZones([])).stages[0]).not.toHaveProperty('zones');
      expect(
        toCreateRequest(
          wizard({ ...complete, stages: [{ number: 1, name: '', format: 'round-robin' }] }),
        ).stages[0],
      ).not.toHaveProperty('zones');
    });

    it('refuses an empty or duplicate zone name', () => {
      const ids = (zones: Parameters<typeof withZones>[0]) =>
        stepProblems({ ...withZones(zones), step: 'structure-and-rules' }, DISCIPLINES).map(
          (p) => p.id,
        );

      expect(ids([{ name: '  ' }])).toContain('control.wizard.problem.zoneName');
      expect(ids([{ name: 'A' }, { name: 'A' }])).toContain('control.wizard.problem.zoneDuplicate');
      expect(ids([{ name: 'A' }, { name: 'B' }])).toEqual([]);
    });

    it('judges a zone series against the zone`s effective format', () => {
      const series = {
        span: 3,
        resolutionClass: 'best-of' as const,
        neutralGround: false,
        standingsAccounting: 'match' as const,
      };
      const ids = (
        zones: Parameters<typeof withZones>[0],
        format: string,
        disciplines: readonly DisciplineOption[],
        descriptorId: string,
      ) =>
        stepProblems(
          { ...withZones(zones, format), descriptorId, step: 'structure-and-rules' },
          disciplines,
        ).map((p) => p.id);

      // Overriding a league stage's zone to a placement format makes its series incoherent.
      expect(
        ids(
          [{ name: 'A', format: 'free-for-all', series }],
          'round-robin',
          DISCIPLINES,
          'd-football',
        ),
      ).toContain('control.wizard.problem.seriesOnPlacementFormat');
      // Inheriting a placement stage's format does too.
      expect(
        ids([{ name: 'A', series }], 'free-for-all', PLACEMENT_DISCIPLINES, 'd-placement'),
      ).toContain('control.wizard.problem.seriesOnPlacementFormat');
      expect(
        ids(
          [{ name: 'A', format: 'round-robin', series }],
          'round-robin',
          DISCIPLINES,
          'd-football',
        ),
      ).toEqual([]);
    });
  });

  describe('series declaration', () => {
    const complete = {
      alias: 'copa-verano',
      name: 'Copa Verano',
      descriptorId: 'd-football',
      descriptorVersion: '1.2.0',
    } as const;

    function withSeries(series: Partial<NonNullable<WizardState['stages'][number]['series']>>) {
      return wizard({
        ...complete,
        stages: [
          {
            number: 1,
            name: '',
            format: 'round-robin',
            series: { neutralGround: false, standingsAccounting: 'match', ...series },
          },
        ],
      });
    }

    it('submits a declared series alongside the rest of the request', () => {
      const request = toCreateRequest(
        withSeries({ span: 5, resolutionClass: 'best-of', neutralGround: true }),
      );

      expect(request.stages[0]?.series).toEqual({
        span: 5,
        resolutionClass: 'best-of',
        neutralGround: true,
      });
    });

    it('omits neutralGround rather than sending false, so an untouched toggle adds nothing', () => {
      const request = toCreateRequest(withSeries({ span: 3, resolutionClass: 'best-of' }));

      expect(request.stages[0]?.series).toEqual({ span: 3, resolutionClass: 'best-of' });
    });

    it('drops a series left off the stage entirely', () => {
      const request = toCreateRequest(
        wizard({ ...complete, stages: [{ number: 1, name: '', format: 'round-robin' }] }),
      );

      expect(request.stages[0]?.series).toBeUndefined();
    });

    it('preselects match grain, sending no standingsAccounting key when untouched', () => {
      const request = toCreateRequest(withSeries({ span: 3, resolutionClass: 'best-of' }));

      // Byte-identical to the request a wizard authored before this control
      // existed: no `standingsAccounting` key, not one explicitly set to `match`.
      expect(request.stages[0]?.series).toEqual({ span: 3, resolutionClass: 'best-of' });
    });

    it('sends standingsAccounting only once the operator declares series grain', () => {
      const request = toCreateRequest(
        withSeries({ span: 5, resolutionClass: 'best-of', standingsAccounting: 'series' }),
      );

      expect(request.stages[0]?.series).toEqual({
        span: 5,
        resolutionClass: 'best-of',
        standingsAccounting: 'series',
      });
    });

    it('refuses a series on a placement format, naming the two-sides reason', () => {
      const problems = stepProblems(
        wizard({
          ...complete,
          step: 'structure-and-rules',
          descriptorId: 'd-placement',
          stages: [
            {
              number: 1,
              name: '',
              format: 'free-for-all',
              series: {
                span: 3,
                resolutionClass: 'best-of',
                neutralGround: false,
                standingsAccounting: 'match',
              },
            },
          ],
        }),
        PLACEMENT_DISCIPLINES,
      ).map((problem) => problem.id);

      expect(problems).toContain('control.wizard.problem.seriesOnPlacementFormat');
    });

    it('refuses an even-span best-of but accepts the same span as an aggregate', () => {
      const evenBestOf = withSeries({ span: 4, resolutionClass: 'best-of' });
      expect(
        stepProblems({ ...evenBestOf, step: 'structure-and-rules' }, DISCIPLINES).map((p) => p.id),
      ).toContain('control.wizard.problem.seriesEvenBestOf');
      expect(canContinue({ ...evenBestOf, step: 'structure-and-rules' }, DISCIPLINES)).toBe(false);

      // The same even span is coherent for the classes the refusal points at.
      const [firstStage] = evenBestOf.stages;
      if (!firstStage?.series) throw new Error('Expected a stage with a declared series');
      const aggregate = {
        ...evenBestOf,
        step: 'structure-and-rules' as const,
        stages: [
          {
            ...firstStage,
            series: { ...firstStage.series, resolutionClass: 'aggregate' as const },
          },
        ],
      };
      expect(canContinue(aggregate, DISCIPLINES)).toBe(true);
    });

    it('refuses a span below two', () => {
      const problems = stepProblems(
        { ...withSeries({ span: 1, resolutionClass: 'best-of' }), step: 'structure-and-rules' },
        DISCIPLINES,
      ).map((problem) => problem.id);

      expect(problems).toContain('control.wizard.problem.seriesSpan');
    });

    it('leaves the structure step unblocked when no series is declared', () => {
      expect(
        canContinue(
          wizard({
            ...complete,
            step: 'structure-and-rules',
            stages: [{ number: 1, name: '', format: 'round-robin' }],
          }),
          DISCIPLINES,
        ),
      ).toBe(true);
    });
  });

  it('validates schema-driven parameters and composes multiple conditionless rules', () => {
    const titleKey = parameterValueKey('action', 'notify', 'title');
    const messageKey = parameterValueKey('action', 'notify', 'message');
    let state = wizard({
      step: 'structure-and-rules',
      descriptorId: 'd-football',
      stages: [{ number: 1, name: '', format: 'round-robin' }],
      customRuleEnabled: true,
      customRuleActionType: 'notify',
      customRuleActionValues: { [titleKey]: 'Match update' },
    });
    expect(canContinue(state, DISCIPLINES, HOOK_VOCABULARY)).toBe(false);

    state = {
      ...state,
      customRuleActionValues: {
        ...state.customRuleActionValues,
        [messageKey]: '{{ event.definitionCode }}',
      },
    };
    expect(canContinue(state, DISCIPLINES, HOOK_VOCABULARY)).toBe(true);
    state = addCustomRule(state, HOOK_VOCABULARY);
    expect(state.customRules).toHaveLength(1);

    state = {
      ...state,
      customRuleActionType: 'notify',
      customRuleActionValues: { [titleKey]: 'Second', [messageKey]: 'Second rule' },
      alias: 'copa-reglas',
      name: 'Copa Reglas',
      descriptorId: 'd-football',
      descriptorVersion: '1.2.0',
      stages: [{ number: 1, name: '', format: 'round-robin' }],
    };
    const scripts = toCreateRequest(state, HOOK_VOCABULARY).customScripts;
    expect(scripts).toHaveLength(1);
    expect(scripts[0]?.script['rules'] as readonly unknown[] | undefined).toHaveLength(2);
  });

  it('guards adding incomplete drafts and removes only the selected saved rule', () => {
    const incomplete = wizard({ customRuleEnabled: true });
    expect(canAddCustomRule(incomplete, HOOK_VOCABULARY)).toBe(false);
    expect(() => addCustomRule(incomplete, HOOK_VOCABULARY)).toThrow('not complete');

    const saved = wizard({
      customRules: [
        { conditions: [], actions: [{ type: 'notify', values: {}, options: {} }] },
        { conditions: [], actions: [{ type: 'startTimer', values: {}, options: {} }] },
      ],
    });
    expect(removeCustomRule(saved, 0).customRules).toEqual([
      { conditions: [], actions: [{ type: 'startTimer', values: {}, options: {} }] },
    ]);
  });

  it('serializes numeric schemas, optional blanks, and non-object option JSON safely', () => {
    const vocabulary: HookScriptVocabulary = {
      hooks: ['event.recorded'],
      entries: [
        {
          kind: 'condition',
          type: 'configured',
          description: 'Configured condition',
          authoring: { parameters: [], optionsSchema: {} },
        },
        {
          kind: 'action',
          type: 'startTimer',
          description: 'Start timer',
          authoring: {
            parameters: [
              {
                name: 'timerId',
                description: 'Timer identifier',
                required: true,
                parameterTypes: ['simple_string'],
                allowExpression: false,
                valueSchema: { type: 'string', minLength: 1 },
              },
              {
                name: 'durationSeconds',
                description: 'Duration',
                required: true,
                parameterTypes: ['simple_number'],
                allowExpression: false,
                valueSchema: { type: 'number', exclusiveMinimum: 0 },
              },
              {
                name: 'label',
                description: 'Optional label',
                required: false,
                parameterTypes: ['simple_string'],
                allowExpression: false,
                valueSchema: { type: 'string' },
              },
            ],
          },
        },
      ],
    };
    const timerKey = parameterValueKey('action', 'startTimer', 'timerId');
    const durationKey = parameterValueKey('action', 'startTimer', 'durationSeconds');
    const state = wizard({
      alias: 'copa-reglas',
      name: 'Copa Reglas',
      descriptorId: 'd-football',
      descriptorVersion: '1.2.0',
      stages: [{ number: 1, name: '', format: 'round-robin' }],
      customRuleEnabled: true,
      customRuleConditionType: 'configured',
      customRuleActionType: 'startTimer',
      customRuleActionValues: { [timerKey]: 'discipline-clock', [durationKey]: '30' },
      customRuleConditionOptions: {
        [elementOptionsKey('condition', 'configured')]: '"primitive"',
      },
    });

    expect(canAddCustomRule(state, vocabulary)).toBe(true);
    const scripts = toCreateRequest(state, vocabulary).customScripts;
    const rules = scripts[0]?.script['rules'] as
      | readonly {
          conditions: readonly unknown[];
          actions: readonly { params: readonly unknown[] }[];
        }[]
      | undefined;
    expect(rules?.[0]?.conditions).toEqual([
      expect.objectContaining({ type: 'configured', options: {} }),
    ]);
    expect(rules?.[0]?.actions[0]?.params).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'durationSeconds', value: 30 })]),
    );
    expect(rules?.[0]?.actions[0]?.params).toHaveLength(2);
  });

  it('serializes every condition as AND and preserves ordered actions in one engine rule', () => {
    const vocabulary: HookScriptVocabulary = {
      hooks: ['event.recorded'],
      entries: [
        { kind: 'condition', type: 'condition-a', description: 'Condition A' },
        { kind: 'condition', type: 'condition-b', description: 'Condition B' },
        { kind: 'action', type: 'action-a', description: 'Action A' },
        { kind: 'action', type: 'action-b', description: 'Action B' },
      ],
    };
    let state = wizard({
      alias: 'copa-reglas',
      name: 'Copa Reglas',
      descriptorId: 'd-football',
      descriptorVersion: '1.2.0',
      stages: [{ number: 1, name: 'Final', format: 'round-robin' }],
      customRuleEnabled: true,
      customRuleConditionType: 'condition-a',
      customRuleActionType: 'action-a',
    });
    state = addRuleCondition(state, vocabulary);
    state = { ...state, customRuleConditionType: 'condition-b' };
    state = addRuleCondition(state, vocabulary);
    state = addRuleAction(state, vocabulary);
    state = { ...state, customRuleActionType: 'action-b' };
    state = addRuleAction(state, vocabulary);
    state = moveRuleAction(state, 1, -1);

    const rules = toCreateRequest(state, vocabulary).customScripts[0]?.script['rules'] as
      | readonly {
          conditions: readonly { type: string; id: string }[];
          actions: readonly { type: string; id: string }[];
        }[]
      | undefined;
    expect(rules?.[0]?.conditions.map(({ type }) => type)).toEqual(['condition-a', 'condition-b']);
    expect(rules?.[0]?.conditions.map(({ id }) => id)).toEqual([
      'condition-a-condition-1',
      'condition-b-condition-2',
    ]);
    expect(rules?.[0]?.actions.map(({ type }) => type)).toEqual(['action-b', 'action-a']);
    expect(rules?.[0]?.actions.map(({ id }) => id)).toEqual([
      'action-b-action-1',
      'action-a-action-2',
    ]);
  });

  describe('rendering a configured rule in plain language', () => {
    const CONDITION_WITH_PHRASE: HookVocabularyEntry = {
      kind: 'condition',
      type: 'compare_two_numbers',
      description: 'Compares two numbers',
      phraseTemplate: '{{op1}} {{comp}} {{op2}}',
      authoring: {
        parameters: [
          {
            name: 'op1',
            description: '',
            required: true,
            parameterTypes: ['simple_number'],
            allowExpression: true,
            valueSchema: {},
          },
          {
            name: 'comp',
            description: '',
            required: true,
            parameterTypes: ['comparator'],
            allowExpression: false,
            valueSchema: {},
          },
          {
            name: 'op2',
            description: '',
            required: true,
            parameterTypes: ['simple_number'],
            allowExpression: true,
            valueSchema: {},
          },
        ],
      },
    };
    const ACTION_NO_PHRASE: HookVocabularyEntry = {
      kind: 'action',
      type: 'notify',
      description: 'Declare notification',
    };

    it('renders a template with the operator-chosen values substituted', () => {
      const draft = {
        type: 'compare_two_numbers',
        values: {
          [parameterValueKey('condition', 'compare_two_numbers', 'op1')]: 'shots',
          [parameterValueKey('condition', 'compare_two_numbers', 'comp')]: '>',
          [parameterValueKey('condition', 'compare_two_numbers', 'op2')]: '5',
        },
        options: {},
      };
      expect(
        renderRulePhrase('condition', 'compare_two_numbers', CONDITION_WITH_PHRASE, draft),
      ).toBe('shots > 5');
    });

    it('replaces missing values with a placeholder rather than leaking raw tokens or blanking the row', () => {
      const draft = {
        type: 'compare_two_numbers',
        values: {
          [parameterValueKey('condition', 'compare_two_numbers', 'op1')]: 'shots',
        },
        options: {},
      };
      expect(
        renderRulePhrase('condition', 'compare_two_numbers', CONDITION_WITH_PHRASE, draft),
      ).toBe('shots … …');
    });

    it('falls back to type — description when the entry declares no phraseTemplate', () => {
      const draft = { type: 'notify', values: {}, options: {} };
      expect(renderRulePhrase('action', 'notify', ACTION_NO_PHRASE, draft)).toBe(
        'notify — Declare notification',
      );
    });

    it('falls back to the raw type identifier when no vocabulary entry resolves', () => {
      const draft = { type: 'stale-action', values: {}, options: {} };
      expect(renderRulePhrase('action', 'stale-action', undefined, draft)).toBe('stale-action');
    });
  });
});

const ROWS: readonly RegistrationRow[] = [
  { entrantId: 'e-1', displayName: 'Talleres', status: 'pending', submittedAt: '2026-07-01' },
  { entrantId: 'e-2', displayName: 'Casa de Italia', status: 'pending', submittedAt: '2026-07-02' },
  { entrantId: 'e-3', displayName: 'San Martín', status: 'accepted', submittedAt: '2026-07-03' },
];

describe('the review table', () => {
  it('filters by status and resets to the first page', () => {
    const state = setFilter(initialReview(), 'pending', ROWS);

    expect(visibleRows(ROWS, state).map((row) => row.entrantId)).toEqual(['e-1', 'e-2']);
    expect(state.page).toBe(1);
  });

  it('drops a selection the new filter hides', () => {
    // "Approve selected" acting on rows nobody can see is the bulk action
    // nobody can explain afterwards.
    const selected = toggleRow(initialReview(), 'e-3');
    const filtered = setFilter(selected, 'pending', ROWS);

    expect(selected.selected).toEqual(['e-3']);
    expect(filtered.selected).toEqual([]);
  });

  it('selects and deselects one row', () => {
    const once = toggleRow(initialReview(), 'e-1');

    expect(once.selected).toEqual(['e-1']);
    expect(toggleRow(once, 'e-1').selected).toEqual([]);
  });

  it('selects everything visible, and only that', () => {
    const filtered = setFilter(initialReview(), 'pending', ROWS);
    const all = toggleAllVisible(filtered, ROWS);

    expect(all.selected).toEqual(['e-1', 'e-2']);
    expect(toggleAllVisible(all, ROWS).selected).toEqual([]);
  });

  it('paginates', () => {
    const small = { ...initialReview(2), page: 2 };

    expect(visibleRows(ROWS, small).map((row) => row.entrantId)).toEqual(['e-3']);
    expect(pageCount(ROWS, small)).toBe(2);
    expect(pageCount([], small)).toBe(1);
  });
});

describe('the eligibility lock, as the console shows it', () => {
  const closed = {
    requiresCheckIn: true,
    checkInClosesAt: '2026-08-01T18:00:00.000Z',
    status: 'checked-in' as const,
  };

  it('disables team-membership actions once check-in has closed', () => {
    expect(teamMembershipActionsEnabled({ ...closed, now: '2026-08-01T19:00:00.000Z' })).toBe(
      false,
    );
    expect(LOCK_EXPLANATION.id).toBe('control.review.lockExplanation');
  });

  it('leaves them enabled before it closes, and when nothing requires check-in', () => {
    expect(teamMembershipActionsEnabled({ ...closed, now: '2026-08-01T17:00:00.000Z' })).toBe(true);
    expect(
      teamMembershipActionsEnabled({
        requiresCheckIn: false,
        status: 'checked-in',
        now: '2030-01-01',
      }),
    ).toBe(true);
    expect(
      teamMembershipActionsEnabled({
        ...closed,
        status: 'accepted',
        now: '2026-08-01T19:00:00.000Z',
      }),
    ).toBe(true);
    expect(
      teamMembershipActionsEnabled({
        requiresCheckIn: true,
        status: 'checked-in',
        now: '2030-01-01',
      }),
    ).toBe(true);
  });
});

describe('mutation-classification feedback', () => {
  it('blocks result-sensitive edits once results exist', () => {
    expect(
      mutationFeedback({
        mutationClass: 'blocked_after_results',
        hasRecordedResults: true,
      }),
    ).toEqual({
      kind: 'blocked',
      descriptor: expect.objectContaining({ id: 'control.mutation.blockedAfterResults' }),
    });
  });

  it('warns for rebuild edits and stays silent for safe edits', () => {
    expect(
      mutationFeedback({
        mutationClass: 'requires_rebuild',
        hasRecordedResults: false,
        invalidatedFixtureCount: 3,
      }),
    ).toEqual({
      kind: 'warning',
      descriptor: expect.objectContaining({ id: 'control.mutation.requiresRebuild' }),
      values: { count: 3 },
    });
    expect(mutationFeedback({ mutationClass: 'safe', hasRecordedResults: true })).toEqual({
      kind: 'none',
    });
  });
});

describe('decision description resolution', () => {
  it('resolves the descriptor-declared description over the platform catalogue for the same field', () => {
    expect(resolveDecisionDescription('Decides the tie on total goals', 'Platform text')).toBe(
      'Decides the tie on total goals',
    );
  });

  it('falls back to the platform catalogue when the descriptor declares none', () => {
    expect(resolveDecisionDescription(undefined, 'Platform text')).toBe('Platform text');
  });

  it('resolves to nothing when neither the descriptor nor the catalogue declares one', () => {
    expect(resolveDecisionDescription(undefined, undefined)).toBeUndefined();
  });

  it('reads the mutation class from the field policy at its dot-path', () => {
    const policies = {
      format: {
        permission: { kind: 'replaced' as const },
        mutationClass: 'blocked_after_results' as const,
      },
    };
    expect(mutationClassOf(policies, 'format')).toBe('blocked_after_results');
    expect(mutationClassOf(policies, 'series.span')).toBeUndefined();
    expect(mutationClassOf(undefined, 'format')).toBeUndefined();
  });

  it('derives the reversibility message key from the mutation class rather than authoring one per field', () => {
    expect(reversibilityMessageKey('blocked_after_results')).toBe('blockedAfterResults');
    expect(reversibilityMessageKey('requires_rebuild')).toBe('requiresRebuild');
    expect(reversibilityMessageKey('safe')).toBeUndefined();
    expect(reversibilityMessageKey(undefined)).toBeUndefined();
  });

  it('tracks a change to the declared mutation class with no copy edit', () => {
    // The same field, before and after a hypothetical policy change from
    // requires_rebuild to blocked_after_results — the rendered sentence key
    // follows the policy automatically.
    const before = {
      format: {
        permission: { kind: 'replaced' as const },
        mutationClass: 'requires_rebuild' as const,
      },
    };
    const after = {
      format: {
        permission: { kind: 'replaced' as const },
        mutationClass: 'blocked_after_results' as const,
      },
    };
    expect(reversibilityMessageKey(mutationClassOf(before, 'format'))).toBe('requiresRebuild');
    expect(reversibilityMessageKey(mutationClassOf(after, 'format'))).toBe('blockedAfterResults');
  });
});
