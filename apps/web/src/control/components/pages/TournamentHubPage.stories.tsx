import { ReadStoryScope, StaleReadStory } from '../screen-story-fixtures.js';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo } from 'react';
import { useIntl } from 'react-intl';
import { TournamentHubPage } from './TournamentHubPage.js';
import type { ControlApiClient } from '../../lib/api-client.js';
import { messages } from '../../i18n/messages.en.js';
import { ORG, TOURNAMENT, ids, pending, storyClient } from '../screen-story-fixtures.js';

type StoryMode = 'loaded' | 'needs-attention' | 'all-clear' | 'empty' | 'loading' | 'failed';

function Screen({ mode }: { readonly mode: StoryMode }) {
  const intl = useIntl();
  const client = useMemo(() => {
    const empty = mode === 'empty';
    const allClear = mode === 'all-clear';
    const needsAttention = mode === 'needs-attention' || mode === 'loaded';
    function read<T>(value: T): Promise<T> {
      if (mode === 'loading') return pending<T>();
      if (mode === 'failed')
        return Promise.reject(new Error(intl.formatMessage(messages.tournamentHubLoadFailed)));
      return Promise.resolve(value);
    }
    return storyClient<ControlApiClient>({
      fetchTournamentSettings: async () => ({
        name: 'Apertura 2026',
        featured: false,
        includesMinors: false,
        showYouthProfiles: false,
      }),
      listMyOrganizations: async () => [
        {
          organizationId: ids.organization,
          organizationAlias: ORG,
          organizationName: 'Liga San Juan',
          role: 'admin',
          status: 'active',
          timezone: 'America/Argentina/San_Juan',
        },
      ],
      listActiveTournaments: async () => [
        {
          tournamentId: ids.tournament,
          organizationId: ids.organization,
          alias: TOURNAMENT,
          name: 'Apertura 2026',
          status: 'started',
        },
      ],
      fetchCompletion: async () => ({
        totalMatches: empty ? 0 : 18,
        resolvedMatches: empty ? 0 : allClear ? 14 : 12,
        liveMatches: mode === 'needs-attention' ? 2 : 0,
        scheduledMatches: empty ? 0 : 4,
        finalizedMatches: empty ? 0 : allClear ? 14 : 12,
        forfeitedMatches: 0,
        stages: [],
      }),
      listRegistrations: async () =>
        needsAttention
          ? [
              {
                entrantId: ids.first,
                tournamentId: ids.tournament,
                status: 'pending',
                displayName: 'Atlético Norte',
              },
              {
                entrantId: ids.second,
                tournamentId: ids.tournament,
                status: 'pending',
                displayName: 'Club Sur',
              },
            ]
          : [],
      listStages: () =>
        read(
          empty
            ? []
            : [
                {
                  stageId: ids.stage,
                  seasonId: ids.first,
                  number: 1,
                  name: 'Fase de grupos',
                  format: 'round-robin',
                  seeded: true,
                  resolvedMatches: allClear ? 14 : 12,
                  totalMatches: 18,
                  unscheduledMatches: allClear ? 0 : 2,
                  qualificationPending: false,
                },
                {
                  stageId: ids.match,
                  seasonId: ids.first,
                  number: 2,
                  name: 'Playoffs',
                  format: 'single-elimination',
                  seeded: allClear,
                  resolvedMatches: 0,
                  totalMatches: allClear ? 7 : 0,
                  unscheduledMatches: 0,
                  qualificationPending: mode === 'needs-attention',
                },
              ],
        ),
    });
  }, [mode, intl]);
  return <TournamentHubPage organizationAlias={ORG} tournamentAlias={TOURNAMENT} client={client} />;
}
const meta = {
  decorators: [
    (Story, context) => (
      <ReadStoryScope key={`${context.id}:${String(context.args.mode)}`}>
        <Story />
      </ReadStoryScope>
    ),
  ],
  title: 'Admin/Screens/TournamentHubPage',
  component: Screen,
  args: { mode: 'loaded' },
  argTypes: {
    mode: {
      control: 'select',
      options: ['loaded', 'needs-attention', 'all-clear', 'empty', 'loading', 'failed'],
    },
  },
} satisfies Meta<typeof Screen>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Loaded: Story = {};
export const NeedsAttention: Story = { args: { mode: 'needs-attention' } };
export const AllClear: Story = { args: { mode: 'all-clear' } };
export const Empty: Story = { args: { mode: 'empty' } };
export const Loading: Story = { args: { mode: 'loading' } };
export const Failed: Story = { args: { mode: 'failed' } };

export const Stale: Story = {
  render: () => (
    <StaleReadStory loaded={<Screen mode="loaded" />} failed={<Screen mode="failed" />} />
  ),
};
