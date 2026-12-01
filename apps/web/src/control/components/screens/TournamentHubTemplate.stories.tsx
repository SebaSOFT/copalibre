import type { Meta, StoryObj } from '@storybook/react-vite';
import { TournamentHubTemplate } from './TournamentHubTemplate.js';
import { ORG, TOURNAMENT, ids } from '../screen-story-fixtures.js';

const meta = {
  title: 'Admin/Screens/TournamentHubTemplate',
  component: TournamentHubTemplate,
  args: {
    organizationAlias: ORG,
    tournamentAlias: TOURNAMENT,
    tournamentName: 'Copa Premier 2026',
    lifecycle: 'in-progress',
    pendingRegistrations: 3,
    completion: {
      totalMatches: 18,
      resolvedMatches: 12,
      liveMatches: 0,
      scheduledMatches: 6,
      finalizedMatches: 12,
      forfeitedMatches: 0,
      stages: [],
    },
    stages: [
      {
        stageId: ids.stage,
        seasonId: ids.first,
        number: 1,
        name: 'Fase de grupos',
        format: 'round-robin',
        seeded: true,
        resolvedMatches: 12,
        totalMatches: 18,
        unscheduledMatches: 2,
        qualificationPending: false,
      },
      {
        stageId: ids.match,
        seasonId: ids.first,
        number: 2,
        name: 'Playoffs',
        format: 'single-elimination',
        seeded: false,
        resolvedMatches: 0,
        totalMatches: 0,
        unscheduledMatches: 0,
        qualificationPending: false,
      },
    ],
  },
} satisfies Meta<typeof TournamentHubTemplate>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Loaded: Story = {};

export const NeedsAttention: Story = {
  args: {
    lifecycle: 'live',
    pendingRegistrations: 4,
    completion: {
      totalMatches: 16,
      resolvedMatches: 16,
      liveMatches: 2,
      scheduledMatches: 0,
      finalizedMatches: 16,
      forfeitedMatches: 0,
      stages: [],
    },
    stages: [
      {
        stageId: ids.stage,
        seasonId: ids.first,
        number: 1,
        name: 'Fase de grupos',
        format: 'round-robin',
        seeded: true,
        resolvedMatches: 16,
        totalMatches: 16,
        unscheduledMatches: 0,
        qualificationPending: false,
      },
      {
        stageId: ids.match,
        seasonId: ids.first,
        number: 2,
        name: 'Playoffs',
        format: 'single-elimination',
        seeded: false,
        resolvedMatches: 0,
        totalMatches: 0,
        unscheduledMatches: 0,
        qualificationPending: true,
      },
    ],
  },
};

export const AllClear: Story = {
  args: {
    lifecycle: 'in-progress',
    pendingRegistrations: 0,
    completion: {
      totalMatches: 18,
      resolvedMatches: 14,
      liveMatches: 0,
      scheduledMatches: 4,
      finalizedMatches: 14,
      forfeitedMatches: 0,
      stages: [],
    },
    stages: [
      {
        stageId: ids.stage,
        seasonId: ids.first,
        number: 1,
        name: 'Fase de grupos',
        format: 'round-robin',
        seeded: true,
        resolvedMatches: 14,
        totalMatches: 18,
        unscheduledMatches: 0,
        qualificationPending: false,
      },
      {
        stageId: ids.match,
        seasonId: ids.first,
        number: 2,
        name: 'Playoffs',
        format: 'single-elimination',
        seeded: true,
        resolvedMatches: 0,
        totalMatches: 7,
        unscheduledMatches: 0,
        qualificationPending: false,
      },
    ],
  },
};

export const Empty: Story = {
  args: {
    stages: [],
    pendingRegistrations: 0,
    completion: undefined,
    lifecycle: 'draft',
  },
};
