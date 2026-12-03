import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useIntl } from 'react-intl';
import { messages } from '../../../i18n/messages.en.js';
import {
  formatSeriesResolutionClass,
  formatSeriesStandingsAccounting,
} from '../../../lib/discipline-summary.js';
import {
  tableLayoutsEditorConfig,
  winConditionEditorConfig,
} from '../../../lib/ruleset-editor-labels.js';
import { storyText } from '../story-text.js';
import { RulesetFieldControl } from './ruleset-field-control.js';
import { footballDescriptor, type FieldPolicy } from '@copalibre/domain';

const REPLACED_BOOLEAN: FieldPolicy = {
  permission: { kind: 'replaced' },
  mutationClass: 'safe',
  label: 'Neutral ground required',
};
const REPLACED_NUMBER: FieldPolicy = {
  permission: { kind: 'replaced' },
  mutationClass: 'blocked_after_results',
  label: 'Points per win',
};
const REPLACED_FORMAT: FieldPolicy = { permission: { kind: 'replaced' }, mutationClass: 'safe' };
const SERIES_REBUILD_POLICY: FieldPolicy = {
  permission: { kind: 'replaced' },
  mutationClass: 'requires_rebuild',
};
const SERIES_BLOCKED_POLICY: FieldPolicy = {
  permission: { kind: 'replaced' },
  mutationClass: 'blocked_after_results',
};
const UNION_LIST: FieldPolicy = {
  permission: { kind: 'merged', strategy: 'union-list' },
  mutationClass: 'requires_rebuild',
  label: 'Tiebreakers',
};
const SHALLOW_OBJECT: FieldPolicy = {
  permission: { kind: 'merged', strategy: 'shallow-object' },
  mutationClass: 'requires_rebuild',
  label: 'Segments',
};

const meta = {
  title: 'Admin/Molecules/RulesetFieldControl',
  component: RulesetFieldControl,
  args: {
    id: 'story-ruleset-field',
    dotPath: 'venuePolicy.neutralGround',
    label: 'Neutral ground required',
    policy: REPLACED_BOOLEAN,
    overrideValue: undefined,
    disciplineDefaultValue: false,
    availableFormats: ['single-elimination', 'round-robin'],
    onChange: () => undefined,
    addLabel: 'Add',
    removeLabel: 'Remove',
    selectPlaceholder: 'Select…',
    inheritedHeading: 'Already includes:',
    unrecognizedText: 'Not governed by a known rule policy.',
    unknownTypeText: "This field's type is not editable here.",
  },
} satisfies Meta<typeof RulesetFieldControl>;

export default meta;
type Story = StoryObj<typeof meta>;

function Controlled(args: React.ComponentProps<typeof RulesetFieldControl>) {
  const [value, setValue] = useState(args.overrideValue);
  return <RulesetFieldControl {...args} onChange={setValue} overrideValue={value} />;
}

export const Boolean_: Story = {
  name: 'Boolean (checkbox)',
  render: (args) => <Controlled {...args} />,
};

export const Number_: Story = {
  name: 'Number',
  args: {
    dotPath: 'scoring.pointsPerWin',
    label: 'Points per win',
    policy: REPLACED_NUMBER,
    disciplineDefaultValue: 2,
    overrideValue: 3,
  },
  render: (args) => <Controlled {...args} />,
};

export const FormatSelect: Story = {
  name: 'Format select',
  args: {
    dotPath: 'format',
    label: 'Format',
    policy: REPLACED_FORMAT,
    disciplineDefaultValue: undefined,
    overrideValue: 'round-robin',
  },
  render: (args) => <Controlled {...args} />,
};

export const AddToList: Story = {
  name: 'Union-list (add to inherited)',
  args: {
    dotPath: 'tiebreakers',
    label: 'Tiebreakers',
    policy: UNION_LIST,
    disciplineDefaultValue: ['points', 'score-difference', 'goals-for'],
    overrideValue: ['goals-against'],
  },
  render: (args) => <Controlled {...args} />,
};

export const MixedTiebreakers: Story = {
  name: 'Union-list (mixed string + comparator objects)',
  args: {
    dotPath: 'tiebreakers',
    label: 'Tiebreakers',
    policy: UNION_LIST,
    disciplineDefaultValue: [
      'points',
      'score-difference',
      {
        label: { en: 'Goal Average', es: 'Promedio de goles' },
        ratio: { numerator: 'goals-for', denominator: 'goals-against' },
        statisticCode: 'goal-average',
      },
      'goals-for',
      { direction: 'lower_wins', statisticCode: 'goals-against' },
    ],
    overrideValue: ['head-to-head'],
  },
  render: (args) => <Controlled {...args} />,
};

export const PatchObject: Story = {
  name: 'Shallow-object (per-subkey patch)',
  args: {
    dotPath: 'segments',
    label: 'Segments',
    policy: SHALLOW_OBJECT,
    disciplineDefaultValue: { regulationCount: 2, overtimeEnabled: false },
    overrideValue: { overtimeEnabled: true },
  },
  render: (args) => <Controlled {...args} />,
};

export const UnrecognizedField: Story = {
  name: 'Undeclared field (explained)',
  args: {
    dotPath: 'legacyField',
    label: 'legacyField',
    policy: undefined,
    disciplineDefaultValue: undefined,
    overrideValue: { anything: 'goes' },
  },
  render: (args) => <Controlled {...args} />,
};

function LocalizedSeriesControl(
  props: Omit<
    React.ComponentProps<typeof RulesetFieldControl>,
    | 'addLabel'
    | 'removeLabel'
    | 'selectPlaceholder'
    | 'inheritedHeading'
    | 'unrecognizedText'
    | 'unknownTypeText'
  >,
) {
  const intl = useIntl();
  const [value, setValue] = useState(props.overrideValue);
  return (
    <RulesetFieldControl
      {...props}
      addLabel={intl.formatMessage(storyText.save)}
      inheritedHeading={intl.formatMessage(messages.rulesetFieldInheritedHeading)}
      onChange={setValue}
      overrideValue={value}
      removeLabel={intl.formatMessage(storyText.cancel)}
      selectPlaceholder={intl.formatMessage(messages.selectPlaceholder)}
      seriesAccountingLabel={(code) => formatSeriesStandingsAccounting(intl, code)}
      seriesResolutionLabel={(code) => formatSeriesResolutionClass(intl, code)}
      unknownTypeText={intl.formatMessage(messages.rulesetFieldUnknownType)}
      unrecognizedText={intl.formatMessage(messages.rulesetFieldUnrecognized)}
    />
  );
}

export const SeriesSpan: Story = {
  name: 'Series span (number min 2)',
  render: function Render(args) {
    const intl = useIntl();
    return (
      <LocalizedSeriesControl
        {...args}
        disciplineDefaultValue={undefined}
        dotPath="series.span"
        label={intl.formatMessage(messages.wizardFieldSeriesSpan)}
        overrideValue={3}
        policy={SERIES_REBUILD_POLICY}
      />
    );
  },
};

export const SeriesResolutionClass: Story = {
  name: 'Series resolution class (select)',
  render: function Render(args) {
    const intl = useIntl();
    return (
      <LocalizedSeriesControl
        {...args}
        disciplineDefaultValue={undefined}
        dotPath="series.resolutionClass"
        label={intl.formatMessage(messages.wizardFieldSeriesResolutionClass)}
        overrideValue="best-of"
        policy={SERIES_BLOCKED_POLICY}
      />
    );
  },
};

export const SeriesNeutralGround: Story = {
  name: 'Series neutral ground (checkbox)',
  render: function Render(args) {
    const intl = useIntl();
    return (
      <LocalizedSeriesControl
        {...args}
        disciplineDefaultValue={undefined}
        dotPath="series.neutralGround"
        label={intl.formatMessage(messages.stageEditorSeriesNeutralGround)}
        overrideValue={true}
        policy={SERIES_REBUILD_POLICY}
      />
    );
  },
};

export const SeriesStandingsAccounting: Story = {
  name: 'Series standings accounting (select)',
  render: function Render(args) {
    const intl = useIntl();
    return (
      <LocalizedSeriesControl
        {...args}
        disciplineDefaultValue={undefined}
        dotPath="series.standingsAccounting"
        label={intl.formatMessage(messages.wizardFieldSeriesStandingsAccounting)}
        overrideValue="series"
        policy={SERIES_REBUILD_POLICY}
      />
    );
  },
};

export const WinCondition: Story = {
  name: 'Win condition (guided editor)',
  render: function Render(args) {
    const intl = useIntl();
    const football = footballDescriptor();
    const [value, setValue] = useState<unknown>(undefined);
    return (
      <RulesetFieldControl
        {...args}
        disciplineDefaultValue={football.winCondition}
        dotPath="winCondition"
        label={intl.formatMessage(messages.rulesetFieldWinCondition)}
        onChange={setValue}
        overrideValue={value}
        policy={SERIES_REBUILD_POLICY}
        winConditionConfig={winConditionEditorConfig(intl)}
      />
    );
  },
};

export const TableLayouts: Story = {
  name: 'Table layouts (Option A editor)',
  render: function Render(args) {
    const intl = useIntl();
    const football = footballDescriptor();
    const [value, setValue] = useState<unknown>(undefined);
    return (
      <RulesetFieldControl
        {...args}
        disciplineDefaultValue={football.tableLayouts}
        dotPath="tableLayouts"
        label={intl.formatMessage(messages.rulesetFieldTableLayouts)}
        onChange={setValue}
        overrideValue={value}
        policy={{ permission: { kind: 'replaced' }, mutationClass: 'safe' }}
        tableLayoutsConfig={tableLayoutsEditorConfig(intl)}
      />
    );
  },
};
