import { Validator, type Schema } from '@cfworker/json-schema';
import { splitTemplate } from '@copalibre/rules';
import type {
  HookScriptAttachment,
  HookScriptVocabulary,
  HookVocabularyEntry,
  RegistryParameterDefinition,
} from './api-client.js';

export type {
  HookScriptAttachment,
  HookScriptVocabulary,
  HookVocabularyEntry,
  RegistryParameterDefinition,
};

export type RuleLane = 'hook' | 'condition' | 'action';

export interface RuleClauseDraft {
  readonly type: string;
  readonly values: Readonly<Record<string, string>>;
  readonly options: Readonly<Record<string, string>>;
}

export interface RuleCardDraft {
  readonly hook?: string;
  readonly conditions: readonly RuleClauseDraft[];
  readonly actions: readonly RuleClauseDraft[];
}

export interface RuleClauseError {
  readonly ruleIndex: number;
  readonly lane: RuleLane;
  readonly clauseIndex: number;
  readonly message: string;
}

export type RulePhraseRenderer = (
  kind: 'condition' | 'action',
  type: string,
  entry: HookVocabularyEntry | undefined,
  clause: RuleClauseDraft,
) => string;

export interface RuleSentenceLabels {
  readonly alwaysLabel: string;
  readonly andLabel: string;
  readonly chooseActionLabel: string;
  readonly chooseConditionLabel?: string;
  readonly renderPhrase?: RulePhraseRenderer;
}

export interface RuleValidationLabels {
  readonly missingAction: string;
  readonly invalidHook: (hook: string) => string;
  readonly unregisteredCondition: (type: string) => string;
  readonly unregisteredAction: (type: string) => string;
  readonly missingParameter: (name: string) => string;
  readonly invalidParameter: (name: string) => string;
  readonly invalidOptions: string;
}

export function parameterValueKey(
  kind: 'condition' | 'action',
  type: string,
  name: string,
): string {
  return `${kind}:${type}:${name}`;
}

export function elementOptionsKey(kind: 'condition' | 'action', type: string): string {
  return `${kind}:${type}:options`;
}

export function optionsFrom(raw: string | undefined): Readonly<Record<string, unknown>> {
  if (raw === undefined || raw.trim() === '') return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Readonly<Record<string, unknown>>)
      : {};
  } catch {
    return {};
  }
}

export function valueFromSchema(raw: string, schema: Readonly<Record<string, unknown>>): unknown {
  if (schema['type'] === 'number' || schema['type'] === 'integer') return Number(raw);
  if (schema['type'] === 'boolean') return raw === 'true';
  return raw;
}

/**
 * Validates operator input against the JSON Schemas a module declares. An
 * interpreting validator, not a compiling one: Ajv generates code with
 * `new Function`, which the Content Security Policy forbids (no
 * `unsafe-eval`). Draft 7 matches the schemas the modules publish. One
 * validator per schema object, since the vocabulary is fixed per session.
 */
const schemaValidators = new WeakMap<object, Validator>();

export function matchesSchema(schema: unknown, value: unknown): boolean {
  if (typeof schema === 'boolean') return schema;
  if (schema === null || typeof schema !== 'object') return true;
  let validator = schemaValidators.get(schema);
  if (!validator) {
    validator = new Validator(schema as Schema, '7', false);
    schemaValidators.set(schema, validator);
  }
  return validator.validate(value).valid;
}

export function invalidAuthoringInput(
  kind: 'condition' | 'action',
  entry: HookVocabularyEntry | undefined,
  draft: RuleClauseDraft,
): boolean {
  if (!entry) return false;
  const invalidParameter = (entry.authoring?.parameters ?? []).some((parameter) => {
    const raw = draft.values[parameterValueKey(kind, entry.type, parameter.name)] ?? '';
    if (raw.trim() === '') return parameter.required;
    if (parameter.allowExpression && /\{\{.+\}\}/.test(raw)) return false;
    return !matchesSchema(parameter.valueSchema, valueFromSchema(raw, parameter.valueSchema));
  });
  if (invalidParameter) return true;
  const optionsSchema = entry.authoring?.optionsSchema;
  if (!optionsSchema) return false;
  try {
    const options = JSON.parse(draft.options[elementOptionsKey(kind, entry.type)] ?? '{}');
    return !matchesSchema(optionsSchema, options);
  } catch {
    return true;
  }
}

/**
 * A configured rule's condition or action, rendered as a plain-language
 * sentence via the entry's own `phraseTemplate` — never a
 * second type-inference or merge implementation, just the shared
 * `renderTemplate` (`@copalibre/rules`) fed this side's own parameter values
 * and options, keyed the same way `scriptElement`/`invalidAuthoringInput`
 * already extract them.
 *
 * Falls back to the raw type identifier when no vocabulary entry resolves
 * (a stale reference), and to `type — description` when the entry resolves
 * but declares no `phraseTemplate` yet — a row never renders blank.
 */
export function renderRulePhrase(
  kind: 'condition' | 'action',
  type: string,
  entry: HookVocabularyEntry | undefined,
  draft: RuleClauseDraft,
  unsetPlaceholder = '…',
): string {
  if (entry === undefined) return type;
  if (entry.phraseTemplate === undefined) return `${entry.type} — ${entry.description}`;
  const values: Record<string, unknown> = {
    ...optionsFrom(draft.options[elementOptionsKey(kind, entry.type)]),
  };
  for (const parameter of entry.authoring?.parameters ?? []) {
    const raw = draft.values[parameterValueKey(kind, entry.type, parameter.name)];
    if (raw !== undefined) values[parameter.name] = raw;
  }
  return splitTemplate(entry.phraseTemplate)
    .map((segment) => {
      if (segment.kind === 'literal') return segment.text;
      const value = values[segment.source];
      if (value === undefined || value === null) return unsetPlaceholder;
      const text = String(value);
      return text.trim() === '' ? unsetPlaceholder : text;
    })
    .join('');
}

export function defaultHookFor(vocabulary?: HookScriptVocabulary): string {
  return vocabulary?.hooks[0] ?? 'event.recorded';
}

export function createEmptyRule(vocabulary?: HookScriptVocabulary): RuleCardDraft {
  return {
    hook: defaultHookFor(vocabulary),
    conditions: [],
    actions: [],
  };
}

function emptyClause(type = ''): RuleClauseDraft {
  return { type, values: {}, options: {} };
}

function normalizeClauseInput(clause?: RuleClauseDraft | string): RuleClauseDraft {
  if (clause === undefined) return emptyClause();
  if (typeof clause === 'string') return emptyClause(clause);
  return {
    type: clause.type,
    values: { ...clause.values },
    options: { ...clause.options },
  };
}

function cloneClause(clause: RuleClauseDraft): RuleClauseDraft {
  return {
    type: clause.type,
    values: { ...clause.values },
    options: { ...clause.options },
  };
}

export function addRule(
  rules: readonly RuleCardDraft[],
  vocabulary?: HookScriptVocabulary,
): readonly RuleCardDraft[] {
  return [...rules, createEmptyRule(vocabulary)];
}

export function duplicateRule(
  rules: readonly RuleCardDraft[],
  ruleIndex: number,
): readonly RuleCardDraft[] {
  const source = rules[ruleIndex];
  if (source === undefined) return rules;
  const copy: RuleCardDraft = {
    ...(source.hook === undefined ? {} : { hook: source.hook }),
    conditions: source.conditions.map(cloneClause),
    actions: source.actions.map(cloneClause),
  };
  return [...rules.slice(0, ruleIndex + 1), copy, ...rules.slice(ruleIndex + 1)];
}

export function removeRule(
  rules: readonly RuleCardDraft[],
  ruleIndex: number,
): readonly RuleCardDraft[] {
  if (ruleIndex < 0 || ruleIndex >= rules.length) return rules;
  return rules.filter((_, index) => index !== ruleIndex);
}

export function setRuleHook(
  rules: readonly RuleCardDraft[],
  ruleIndex: number,
  hook: string,
): readonly RuleCardDraft[] {
  const target = rules[ruleIndex];
  if (target === undefined) return rules;
  return rules.map((rule, index) => (index === ruleIndex ? { ...rule, hook } : rule));
}

export function addCondition(
  rules: readonly RuleCardDraft[],
  ruleIndex: number,
  condition?: RuleClauseDraft | string,
): readonly RuleCardDraft[] {
  const target = rules[ruleIndex];
  if (target === undefined) return rules;
  return rules.map((rule, index) =>
    index === ruleIndex
      ? { ...rule, conditions: [...rule.conditions, normalizeClauseInput(condition)] }
      : rule,
  );
}

function applyClausePatch(
  current: RuleClauseDraft,
  patch: Partial<RuleClauseDraft> | ((clause: RuleClauseDraft) => RuleClauseDraft),
): RuleClauseDraft {
  if (typeof patch === 'function') return patch(current);
  const typeChanged = patch.type !== undefined && patch.type !== current.type;
  return {
    type: patch.type ?? current.type,
    values: patch.values ?? (typeChanged ? {} : current.values),
    options: patch.options ?? (typeChanged ? {} : current.options),
  };
}

export function updateCondition(
  rules: readonly RuleCardDraft[],
  ruleIndex: number,
  clauseIndex: number,
  patch: Partial<RuleClauseDraft> | ((current: RuleClauseDraft) => RuleClauseDraft),
): readonly RuleCardDraft[] {
  const target = rules[ruleIndex];
  if (target === undefined || clauseIndex < 0 || clauseIndex >= target.conditions.length) {
    return rules;
  }
  return rules.map((rule, index) =>
    index === ruleIndex
      ? {
          ...rule,
          conditions: rule.conditions.map((clause, cIndex) =>
            cIndex === clauseIndex ? applyClausePatch(clause, patch) : clause,
          ),
        }
      : rule,
  );
}

export function removeCondition(
  rules: readonly RuleCardDraft[],
  ruleIndex: number,
  clauseIndex: number,
): readonly RuleCardDraft[] {
  const target = rules[ruleIndex];
  if (target === undefined || clauseIndex < 0 || clauseIndex >= target.conditions.length) {
    return rules;
  }
  return rules.map((rule, index) =>
    index === ruleIndex
      ? { ...rule, conditions: rule.conditions.filter((_, cIndex) => cIndex !== clauseIndex) }
      : rule,
  );
}

export function addAction(
  rules: readonly RuleCardDraft[],
  ruleIndex: number,
  action?: RuleClauseDraft | string,
): readonly RuleCardDraft[] {
  const target = rules[ruleIndex];
  if (target === undefined) return rules;
  return rules.map((rule, index) =>
    index === ruleIndex
      ? { ...rule, actions: [...rule.actions, normalizeClauseInput(action)] }
      : rule,
  );
}

export function updateAction(
  rules: readonly RuleCardDraft[],
  ruleIndex: number,
  clauseIndex: number,
  patch: Partial<RuleClauseDraft> | ((current: RuleClauseDraft) => RuleClauseDraft),
): readonly RuleCardDraft[] {
  const target = rules[ruleIndex];
  if (target === undefined || clauseIndex < 0 || clauseIndex >= target.actions.length) {
    return rules;
  }
  return rules.map((rule, index) =>
    index === ruleIndex
      ? {
          ...rule,
          actions: rule.actions.map((clause, cIndex) =>
            cIndex === clauseIndex ? applyClausePatch(clause, patch) : clause,
          ),
        }
      : rule,
  );
}

export function moveAction(
  rules: readonly RuleCardDraft[],
  ruleIndex: number,
  clauseIndex: number,
  offset: -1 | 1,
): readonly RuleCardDraft[] {
  const target = rules[ruleIndex];
  if (target === undefined) return rules;
  const destination = clauseIndex + offset;
  if (clauseIndex < 0 || destination < 0 || destination >= target.actions.length) return rules;
  const actions = [...target.actions];
  const current = actions[clauseIndex];
  const next = actions[destination];
  if (current === undefined || next === undefined) return rules;
  [actions[clauseIndex], actions[destination]] = [next, current];
  return rules.map((rule, index) => (index === ruleIndex ? { ...rule, actions } : rule));
}

export function removeAction(
  rules: readonly RuleCardDraft[],
  ruleIndex: number,
  clauseIndex: number,
): readonly RuleCardDraft[] {
  const target = rules[ruleIndex];
  if (target === undefined || clauseIndex < 0 || clauseIndex >= target.actions.length) {
    return rules;
  }
  return rules.map((rule, index) =>
    index === ruleIndex
      ? { ...rule, actions: rule.actions.filter((_, cIndex) => cIndex !== clauseIndex) }
      : rule,
  );
}

export function formatRuleSentence(
  rule: RuleCardDraft,
  vocabulary: HookScriptVocabulary | undefined,
  labels: RuleSentenceLabels,
): string {
  const entries = vocabulary?.entries ?? [];
  const phraseOf = labels.renderPhrase ?? renderRulePhrase;
  const conditionPhrase =
    rule.conditions.length === 0
      ? labels.alwaysLabel
      : rule.conditions
          .map((condition) => {
            if (condition.type === '') return labels.chooseConditionLabel ?? '…';
            const entry = entries.find(
              (candidate) => candidate.kind === 'condition' && candidate.type === condition.type,
            );
            return phraseOf('condition', condition.type, entry, condition);
          })
          .join(` ${labels.andLabel} `);
  const actionPhrase =
    rule.actions.length === 0
      ? labels.chooseActionLabel
      : rule.actions
          .map((action) => {
            if (action.type === '') return labels.chooseActionLabel;
            const entry = entries.find(
              (candidate) => candidate.kind === 'action' && candidate.type === action.type,
            );
            return phraseOf('action', action.type, entry, action);
          })
          .join('; ');
  return `${conditionPhrase} → ${actionPhrase}`;
}

function validateClause(
  kind: 'condition' | 'action',
  clause: RuleClauseDraft,
  vocabulary: HookScriptVocabulary | undefined,
  ruleIndex: number,
  clauseIndex: number,
  labels: RuleValidationLabels,
): RuleClauseError | undefined {
  const entry = vocabulary?.entries.find(
    (candidate) => candidate.kind === kind && candidate.type === clause.type,
  );
  if (entry === undefined) {
    return {
      ruleIndex,
      lane: kind,
      clauseIndex,
      message:
        kind === 'condition'
          ? labels.unregisteredCondition(clause.type)
          : labels.unregisteredAction(clause.type),
    };
  }
  for (const parameter of entry.authoring?.parameters ?? []) {
    const raw = clause.values[parameterValueKey(kind, entry.type, parameter.name)] ?? '';
    if (raw.trim() === '') {
      if (parameter.required) {
        return {
          ruleIndex,
          lane: kind,
          clauseIndex,
          message: labels.missingParameter(parameter.description || parameter.name),
        };
      }
      continue;
    }
    if (parameter.allowExpression && /\{\{.+\}\}/.test(raw)) continue;
    if (!matchesSchema(parameter.valueSchema, valueFromSchema(raw, parameter.valueSchema))) {
      return {
        ruleIndex,
        lane: kind,
        clauseIndex,
        message: labels.invalidParameter(parameter.description || parameter.name),
      };
    }
  }
  const optionsSchema = entry.authoring?.optionsSchema;
  if (optionsSchema !== undefined) {
    try {
      const options = JSON.parse(clause.options[elementOptionsKey(kind, entry.type)] ?? '{}');
      if (!matchesSchema(optionsSchema, options)) {
        return { ruleIndex, lane: kind, clauseIndex, message: labels.invalidOptions };
      }
    } catch {
      return { ruleIndex, lane: kind, clauseIndex, message: labels.invalidOptions };
    }
  }
  return undefined;
}

export function validateRule(
  rule: RuleCardDraft,
  vocabulary: HookScriptVocabulary | undefined,
  ruleIndex: number,
  labels: RuleValidationLabels,
): readonly RuleClauseError[] {
  const errors: RuleClauseError[] = [];
  const hooks = vocabulary?.hooks ?? [];
  if (rule.hook !== undefined && hooks.length > 0 && !hooks.includes(rule.hook)) {
    errors.push({
      ruleIndex,
      lane: 'hook',
      clauseIndex: 0,
      message: labels.invalidHook(rule.hook),
    });
  }
  rule.conditions.forEach((condition, clauseIndex) => {
    const issue = validateClause(
      'condition',
      condition,
      vocabulary,
      ruleIndex,
      clauseIndex,
      labels,
    );
    if (issue !== undefined) errors.push(issue);
  });
  if (rule.actions.length === 0) {
    errors.push({
      ruleIndex,
      lane: 'action',
      clauseIndex: 0,
      message: labels.missingAction,
    });
  } else {
    rule.actions.forEach((action, clauseIndex) => {
      const issue = validateClause('action', action, vocabulary, ruleIndex, clauseIndex, labels);
      if (issue !== undefined) errors.push(issue);
    });
  }
  return errors;
}

export function validateRules(
  rules: readonly RuleCardDraft[],
  vocabulary: HookScriptVocabulary | undefined,
  labels: RuleValidationLabels,
): readonly RuleClauseError[] {
  return rules.flatMap((rule, ruleIndex) => validateRule(rule, vocabulary, ruleIndex, labels));
}

export function invalidRuleDraft(
  draft: RuleCardDraft,
  vocabulary: HookScriptVocabulary | undefined,
): boolean {
  return (
    draft.actions.length === 0 ||
    draft.actions.some((element) => {
      const entry = vocabulary?.entries.find(
        (candidate) => candidate.kind === 'action' && candidate.type === element.type,
      );
      return entry === undefined || invalidAuthoringInput('action', entry, element);
    }) ||
    draft.conditions.some((element) => {
      const entry = vocabulary?.entries.find(
        (candidate) => candidate.kind === 'condition' && candidate.type === element.type,
      );
      return entry === undefined || invalidAuthoringInput('condition', entry, element);
    })
  );
}

function scriptElement(
  kind: 'condition' | 'action',
  element: RuleClauseDraft,
  vocabulary: HookScriptVocabulary | undefined,
  index: number,
): Readonly<Record<string, unknown>> {
  const entry = vocabulary?.entries.find(
    (candidate) => candidate.kind === kind && candidate.type === element.type,
  );
  const type = element.type;
  return {
    id: `${type}-${kind}-${index + 1}`,
    type,
    options: optionsFrom(element.options[elementOptionsKey(kind, type)]),
    params: (entry?.authoring?.parameters ?? []).flatMap((parameter) => {
      const raw = element.values[parameterValueKey(kind, type, parameter.name)] ?? '';
      if (!parameter.required && raw.trim() === '') return [];
      const expression = parameter.allowExpression && /\{\{.+\}\}/.test(raw);
      return [
        {
          id: `${type}-${parameter.name}-${index + 1}`,
          name: parameter.name,
          type: parameter.parameterTypes[0],
          value: expression ? raw : valueFromSchema(raw, parameter.valueSchema),
          options: expression ? { expression: true } : {},
        },
      ];
    }),
  };
}

export function toHookScriptAttachments(
  rules: readonly RuleCardDraft[],
  vocabulary: HookScriptVocabulary | undefined,
  scriptIdPrefix = 'tournament',
): readonly HookScriptAttachment[] {
  if (rules.length === 0) return [];
  const grouped = new Map<string, RuleCardDraft[]>();
  for (const rule of rules) {
    const hook = rule.hook ?? defaultHookFor(vocabulary);
    const list = grouped.get(hook) ?? [];
    list.push(rule);
    grouped.set(hook, list);
  }
  const attachments: HookScriptAttachment[] = [];
  for (const [hook, hookRules] of grouped) {
    const hookSlug = hook.replace(/\./g, '-');
    attachments.push({
      hook,
      script: {
        id: `${scriptIdPrefix}-${hookSlug}`,
        rules: hookRules.map((draft, index) => ({
          id: `${hookSlug}-rule-${index + 1}`,
          type: 'simple_rule',
          options: {},
          conditions: draft.conditions.map((element, elementIndex) =>
            scriptElement('condition', element, vocabulary, elementIndex),
          ),
          actions: draft.actions.map((element, elementIndex) =>
            scriptElement('action', element, vocabulary, elementIndex),
          ),
        })),
      },
    });
  }
  return attachments;
}

function draftFromScriptElement(
  kind: 'condition' | 'action',
  raw: unknown,
): RuleClauseDraft | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const record = raw as Readonly<Record<string, unknown>>;
  if (typeof record['type'] !== 'string') return undefined;
  const type = record['type'];
  const values: Record<string, string> = {};
  if (Array.isArray(record['params'])) {
    for (const param of record['params']) {
      if (typeof param !== 'object' || param === null) continue;
      const p = param as Readonly<Record<string, unknown>>;
      if (typeof p['name'] !== 'string') continue;
      const rawValue = p['value'];
      if (rawValue !== undefined && rawValue !== null) {
        values[parameterValueKey(kind, type, p['name'])] = String(rawValue);
      }
    }
  }
  const options: Record<string, string> = {};
  if (
    typeof record['options'] === 'object' &&
    record['options'] !== null &&
    !Array.isArray(record['options']) &&
    Object.keys(record['options']).length > 0
  ) {
    options[elementOptionsKey(kind, type)] = JSON.stringify(record['options']);
  }
  return { type, values, options };
}

export function fromHookScriptAttachments(
  attachments: readonly HookScriptAttachment[],
): readonly RuleCardDraft[] {
  const result: RuleCardDraft[] = [];
  for (const attachment of attachments) {
    const rawRules = attachment.script['rules'];
    if (!Array.isArray(rawRules)) continue;
    for (const rawRule of rawRules) {
      if (typeof rawRule !== 'object' || rawRule === null) continue;
      const record = rawRule as Readonly<Record<string, unknown>>;
      const conditions = Array.isArray(record['conditions'])
        ? record['conditions']
            .map((entry) => draftFromScriptElement('condition', entry))
            .filter((entry): entry is RuleClauseDraft => entry !== undefined)
        : [];
      const actions = Array.isArray(record['actions'])
        ? record['actions']
            .map((entry) => draftFromScriptElement('action', entry))
            .filter((entry): entry is RuleClauseDraft => entry !== undefined)
        : [];
      result.push({
        hook: attachment.hook,
        conditions,
        actions,
      });
    }
  }
  return result;
}
