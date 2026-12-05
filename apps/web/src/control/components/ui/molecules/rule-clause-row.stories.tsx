import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useIntl } from 'react-intl';
import { messages } from '../../../i18n/messages.en.js';
import {
  parameterValueKey,
  type HookVocabularyEntry,
  type RuleClauseDraft,
} from '../../../lib/rule-canvas.js';
import {
  formatVocabularyHint,
  formatVocabularyLabel,
  formatVocabularyParamLabel,
} from '../../../lib/rule-vocabulary-labels.js';
import { StoryMatrix } from '../story-matrix.js';
import { RuleClauseRow } from './rule-clause-row.js';

const EXPRESSION_PLACEHOLDER = '{{ event.payload.value }}';

const CONDITION_ENTRIES: readonly HookVocabularyEntry[] = [
  {
    kind: 'condition',
    type: 'threshold',
    description: 'Event count reaches threshold',
    authoring: {
      parameters: [
        {
          name: 'count',
          description: 'Count',
          required: true,
          parameterTypes: ['simple_number'],
          allowExpression: false,
          valueSchema: { type: 'number', minimum: 1 },
        },
      ],
    },
  },
];

const ACTION_ENTRIES: readonly HookVocabularyEntry[] = [
  {
    kind: 'action',
    type: 'notify',
    description: 'Send notification',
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
];

const meta = {
  title: 'Admin/Molecules/RuleClauseRow',
  component: RuleClauseRow,
  args: {
    idPrefix: 'story-clause',
    kind: 'action',
    clause: {
      type: 'notify',
      values: { [parameterValueKey('action', 'notify', 'title')]: 'Match alert' },
      options: {},
    },
    entries: ACTION_ENTRIES,
    connectorLabel: '1',
    selectLabel: '',
    selectPlaceholder: '',
    optionsLabel: '',
    removeLabel: '',
    onTypeChange: () => undefined,
    onValueChange: () => undefined,
    onOptionsChange: () => undefined,
    onRemove: () => undefined,
  },
} satisfies Meta<typeof RuleClauseRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function Render(args) {
    const intl = useIntl();
    const [clause, setClause] = useState<RuleClauseDraft>(args.clause);
    return (
      <RuleClauseRow
        {...args}
        canMoveDown
        canMoveUp={false}
        clause={clause}
        expressionPlaceholder={EXPRESSION_PLACEHOLDER}
        formatEntryHint={(entry) => formatVocabularyHint(intl, entry)}
        formatEntryLabel={(entry) => formatVocabularyLabel(intl, entry)}
        formatParamLabel={(entry, param) => formatVocabularyParamLabel(intl, entry, param)}
        moveDownLabel={intl.formatMessage(messages.wizardRuleMoveActionDown)}
        moveUpLabel={intl.formatMessage(messages.wizardRuleMoveActionUp)}
        onMoveDown={() => undefined}
        onMoveUp={() => undefined}
        onOptionsChange={(k, v) =>
          setClause((prev) => ({ ...prev, options: { ...prev.options, [k]: v } }))
        }
        onTypeChange={(type) => setClause({ type, values: {}, options: {} })}
        onValueChange={(k, v) =>
          setClause((prev) => ({ ...prev, values: { ...prev.values, [k]: v } }))
        }
        optionsLabel={intl.formatMessage(messages.wizardRuleOptions)}
        removeLabel={intl.formatMessage(messages.wizardRuleRemove)}
        selectLabel={intl.formatMessage(messages.wizardRuleAction)}
        selectPlaceholder={intl.formatMessage(messages.wizardRuleChooseAction)}
      />
    );
  },
};

export const Matrix: Story = {
  render: function Render() {
    const intl = useIntl();
    const noop = () => undefined;
    const optionsLabel = intl.formatMessage(messages.wizardRuleOptions);
    const removeLabel = intl.formatMessage(messages.wizardRuleRemove);
    return (
      <StoryMatrix
        minColumn="300px"
        cells={[
          {
            label: 'condition with AND connector',
            children: (
              <RuleClauseRow
                clause={{
                  type: 'threshold',
                  values: { [parameterValueKey('condition', 'threshold', 'count')]: '2' },
                  options: {},
                }}
                connectorLabel={intl.formatMessage(messages.wizardRuleAnd)}
                entries={CONDITION_ENTRIES}
                idPrefix="m-cond"
                kind="condition"
                onOptionsChange={noop}
                onRemove={noop}
                onTypeChange={noop}
                onValueChange={noop}
                optionsLabel={optionsLabel}
                removeLabel={removeLabel}
                selectLabel={intl.formatMessage(messages.wizardRuleCondition)}
                selectPlaceholder={intl.formatMessage(messages.ruleCanvasChooseCondition)}
              />
            ),
          },
          {
            label: 'action with inline error',
            children: (
              <RuleClauseRow
                canMoveDown={false}
                canMoveUp
                clause={{ type: 'stale-action', values: {}, options: {} }}
                connectorLabel="2"
                entries={ACTION_ENTRIES}
                errorMessage={intl.formatMessage(messages.ruleCanvasUnregisteredAction, {
                  type: 'stale-action',
                })}
                idPrefix="m-err"
                kind="action"
                moveDownLabel={intl.formatMessage(messages.wizardRuleMoveActionDown)}
                moveUpLabel={intl.formatMessage(messages.wizardRuleMoveActionUp)}
                onMoveDown={noop}
                onMoveUp={noop}
                onOptionsChange={noop}
                onRemove={noop}
                onTypeChange={noop}
                onValueChange={noop}
                optionsLabel={optionsLabel}
                removeLabel={removeLabel}
                selectLabel={intl.formatMessage(messages.wizardRuleAction)}
                selectPlaceholder={intl.formatMessage(messages.wizardRuleChooseAction)}
              />
            ),
          },
          {
            label: 'readOnly action',
            children: (
              <RuleClauseRow
                clause={{
                  type: 'notify',
                  values: { [parameterValueKey('action', 'notify', 'title')]: 'Final whistle' },
                  options: {},
                }}
                connectorLabel="1"
                entries={ACTION_ENTRIES}
                idPrefix="m-ro"
                kind="action"
                onOptionsChange={noop}
                onRemove={noop}
                onTypeChange={noop}
                onValueChange={noop}
                optionsLabel={optionsLabel}
                readOnly
                removeLabel={removeLabel}
                selectLabel={intl.formatMessage(messages.wizardRuleAction)}
                selectPlaceholder={intl.formatMessage(messages.wizardRuleChooseAction)}
              />
            ),
          },
        ]}
      />
    );
  },
};
