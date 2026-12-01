import type { Meta, StoryObj } from '@storybook/react-vite';
import { TournamentSetupWizard } from '../TournamentSetupWizard.js';
import {
  disciplineWithDoubleElimination,
  sampleProfiles,
} from './tournament-setup-story-fixtures.js';

const meta = {
  title: 'Admin/Screens/Tournament setup steps/Discipline and template',
  component: TournamentSetupWizard,
  args: {
    disciplines: [disciplineWithDoubleElimination],
    profiles: sampleProfiles,
  },
} satisfies Meta<typeof TournamentSetupWizard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loaded: Story = {
  args: { initialState: { step: 'discipline' } },
};

export const ProfileSelected: Story = {
  args: {
    initialState: {
      step: 'discipline',
      profileId: sampleProfiles[0]?.profileId,
      profileVersion: sampleProfiles[0]?.version,
      stages: sampleProfiles[0]?.stages.map((s) => ({ ...s })) ?? [],
    },
  },
};
