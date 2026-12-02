import type { Meta, StoryObj } from '@storybook/react-vite';
import { TournamentSetupWizard } from '../TournamentSetupWizard.js';
import { disciplineWithRulesetFields, sampleProfiles } from './tournament-setup-story-fixtures.js';

const meta = {
  title: 'Admin/Screens/Tournament setup steps/Registration and review',
  component: TournamentSetupWizard,
  args: {
    disciplines: [disciplineWithRulesetFields],
    profiles: sampleProfiles,
  },
} satisfies Meta<typeof TournamentSetupWizard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loaded: Story = {
  args: {
    initialState: {
      step: 'registration-and-review',
      name: 'Panamericano Clubes 2026',
      alias: 'panamericano-clubes-2026',
      capacity: 16,
      region: 'Cuyo',
      includesMinors: false,
      publicRegistration: true,
      requiresCheckIn: true,
      stages: [{ number: 1, name: 'Grupos', format: 'round-robin' }],
    },
  },
};
