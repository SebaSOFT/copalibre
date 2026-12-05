import type { IntlShape, MessageDescriptor } from 'react-intl';
import { messages } from '../i18n/messages.en.js';
import {
  elementOptionsKey,
  optionsFrom,
  parameterValueKey,
  renderRulePhrase,
  type HookVocabularyEntry,
  type RegistryParameterDefinition,
  type RuleClauseDraft,
} from './rule-canvas.js';

interface VocabularyEntryLocalization {
  readonly label: MessageDescriptor;
  readonly hint: MessageDescriptor;
  readonly phrase: MessageDescriptor;
  readonly placeholderKeys: readonly string[];
  readonly params: Readonly<Record<string, MessageDescriptor>>;
}

const BUILTIN_VOCABULARY: Readonly<Record<string, VocabularyEntryLocalization>> = {
  'condition:compare_two_numbers': {
    label: messages.ruleCanvasVocabCondCompareNumbersLabel,
    hint: messages.ruleCanvasVocabCondCompareNumbersHint,
    phrase: messages.ruleCanvasVocabCondCompareNumbersPhrase,
    placeholderKeys: ['op1', 'comp', 'op2'],
    params: {
      op1: messages.ruleCanvasVocabParamNumberOp1,
      comp: messages.ruleCanvasVocabParamComp,
      op2: messages.ruleCanvasVocabParamNumberOp2,
    },
  },
  'condition:compare_two_strings': {
    label: messages.ruleCanvasVocabCondCompareStringsLabel,
    hint: messages.ruleCanvasVocabCondCompareStringsHint,
    phrase: messages.ruleCanvasVocabCondCompareStringsPhrase,
    placeholderKeys: ['op1', 'comp', 'op2'],
    params: {
      op1: messages.ruleCanvasVocabParamStringOp1,
      comp: messages.ruleCanvasVocabParamComp,
      op2: messages.ruleCanvasVocabParamStringOp2,
    },
  },
  'condition:value_in_set': {
    label: messages.ruleCanvasVocabCondValueInSetLabel,
    hint: messages.ruleCanvasVocabCondValueInSetHint,
    phrase: messages.ruleCanvasVocabCondValueInSetPhrase,
    placeholderKeys: ['value'],
    params: {
      value: messages.ruleCanvasVocabParamValue,
    },
  },
  'condition:value_exists': {
    label: messages.ruleCanvasVocabCondValueExistsLabel,
    hint: messages.ruleCanvasVocabCondValueExistsHint,
    phrase: messages.ruleCanvasVocabCondValueExistsPhrase,
    placeholderKeys: ['path'],
    params: {},
  },
  'condition:compare_two_instants': {
    label: messages.ruleCanvasVocabCondCompareInstantsLabel,
    hint: messages.ruleCanvasVocabCondCompareInstantsHint,
    phrase: messages.ruleCanvasVocabCondCompareInstantsPhrase,
    placeholderKeys: ['op1', 'comp', 'op2'],
    params: {
      op1: messages.ruleCanvasVocabParamInstantOp1,
      comp: messages.ruleCanvasVocabParamComp,
      op2: messages.ruleCanvasVocabParamInstantOp2,
    },
  },
  'action:notify': {
    label: messages.ruleCanvasVocabActNotifyLabel,
    hint: messages.ruleCanvasVocabActNotifyHint,
    phrase: messages.ruleCanvasVocabActNotifyPhrase,
    placeholderKeys: ['title'],
    params: {
      title: messages.ruleCanvasVocabParamTitle,
      message: messages.ruleCanvasVocabParamMessage,
      severity: messages.ruleCanvasVocabParamSeverity,
      targetRole: messages.ruleCanvasVocabParamTargetRole,
    },
  },
  'action:startTimer': {
    label: messages.ruleCanvasVocabActStartTimerLabel,
    hint: messages.ruleCanvasVocabActStartTimerHint,
    phrase: messages.ruleCanvasVocabActStartTimerPhrase,
    placeholderKeys: ['timerId', 'durationSeconds'],
    params: {
      timerId: messages.ruleCanvasVocabParamTimerId,
      durationSeconds: messages.ruleCanvasVocabParamDurationSeconds,
    },
  },
  'action:stopTimer': {
    label: messages.ruleCanvasVocabActStopTimerLabel,
    hint: messages.ruleCanvasVocabActStopTimerHint,
    phrase: messages.ruleCanvasVocabActStopTimerPhrase,
    placeholderKeys: ['timerId'],
    params: {
      timerId: messages.ruleCanvasVocabParamStopTimerId,
    },
  },
  'action:adjustStatistic': {
    label: messages.ruleCanvasVocabActAdjustStatisticLabel,
    hint: messages.ruleCanvasVocabActAdjustStatisticHint,
    phrase: messages.ruleCanvasVocabActAdjustStatisticPhrase,
    placeholderKeys: ['collectorCode', 'actorGranularity', 'actorId', 'delta'],
    params: {
      collectorCode: messages.ruleCanvasVocabParamCollectorCode,
      actorGranularity: messages.ruleCanvasVocabParamActorGranularity,
      actorId: messages.ruleCanvasVocabParamActorId,
      delta: messages.ruleCanvasVocabParamDelta,
      reason: messages.ruleCanvasVocabParamReason,
    },
  },
  'action:applyTag': {
    label: messages.ruleCanvasVocabActApplyTagLabel,
    hint: messages.ruleCanvasVocabActApplyTagHint,
    phrase: messages.ruleCanvasVocabActApplyTagPhrase,
    placeholderKeys: ['code', 'actorGranularity', 'actorId'],
    params: {
      code: messages.ruleCanvasVocabParamTagCode,
      actorGranularity: messages.ruleCanvasVocabParamActorGranularity,
      actorId: messages.ruleCanvasVocabParamActorId,
      competitionGranularity: messages.ruleCanvasVocabParamCompetitionGranularity,
      competitionId: messages.ruleCanvasVocabParamCompetitionId,
      action: messages.ruleCanvasVocabParamTagAction,
      reason: messages.ruleCanvasVocabParamReason,
    },
  },
  'action:winSeries': {
    label: messages.ruleCanvasVocabActWinSeriesLabel,
    hint: messages.ruleCanvasVocabActWinSeriesHint,
    phrase: messages.ruleCanvasVocabActWinSeriesPhrase,
    placeholderKeys: ['winner', 'reason'],
    params: {
      winner: messages.ruleCanvasVocabParamWinner,
      reason: messages.ruleCanvasVocabParamWinSeriesReason,
    },
  },
};

function lookupVocabulary(
  kind: HookVocabularyEntry['kind'],
  type: string,
): VocabularyEntryLocalization | undefined {
  return BUILTIN_VOCABULARY[`${kind}:${type}`];
}

/** Concise localized option label for a built-in condition/action, or server description fallback. */
export function formatVocabularyLabel(intl: IntlShape, entry: HookVocabularyEntry): string {
  const localization = lookupVocabulary(entry.kind, entry.type);
  if (localization !== undefined) return intl.formatMessage(localization.label);
  return entry.description || entry.type;
}

/** Concise 1-line helper hint for a built-in condition/action; undefined for unknown entries. */
export function formatVocabularyHint(
  intl: IntlShape,
  entry: HookVocabularyEntry,
): string | undefined {
  const localization = lookupVocabulary(entry.kind, entry.type);
  if (localization === undefined) return undefined;
  return intl.formatMessage(localization.hint);
}

/** Localized parameter label for a built-in condition/action, or server description fallback. */
export function formatVocabularyParamLabel(
  intl: IntlShape,
  entry: HookVocabularyEntry,
  param: RegistryParameterDefinition,
): string {
  const descriptor = lookupVocabulary(entry.kind, entry.type)?.params[param.name];
  if (descriptor !== undefined) return intl.formatMessage(descriptor);
  return param.description || param.name;
}

/** Localized rule phrase with clean placeholder substitution for unset/blank parameters. */
export function formatVocabularyPhrase(
  intl: IntlShape,
  kind: 'condition' | 'action',
  entry: HookVocabularyEntry | undefined,
  draft: RuleClauseDraft,
): string {
  if (entry === undefined) return draft.type;
  const placeholder = intl.formatMessage(messages.ruleCanvasVocabUnsetPlaceholder);
  const localization = lookupVocabulary(kind, entry.type);
  if (localization === undefined) {
    return renderRulePhrase(kind, entry.type, entry, draft, placeholder);
  }
  const values: Record<string, string> = {};
  for (const [key, optionValue] of Object.entries(
    optionsFrom(draft.options[elementOptionsKey(kind, entry.type)]),
  )) {
    if (optionValue !== undefined && optionValue !== null && String(optionValue).trim() !== '') {
      values[key] = String(optionValue);
    }
  }
  for (const parameter of entry.authoring?.parameters ?? []) {
    const raw = draft.values[parameterValueKey(kind, entry.type, parameter.name)];
    if (raw !== undefined && raw.trim() !== '') {
      values[parameter.name] = raw;
    } else {
      delete values[parameter.name];
    }
  }
  for (const key of localization.placeholderKeys) {
    if (values[key] === undefined) {
      values[key] = placeholder;
    }
  }
  return intl.formatMessage(localization.phrase, values);
}
