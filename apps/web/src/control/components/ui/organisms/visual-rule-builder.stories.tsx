import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { FormattedMessage, useIntl } from 'react-intl';
import { messages } from '../../../i18n/messages.en.js';
import {
  parameterValueKey,
  type HookScriptVocabulary,
  type RuleCardDraft,
} from '../../../lib/rule-canvas.js';
import { RuleCanvasEditor, VisualRuleBuilder } from './visual-rule-builder.js';

const STORY_VOCABULARY: HookScriptVocabulary = {
  hooks: ['event.recorded'],
  entries: [
    {
      kind: 'condition',
      type: 'compare_two_numbers',
      description: 'Compares two numbers',
      phraseTemplate: '{{op1}} {{comp}} {{op2}}',
      authoring: {
        parameters: [
          {
            name: 'op1',
            description: 'Left operand',
            required: true,
            parameterTypes: ['simple_number'],
            allowExpression: true,
            valueSchema: { type: 'number' },
          },
          {
            name: 'comp',
            description: 'Comparison operator',
            required: true,
            parameterTypes: ['comparator'],
            allowExpression: false,
            valueSchema: { enum: ['=', '!=', '<', '<=', '>', '>='] },
          },
          {
            name: 'op2',
            description: 'Right operand',
            required: true,
            parameterTypes: ['simple_number'],
            allowExpression: true,
            valueSchema: { type: 'number' },
          },
        ],
      },
    },
    {
      kind: 'condition',
      type: 'value_in_set',
      description: 'Tests membership of the list declared in options.values',
      phraseTemplate: '{{value}} is in the declared list',
      authoring: {
        parameters: [
          {
            name: 'value',
            description: 'Value to find',
            required: true,
            parameterTypes: ['simple_string'],
            allowExpression: true,
            valueSchema: {},
          },
        ],
        optionsSchema: {
          type: 'object',
          required: ['values'],
          properties: { values: { type: 'array' } },
          additionalProperties: false,
        },
      },
    },
    {
      kind: 'condition',
      type: 'value_exists',
      description: 'Tests whether options.path was recorded at all',
      phraseTemplate: '{{path}} was recorded',
      authoring: {
        parameters: [],
        optionsSchema: {
          type: 'object',
          required: ['path'],
          properties: { path: { type: 'string', minLength: 1 } },
          additionalProperties: false,
        },
      },
    },
    {
      kind: 'action',
      type: 'notify',
      description: 'Declares a notification',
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
    {
      kind: 'action',
      type: 'startTimer',
      description: 'Declares a timer starting at the causing event',
      phraseTemplate: 'Start timer {{timerId}} for {{durationSeconds}}s',
      authoring: {
        parameters: [
          {
            name: 'timerId',
            description: 'Stable timer identifier',
            required: true,
            parameterTypes: ['simple_string'],
            allowExpression: false,
            valueSchema: { type: 'string', minLength: 1 },
          },
          {
            name: 'durationSeconds',
            description: 'Timer duration in seconds',
            required: true,
            parameterTypes: ['simple_number'],
            allowExpression: true,
            valueSchema: { type: 'number', exclusiveMinimum: 0 },
          },
        ],
      },
    },
    {
      kind: 'action',
      type: 'audit',
      description: 'Record audit note',
      phraseTemplate: 'Log audit entry',
    },
  ],
};

const SINGLE_RULE: readonly RuleCardDraft[] = [
  {
    hook: 'event.recorded',
    conditions: [],
    actions: [
      {
        type: 'notify',
        values: {
          [parameterValueKey('action', 'notify', 'title')]: 'Match update',
          [parameterValueKey('action', 'notify', 'message')]: 'Second half started',
        },
        options: {},
      },
    ],
  },
];

const MULTI_CLAUSE_RULES: readonly RuleCardDraft[] = [
  {
    hook: 'event.recorded',
    conditions: [
      {
        type: 'value_in_set',
        values: { [parameterValueKey('condition', 'value_in_set', 'value')]: '{{ event.code }}' },
        options: {},
      },
      {
        type: 'compare_two_numbers',
        values: {
          [parameterValueKey('condition', 'compare_two_numbers', 'op1')]: '{{ event.minute }}',
          [parameterValueKey('condition', 'compare_two_numbers', 'comp')]: '>=',
          [parameterValueKey('condition', 'compare_two_numbers', 'op2')]: '75',
        },
        options: {},
      },
    ],
    actions: [
      {
        type: 'notify',
        values: {
          [parameterValueKey('action', 'notify', 'title')]: 'Late expulsion',
          [parameterValueKey('action', 'notify', 'message')]: 'Red card after minute 75',
        },
        options: {},
      },
      {
        type: 'startTimer',
        values: {
          [parameterValueKey('action', 'startTimer', 'timerId')]: 'penalty-cooldown',
          [parameterValueKey('action', 'startTimer', 'durationSeconds')]: '120',
        },
        options: {},
      },
    ],
  },
];

const meta = {
  title: 'Admin/Organisms/VisualRuleBuilder',
  component: RuleCanvasEditor,
  args: {
    vocabulary: STORY_VOCABULARY,
    rules: SINGLE_RULE,
    onChange: () => undefined,
  },
} satisfies Meta<typeof RuleCanvasEditor>;
export default meta;
type Story = StoryObj<typeof meta>;

function ControlledCanvas(args: React.ComponentProps<typeof RuleCanvasEditor>) {
  const [rules, setRules] = useState(args.rules);
  return <RuleCanvasEditor {...args} onChange={setRules} rules={rules} />;
}

export const Empty: Story = {
  args: { rules: [] },
  render: (args) => <ControlledCanvas {...args} />,
};

export const SingleRule: Story = {
  args: { rules: SINGLE_RULE },
  render: (args) => <ControlledCanvas {...args} />,
};

export const MultiClauseAndPipeline: Story = {
  args: { rules: MULTI_CLAUSE_RULES },
  render: (args) => <ControlledCanvas {...args} />,
};

export const ValidationError: Story = {
  args: {
    rules: [
      {
        hook: 'event.recorded',
        conditions: MULTI_CLAUSE_RULES[0]?.conditions ?? [],
        actions: [
          { type: 'stale-action', values: {}, options: {} },
          { type: 'audit', values: {}, options: {} },
        ],
      },
    ],
  },
  render: function Render(args) {
    const intl = useIntl();
    return (
      <RuleCanvasEditor
        {...args}
        errors={[
          {
            ruleIndex: 0,
            lane: 'action',
            clauseIndex: 0,
            message: intl.formatMessage(messages.ruleCanvasUnregisteredAction, {
              type: 'stale-action',
            }),
          },
        ]}
      />
    );
  },
};

export const ReadOnly: Story = {
  args: { rules: MULTI_CLAUSE_RULES, readOnly: true },
};

export const Playground: Story = {
  args: { rules: MULTI_CLAUSE_RULES },
  render: (args) => <ControlledCanvas {...args} />,
};

export const LegacyShell: Story = {
  render: function Render() {
    const intl = useIntl();
    return (
      <VisualRuleBuilder
        given={<FormattedMessage {...messages.wizardRuleGivenEvent} />}
        givenLabel={intl.formatMessage(messages.wizardRuleGiven)}
        then={<FormattedMessage {...messages.wizardRuleChooseAction} />}
        thenLabel={intl.formatMessage(messages.wizardRuleThen)}
        when={<FormattedMessage {...messages.wizardRuleConditionAlways} />}
        whenLabel={intl.formatMessage(messages.wizardRuleWhen)}
      />
    );
  },
};
