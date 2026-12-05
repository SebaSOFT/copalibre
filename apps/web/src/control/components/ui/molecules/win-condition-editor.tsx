import { useState } from 'react';
import type { MatchRuleSpec, RuleScript, SegmentRuleSpec } from '@copalibre/domain';
import {
  defaultWinConditionDraft,
  parseWinConditionScript,
  serializeWinConditionDraft,
  type ParsedWinCondition,
} from '../../../lib/win-condition-editor.js';
import { Alert } from '../atoms/alert.js';
import { Badge } from '../atoms/badge.js';
import { Button } from '../atoms/button.js';
import { Input } from '../atoms/input.js';
import { Select } from '../atoms/select.js';
import { Inline } from '../atoms/layout/inline.js';
import { Stack } from '../atoms/layout/stack.js';
import { Field } from './field.js';

export interface WinConditionEditorLabels {
  readonly summaryHeading: string;
  readonly matchSectionHeading: string;
  readonly modeLabel: string;
  readonly modeFullTimeLabel: string;
  readonly modeTargetLabel: string;
  readonly unitLabel: string;
  readonly targetLabel: string;
  readonly marginLabel: string;
  readonly segmentsSectionHeading: string;
  readonly addSegmentLabel: string;
  readonly removeSegmentLabel: string;
  readonly segmentNameLabel: string;
  readonly segmentTargetLabel: string;
  readonly segmentMarginLabel: string;
  readonly tiebreakAtLabel: string;
  readonly tiebreakTargetLabel: string;
  readonly tiebreakMarginLabel: string;
  readonly customScriptNotice: string;
  readonly replaceWithGuidedLabel: string;
}

export interface WinConditionEditorProps {
  readonly id: string;
  readonly value: unknown;
  readonly onChange: (nextScript: RuleScript) => void;
  readonly formatSummary: (script: unknown) => string;
  readonly labels: WinConditionEditorLabels;
}

function optionalPositiveNumber(raw: string): number | undefined {
  if (raw.trim() === '') return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function updateSegmentAt(
  segments: readonly SegmentRuleSpec[],
  index: number,
  patch: Partial<SegmentRuleSpec>,
): readonly SegmentRuleSpec[] {
  return segments.map((seg, i) => (i === index ? { ...seg, ...patch } : seg));
}

interface SegmentCardProps {
  readonly idPrefix: string;
  readonly segment: SegmentRuleSpec;
  readonly labels: WinConditionEditorLabels;
  readonly onPatch: (patch: Partial<SegmentRuleSpec>) => void;
  readonly onRemove: () => void;
}

function SegmentRuleCard({
  idPrefix,
  segment,
  labels,
  onPatch,
  onRemove,
}: SegmentCardProps): React.JSX.Element {
  const [targetRaw, setTargetRaw] = useState<string | null>(null);
  const displayedTarget = targetRaw ?? String(segment.target);

  return (
    <div className="cl-win-condition-editor__segment">
      <div className="cl-win-condition-editor__grid">
        <Field id={`${idPrefix}-name`} label={labels.segmentNameLabel}>
          <Input
            id={`${idPrefix}-name`}
            onChange={(event) => onPatch({ segment: event.target.value })}
            value={segment.segment}
          />
        </Field>
        <Field id={`${idPrefix}-target`} label={labels.segmentTargetLabel}>
          <Input
            id={`${idPrefix}-target`}
            min={1}
            onBlur={() => setTargetRaw(null)}
            onChange={(event) => {
              const raw = event.target.value;
              if (raw === '') {
                setTargetRaw('');
                return;
              }
              const parsed = optionalPositiveNumber(raw);
              if (parsed !== undefined) {
                setTargetRaw(null);
                onPatch({ target: parsed });
              }
            }}
            step={1}
            type="number"
            value={displayedTarget}
          />
        </Field>
        <Field id={`${idPrefix}-margin`} label={labels.segmentMarginLabel}>
          <Input
            id={`${idPrefix}-margin`}
            min={0}
            onChange={(event) => {
              const margin = optionalPositiveNumber(event.target.value);
              onPatch({ margin });
            }}
            step={1}
            type="number"
            value={segment.margin === undefined ? '' : String(segment.margin)}
          />
        </Field>
        <Field id={`${idPrefix}-tiebreak-at`} label={labels.tiebreakAtLabel}>
          <Input
            id={`${idPrefix}-tiebreak-at`}
            min={0}
            onChange={(event) =>
              onPatch({ tiebreakAt: optionalPositiveNumber(event.target.value) })
            }
            step={1}
            type="number"
            value={segment.tiebreakAt === undefined ? '' : String(segment.tiebreakAt)}
          />
        </Field>
        <Field id={`${idPrefix}-tiebreak-target`} label={labels.tiebreakTargetLabel}>
          <Input
            id={`${idPrefix}-tiebreak-target`}
            min={1}
            onChange={(event) =>
              onPatch({ tiebreakTarget: optionalPositiveNumber(event.target.value) })
            }
            step={1}
            type="number"
            value={segment.tiebreakTarget === undefined ? '' : String(segment.tiebreakTarget)}
          />
        </Field>
        <Field id={`${idPrefix}-tiebreak-margin`} label={labels.tiebreakMarginLabel}>
          <Input
            id={`${idPrefix}-tiebreak-margin`}
            min={0}
            onChange={(event) =>
              onPatch({ tiebreakMargin: optionalPositiveNumber(event.target.value) })
            }
            step={1}
            type="number"
            value={segment.tiebreakMargin === undefined ? '' : String(segment.tiebreakMargin)}
          />
        </Field>
      </div>
      <div className="cl-win-condition-editor__segment-actions">
        <Button onClick={onRemove} type="button" variant="secondary">
          {labels.removeSegmentLabel}
        </Button>
      </div>
    </div>
  );
}

/**
 * Guided editor for `winCondition` `RuleScript` overrides.
 * Accepts all localized labels via props so this molecule stays free of `react-intl`.
 */
export function WinConditionEditor({
  id,
  value,
  onChange,
  formatSummary,
  labels,
}: WinConditionEditorProps): React.JSX.Element {
  const [matchTargetRaw, setMatchTargetRaw] = useState<string | null>(null);
  const hasValue = value !== undefined && value !== null;
  const parsed = hasValue ? parseWinConditionScript(value) : undefined;

  if (hasValue && parsed === undefined) {
    return (
      <Stack className="cl-win-condition-editor" gap="3" id={id}>
        <Alert tone="info">{labels.customScriptNotice}</Alert>
        <div>
          <Button
            onClick={() => onChange(serializeWinConditionDraft(defaultWinConditionDraft()))}
            type="button"
            variant="secondary"
          >
            {labels.replaceWithGuidedLabel}
          </Button>
        </div>
      </Stack>
    );
  }

  const draft = parsed ?? defaultWinConditionDraft();
  const effectiveScript = parsed !== undefined ? value : serializeWinConditionDraft(draft);
  const summaryText = formatSummary(effectiveScript);
  const mode = draft.match.target === undefined ? 'full-time' : 'target';

  const commit = (next: ParsedWinCondition): void => {
    onChange(serializeWinConditionDraft(next));
  };

  const patchMatch = (patch: Partial<MatchRuleSpec>): void => {
    commit({ ...draft, match: { ...draft.match, ...patch } });
  };

  return (
    <Stack className="cl-win-condition-editor" gap="3" id={id}>
      <div className="cl-win-condition-editor__summary" role="status">
        <Badge label={labels.summaryHeading} variant="section" />
        <p className="cl-win-condition-editor__summary-text">{summaryText}</p>
      </div>

      <div className="cl-win-condition-editor__section">
        <p className="cl-win-condition-editor__section-title">{labels.matchSectionHeading}</p>
        <div className="cl-win-condition-editor__grid">
          <Field id={`${id}-mode`} label={labels.modeLabel}>
            <Select
              id={`${id}-mode`}
              onValueChange={(nextMode) => {
                setMatchTargetRaw(null);
                if (nextMode === 'full-time') {
                  const { margin } = draft.match;
                  commit({
                    ...draft,
                    match: {
                      unit: draft.match.unit,
                      ...(margin === undefined ? {} : { margin }),
                    },
                  });
                } else {
                  patchMatch({ target: draft.match.target ?? 1 });
                }
              }}
              options={[
                { value: 'full-time', label: labels.modeFullTimeLabel },
                { value: 'target', label: labels.modeTargetLabel },
              ]}
              value={mode}
            />
          </Field>

          <Field id={`${id}-unit`} label={labels.unitLabel}>
            <Input
              id={`${id}-unit`}
              onChange={(event) => patchMatch({ unit: event.target.value })}
              value={draft.match.unit}
            />
          </Field>

          {mode === 'target' && (
            <Field id={`${id}-target`} label={labels.targetLabel}>
              <Input
                id={`${id}-target`}
                min={1}
                onBlur={() => setMatchTargetRaw(null)}
                onChange={(event) => {
                  const raw = event.target.value;
                  if (raw === '') {
                    setMatchTargetRaw('');
                    return;
                  }
                  const target = optionalPositiveNumber(raw);
                  if (target !== undefined) {
                    setMatchTargetRaw(null);
                    patchMatch({ target });
                  }
                }}
                step={1}
                type="number"
                value={matchTargetRaw ?? String(draft.match.target ?? 1)}
              />
            </Field>
          )}

          <Field id={`${id}-margin`} label={labels.marginLabel}>
            <Input
              id={`${id}-margin`}
              min={0}
              onChange={(event) => {
                const margin = optionalPositiveNumber(event.target.value);
                patchMatch({ margin });
              }}
              step={1}
              type="number"
              value={draft.match.margin === undefined ? '' : String(draft.match.margin)}
            />
          </Field>
        </div>
      </div>

      <div className="cl-win-condition-editor__section">
        <Inline align="center" justify="between" gap="2" wrap>
          <p className="cl-win-condition-editor__section-title">{labels.segmentsSectionHeading}</p>
          <Button
            onClick={() =>
              commit({
                ...draft,
                segments: [...draft.segments, { segment: 'set', target: 6 }],
              })
            }
            type="button"
            variant="secondary"
          >
            {labels.addSegmentLabel}
          </Button>
        </Inline>

        {draft.segments.length > 0 && (
          <Stack gap="2">
            {draft.segments.map((segment, index) => (
              <SegmentRuleCard
                idPrefix={`${id}-seg-${index}`}
                key={`${segment.segment}-${index}`}
                labels={labels}
                onPatch={(patch) =>
                  commit({
                    ...draft,
                    segments: updateSegmentAt(draft.segments, index, patch),
                  })
                }
                onRemove={() =>
                  commit({
                    ...draft,
                    segments: draft.segments.filter((_entry, i) => i !== index),
                  })
                }
                segment={segment}
              />
            ))}
          </Stack>
        )}
      </div>
    </Stack>
  );
}
