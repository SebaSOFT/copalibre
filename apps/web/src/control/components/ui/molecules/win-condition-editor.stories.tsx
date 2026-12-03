import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useIntl } from 'react-intl';
import { footballDescriptor, tennisDescriptor } from '@copalibre/domain';
import {
  winConditionEditorConfig,
  winConditionEditorLabels,
} from '../../../lib/ruleset-editor-labels.js';
import { formatWinConditionSummary } from '../../../lib/win-condition-editor.js';
import { StoryMatrix } from '../story-matrix.js';
import { WinConditionEditor } from './win-condition-editor.js';

const FOOTBALL_SCRIPT = footballDescriptor().winCondition;
const TENNIS_SCRIPT = tennisDescriptor().winCondition;
const CUSTOM_SCRIPT = {
  id: 'custom-sudden-death',
  rules: [
    {
      id: 'custom-rule',
      type: 'simple_rule',
      options: {},
      conditions: [{ type: 'overtimeActive', params: [] }],
      actions: [{ type: 'winMatch', params: [{ name: 'unit', value: 'goals' }] }],
    },
  ],
};

const meta = {
  title: 'Admin/Molecules/WinConditionEditor',
  component: WinConditionEditor,
  args: {
    id: 'story-win-condition',
    value: FOOTBALL_SCRIPT,
    onChange: () => undefined,
    formatSummary: () => '',
    labels: {
      summaryHeading: '',
      matchSectionHeading: '',
      modeLabel: '',
      modeFullTimeLabel: '',
      modeTargetLabel: '',
      unitLabel: '',
      targetLabel: '',
      marginLabel: '',
      segmentsSectionHeading: '',
      addSegmentLabel: '',
      removeSegmentLabel: '',
      segmentNameLabel: '',
      segmentTargetLabel: '',
      segmentMarginLabel: '',
      tiebreakAtLabel: '',
      tiebreakTargetLabel: '',
      tiebreakMarginLabel: '',
      customScriptNotice: '',
      replaceWithGuidedLabel: '',
    },
  },
} satisfies Meta<typeof WinConditionEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function Render(args) {
    const intl = useIntl();
    const [value, setValue] = useState<unknown>(args.value);
    const config = winConditionEditorConfig(intl);
    return (
      <WinConditionEditor
        {...args}
        formatSummary={config.formatSummary}
        labels={config.labels}
        onChange={setValue}
        value={value}
      />
    );
  },
};

export const Matrix: Story = {
  render: function Render() {
    const intl = useIntl();
    const labels = winConditionEditorLabels(intl);
    const formatSummary = (script: unknown): string => formatWinConditionSummary(intl, script);
    return (
      <StoryMatrix
        cells={[
          {
            label: 'Full-time (Football)',
            children: (
              <WinConditionEditor
                formatSummary={formatSummary}
                id="matrix-football"
                labels={labels}
                onChange={() => undefined}
                value={FOOTBALL_SCRIPT}
              />
            ),
          },
          {
            label: 'Segmented + tiebreak (Tennis)',
            children: (
              <WinConditionEditor
                formatSummary={formatSummary}
                id="matrix-tennis"
                labels={labels}
                onChange={() => undefined}
                value={TENNIS_SCRIPT}
              />
            ),
          },
          {
            label: 'Non-standard custom script',
            children: (
              <WinConditionEditor
                formatSummary={formatSummary}
                id="matrix-custom"
                labels={labels}
                onChange={() => undefined}
                value={CUSTOM_SCRIPT}
              />
            ),
          },
        ]}
        minColumn="320px"
      />
    );
  },
};
