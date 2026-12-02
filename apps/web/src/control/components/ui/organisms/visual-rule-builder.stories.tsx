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
      type: 'event_is',
      description: 'Event code matches',
      phraseTemplate: 'event is {{code}}',
      authoring: {
        parameters: [
          {
            name: 'code',
            description: 'Event code',
            required: true,
            parameterTypes: ['simple_select'],
            allowExpression: false,
            valueSchema: { enum: ['goal', 'yellow_card', 'red_card'] },
          },
        ],
      },
    },
    {
      kind: 'condition',
      type: 'minute_after',
      description: 'Match minute reached',
      phraseTemplate: 'minute >= {{minute}}',
      authoring: {
        parameters: [
          {
            name: 'minute',
            description: 'Minute',
            required: true,
            parameterTypes: ['simple_number'],
            allowExpression: false,
            valueSchema: { type: 'number', minimum: 0 },
          },
        ],
      },
    },
    {
      kind: 'action',
      type: 'notify',
      description: 'Send notification',
      phraseTemplate: 'Notify: {{title}}',
      authoring: {
        parameters: [
          {
            name: 'title',
            description: 'Title',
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
        values: { [parameterValueKey('action', 'notify', 'title')]: 'Match update' },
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
        type: 'event_is',
        values: { [parameterValueKey('condition', 'event_is', 'code')]: 'red_card' },
        options: {},
      },
      {
        type: 'minute_after',
        values: { [parameterValueKey('condition', 'minute_after', 'minute')]: '75' },
        options: {},
      },
    ],
    actions: [
      {
        type: 'notify',
        values: { [parameterValueKey('action', 'notify', 'title')]: 'Late expulsion' },
        options: {},
      },
      {
        type: 'audit',
        values: {},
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
