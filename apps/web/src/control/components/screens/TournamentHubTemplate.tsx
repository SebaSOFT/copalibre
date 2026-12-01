import type { TournamentCompletionResponse } from '@copalibre/contracts';
import type { OrganizationRole } from '@copalibre/domain';
import { FormattedMessage, useIntl } from 'react-intl';
import type { StageResponse } from '../../lib/api-client.js';
import { controlLinkClick } from '../../lib/control-navigation.js';
import { LIFECYCLE_PRESENTATION, type TournamentLifecycle } from '../../lib/dashboard.js';
import { formatEnum } from '../../lib/presentation-formatting.js';
import {
  calculateTournamentHubSummary,
  deriveTournamentAttentionItems,
  resolveStagePrimaryAction,
  resolveStageSecondaryActions,
  resolveTournamentQuickLinks,
} from '../../lib/tournament-hub.js';
import { messages } from '../../i18n/messages.en.js';
import { Badge } from '../ui/atoms/badge.js';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '../ui/atoms/card.js';
import { Inline } from '../ui/atoms/layout/inline.js';
import { Stack } from '../ui/atoms/layout/stack.js';
import { LinkButton } from '../ui/atoms/link-button.js';
import { RatioBar } from '../ui/atoms/ratio-bar.js';
import { ListScreenLayout } from '../ui/layouts/list-screen-layout.js';
import { MetricStrip, type MetricStripEntry } from '../ui/molecules/metric-strip.js';

const LIFECYCLE_BADGE_CLASS: Readonly<Record<TournamentLifecycle, string>> = {
  live: 'cl-badge--live',
  'in-progress': 'cl-badge--muted',
  upcoming: 'cl-badge--upcoming',
  draft: 'cl-badge--upcoming',
  finished: 'cl-badge--final',
};

/**
 * The Tournament operational command center: status KPIs, tournament shortcuts,
 * prioritized Needs-Attention actions, and Stage Operational Cards.
 * Purely presentational — `TournamentHubPage` owns all data reads.
 */
export function TournamentHubTemplate({
  organizationAlias,
  tournamentAlias,
  tournamentName,
  stages,
  lifecycle,
  completion,
  pendingRegistrations,
  role,
}: {
  readonly organizationAlias: string;
  readonly tournamentAlias: string;
  readonly tournamentName?: string;
  readonly stages: readonly StageResponse[];
  readonly lifecycle?: TournamentLifecycle;
  readonly completion?: TournamentCompletionResponse;
  readonly pendingRegistrations?: number;
  readonly role?: OrganizationRole;
}): React.JSX.Element {
  const intl = useIntl();

  const titleNode = tournamentName?.trim() || intl.formatMessage(messages.tournamentHubTitle);
  const summary = calculateTournamentHubSummary({
    stages,
    completion,
    pendingRegistrations,
  });
  const attentionItems = deriveTournamentAttentionItems({
    organizationAlias,
    tournamentAlias,
    stages,
    liveMatches: summary.liveMatches,
    pendingRegistrations,
    role,
  });
  const quickLinks = resolveTournamentQuickLinks({
    organizationAlias,
    tournamentAlias,
    role,
  });
  const unavailableLabel = intl.formatMessage(messages.analyticsNoData);

  const kpiMetrics: readonly MetricStripEntry[] = [
    {
      key: 'resolved-matches',
      label: intl.formatMessage(messages.tournamentHubKpiResolvedMatches),
      value:
        summary.resolvedMatches !== undefined && summary.totalMatches !== undefined
          ? intl.formatMessage(messages.analyticsMatchProgress, {
              resolved: summary.resolvedMatches,
              total: summary.totalMatches,
            })
          : undefined,
      unavailableLabel,
      sourceField: 'resolvedMatches',
    },
    {
      key: 'stages',
      label: intl.formatMessage(messages.tournamentHubKpiStages),
      value: summary.stageCount,
      unavailableLabel,
      sourceField: 'stages',
    },
    {
      key: 'pending-registrations',
      label: intl.formatMessage(messages.tournamentHubKpiPendingRegistrations),
      value: summary.pendingRegistrations,
      unavailableLabel,
      sourceField: 'pendingRegistrations',
    },
    {
      key: 'live-matches',
      label: intl.formatMessage(messages.tournamentHubKpiLiveMatches),
      value: summary.liveMatches,
      unavailableLabel,
      sourceField: 'liveMatches',
    },
  ];

  const headerActionsNode = (
    <Inline align="center" className="cl-tournament-hub__quick-links" gap="2" wrap>
      {lifecycle !== undefined && (
        <Badge
          className={LIFECYCLE_BADGE_CLASS[lifecycle]}
          data-testid="tournament-hub-lifecycle-badge"
          dot={lifecycle === 'live'}
          label={intl.formatMessage(LIFECYCLE_PRESENTATION[lifecycle].label)}
        />
      )}
      {quickLinks.map((link) => (
        <LinkButton
          className="cl-tournament-hub__quick-link"
          href={link.href}
          key={link.id}
          onClick={link.externalSurface ? undefined : controlLinkClick(link.href)}
          variant="secondary"
        >
          {intl.formatMessage(link.label)}
        </LinkButton>
      ))}
    </Inline>
  );

  const orderedStages = [...stages].sort((left, right) => left.number - right.number);

  const listingNode = (
    <Stack className="cl-tournament-hub" gap="6">
      <section
        aria-label={intl.formatMessage(messages.tournamentHubOverviewLabel)}
        className="cl-tournament-hub__overview"
      >
        <MetricStrip
          ariaLabel={intl.formatMessage(messages.tournamentHubKpiStripLabel)}
          metrics={kpiMetrics}
        />
      </section>

      <section
        aria-label={intl.formatMessage(messages.tournamentHubAttentionHeading)}
        className="cl-tournament-hub__attention"
      >
        <Stack gap="3">
          <h2 className="cl-card__title">
            <FormattedMessage {...messages.tournamentHubAttentionHeading} />
          </h2>
          {attentionItems.length > 0 ? (
            <ul className="cl-tournament-hub__attention-list">
              {attentionItems.map((item) => (
                <li key={item.id}>
                  <Card
                    className={`cl-tournament-hub__attention-card cl-tournament-hub__attention-card--${item.severity}`}
                  >
                    <CardContent className="cl-tournament-hub__attention-content">
                      <Stack className="cl-tournament-hub__attention-copy" gap="1">
                        <Inline align="center" gap="2" wrap>
                          <Badge
                            className={
                              item.severity === 'live' ? 'cl-badge--live' : 'cl-badge--upcoming'
                            }
                            dot={item.severity === 'live'}
                            label={intl.formatMessage(item.badgeLabel)}
                          />
                          <strong className="cl-tournament-hub__attention-title">
                            {intl.formatMessage(item.title, item.detailValues)}
                          </strong>
                        </Inline>
                        <p className="cl-card__description cl-tournament-hub__attention-detail">
                          {intl.formatMessage(item.detail, item.detailValues)}
                        </p>
                      </Stack>
                      <LinkButton
                        className="cl-tournament-hub__attention-cta"
                        href={item.href}
                        onClick={controlLinkClick(item.href)}
                        variant="primary"
                      >
                        {intl.formatMessage(item.ctaLabel)}
                      </LinkButton>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          ) : (
            stages.length > 0 && (
              <Card className="cl-tournament-hub__all-clear">
                <CardContent className="cl-tournament-hub__all-clear-content">
                  <Badge
                    className="cl-badge--verified"
                    label={intl.formatMessage(messages.tournamentHubAllClearBadge)}
                  />
                  <p className="cl-card__description">
                    <FormattedMessage {...messages.tournamentHubAllClearNote} />
                  </p>
                </CardContent>
              </Card>
            )
          )}
        </Stack>
      </section>

      <section
        aria-label={intl.formatMessage(messages.tournamentHubStagesHeading)}
        className="cl-tournament-hub__stages"
      >
        <Stack gap="3">
          <h2 className="cl-card__title">
            <FormattedMessage {...messages.tournamentHubStagesHeading} />
          </h2>
          {orderedStages.length === 0 ? (
            <Card aria-label={intl.formatMessage(messages.tournamentHubStagesHeading)}>
              <CardContent>
                <p className="cl-card__description">
                  <FormattedMessage {...messages.tournamentHubEmpty} />
                </p>
              </CardContent>
            </Card>
          ) : (
            <div
              className={`cl-tournament-hub__stage-grid${
                orderedStages.length === 1 ? ' cl-tournament-hub__stage-grid--single' : ''
              }`}
            >
              {orderedStages.map((stage) => {
                const stageHubHref = `/control/${encodeURIComponent(organizationAlias)}/tournaments/${encodeURIComponent(tournamentAlias)}/stages/${stage.number}`;
                const primaryAction = resolveStagePrimaryAction({
                  organizationAlias,
                  tournamentAlias,
                  stage,
                  role,
                });
                const secondaryActions = resolveStageSecondaryActions({
                  organizationAlias,
                  tournamentAlias,
                  stage,
                  primaryActionId: primaryAction.id,
                  role,
                });
                const totalMatches = stage.totalMatches;
                const resolvedMatches = stage.resolvedMatches;
                const hasMatchCounts = totalMatches !== undefined && resolvedMatches !== undefined;
                const unscheduled = stage.unscheduledMatches ?? 0;

                return (
                  <Card
                    aria-label={stage.name}
                    className="cl-tournament-hub__stage-card"
                    key={stage.number}
                  >
                    <CardHeader className="cl-tournament-hub__stage-header">
                      <Stack className="cl-tournament-hub__stage-heading" gap="2">
                        <Inline align="center" gap="2" wrap>
                          <Badge
                            label={intl.formatMessage(messages.tournamentHubStageTag, {
                              number: stage.number,
                            })}
                            variant="eyebrow"
                          />
                          <Badge
                            label={formatEnum(intl, 'format', stage.format)}
                            variant="eyebrow"
                          />
                        </Inline>
                        <CardTitle className="cl-tournament-hub__stage-title" level={3}>
                          <a
                            aria-label={intl.formatMessage(messages.tournamentHubOpenStage, {
                              number: stage.number,
                              name: stage.name,
                            })}
                            className="cl-focusable cl-tournament-hub__stage-title-link"
                            href={stageHubHref}
                            onClick={controlLinkClick(stageHubHref)}
                          >
                            {stage.name}
                          </a>
                        </CardTitle>
                      </Stack>
                      <Badge
                        className={stage.seeded ? 'cl-badge--verified' : 'cl-badge--upcoming'}
                        label={intl.formatMessage(
                          stage.seeded
                            ? messages.tournamentHubSeeded
                            : messages.tournamentHubUnseeded,
                        )}
                      />
                    </CardHeader>

                    <CardContent className="cl-tournament-hub__stage-body">
                      {hasMatchCounts && totalMatches > 0 ? (
                        <RatioBar
                          label={intl.formatMessage(messages.tournamentHubStageProgressLabel, {
                            name: stage.name,
                          })}
                          max={totalMatches}
                          value={resolvedMatches}
                          valueLabel={intl.formatMessage(messages.analyticsMatchProgress, {
                            resolved: resolvedMatches,
                            total: totalMatches,
                          })}
                        />
                      ) : (
                        <p className="cl-card__description cl-tournament-hub__stage-meta">
                          <FormattedMessage {...messages.tournamentHubNoMatchesYet} />
                        </p>
                      )}
                      {unscheduled > 0 && (
                        <p className="cl-card__description cl-tournament-hub__stage-meta">
                          <FormattedMessage
                            {...messages.tournamentHubStageUnscheduledNote}
                            values={{ count: unscheduled }}
                          />
                        </p>
                      )}
                    </CardContent>

                    <CardFooter className="cl-tournament-hub__stage-footer">
                      <LinkButton
                        className="cl-tournament-hub__primary-cta"
                        href={primaryAction.href}
                        onClick={controlLinkClick(primaryAction.href)}
                        variant="primary"
                      >
                        {intl.formatMessage(primaryAction.label)}
                      </LinkButton>
                      {secondaryActions.length > 0 && (
                        <Inline className="cl-tournament-hub__tool-links" gap="2" wrap>
                          {secondaryActions.map((tool) => (
                            <LinkButton
                              className="cl-tournament-hub__tool-link"
                              href={tool.href}
                              key={tool.id}
                              onClick={controlLinkClick(tool.href)}
                              variant="secondary"
                            >
                              {intl.formatMessage(tool.label)}
                            </LinkButton>
                          ))}
                        </Inline>
                      )}
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </Stack>
      </section>
    </Stack>
  );

  return <ListScreenLayout actions={headerActionsNode} listing={listingNode} title={titleNode} />;
}
