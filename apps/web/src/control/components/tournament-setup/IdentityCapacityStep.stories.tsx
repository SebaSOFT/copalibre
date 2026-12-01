import type { Meta, StoryObj } from '@storybook/react-vite';
import { TournamentSetupWizard } from '../TournamentSetupWizard.js';
import { disciplineWithDoubleElimination } from './tournament-setup-story-fixtures.js';

const meta = {
  title: 'Admin/Screens/Tournament setup steps/Identity and capacity',
  component: TournamentSetupWizard,
  args: { disciplines: [disciplineWithDoubleElimination] },
} satisfies Meta<typeof TournamentSetupWizard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loaded: Story = {
  args: {
    initialState: {
      step: 'identity',
      name: 'Panamericano Clubes 2026',
      alias: 'panamericano-clubes-2026',
      capacity: 16,
      region: 'Cuyo',
    },
  },
};

export const MinorsAnsweredNo: Story = {
  args: {
    initialState: {
      step: 'identity',
      name: 'Copa Verano',
      alias: 'copa-verano',
      includesMinors: false,
    },
  },
};
