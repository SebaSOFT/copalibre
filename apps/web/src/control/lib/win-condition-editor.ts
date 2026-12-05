import type { IntlShape } from 'react-intl';
import {
  winConditionScript,
  type MatchRuleSpec,
  type RuleScript,
  type SegmentRuleSpec,
} from '@copalibre/domain';
import { messages } from '../i18n/messages.en.js';

export interface ParsedWinCondition {
  readonly id: string;
  readonly match: MatchRuleSpec;
  readonly segments: readonly SegmentRuleSpec[];
}

type PlainRecord = Readonly<Record<string, unknown>>;

const ALLOWED_SEGMENT_PARAMS = new Set([
  'segment',
  'target',
  'tiebreakAt',
  'tiebreakTarget',
  'tiebreakMargin',
]);
const ALLOWED_MATCH_PARAMS = new Set(['unit', 'target']);

function isPlainRecord(value: unknown): value is PlainRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

function extractParamsMap(
  rawParams: unknown,
  allowedKeys: ReadonlySet<string>,
): ReadonlyMap<string, string | number> | undefined {
  if (!Array.isArray(rawParams)) return undefined;
  const map = new Map<string, string | number>();
  for (const item of rawParams) {
    if (!isPlainRecord(item)) return undefined;
    const name = nonEmptyString(item.name);
    if (name === undefined || !allowedKeys.has(name) || map.has(name)) return undefined;
    if (typeof item.value !== 'string' && finiteNumber(item.value) === undefined) return undefined;
    if (isPlainRecord(item.options) && Object.keys(item.options).length > 0) return undefined;
    map.set(name, item.value as string | number);
  }
  return map;
}

function parseMarginAction(action: unknown): number | undefined {
  if (!isPlainRecord(action) || action.type !== 'requireMargin') return undefined;
  const params = extractParamsMap(action.params, new Set(['margin']));
  if (params === undefined) return undefined;
  const margin = finiteNumber(params.get('margin'));
  return margin !== undefined && margin > 0 ? margin : undefined;
}

function parseSegmentAction(
  action: unknown,
  margin: number | undefined,
): SegmentRuleSpec | undefined {
  if (!isPlainRecord(action) || action.type !== 'winSegment') return undefined;
  const params = extractParamsMap(action.params, ALLOWED_SEGMENT_PARAMS);
  if (params === undefined) return undefined;
  const segment = nonEmptyString(params.get('segment'));
  const target = finiteNumber(params.get('target'));
  if (segment === undefined || target === undefined) return undefined;

  const tiebreakAt = finiteNumber(params.get('tiebreakAt'));
  const tiebreakTarget = finiteNumber(params.get('tiebreakTarget'));
  const tiebreakMargin = finiteNumber(params.get('tiebreakMargin'));
  if (
    (params.has('tiebreakAt') && tiebreakAt === undefined) ||
    (params.has('tiebreakTarget') && tiebreakTarget === undefined) ||
    (params.has('tiebreakMargin') && tiebreakMargin === undefined)
  ) {
    return undefined;
  }

  return {
    segment,
    target,
    ...(margin === undefined ? {} : { margin }),
    ...(tiebreakAt === undefined ? {} : { tiebreakAt }),
    ...(tiebreakTarget === undefined ? {} : { tiebreakTarget }),
    ...(tiebreakMargin === undefined ? {} : { tiebreakMargin }),
  };
}

function parseMatchAction(action: unknown, margin: number | undefined): MatchRuleSpec | undefined {
  if (!isPlainRecord(action) || action.type !== 'winMatch') return undefined;
  const params = extractParamsMap(action.params, ALLOWED_MATCH_PARAMS);
  if (params === undefined) return undefined;
  const unit = nonEmptyString(params.get('unit'));
  if (unit === undefined) return undefined;
  const target = finiteNumber(params.get('target'));
  if (params.has('target') && target === undefined) return undefined;

  return {
    unit,
    ...(target === undefined ? {} : { target }),
    ...(margin === undefined ? {} : { margin }),
  };
}

type ParsedRule =
  | { readonly kind: 'segment'; readonly spec: SegmentRuleSpec }
  | { readonly kind: 'match'; readonly spec: MatchRuleSpec };

function parseRule(rule: unknown): ParsedRule | undefined {
  if (!isPlainRecord(rule)) return undefined;
  if (rule.type !== 'simple_rule') return undefined;
  if (!Array.isArray(rule.conditions) || rule.conditions.length > 0) return undefined;
  if (!Array.isArray(rule.actions)) return undefined;

  let margin: number | undefined;
  let winAction: unknown;
  if (rule.actions.length === 1) {
    winAction = rule.actions[0];
  } else if (rule.actions.length === 2) {
    margin = parseMarginAction(rule.actions[0]);
    if (margin === undefined) return undefined;
    winAction = rule.actions[1];
  } else {
    return undefined;
  }

  if (!isPlainRecord(winAction)) return undefined;
  if (winAction.type === 'winSegment') {
    const spec = parseSegmentAction(winAction, margin);
    return spec === undefined ? undefined : { kind: 'segment', spec };
  }
  if (winAction.type === 'winMatch') {
    const spec = parseMatchAction(winAction, margin);
    return spec === undefined ? undefined : { kind: 'match', spec };
  }
  return undefined;
}

/**
 * Safely parses a Neuron-JS `RuleScript` matching `@copalibre/domain`'s
 * `winConditionScript` shape. Returns `undefined` for non-standard or custom
 * scripts so custom logic is never silently overwritten.
 */
export function parseWinConditionScript(script: unknown): ParsedWinCondition | undefined {
  if (!isPlainRecord(script)) return undefined;
  const id = nonEmptyString(script.id);
  if (id === undefined || !Array.isArray(script.rules) || script.rules.length === 0) {
    return undefined;
  }

  const segments: SegmentRuleSpec[] = [];
  let match: MatchRuleSpec | undefined;

  for (let index = 0; index < script.rules.length; index++) {
    const parsed = parseRule(script.rules[index]);
    if (parsed === undefined) return undefined;
    if (parsed.kind === 'segment') {
      if (match !== undefined) return undefined;
      segments.push(parsed.spec);
      continue;
    }
    if (index !== script.rules.length - 1 || match !== undefined) return undefined;
    match = parsed.spec;
  }

  if (match === undefined) return undefined;
  return { id, match, segments };
}

/** Compiles an edited draft back into a standard `RuleScript` via `@copalibre/domain`. */
export function serializeWinConditionDraft(draft: ParsedWinCondition): RuleScript {
  const id = draft.id.trim() || 'custom-win-condition';
  const unit = draft.match.unit.trim() || 'points';
  const match: MatchRuleSpec = {
    unit,
    ...(draft.match.target !== undefined && Number.isFinite(draft.match.target)
      ? { target: draft.match.target }
      : {}),
    ...(draft.match.margin !== undefined &&
    Number.isFinite(draft.match.margin) &&
    draft.match.margin > 0
      ? { margin: draft.match.margin }
      : {}),
  };
  const segments: SegmentRuleSpec[] = draft.segments.map((seg) => ({
    segment: seg.segment.trim() || 'set',
    target: Number.isFinite(seg.target) ? seg.target : 1,
    ...(seg.margin !== undefined && Number.isFinite(seg.margin) && seg.margin > 0
      ? { margin: seg.margin }
      : {}),
    ...(seg.tiebreakAt !== undefined && Number.isFinite(seg.tiebreakAt)
      ? { tiebreakAt: seg.tiebreakAt }
      : {}),
    ...(seg.tiebreakTarget !== undefined && Number.isFinite(seg.tiebreakTarget)
      ? { tiebreakTarget: seg.tiebreakTarget }
      : {}),
    ...(seg.tiebreakMargin !== undefined &&
    Number.isFinite(seg.tiebreakMargin) &&
    seg.tiebreakMargin > 0
      ? { tiebreakMargin: seg.tiebreakMargin }
      : {}),
  }));
  return winConditionScript(id, match, segments);
}

/** Clean starting draft for a new or replaced guided win-condition override. */
export function defaultWinConditionDraft(id = 'custom-win-condition'): ParsedWinCondition {
  return {
    id,
    match: { unit: 'points' },
    segments: [],
  };
}

function formatWithOptionalMargin(
  intl: IntlShape,
  rule: string,
  margin: number | undefined,
): string {
  if (margin === undefined || margin <= 0) return rule;
  return intl.formatMessage(messages.winConditionSummaryWithMargin, { rule, margin });
}

function formatSegmentSummary(intl: IntlShape, seg: SegmentRuleSpec): string {
  const base = intl.formatMessage(messages.winConditionSummarySegment, {
    segment: seg.segment,
    target: seg.target,
  });
  const withMargin = formatWithOptionalMargin(intl, base, seg.margin);
  if (seg.tiebreakAt === undefined || seg.tiebreakTarget === undefined) return withMargin;
  const tiebreak = intl.formatMessage(messages.winConditionSummarySegmentTiebreak, {
    tiebreakAt: seg.tiebreakAt,
    tiebreakTarget: seg.tiebreakTarget,
  });
  return `${withMargin}, ${formatWithOptionalMargin(intl, tiebreak, seg.tiebreakMargin)}`;
}

/** Concise localized plain-language summary of a winCondition `RuleScript`. */
export function formatWinConditionSummary(intl: IntlShape, script: unknown): string {
  if (script === undefined || script === null) return '—';
  const parsed = parseWinConditionScript(script);
  if (parsed === undefined) return intl.formatMessage(messages.winConditionCustomSummary);

  const matchBase =
    parsed.match.target !== undefined
      ? intl.formatMessage(messages.winConditionSummaryMatchTarget, {
          target: parsed.match.target,
          unit: parsed.match.unit,
        })
      : intl.formatMessage(messages.winConditionSummaryMatchFullTime, {
          unit: parsed.match.unit,
        });
  const matchText = formatWithOptionalMargin(intl, matchBase, parsed.match.margin);

  if (parsed.segments.length === 0) return matchText;
  const segmentsText = parsed.segments.map((seg) => formatSegmentSummary(intl, seg)).join('; ');
  return `${matchText}; ${segmentsText}`;
}
