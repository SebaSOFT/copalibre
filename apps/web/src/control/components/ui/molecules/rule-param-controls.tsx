import {
  elementOptionsKey,
  parameterValueKey,
  type HookVocabularyEntry,
  type RegistryParameterDefinition,
} from '../../../lib/rule-canvas.js';
import { Checkbox } from '../atoms/checkbox.js';
import { Input } from '../atoms/input.js';
import { Select } from '../atoms/select.js';
import { Textarea } from '../atoms/textarea.js';
import { Field } from './field.js';

export interface RuleParamControlsProps {
  readonly idPrefix: string;
  readonly kind: 'condition' | 'action';
  readonly entry: HookVocabularyEntry;
  readonly values: Readonly<Record<string, string>>;
  readonly options: Readonly<Record<string, string>>;
  readonly onValueChange: (key: string, value: string) => void;
  readonly onOptionsChange: (key: string, value: string) => void;
  readonly selectPlaceholder: string;
  readonly optionsLabel: string;
  readonly expressionPlaceholder?: string;
  readonly formatParamLabel?: (parameter: RegistryParameterDefinition) => string;
  readonly disabled?: boolean;
  readonly invalid?: boolean;
}

function renderParameterControl({
  id,
  label,
  parameter,
  value,
  selectPlaceholder,
  expressionPlaceholder,
  disabled,
  invalid,
  onChange,
}: {
  readonly id: string;
  readonly label: string;
  readonly parameter: RegistryParameterDefinition;
  readonly value: string;
  readonly selectPlaceholder: string;
  readonly expressionPlaceholder?: string;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly onChange: (nextValue: string) => void;
}): React.JSX.Element {
  const choices = parameter.valueSchema['enum'];
  const missingRequired = invalid && parameter.required && value.trim() === '';
  if (Array.isArray(choices)) {
    return (
      <Select
        aria-label={label}
        disabled={disabled}
        id={id}
        invalid={missingRequired}
        onValueChange={onChange}
        options={choices.map((choice) => ({
          value: String(choice),
          label: String(choice),
        }))}
        placeholder={selectPlaceholder}
        required={parameter.required}
        value={value}
      />
    );
  }
  if (parameter.valueSchema['type'] === 'boolean') {
    return (
      <Checkbox
        aria-label={label}
        checked={value === 'true'}
        disabled={disabled}
        id={id}
        onCheckedChange={(checked) => onChange(checked ? 'true' : 'false')}
      />
    );
  }
  const inputType =
    parameter.valueSchema['type'] === 'number' || parameter.valueSchema['type'] === 'integer'
      ? 'number'
      : 'text';
  return (
    <Input
      aria-label={label}
      disabled={disabled}
      id={id}
      invalid={missingRequired}
      onChange={(event) => onChange(event.target.value)}
      placeholder={parameter.allowExpression ? expressionPlaceholder : undefined}
      required={parameter.required}
      type={inputType}
      value={value}
    />
  );
}

/**
 * Inline typed parameter controls for one condition or action vocabulary entry.
 *
 * Accepts every localized label via props so this molecule carries zero `react-intl` calls.
 */
export function RuleParamControls({
  idPrefix,
  kind,
  entry,
  values,
  options,
  onValueChange,
  onOptionsChange,
  selectPlaceholder,
  optionsLabel,
  expressionPlaceholder,
  formatParamLabel,
  disabled = false,
  invalid = false,
}: RuleParamControlsProps): React.JSX.Element | null {
  const parameters = entry.authoring?.parameters ?? [];
  const hasOptionsSchema = entry.authoring?.optionsSchema !== undefined;
  if (parameters.length === 0 && !hasOptionsSchema) return null;

  const optionsKey = elementOptionsKey(kind, entry.type);
  const optionsId = `${idPrefix}-options`;

  return (
    <div className="cl-rule-params">
      {parameters.map((parameter) => {
        const key = parameterValueKey(kind, entry.type, parameter.name);
        const id = `${idPrefix}-${parameter.name}`;
        const label = formatParamLabel?.(parameter) ?? (parameter.description || parameter.name);
        return (
          <div className="cl-rule-param" key={key}>
            <Field id={id} label={label} required={!disabled && parameter.required}>
              {renderParameterControl({
                id,
                label,
                parameter,
                value: values[key] ?? '',
                selectPlaceholder,
                expressionPlaceholder,
                disabled,
                invalid,
                onChange: (nextValue) => onValueChange(key, nextValue),
              })}
            </Field>
          </div>
        );
      })}
      {hasOptionsSchema && (
        <div className="cl-rule-param cl-rule-param--options">
          <Field id={optionsId} label={optionsLabel}>
            <Textarea
              aria-label={optionsLabel}
              disabled={disabled}
              id={optionsId}
              invalid={invalid}
              onChange={(event) => onOptionsChange(optionsKey, event.target.value)}
              rows={2}
              value={options[optionsKey] ?? '{}'}
            />
          </Field>
        </div>
      )}
    </div>
  );
}
