import {
  capabilitiesForRole,
  type OrganizationCapability,
  type OrganizationRole,
} from '@copalibre/domain';
import type { TournamentCompletionResponse } from '@copalibre/contracts';
import type { MessageDescriptor } from 'react-intl';
import { messages } from '../i18n/messages.en.js';
import type { StageResponse } from './api-client.js';

export type TournamentAttentionSeverity = 'live' | 'attention';

export type TournamentAttentionKind =
  | 'live-matches'
  | 'unseeded-stage'
  | 'qualification-pending'
  | 'pending-registrations'
  | 'unscheduled-matches';

export interface TournamentAttentionItem {
  readonly id: string;
  readonly kind: TournamentAttentionKind;
  readonly severity: TournamentAttentionSeverity;
  readonly badgeLabel: MessageDescriptor;
  readonly title: MessageDescriptor;
  readonly detail: MessageDescriptor;
  readonly detailValues: Readonly<Record<string, string | number>>;
  readonly ctaLabel: MessageDescriptor;
  readonly href: string;
}

export interface StageActionLink {
  readonly id: 'hub' | 'seeding' | 'qualification' | 'zones' | 'schedule' | 'standings' | 'matches';
  readonly label: MessageDescriptor;
  readonly href: string;
}

export interface TournamentQuickLink {
  readonly id: 'registrations' | 'settings' | 'ruleset' | 'public' | 'tv';
  readonly label: MessageDescriptor;
  readonly href: string;
  readonly externalSurface?: boolean;
}

export interface TournamentHubSummary {
  readonly stageCount: number;
  readonly seededStageCount: number;
  readonly resolvedMatches?: number;
  readonly totalMatches?: number;
  readonly liveMatches?: number;
  readonly pendingRegistrations?: number;
}

export interface DeriveTournamentAttentionInput {
  readonly organizationAlias: string;
  readonly tournamentAlias: string;
  readonly stages: readonly StageResponse[];
  readonly liveMatches?: number;
  readonly pendingRegistrations?: number;
  readonly role?: OrganizationRole;
}

/**
 * Mirrors `DashboardPage` / `visibleSidenav`: when the role has not resolved yet (`undefined`),
 * entries stay visible; once resolved, capabilities filter what this operator may act on.
 */
export function hasControlCapability(
  role: OrganizationRole | undefined,
  capability: OrganizationCapability,
): boolean {
  if (role === undefined) return true;
  return capabilitiesForRole(role).includes(capability);
}

function tournamentBasePath(organizationAlias: string, tournamentAlias: string): string {
  return `/control/${encodeURIComponent(organizationAlias)}/tournaments/${encodeURIComponent(tournamentAlias)}`;
}

function sortedStages(stages: readonly StageResponse[]): readonly StageResponse[] {
  return [...stages].sort((left, right) => left.number - right.number);
}

/**
 * Derives prioritized Needs-Attention prompts strictly from existing tournament state:
 * 1. Live matches in progress (`live` cyan rail)
 * 2. Unseeded stages (`attention` amber rail)
 * 3. Stages awaiting qualification confirmation (`attention` amber rail)
 * 4. Pending registrations awaiting review (`attention` amber rail)
 * 5. Seeded stages with unscheduled/unpublished matches (`attention` amber rail)
 */
export function deriveTournamentAttentionItems(
  input: DeriveTournamentAttentionInput,
): readonly TournamentAttentionItem[] {
  const { organizationAlias, tournamentAlias, stages, liveMatches, pendingRegistrations, role } =
    input;
  const orgEncoded = encodeURIComponent(organizationAlias);
  const base = tournamentBasePath(organizationAlias, tournamentAlias);
  const ordered = sortedStages(stages);
  const items: TournamentAttentionItem[] = [];

  if (
    liveMatches !== undefined &&
    liveMatches > 0 &&
    hasControlCapability(role, 'org.operate-match')
  ) {
    items.push({
      id: 'live-matches',
      kind: 'live-matches',
      severity: 'live',
      badgeLabel: messages.tournamentHubAttentionLiveBadge,
      title: messages.tournamentHubAttentionLiveTitle,
      detail: messages.tournamentHubAttentionLiveDetail,
      detailValues: { count: liveMatches },
      ctaLabel: messages.tournamentHubAttentionLiveCta,
      href: `/control/${orgEncoded}/live`,
    });
  }

  if (hasControlCapability(role, 'org.manage-seeding')) {
    for (const stage of ordered) {
      if (!stage.seeded) {
        items.push({
          id: `unseeded-stage-${stage.number}`,
          kind: 'unseeded-stage',
          severity: 'attention',
          badgeLabel: messages.tournamentHubAttentionPendingBadge,
          title: messages.tournamentHubAttentionUnseededTitle,
          detail: messages.tournamentHubAttentionUnseededDetail,
          detailValues: { number: stage.number, name: stage.name },
          ctaLabel: messages.tournamentHubAttentionUnseededCta,
          href: `${base}/stages/${stage.number}/seeding`,
        });
      }
    }
  }

  if (hasControlCapability(role, 'org.manage-zones-groups')) {
    for (const stage of ordered) {
      if (stage.qualificationPending === true) {
        items.push({
          id: `qualification-pending-${stage.number}`,
          kind: 'qualification-pending',
          severity: 'attention',
          badgeLabel: messages.tournamentHubAttentionPendingBadge,
          title: messages.tournamentHubAttentionQualificationTitle,
          detail: messages.tournamentHubAttentionQualificationDetail,
          detailValues: { number: stage.number, name: stage.name },
          ctaLabel: messages.tournamentHubAttentionQualificationCta,
          href: `${base}/stages/${stage.number}/qualification`,
        });
      }
    }
  }

  if (
    pendingRegistrations !== undefined &&
    pendingRegistrations > 0 &&
    hasControlCapability(role, 'org.manage-registrations')
  ) {
    items.push({
      id: 'pending-registrations',
      kind: 'pending-registrations',
      severity: 'attention',
      badgeLabel: messages.tournamentHubAttentionPendingBadge,
      title: messages.tournamentHubAttentionRegistrationsTitle,
      detail: messages.tournamentHubAttentionRegistrationsDetail,
      detailValues: { count: pendingRegistrations },
      ctaLabel: messages.tournamentHubAttentionRegistrationsCta,
      href: `${base}/registrations`,
    });
  }

  if (hasControlCapability(role, 'org.manage-schedule')) {
    for (const stage of ordered) {
      const unscheduled = stage.unscheduledMatches ?? 0;
      if (unscheduled > 0) {
        items.push({
          id: `unscheduled-stage-${stage.number}`,
          kind: 'unscheduled-matches',
          severity: 'attention',
          badgeLabel: messages.tournamentHubAttentionPendingBadge,
          title: messages.tournamentHubAttentionUnscheduledTitle,
          detail: messages.tournamentHubAttentionUnscheduledDetail,
          detailValues: { number: stage.number, name: stage.name, count: unscheduled },
          ctaLabel: messages.tournamentHubAttentionUnscheduledCta,
          href: `${base}/stages/${stage.number}/schedule`,
        });
      }
    }
  }

  return items;
}

/**
 * Picks the single context-sensitive primary action for a stage operational card.
 */
export function resolveStagePrimaryAction(input: {
  readonly organizationAlias: string;
  readonly tournamentAlias: string;
  readonly stage: StageResponse;
  readonly role?: OrganizationRole;
}): StageActionLink {
  const { organizationAlias, tournamentAlias, stage, role } = input;
  const stageBase = `${tournamentBasePath(organizationAlias, tournamentAlias)}/stages/${stage.number}`;

  if (!stage.seeded && hasControlCapability(role, 'org.manage-seeding')) {
    return {
      id: 'seeding',
      label: messages.tournamentHubSeedStageAction,
      href: `${stageBase}/seeding`,
    };
  }
  if (
    stage.qualificationPending === true &&
    hasControlCapability(role, 'org.manage-zones-groups')
  ) {
    return {
      id: 'qualification',
      label: messages.tournamentHubConfirmQualificationAction,
      href: `${stageBase}/qualification`,
    };
  }
  return {
    id: 'hub',
    label: messages.tournamentHubOpenStageAction,
    href: stageBase,
  };
}

/**
 * Resolves secondary direct tool shortcuts for a stage card, filtered by operator capabilities
 * and omitting whichever destination is already promoted to the card's primary CTA.
 */
export function resolveStageSecondaryActions(input: {
  readonly organizationAlias: string;
  readonly tournamentAlias: string;
  readonly stage: StageResponse;
  readonly primaryActionId: StageActionLink['id'];
  readonly role?: OrganizationRole;
}): readonly StageActionLink[] {
  const { organizationAlias, tournamentAlias, stage, primaryActionId, role } = input;
  const base = tournamentBasePath(organizationAlias, tournamentAlias);
  const stageBase = `${base}/stages/${stage.number}`;

  const candidates: readonly (StageActionLink & {
    readonly capability?: OrganizationCapability;
  })[] = [
    { id: 'hub', label: messages.tournamentHubToolStage, href: stageBase },
    {
      id: 'seeding',
      label: messages.stageHubSeedingLink,
      href: `${stageBase}/seeding`,
      capability: 'org.manage-seeding',
    },
    {
      id: 'zones',
      label: messages.tournamentHubToolZones,
      href: `${stageBase}/zones`,
      capability: 'org.manage-zones-groups',
    },
    {
      id: 'schedule',
      label: messages.stageHubScheduleLink,
      href: `${stageBase}/schedule`,
      capability: 'org.manage-schedule',
    },
    {
      id: 'standings',
      label: messages.stageHubStandingsLink,
      href: `${stageBase}/standings`,
      capability: 'org.view-internal-standings',
    },
    {
      id: 'matches',
      label: messages.tournamentHubToolMatches,
      href: `${base}/matches-view?stageNumber=${stage.number}`,
      capability: 'org.view-internal-standings',
    },
  ];

  return candidates
    .filter(
      (link) =>
        link.id !== primaryActionId &&
        (link.capability === undefined || hasControlCapability(role, link.capability)),
    )
    .map(({ id, label, href }) => ({ id, label, href }));
}

/**
 * Resolves tournament-level shortcut links for the hub header toolbar.
 */
export function resolveTournamentQuickLinks(input: {
  readonly organizationAlias: string;
  readonly tournamentAlias: string;
  readonly role?: OrganizationRole;
}): readonly TournamentQuickLink[] {
  const { organizationAlias, tournamentAlias, role } = input;
  const orgEncoded = encodeURIComponent(organizationAlias);
  const tourEncoded = encodeURIComponent(tournamentAlias);
  const base = tournamentBasePath(organizationAlias, tournamentAlias);
  const links: TournamentQuickLink[] = [];

  if (hasControlCapability(role, 'org.manage-registrations')) {
    links.push({
      id: 'registrations',
      label: messages.tournamentHubLinkRegistrations,
      href: `${base}/registrations`,
    });
  }
  if (hasControlCapability(role, 'org.manage-tournament-lifecycle')) {
    links.push(
      {
        id: 'settings',
        label: messages.tournamentHubLinkSettings,
        href: `${base}/settings`,
      },
      {
        id: 'ruleset',
        label: messages.tournamentHubLinkRuleset,
        href: `${base}/ruleset`,
      },
    );
  }

  links.push(
    {
      id: 'public',
      label: messages.tournamentPublicSiteShort,
      href: `/${orgEncoded}/tournaments/${tourEncoded}`,
      externalSurface: true,
    },
    {
      id: 'tv',
      label: messages.tournamentTvDisplayShort,
      href: `/tv/${orgEncoded}/tournaments/${tourEncoded}`,
      externalSurface: true,
    },
  );

  return links;
}

/**
 * Computes tournament-wide operational KPIs from authoritative completion when available,
 * falling back to per-stage match sums when stages include counts.
 */
export function calculateTournamentHubSummary(input: {
  readonly stages: readonly StageResponse[];
  readonly completion?: TournamentCompletionResponse;
  readonly pendingRegistrations?: number;
}): TournamentHubSummary {
  const { stages, completion, pendingRegistrations } = input;
  const stageCount = stages.length;
  const seededStageCount = stages.filter((stage) => stage.seeded === true).length;

  const stagesWithCounts = stages.filter(
    (stage) => stage.totalMatches !== undefined && stage.resolvedMatches !== undefined,
  );
  const resolvedMatches =
    completion?.resolvedMatches ??
    (stagesWithCounts.length > 0
      ? stagesWithCounts.reduce((sum, stage) => sum + (stage.resolvedMatches ?? 0), 0)
      : undefined);
  const totalMatches =
    completion?.totalMatches ??
    (stagesWithCounts.length > 0
      ? stagesWithCounts.reduce((sum, stage) => sum + (stage.totalMatches ?? 0), 0)
      : undefined);

  return {
    stageCount,
    seededStageCount,
    ...(resolvedMatches === undefined ? {} : { resolvedMatches }),
    ...(totalMatches === undefined ? {} : { totalMatches }),
    ...(completion?.liveMatches === undefined ? {} : { liveMatches: completion.liveMatches }),
    ...(pendingRegistrations === undefined ? {} : { pendingRegistrations }),
  };
}
