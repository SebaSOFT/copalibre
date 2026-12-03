import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useIntl } from 'react-intl';
import { messages } from '../../../i18n/messages.en.js';
import { parameterValueKey, type HookVocabularyEntry } from '../../../lib/rule-canvas.js';
import { formatVocabularyParamLabel } from '../../../lib/rule-vocabulary-labels.js';
import { StoryMatrix } from '../story-matrix.js';
import { storyText } from '../story-text.js';
import { RuleParamControls } from './rule-param-controls.js';

const EXPRESSION_PLACEHOLDER = '{{ event.payload.value }}';

const MIXED_ENTRY: HookVocabularyEntry = {
  kind: 'condition',
  type: 'compare_two_numbers',
  description: 'Numeric & enum condition',
  authoring: {
    parameters: [
      {
        name: 'threshold',
        description: 'Threshold',
        required: true,
        parameterTypes: ['simple_number'],
        allowExpression: true,
        valueSchema: { type: 'number', minimum: 0 },
      },
      {
        name: 'operator',
        description: 'Comparator',
        required: true,
        parameterTypes: ['comparator'],
        allowExpression: false,
        valueSchema: { enum: ['==', '>', '>=', '<', '<='] },
      },
      {
        name: 'notifyCoach',
        description: 'Notify coach',
        required: false,
        parameterTypes: ['simple_boolean'],
        allowExpression: false,
        valueSchema: { type: 'boolean' },
      },
    ],
    optionsSchema: { type: 'object' },
  },
};

const meta = {
  title: 'Admin/Molecules/RuleParamControls',
  component: RuleParamControls,
  args: {
    idPrefix: 'story-param',
    kind: 'condition',
    entry: MIXED_ENTRY,
    values: {
      [parameterValueKey('condition', 'compare_two_numbers', 'threshold')]: '3',
      [parameterValueKey('condition', 'compare_two_numbers', 'operator')]: '>=',
      [parameterValueKey('condition', 'compare_two_numbers', 'notifyCoach')]: 'true',
    },
    options: {},
    onValueChange: () => undefined,
    onOptionsChange: () => undefined,
    selectPlaceholder: '',
    optionsLabel: '',
  },
} satisfies Meta<typeof RuleParamControls>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function Render(args) {
    const intl = useIntl();
    const [values, setValues] = useState(args.values);
    const [options, setOptions] = useState(args.options);
    return (
      <RuleParamControls
        {...args}
        expressionPlaceholder={EXPRESSION_PLACEHOLDER}
        formatParamLabel={(parameter) => formatVocabularyParamLabel(intl, args.entry, parameter)}
        onOptionsChange={(key, value) => setOptions((prev) => ({ ...prev, [key]: value }))}
        onValueChange={(key, value) => setValues((prev) => ({ ...prev, [key]: value }))}
        options={options}
        optionsLabel={intl.formatMessage(messages.wizardRuleOptions)}
        selectPlaceholder={intl.formatMessage(storyText.discipline)}
        values={values}
      />
    );
  },
};

export const Matrix: Story = {
  render: function Render() {
    const intl = useIntl();
    const selectPlaceholder = intl.formatMessage(messages.selectPlaceholder);
    const optionsLabel = intl.formatMessage(messages.wizardRuleOptions);
    const noop = () => undefined;
    return (
      <StoryMatrix
        minColumn="280px"
        cells={[
          {
            label: 'default',
            children: (
              <RuleParamControls
                entry={MIXED_ENTRY}
                expressionPlaceholder={EXPRESSION_PLACEHOLDER}
                idPrefix="m-default"
                kind="condition"
                onOptionsChange={noop}
                onValueChange={noop}
                options={{}}
                optionsLabel={optionsLabel}
                selectPlaceholder={selectPlaceholder}
                values={{
                  [parameterValueKey('condition', 'compare_two_numbers', 'threshold')]: '5',
                  [parameterValueKey('condition', 'compare_two_numbers', 'operator')]: '>',
                }}
              />
            ),
          },
          {
            label: 'invalid',
            children: (
              <RuleParamControls
                entry={MIXED_ENTRY}
                expressionPlaceholder={EXPRESSION_PLACEHOLDER}
                idPrefix="m-invalid"
                invalid
                kind="condition"
                onOptionsChange={noop}
                onValueChange={noop}
                options={{}}
                optionsLabel={optionsLabel}
                selectPlaceholder={selectPlaceholder}
                values={{}}
              />
            ),
          },
          {
            label: 'disabled',
            children: (
              <RuleParamControls
                disabled
                entry={MIXED_ENTRY}
                idPrefix="m-disabled"
                kind="condition"
                onOptionsChange={noop}
                onValueChange={noop}
                options={{}}
                optionsLabel={optionsLabel}
                selectPlaceholder={selectPlaceholder}
                values={{
                  [parameterValueKey('condition', 'compare_two_numbers', 'threshold')]: '2',
                  [parameterValueKey('condition', 'compare_two_numbers', 'operator')]: '==',
                }}
              />
            ),
          },
        ]}
      />
    );
  },
};
