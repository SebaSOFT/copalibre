/**
 * One ruleset-override field's typed edit control, dispatched by
 * `chooseControlKind` — never a text input the operator fills with hand-typed JSON.
 *
 * Reports a field's *stored override value* via `onChange` — for a
 * `replaced` field that is the field's full value; for a `merged` field
 * (`union-list`/`append-list`/`shallow-object`) it is only the delta/patch
 * the compiler applies on top of the inherited value, never the resolved
 * value (`mergeWithStrategy`, `packages/domain`).
 *
 * Takes every string already formatted — i18n sits at organism and above
 * (`scripts/check-atomic-composition.mjs`'s own rule), so the caller resolves
 * these via `useIntl()`, not this molecule.
 */
import { useState } from 'react';
import type { FieldPolicy, TableLayoutDefinition } from '@copalibre/domain';
import { Badge } from '../atoms/badge.js';
import { Button } from '../atoms/button.js';
import { Checkbox } from '../atoms/checkbox.js';
import { Input } from '../atoms/input.js';
import { Select } from '../atoms/select.js';
import { StringListInput } from '../atoms/string-list-input.js';
import { Inline } from '../atoms/layout/inline.js';
import { Stack } from '../atoms/layout/stack.js';
import { Field } from './field.js';
import { TableLayoutsEditor, type TableLayoutsEditorLabels } from './table-layouts-editor.js';
import { WinConditionEditor, type WinConditionEditorLabels } from './win-condition-editor.js';
import { chooseControlKind } from '../../../lib/discipline-summary.js';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function subkeyControlValue(value: unknown): string {
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (value === undefined || value === null) return '';
  return String(value);
}

function humanizeCode(value: string): string {
  return value
    .split(/[-_.]+/)
    .filter(Boolean)
    .map((word) => `${word.slice(0, 1).toLocaleUpperCase()}${word.slice(1)}`)
    .join(' ');
}

function safePlainValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(safePlainValue).filter(Boolean).join(', ');
  if (isPlainObject(value)) {
    return Object.entries(value)
      .map(([key, item]) => {
        const formatted = safePlainValue(item);
        return formatted === '' ? humanizeCode(key) : `${humanizeCode(key)}: ${formatted}`;
      })
      .join(', ');
  }
  return '';
}

function defaultTiebreakerEntryLabel(
  entry: unknown,
  tiebreakerLabel: (code: string) => string,
): string {
  if (typeof entry === 'string') return tiebreakerLabel(entry);
  if (isPlainObject(entry)) {
    if (typeof entry.label === 'string' && entry.label.trim() !== '') return entry.label;
    if (isPlainObject(entry.label)) {
      const firstLabel = Object.values(entry.label).find(
        (value): value is string => typeof value === 'string' && value.trim() !== '',
      );
      if (firstLabel !== undefined) return firstLabel;
    }
    if (typeof entry.statisticCode === 'string' && entry.statisticCode.trim() !== '') {
      return tiebreakerLabel(entry.statisticCode);
    }
  }
  const formatted = safePlainValue(entry);
  return formatted === '' ? '—' : formatted;
}

function tiebreakerEntryKey(entry: unknown, index: number): string {
  if (typeof entry === 'string') return `${entry}-${index}`;
  if (isPlainObject(entry)) {
    if (typeof entry.statisticCode === 'string') return `${entry.statisticCode}-${index}`;
    if (typeof entry.label === 'string') return `${entry.label}-${index}`;
  }
  return `entry-${index}`;
}

export interface RulesetFieldControlProps {
  readonly id: string;
  readonly dotPath: string;
  /** The field's human-readable name — used as the composite controls' (add-to-list/patch-object) own accessible label, since the outer `Field`'s `htmlFor` cannot target a single element in a multi-control field. */
  readonly label: string;
  readonly policy: FieldPolicy | undefined;
  /** This field's currently stored override value, if the tournament has one. */
  readonly overrideValue: unknown;
  /** The discipline's own default value at this dot-path. */
  readonly disciplineDefaultValue: unknown;
  readonly availableFormats: readonly string[];
  readonly onChange: (value: unknown) => void;
  readonly addLabel: string;
  readonly removeLabel: string;
  readonly selectPlaceholder: string;
  readonly inheritedHeading: string;
  readonly unrecognizedText: string;
  readonly unknownTypeText: string;
  /** A stage format's name; absent, the code itself labels the option. */
  readonly formatLabel?: (format: string) => string;
  /** A tiebreaker code's name; absent, the code reads as capitalised words. */
  readonly tiebreakerLabel?: (code: string) => string;
  /** A tiebreaker entry's label (code or comparator object); absent, uses a safe plain-text fallback. */
  readonly tiebreakerEntryLabel?: (entry: unknown) => string;
  /** A series resolution class code's label; absent, the code reads as capitalised words. */
  readonly seriesResolutionLabel?: (code: string) => string;
  /** A series standings accounting code's label; absent, the code reads as capitalised words. */
  readonly seriesAccountingLabel?: (code: string) => string;
  /** Localized labels and summary formatter for the guided `winCondition` editor. */
  readonly winConditionConfig?: {
    readonly labels: WinConditionEditorLabels;
    readonly formatSummary: (script: unknown) => string;
  };
  /** Active locale and localized labels for the `tableLayouts` Option A editor. */
  readonly tableLayoutsConfig?: {
    readonly locale: string;
    readonly labels: TableLayoutsEditorLabels;
  };
}

function AddToListControl({
  dotPath,
  label,
  disciplineDefaultValue,
  overrideValue,
  addLabel,
  removeLabel,
  inheritedHeading,
  tiebreakerLabel,
  tiebreakerEntryLabel,
  onChange,
}: {
  readonly dotPath: string;
  readonly label: string;
  readonly disciplineDefaultValue: unknown;
  readonly overrideValue: unknown;
  readonly addLabel: string;
  readonly removeLabel: string;
  readonly inheritedHeading: string;
  readonly tiebreakerLabel: (code: string) => string;
  readonly tiebreakerEntryLabel?: (entry: unknown) => string;
  readonly onChange: (value: unknown) => void;
}): React.JSX.Element {
  const [tiebreakerDraft, setTiebreakerDraft] = useState('');
  const inherited: readonly unknown[] = Array.isArray(disciplineDefaultValue)
    ? disciplineDefaultValue
    : [];
  const added: readonly unknown[] = Array.isArray(overrideValue) ? overrideValue : [];

  if (dotPath === 'tiebreakers') {
    const ordered: readonly unknown[] = [...inherited, ...added];
    const resolveEntryLabel =
      tiebreakerEntryLabel ??
      ((entry: unknown) => defaultTiebreakerEntryLabel(entry, tiebreakerLabel));
    return (
      <Stack gap="2">
        {ordered.length > 0 && (
          <ol aria-label={`${label} order`} className="cl-tiebreaker-editor__list">
            {ordered.map((entry, index) => (
              <li key={tiebreakerEntryKey(entry, index)}>
                <Inline align="center" gap="2" wrap>
                  <Badge label={`${index + 1}. ${resolveEntryLabel(entry)}`} variant="section" />
                  {index >= inherited.length && (
                    <Button
                      onClick={() =>
                        onChange(
                          added.filter(
                            (_item, addedIndex) => addedIndex !== index - inherited.length,
                          ),
                        )
                      }
                      type="button"
                      variant="secondary"
                    >
                      {removeLabel}
                    </Button>
                  )}
                </Inline>
              </li>
            ))}
          </ol>
        )}
        <Inline className="cl-list-editor__add-row" gap="2" wrap>
          <Input
            aria-label={label}
            onChange={(event) => setTiebreakerDraft(event.target.value)}
            value={tiebreakerDraft}
          />
          <Button
            disabled={tiebreakerDraft.trim() === ''}
            onClick={() => {
              const value = tiebreakerDraft.trim();
              if (value === '') return;
              onChange([...added, value]);
              setTiebreakerDraft('');
            }}
            type="button"
            variant="secondary"
          >
            {addLabel}
          </Button>
        </Inline>
      </Stack>
    );
  }

  return (
    <Stack gap="2">
      {inherited.length > 0 && (
        <p>
          {inheritedHeading} {inherited.map((item) => safePlainValue(item)).join(', ')}
        </p>
      )}
      <StringListInput
        addLabel={addLabel}
        aria-label={label}
        items={added.map((item) => safePlainValue(item))}
        onAdd={(item) => onChange([...added, item])}
        onRemove={(index) => onChange(added.filter((_entry, i) => i !== index))}
        removeLabel={removeLabel}
      />
    </Stack>
  );
}

function PatchObjectControl({
  id,
  disciplineDefaultValue,
  overrideValue,
  onChange,
}: {
  readonly id: string;
  readonly disciplineDefaultValue: unknown;
  readonly overrideValue: unknown;
  readonly onChange: (value: unknown) => void;
}): React.JSX.Element {
  const [touchedSubkeys, setTouchedSubkeys] = useState<ReadonlySet<string>>(
    () => new Set(isPlainObject(overrideValue) ? Object.keys(overrideValue) : []),
  );
  const [subkeyValues, setSubkeyValues] = useState<Record<string, unknown>>(() => ({
    ...(isPlainObject(disciplineDefaultValue) ? disciplineDefaultValue : {}),
    ...(isPlainObject(overrideValue) ? overrideValue : {}),
  }));
  const inherited = isPlainObject(disciplineDefaultValue) ? disciplineDefaultValue : {};

  return (
    <Stack gap="2">
      {Object.keys(inherited).map((subkey) => {
        const subkeyId = `${id}-${subkey}`;
        const inheritedValue = inherited[subkey];
        const currentValue = subkeyValues[subkey] ?? inheritedValue;
        const commit = (nextValue: unknown): void => {
          const nextValues = { ...subkeyValues, [subkey]: nextValue };
          const nextTouched = new Set(touchedSubkeys);
          nextTouched.add(subkey);
          setSubkeyValues(nextValues);
          setTouchedSubkeys(nextTouched);
          const patch: Record<string, unknown> = {};
          for (const key of nextTouched) patch[key] = nextValues[key];
          onChange(patch);
        };
        if (typeof inheritedValue === 'boolean') {
          return (
            <Field id={subkeyId} key={subkey} label={subkey}>
              <Checkbox checked={Boolean(currentValue)} id={subkeyId} onCheckedChange={commit} />
            </Field>
          );
        }
        if (typeof inheritedValue === 'number') {
          return (
            <Field id={subkeyId} key={subkey} label={subkey}>
              <Input
                id={subkeyId}
                onChange={(event) =>
                  commit(event.target.value === '' ? undefined : Number(event.target.value))
                }
                type="number"
                value={subkeyControlValue(currentValue)}
              />
            </Field>
          );
        }
        return (
          <Field id={subkeyId} key={subkey} label={subkey}>
            <Input
              id={subkeyId}
              onChange={(event) => commit(event.target.value)}
              value={subkeyControlValue(currentValue)}
            />
          </Field>
        );
      })}
    </Stack>
  );
}

export function RulesetFieldControl({
  id,
  dotPath,
  label,
  policy,
  overrideValue,
  disciplineDefaultValue,
  availableFormats,
  onChange,
  addLabel,
  removeLabel,
  selectPlaceholder,
  inheritedHeading,
  unrecognizedText,
  unknownTypeText,
  formatLabel = (format) => format,
  tiebreakerLabel = humanizeCode,
  tiebreakerEntryLabel,
  seriesResolutionLabel = humanizeCode,
  seriesAccountingLabel = humanizeCode,
  winConditionConfig,
  tableLayoutsConfig,
}: RulesetFieldControlProps): React.JSX.Element {
  const observedValue = overrideValue !== undefined ? overrideValue : disciplineDefaultValue;
  const kind = chooseControlKind(policy, observedValue, dotPath);

  if (kind === undefined) return <></>;

  switch (kind) {
    case 'checkbox':
      return (
        <Checkbox
          checked={Boolean(observedValue)}
          id={id}
          onCheckedChange={(checked) => onChange(checked)}
        />
      );
    case 'number':
      return (
        <Input
          id={id}
          onChange={(event) =>
            onChange(event.target.value === '' ? undefined : Number(event.target.value))
          }
          type="number"
          value={observedValue === undefined ? '' : String(observedValue)}
        />
      );
    case 'format-select':
      return (
        <Select
          id={id}
          onValueChange={onChange}
          options={availableFormats.map((format) => ({
            value: format,
            label: formatLabel(format),
          }))}
          placeholder={selectPlaceholder}
          value={typeof observedValue === 'string' ? observedValue : ''}
        />
      );
    case 'series-span':
      return (
        <Input
          id={id}
          min={2}
          onChange={(event) =>
            onChange(event.target.value === '' ? undefined : Number(event.target.value))
          }
          step={1}
          type="number"
          value={observedValue === undefined ? '' : String(observedValue)}
        />
      );
    case 'series-resolution-class':
      return (
        <Select
          id={id}
          onValueChange={onChange}
          options={['best-of', 'aggregate', 'points-per-leg'].map((code) => ({
            value: code,
            label: seriesResolutionLabel(code),
          }))}
          placeholder={selectPlaceholder}
          value={typeof observedValue === 'string' ? observedValue : ''}
        />
      );
    case 'series-standings-accounting':
      return (
        <Select
          id={id}
          onValueChange={onChange}
          options={['series', 'match'].map((code) => ({
            value: code,
            label: seriesAccountingLabel(code),
          }))}
          placeholder={selectPlaceholder}
          value={typeof observedValue === 'string' ? observedValue : ''}
        />
      );
    case 'win-condition':
      return winConditionConfig === undefined ? (
        <Stack gap="1">
          <p>{unknownTypeText}</p>
        </Stack>
      ) : (
        <WinConditionEditor
          formatSummary={winConditionConfig.formatSummary}
          id={id}
          labels={winConditionConfig.labels}
          onChange={onChange}
          value={observedValue}
        />
      );
    case 'table-layouts':
      return tableLayoutsConfig === undefined ? (
        <Stack gap="1">
          <p>{unknownTypeText}</p>
        </Stack>
      ) : (
        <TableLayoutsEditor
          disciplineDefaultLayouts={
            Array.isArray(disciplineDefaultValue)
              ? (disciplineDefaultValue as readonly TableLayoutDefinition[])
              : []
          }
          id={id}
          labels={tableLayoutsConfig.labels}
          locale={tableLayoutsConfig.locale}
          onChange={onChange}
          overrideLayouts={
            Array.isArray(overrideValue)
              ? (overrideValue as readonly TableLayoutDefinition[])
              : undefined
          }
        />
      );
    case 'text':
      return (
        <Input
          id={id}
          onChange={(event) => onChange(event.target.value)}
          value={typeof observedValue === 'string' ? observedValue : ''}
        />
      );
    case 'add-to-list':
      return (
        <AddToListControl
          addLabel={addLabel}
          disciplineDefaultValue={disciplineDefaultValue}
          dotPath={dotPath}
          inheritedHeading={inheritedHeading}
          label={label}
          onChange={onChange}
          overrideValue={overrideValue}
          removeLabel={removeLabel}
          tiebreakerEntryLabel={tiebreakerEntryLabel}
          tiebreakerLabel={tiebreakerLabel}
        />
      );
    case 'patch-object':
      return (
        <PatchObjectControl
          disciplineDefaultValue={disciplineDefaultValue}
          id={id}
          onChange={onChange}
          overrideValue={overrideValue}
        />
      );
    case 'raw-json':
    default:
      return (
        <Stack gap="1">
          <p>{policy === undefined ? unrecognizedText : unknownTypeText}</p>
        </Stack>
      );
  }
}
