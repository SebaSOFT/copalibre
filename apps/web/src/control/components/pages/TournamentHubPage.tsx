import { type OrganizationRole } from '@copalibre/domain';
import { useMemo } from 'react';
import { useIntl } from 'react-intl';
import { messages } from '../../i18n/messages.en.js';
import {
  createControlApiClient,
  type ControlApiClient,
  type StageResponse,
} from '../../lib/api-client.js';
import { classifyTournamentLifecycle } from '../../lib/dashboard.js';
import { hasControlCapability } from '../../lib/tournament-hub.js';
import { TournamentHubTemplate } from '../screens/TournamentHubTemplate.js';
import { ReadState } from '../ui/layouts/read-state.js';
import { useResilientRead } from './use-resilient-read.js';

async function optionalRead<T>(run: () => Promise<T> | undefined): Promise<T | undefined> {
  try {
    const promise = run();
    return promise === undefined ? undefined : await promise;
  } catch {
    return undefined;
  }
}

/**
 * The Tournament hub's own data-fetching: loads stages via `listStages` (primary resilient read)
 * and enriches with tournament settings/status, completion counts, pending registrations, and
 * operator role capabilities via optional reads that degrade safely when omitted or unauthorized.
 */
export function TournamentHubPage({
  organizationAlias,
  tournamentAlias,
  client,
}: {
  readonly organizationAlias: string;
  readonly tournamentAlias: string;
  readonly client?: ControlApiClient;
}): React.JSX.Element {
  const intl = useIntl();
  const api = useMemo(
    () =>
      client ??
      createControlApiClient({
        fetch: globalThis.fetch.bind(globalThis),
      }),
    [client],
  );

  const requestKey = `control-tournament-hub:${organizationAlias}:${tournamentAlias}`;
  const read = useResilientRead(
    requestKey,
    () => api.listStages?.(organizationAlias, tournamentAlias) ?? Promise.resolve([]),
    { thing: intl.formatMessage(messages.tournamentHubTitle) },
  );
  const tournamentRead = useResilientRead(
    `control-tournament-hub-name:${organizationAlias}:${tournamentAlias}`,
    () => optionalRead(() => api.fetchTournamentSettings?.(organizationAlias, tournamentAlias)),
    { thing: intl.formatMessage(messages.tournamentHubTitle) },
  );
  const roleRead = useResilientRead<OrganizationRole | undefined>(
    `control-tournament-hub-role:${organizationAlias}`,
    () =>
      optionalRead(() =>
        api
          .listMyOrganizations?.()
          .then(
            (organizations) =>
              organizations.find((one) => one.organizationAlias === organizationAlias)?.role,
          ),
      ),
    {
      thing: intl.formatMessage(messages.tournamentHubTitle),
      isEmpty: (value) => value === undefined,
    },
  );
  const roleSettled = roleRead.status !== 'loading';
  const role = roleRead.data;

  const completionRead = useResilientRead(
    `control-tournament-hub-completion:${organizationAlias}:${tournamentAlias}`,
    () => optionalRead(() => api.fetchCompletion?.(organizationAlias, tournamentAlias)),
    { thing: intl.formatMessage(messages.tournamentHubTitle) },
  );

  const canReadRegistrations = hasControlCapability(role, 'org.manage-registrations');
  const registrationsRead = useResilientRead(
    `control-tournament-hub-registrations:${organizationAlias}:${tournamentAlias}`,
    () =>
      optionalRead(() =>
        api
          .listRegistrations?.(organizationAlias, tournamentAlias, 'pending')
          .then((rows) => rows.length),
      ),
    {
      thing: intl.formatMessage(messages.tournamentHubTitle),
      enabled: roleSettled && canReadRegistrations,
      isEmpty: (value) => value === undefined,
    },
  );

  const canListTournaments = hasControlCapability(role, 'org.create-tournaments');
  const tournamentRecordRead = useResilientRead(
    `control-tournament-hub-record:${organizationAlias}:${tournamentAlias}`,
    () =>
      optionalRead(() =>
        api
          .listActiveTournaments?.(organizationAlias)
          .then((items) => items.find((item) => item.alias === tournamentAlias)),
      ),
    {
      thing: intl.formatMessage(messages.tournamentHubTitle),
      enabled: roleSettled && canListTournaments,
      isEmpty: (value) => value === undefined,
    },
  );

  if (read.data === undefined)
    return <ReadState {...read} title={intl.formatMessage(messages.tournamentHubTitle)} />;

  const stages = read.data as readonly StageResponse[];
  const completion = completionRead.data;
  const tournamentRecord = tournamentRecordRead.data;
  const tournamentName = tournamentRead.data?.name ?? tournamentRecord?.name;
  const resolvedStageCount = stages.filter(
    (stage) => (stage.totalMatches ?? 0) > 0 && stage.resolvedMatches === stage.totalMatches,
  ).length;
  const lifecycle =
    completion !== undefined && completion.liveMatches > 0
      ? 'live'
      : tournamentRecord?.status !== undefined
        ? classifyTournamentLifecycle({
            status: tournamentRecord.status,
            stageCount: stages.length,
            resolvedStageCount,
          })
        : undefined;

  return (
    <ReadState {...read} title={intl.formatMessage(messages.tournamentHubTitle)}>
      <TournamentHubTemplate
        completion={completion}
        lifecycle={lifecycle}
        organizationAlias={organizationAlias}
        pendingRegistrations={registrationsRead.data}
        role={role}
        stages={stages}
        tournamentAlias={tournamentAlias}
        tournamentName={tournamentName}
      />
    </ReadState>
  );
}
