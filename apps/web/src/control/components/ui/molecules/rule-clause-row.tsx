import type {
  HookVocabularyEntry,
  RegistryParameterDefinition,
  RuleClauseDraft,
} from '../../../lib/rule-canvas.js';
import { Alert } from '../atoms/alert.js';
import { Badge } from '../atoms/badge.js';
import { Button } from '../atoms/button.js';
import { Icon } from '../atoms/icon.js';
import { Select } from '../atoms/select.js';
import { Field } from './field.js';
import { RuleParamControls } from './rule-param-controls.js';

export interface RuleClauseRowProps {
  readonly idPrefix: string;
  readonly kind: 'condition' | 'action';
  readonly clause: RuleClauseDraft;
  readonly entries: readonly HookVocabularyEntry[];
  readonly connectorLabel?: string;
  readonly selectLabel: string;
  readonly selectPlaceholder: string;
  readonly optionsLabel: string;
  readonly expressionPlaceholder?: string;
  readonly removeLabel: string;
  readonly moveUpLabel?: string;
  readonly moveDownLabel?: string;
  readonly canMoveUp?: boolean;
  readonly canMoveDown?: boolean;
  readonly errorMessage?: string;
  readonly readOnly?: boolean;
  readonly formatEntryLabel?: (entry: HookVocabularyEntry) => string;
  readonly formatEntryHint?: (entry: HookVocabularyEntry) => string | undefined;
  readonly formatParamLabel?: (
    entry: HookVocabularyEntry,
    parameter: RegistryParameterDefinition,
  ) => string;
  readonly onTypeChange: (type: string) => void;
  readonly onValueChange: (key: string, value: string) => void;
  readonly onOptionsChange: (key: string, value: string) => void;
  readonly onMoveUp?: () => void;
  readonly onMoveDown?: () => void;
  readonly onRemove: () => void;
}

/**
 * Single inline clause strip for a `WHEN` condition or `THEN` action step.
 *
 * Accepts every localized label via props so this molecule remains free of `react-intl`.
 */
export function RuleClauseRow({
  idPrefix,
  kind,
  clause,
  entries,
  connectorLabel,
  selectLabel,
  selectPlaceholder,
  optionsLabel,
  expressionPlaceholder,
  removeLabel,
  moveUpLabel,
  moveDownLabel,
  canMoveUp = false,
  canMoveDown = false,
  errorMessage,
  readOnly = false,
  formatEntryLabel,
  formatEntryHint,
  formatParamLabel,
  onTypeChange,
  onValueChange,
  onOptionsChange,
  onMoveUp,
  onMoveDown,
  onRemove,
}: RuleClauseRowProps): React.JSX.Element {
  const resolvedEntry = entries.find((entry) => entry.type === clause.type);
  const labelFor = (entry: HookVocabularyEntry): string =>
    formatEntryLabel?.(entry) ?? (entry.description || entry.type);
  const hintText = resolvedEntry !== undefined ? formatEntryHint?.(resolvedEntry) : undefined;
  const selectOptions = [
    ...(clause.type !== '' && resolvedEntry === undefined
      ? [{ value: clause.type, label: clause.type }]
      : []),
    ...entries.map((entry) => ({
      value: entry.type,
      label: labelFor(entry),
    })),
  ];

  return (
    <div className={`cl-rule-clause${errorMessage ? ' cl-rule-clause--error' : ''}`}>
      <div className="cl-rule-clause__row">
        {connectorLabel !== undefined && (
          <div className="cl-rule-clause__connector">
            <Badge
              className="cl-rule-connector"
              label={connectorLabel}
              variant={kind === 'condition' ? 'eyebrow' : 'section'}
            />
          </div>
        )}
        <div className="cl-rule-clause__main">
          <div className="cl-rule-clause__select">
            <Field id={`${idPrefix}-type`} label={selectLabel}>
              {readOnly ? (
                <span className="cl-rule-clause__readonly" id={`${idPrefix}-type`}>
                  {resolvedEntry !== undefined
                    ? labelFor(resolvedEntry)
                    : clause.type || selectPlaceholder}
                </span>
              ) : (
                <Select
                  aria-label={selectLabel}
                  id={`${idPrefix}-type`}
                  invalid={errorMessage !== undefined}
                  onValueChange={onTypeChange}
                  options={selectOptions}
                  placeholder={selectPlaceholder}
                  value={clause.type}
                />
              )}
            </Field>
          </div>
          {resolvedEntry !== undefined && (
            <RuleParamControls
              disabled={readOnly}
              entry={resolvedEntry}
              expressionPlaceholder={expressionPlaceholder}
              formatParamLabel={
                formatParamLabel ? (param) => formatParamLabel(resolvedEntry, param) : undefined
              }
              idPrefix={idPrefix}
              invalid={errorMessage !== undefined}
              kind={kind}
              onOptionsChange={onOptionsChange}
              onValueChange={onValueChange}
              options={clause.options}
              optionsLabel={optionsLabel}
              selectPlaceholder={selectPlaceholder}
              values={clause.values}
            />
          )}
        </div>
        {!readOnly && (
          <div className="cl-rule-clause__controls">
            {kind === 'action' && onMoveUp !== undefined && moveUpLabel !== undefined && (
              <Button
                aria-label={moveUpLabel}
                className="cl-rule-clause__icon-btn"
                disabled={!canMoveUp}
                onClick={onMoveUp}
                type="button"
                variant="secondary"
              >
                <span aria-hidden="true">↑</span>
              </Button>
            )}
            {kind === 'action' && onMoveDown !== undefined && moveDownLabel !== undefined && (
              <Button
                aria-label={moveDownLabel}
                className="cl-rule-clause__icon-btn"
                disabled={!canMoveDown}
                onClick={onMoveDown}
                type="button"
                variant="secondary"
              >
                <span aria-hidden="true">↓</span>
              </Button>
            )}
            <Button
              aria-label={removeLabel}
              className="cl-rule-clause__icon-btn"
              onClick={onRemove}
              type="button"
              variant="secondary"
            >
              <Icon name="close" size={16} />
            </Button>
          </div>
        )}
      </div>
      {hintText !== undefined && <p className="cl-rule-clause__hint">{hintText}</p>}
      {errorMessage !== undefined && (
        <Alert className="cl-rule-clause__error" tone="destructive">
          {errorMessage}
        </Alert>
      )}
    </div>
  );
}
