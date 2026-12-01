import type { Meta, StoryObj } from '@storybook/react-vite';
import { TournamentSetupWizard } from '../TournamentSetupWizard.js';
import { disciplineWithRulesetFields, sampleProfiles } from './tournament-setup-story-fixtures.js';

const meta = {
  title: 'Admin/Screens/Tournament setup steps/Structure and rules',
  component: TournamentSetupWizard,
  args: { disciplines: [disciplineWithRulesetFields] },
} satisfies Meta<typeof TournamentSetupWizard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loaded: Story = {
  args: {
    initialState: {
      step: 'structure-and-rules',
      capacity: 16,
      stages: [{ number: 1, name: 'Main Stage', format: 'round-robin' }],
    },
  },
};

export const FromProfile: Story = {
  args: {
    profiles: sampleProfiles,
    initialState: {
      step: 'structure-and-rules',
      capacity: 16,
      profileId: sampleProfiles[0]?.profileId,
      profileVersion: sampleProfiles[0]?.version,
      stages: sampleProfiles[0]?.stages.map((s) => ({ ...s })) ?? [],
    },
  },
};
