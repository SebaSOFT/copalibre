import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useIntl } from 'react-intl';
import { footballDescriptor, type TableLayoutDefinition } from '@copalibre/domain';
import {
  tableLayoutsEditorConfig,
  tableLayoutsEditorLabels,
} from '../../../lib/ruleset-editor-labels.js';
import { StoryMatrix } from '../story-matrix.js';
import { TableLayoutsEditor } from './table-layouts-editor.js';

const FOOTBALL_LAYOUTS = footballDescriptor().tableLayouts ?? [];

const meta = {
  title: 'Admin/Molecules/TableLayoutsEditor',
  component: TableLayoutsEditor,
  args: {
    id: 'story-table-layouts',
    locale: 'en',
    disciplineDefaultLayouts: FOOTBALL_LAYOUTS,
    overrideLayouts: undefined,
    onChange: () => undefined,
    labels: {
      emptyHeading: '',
      emptyDescription: '',
      enableTableLabel: '',
      columnsSummary: () => '',
      moveUpLabel: '',
      moveDownLabel: '',
      defaultSortColumnLabel: '',
      defaultSortDirectionLabel: '',
      sortDescLabel: '',
      sortAscLabel: '',
      disabledBadgeLabel: '',
    },
  },
} satisfies Meta<typeof TableLayoutsEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function Render(args) {
    const intl = useIntl();
    const [overrideLayouts, setOverrideLayouts] = useState<
      readonly TableLayoutDefinition[] | undefined
    >(args.overrideLayouts);
    const config = tableLayoutsEditorConfig(intl);
    return (
      <TableLayoutsEditor
        {...args}
        labels={config.labels}
        locale={config.locale}
        onChange={setOverrideLayouts}
        overrideLayouts={overrideLayouts}
      />
    );
  },
};

export const Matrix: Story = {
  render: function Render() {
    const intl = useIntl();
    const labels = tableLayoutsEditorLabels(intl);
    return (
      <StoryMatrix
        cells={[
          {
            label: 'All tables enabled (default)',
            children: (
              <TableLayoutsEditor
                disciplineDefaultLayouts={FOOTBALL_LAYOUTS}
                id="matrix-default"
                labels={labels}
                locale={intl.locale}
                onChange={() => undefined}
                overrideLayouts={undefined}
              />
            ),
          },
          {
            label: 'One hidden table & reordered',
            children: (
              <TableLayoutsEditor
                disciplineDefaultLayouts={FOOTBALL_LAYOUTS}
                id="matrix-partial"
                labels={labels}
                locale={intl.locale}
                onChange={() => undefined}
                overrideLayouts={FOOTBALL_LAYOUTS.slice(1, 2)}
              />
            ),
          },
          {
            label: 'Empty (no declared tables)',
            children: (
              <TableLayoutsEditor
                disciplineDefaultLayouts={[]}
                id="matrix-empty"
                labels={labels}
                locale={intl.locale}
                onChange={() => undefined}
                overrideLayouts={undefined}
              />
            ),
          },
        ]}
        minColumn="320px"
      />
    );
  },
};
