import { EntrantName } from '../../components/ui/atoms/EntrantName.js';
import { EntrantEmblem } from '../../components/ui/molecules/EntrantEmblem.js';
import {
  finalRoundOf,
  formatSideSource,
  sourceMatchLabel,
  type SideSourceMessages,
} from '../../lib/side-source.js';
import { sideSourceLabelsFromControlIntl } from '../lib/matches-view-labels.js';
import { useEffect, useRef } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  DEFAULT_GEOMETRY,
  layoutBracket,
  canvasEntrantPath,
  zoomIn,
  zoomOut,
  type CanvasMatch,
  type LaidOutMatch,
  type PlacedBand,
} from '../lib/bracket-canvas.js';
import { Button } from './ui/atoms/button.js';
import { Icon } from './ui/atoms/icon.js';
import { Badge } from './ui/atoms/badge.js';
import { messages } from '../i18n/messages.en.js';
import { controlLinkClick } from '../lib/control-navigation.js';
import { clubEmblemUrl } from '../lib/api-client.js';
import { formatEntrant, formatEnum, formatMatchRef } from '../lib/presentation-formatting.js';

/** An undecided seat names its source, with the compact form for narrow nodes. */
function pendingSlotName(
  slot: LaidOutMatch['slots'][number],
  sourceLabels: SideSourceMessages,
  finalRound?: number,
): { readonly fullName: string; readonly abbreviation: string } {
  const text = formatSideSource(
    slot.source,
    sourceLabels,
    sourceMatchLabel(slot.source, sourceLabels, finalRound),
  );
  return { fullName: text.long, abbreviation: text.short };
}

/** A seated entrant's name; missing read-model data stays a translated label. */
function resolveSlotLabel(
  slot: LaidOutMatch['slots'][number],
  names: Readonly<Record<string, string>>,
  intl: ReturnType<typeof useIntl>,
  sourceLabels: SideSourceMessages,
): string {
  if (slot.entrantId === undefined) return sourceLabels.unknown;
  const resolved = names[slot.entrantId];
  return formatEntrant(intl, { displayName: resolved }).fullName;
}

/**
 * A6 — the bracket canvas.
 *
 * Draws the engine's structure and nothing else. Connectors come from the slot
 * sources the engine declared, so a losers' bracket that takes an entrant from
 * two places draws two lines because the engine said so, not because this file
 * knows what a losers' bracket is.
 *
 */
export function BracketCanvas({
  matches,
  zoom,
  onZoomChange,
  emptyMessage,
  matchUrl,
  focusMatchId,
  highlightEntrantId,
  onHighlightEntrant,
  names = {},
  organizationAlias,
  showBracketLabels = false,
  compactDoubleElimination = showBracketLabels,
  skeletonMode = false,
}: {
  readonly matches: readonly CanvasMatch[];
  readonly zoom: number;
  readonly onZoomChange?: (zoom: number) => void;
  readonly emptyMessage?: React.ReactNode;
  /** Builds a node's control-screen URL from its persisted match id. Absent nodes stay unlinked. */
  readonly matchUrl?: (persistedMatchId: string) => string;
  /**
   * The persisted match id (`persistedMatchId`, not the engine's structural label) to visually
   * emphasize and scroll into view on mount — a console page knows a match by its real id, never
   * by `WB-R2-M1`. A value naming no node's `persistedMatchId` is not an error — the canvas
   * simply renders with nothing emphasized.
   */
  readonly focusMatchId?: string;
  readonly highlightEntrantId?: string;
  readonly onHighlightEntrant?: (entrantId?: string) => void;
  readonly names?: Readonly<Record<string, string>>;
  readonly organizationAlias?: string;
  /** Label winners, losers, and grand-final bands in a double-elimination preview. */
  readonly showBracketLabels?: boolean;
  /** Place double-elimination as separated Upper/Lower bands with a centred Grand Final. */
  readonly compactDoubleElimination?: boolean;
  /** Replace entrants, structural ids, and scores with neutral slot skeletons. */
  readonly skeletonMode?: boolean;
}): React.JSX.Element {
  const intl = useIntl();
  const interactive = onHighlightEntrant !== undefined;
  const finalRound = finalRoundOf(
    matches.map((match) => ({ nodeKey: match.matchId, round: match.round })),
  );
  const hasSeries = matches.some((m) => m.series !== undefined);
  const layout = layoutBracket(
    matches,
    interactive
      ? { ...DEFAULT_GEOMETRY, nodeHeight: hasSeries ? 128 : 88 }
      : hasSeries
        ? { ...DEFAULT_GEOMETRY, nodeHeight: 104 }
        : DEFAULT_GEOMETRY,
    { compactDoubleElimination },
  );
  const path =
    highlightEntrantId === undefined ? undefined : canvasEntrantPath(matches, highlightEntrantId);
  const padding = DEFAULT_GEOMETRY.grid * 2;
  const canvasWidth = layout.width + padding;
  const canvasHeight = layout.height + padding;
  const scaledBoxStyle: React.CSSProperties = {
    position: 'relative',
    width: canvasWidth * zoom,
    height: canvasHeight * zoom,
    maxWidth: 'none',
  };
  const hasBandHeaders = layout.bands !== undefined && layout.bands.length > 0;
  const focusedNodeRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    focusedNodeRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    // Keyed on the focus target, not on layout/matches — re-scrolling on an unrelated
    // data refresh (a score updating) would yank the viewport for no reason.
  }, [focusMatchId]);

  return (
    <div
      style={wrapperStyle}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onHighlightEntrant?.(undefined);
      }}
    >
      {onHighlightEntrant !== undefined && (
        <p>
          <FormattedMessage {...messages.bracketHighlightHint} />
        </p>
      )}
      <div style={toolbarStyle}>
        <Button
          aria-label={intl.formatMessage(messages.bracketZoomOut)}
          onClick={() => onZoomChange?.(zoomOut(zoom))}
          type="button"
          variant="secondary"
        >
          <Icon name="zoom-out" />
        </Button>
        <span style={zoomLabelStyle}>{Math.round(zoom * 100)}%</span>
        <Button
          aria-label={intl.formatMessage(messages.bracketZoomIn)}
          onClick={() => onZoomChange?.(zoomIn(zoom))}
          type="button"
          variant="secondary"
        >
          <Icon name="zoom-in" />
        </Button>
      </div>

      {layout.matches.length === 0 ? (
        <p style={mutedStyle}>{emptyMessage ?? <FormattedMessage {...messages.bracketEmpty} />}</p>
      ) : (
        <div style={scrollStyle}>
          <div data-testid="bracket-zoom-bounds" style={scaledBoxStyle}>
            <div
              aria-label={intl.formatMessage(messages.bracketGroupLabel)}
              role="group"
              style={{
                position: 'relative',
                width: canvasWidth,
                height: canvasHeight,
                maxWidth: 'none',
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
              }}
            >
              <svg aria-hidden="true" height={canvasHeight} style={svgStyle} width={canvasWidth}>
                {layout.connectors.map((connector) => (
                  <polyline
                    fill="none"
                    key={`${connector.fromMatchId}->${connector.toMatchId}-${connector.kind}`}
                    points={connector.points.map((point) => `${point.x},${point.y}`).join(' ')}
                    stroke={
                      connector.kind === 'loser-of'
                        ? 'var(--cl-border-muted)'
                        : 'var(--cl-border-strong)'
                    }
                    strokeDasharray={connector.kind === 'loser-of' ? '4 4' : undefined}
                    strokeWidth={2}
                  />
                ))}
              </svg>

              {layout.bands?.map((band) => {
                const labelKey = BAND_LABEL_KEYS[band.bracket];
                if (labelKey === undefined) return null;
                return (
                  <div
                    data-bracket-band={band.bracket}
                    key={band.bracket}
                    role="presentation"
                    style={bandHeaderStyle(band)}
                  >
                    <Badge label={intl.formatMessage(labelKey)} variant="section" />
                  </div>
                );
              })}

              {layout.matches.map((node) => (
                <BracketNode
                  focused={focusMatchId !== undefined && node.persistedMatchId === focusMatchId}
                  focusedRef={
                    focusMatchId !== undefined && node.persistedMatchId === focusMatchId
                      ? focusedNodeRef
                      : undefined
                  }
                  href={
                    node.persistedMatchId === undefined
                      ? undefined
                      : matchUrl?.(node.persistedMatchId)
                  }
                  key={node.matchId}
                  node={node}
                  finalRound={finalRound}
                  pathState={
                    path?.size ? (path.has(node.matchId) ? 'included' : 'excluded') : undefined
                  }
                  highlightEntrantId={highlightEntrantId}
                  onHighlightEntrant={onHighlightEntrant}
                  names={names}
                  organizationAlias={organizationAlias}
                  showBracketLabel={
                    !hasBandHeaders &&
                    showBracketLabels &&
                    layout.matches.find((match) => match.bracket === node.bracket)?.matchId ===
                      node.matchId
                  }
                  skeletonMode={skeletonMode}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * One node, `<article>` normally, an `<a>` carrying the same `cl-chamfer`/positioning styles
 * when `href` resolves. `cl-chamfer` cuts its corners via `border-radius`/`corner-shape`, never
 * `clip-path`, precisely so a `cl-focusable` ring on the *same* element still traces the
 * chamfer — putting the ring on a separate rectangular wrapper around the card (an earlier
 * version of this) drew a ring that didn't match the card's shape at all.
 */
function BracketNode({
  focused,
  finalRound,
  focusedRef,
  href,
  node,
  pathState,
  highlightEntrantId,
  onHighlightEntrant,
  names,
  organizationAlias,
  showBracketLabel,
  skeletonMode,
}: {
  readonly focused: boolean;
  readonly finalRound?: number;
  /** Set only on the focused node, so `BracketCanvas` can scroll it into view on mount. */
  readonly focusedRef: React.RefObject<HTMLElement | null> | undefined;
  readonly href: string | undefined;
  readonly node: LaidOutMatch;
  readonly pathState?: 'included' | 'excluded';
  readonly highlightEntrantId?: string;
  readonly onHighlightEntrant?: (entrantId?: string) => void;
  readonly names: Readonly<Record<string, string>>;
  readonly organizationAlias: string | undefined;
  readonly showBracketLabel: boolean;
  readonly skeletonMode: boolean;
}): React.JSX.Element {
  const intl = useIntl();
  const interactive = onHighlightEntrant !== undefined;
  const sourceLabels = sideSourceLabelsFromControlIntl(intl);
  const title = formatMatchRef(intl, node.matchId, finalRound);
  const children = (
    <>
      <header style={nodeHeaderStyle}>
        {showBracketLabel && node.bracket === 'winners' && (
          <Badge label={intl.formatMessage(messages.stagePreviewUpperBracket)} variant="section" />
        )}
        {showBracketLabel && node.bracket === 'losers' && (
          <Badge label={intl.formatMessage(messages.stagePreviewLowerBracket)} variant="section" />
        )}
        {showBracketLabel && node.bracket === 'grand-final' && (
          <Badge label={intl.formatMessage(messages.stagePreviewGrandFinal)} variant="section" />
        )}
        {skeletonMode ? (
          <span aria-hidden="true" className="cl-bracket-node__title-skeleton" />
        ) : interactive && href !== undefined ? (
          <a className="cl-focusable" href={href} onClick={controlLinkClick(href)}>
            {title}
          </a>
        ) : (
          <span>{title}</span>
        )}
        {skeletonMode || node.format === undefined ? null : (
          <span className="cl-badge">{formatEnum(intl, 'format', node.format)}</span>
        )}
        {node.dropSourceRound !== undefined && (
          <Badge
            data-drop-source-round={node.dropSourceRound}
            label={intl.formatMessage(messages.stagePreviewDropFromUpper, {
              round: node.dropSourceRound,
            })}
            style={dropBadgeStyle}
            variant="eyebrow"
          />
        )}
        {node.conditional === 'bracket-reset' && (
          <Badge
            label={intl.formatMessage(messages.stagePreviewConditionalReset)}
            variant="section"
          />
        )}
      </header>
      {node.slots.map((slot, index) => (
        <div key={`${node.matchId}-${index}`} style={slot.pending ? pendingSlotStyle : slotStyle}>
          {skeletonMode ? (
            <span aria-hidden="true" className="cl-bracket-slot-skeleton" />
          ) : (
            <>
              {/* Named, never blank: "Ganador del WB-R1-M2" tells an
              operator what has to happen; an empty box reads as a bug. */}
              {interactive && slot.entrantId !== undefined ? (
                <span style={entrantSlotLabelStyle}>
                  {slot.clubId !== undefined && (
                    <EntrantEmblem
                      alt={resolveSlotLabel(slot, names, intl, sourceLabels)}
                      abbreviation={slot.abbreviation}
                      className="cl-bracket-slot-emblem"
                      control
                      decorative
                      size={24}
                      src={
                        organizationAlias !== undefined && slot.emblemObjectId !== undefined
                          ? clubEmblemUrl(organizationAlias, slot.clubId)
                          : undefined
                      }
                    />
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    className="cl-journey-name"
                    aria-label={intl.formatMessage(messages.bracketHighlightEntrant, {
                      entrant: resolveSlotLabel(slot, names, intl, sourceLabels),
                    })}
                    aria-pressed={highlightEntrantId === slot.entrantId}
                    onClick={() =>
                      onHighlightEntrant(
                        slot.entrantId === highlightEntrantId ? undefined : slot.entrantId,
                      )
                    }
                  >
                    {resolveSlotLabel(slot, names, intl, sourceLabels)}
                  </Button>
                </span>
              ) : (
                <span style={entrantSlotLabelStyle}>
                  {slot.clubId !== undefined && (
                    <EntrantEmblem
                      alt={resolveSlotLabel(slot, names, intl, sourceLabels)}
                      abbreviation={slot.abbreviation}
                      className="cl-bracket-slot-emblem"
                      control
                      decorative
                      size={24}
                      src={
                        organizationAlias !== undefined && slot.emblemObjectId !== undefined
                          ? clubEmblemUrl(organizationAlias, slot.clubId)
                          : undefined
                      }
                    />
                  )}
                  <EntrantName
                    pending={slot.pending}
                    {...(slot.pending
                      ? pendingSlotName(slot, sourceLabels, finalRound)
                      : { fullName: resolveSlotLabel(slot, names, intl, sourceLabels) })}
                  />
                </span>
              )}
              <span style={scoreStyle}>{slot.score ?? '—'}</span>
            </>
          )}
        </div>
      ))}
      {node.series !== undefined && (
        <div
          data-series-status={node.series.status === 'decided' ? 'decided' : 'undecided'}
          style={seriesIndicatorStyle}
        >
          <div style={seriesIndicatorHeaderStyle}>
            <span style={seriesScoreStyle}>
              <FormattedMessage
                {...messages.bracketSeriesScore}
                values={{
                  home: node.series.homeGamesWon,
                  away: node.series.awayGamesWon,
                }}
              />
            </span>
            <Badge
              label={intl.formatMessage(
                node.series.status === 'decided'
                  ? messages.bracketSeriesDecided
                  : messages.bracketSeriesPending,
              )}
            />
          </div>
          {node.series.status === 'decided' &&
            node.series.games.some((game) => game.status === 'not-required') && (
              <span data-testid="series-anulled" style={seriesLegsStyle}>
                <FormattedMessage
                  {...messages.bracketSeriesAnulled}
                  values={{
                    count: node.series.games.filter((game) => game.status === 'not-required')
                      .length,
                    legs: node.series.games
                      .filter((game) => game.status === 'not-required')
                      .map((game) => game.number)
                      .join(', '),
                  }}
                />
              </span>
            )}
          {node.series.status !== 'decided' &&
            node.series.games.some(
              (game) => game.status === 'scheduled' || game.status === 'in-progress',
            ) && (
              <span data-testid="series-remaining" style={seriesLegsStyle}>
                <FormattedMessage
                  {...messages.bracketSeriesRemaining}
                  values={{
                    count: node.series.games.filter(
                      (game) => game.status === 'scheduled' || game.status === 'in-progress',
                    ).length,
                    legs: node.series.games
                      .filter(
                        (game) => game.status === 'scheduled' || game.status === 'in-progress',
                      )
                      .map((game) => game.number)
                      .join(', '),
                  }}
                />
              </span>
            )}
        </div>
      )}
    </>
  );

  const positionStyle: React.CSSProperties = {
    position: 'absolute',
    left: node.x,
    top: node.y,
    width: node.width,
    minHeight: node.height,
    // Same treatment the public bracket-context panel gives its focused node — one
    // "look here" cue reused across both surfaces, not two different ones to learn.
    ...(focused ? { borderWidth: 2, borderColor: 'var(--cl-border-accent)' } : {}),
  };

  if (href === undefined || interactive) {
    return (
      <article
        className={NODE_CLASS_NAME}
        data-bracket={node.bracket}
        data-focused={focused ? 'true' : undefined}
        data-match={node.matchId}
        data-entrant-path={pathState}
        ref={focusedRef as React.RefObject<HTMLElement>}
        style={{ ...positionStyle, ...nodeContentStyle }}
      >
        {children}
      </article>
    );
  }

  return (
    <a
      className={`${NODE_CLASS_NAME} cl-focusable`}
      data-bracket={node.bracket}
      data-focused={focused ? 'true' : undefined}
      data-match={node.matchId}
      data-entrant-path={pathState}
      href={href}
      onClick={controlLinkClick(href)}
      ref={focusedRef as React.RefObject<HTMLAnchorElement>}
      style={{
        ...positionStyle,
        ...nodeContentStyle,
        color: 'inherit',
        textDecoration: 'none',
      }}
    >
      {children}
    </a>
  );
}

const BAND_LABEL_KEYS: Readonly<Record<string, (typeof messages)['stagePreviewUpperBracket']>> = {
  winners: messages.stagePreviewUpperBracket,
  losers: messages.stagePreviewLowerBracket,
  'grand-final': messages.stagePreviewGrandFinal,
};

function bandHeaderStyle(band: PlacedBand): React.CSSProperties {
  return {
    position: 'absolute',
    left: band.x,
    top: band.y,
    minWidth: band.width,
    maxWidth: 'none',
    display: 'flex',
    alignItems: 'center',
  };
}

/** Shared so the source only names `cl-card` once — see check-ui-ownership.mjs's per-file ratchet. */
const NODE_CLASS_NAME = 'cl-card cl-chamfer';

const nodeContentStyle: React.CSSProperties = {
  padding: 'var(--cl-space-2)',
  display: 'grid',
  gap: 2,
  overflow: 'hidden',
};

const wrapperStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: 'var(--cl-space-3)',
};
const toolbarStyle: React.CSSProperties = {
  display: 'flex',
  gap: 'var(--cl-space-2)',
  alignItems: 'center',
};
const zoomLabelStyle: React.CSSProperties = {
  fontFamily: 'var(--cl-font-mono)',
  minWidth: '3ch',
  textAlign: 'center',
};
const scrollStyle: React.CSSProperties = { overflow: 'auto', maxHeight: '70vh' };
const svgStyle: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  pointerEvents: 'none',
  maxWidth: 'none',
  overflow: 'visible',
};
const nodeHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 'var(--cl-space-1)',
  fontFamily: 'var(--cl-font-mono)',
  fontSize: 'var(--cl-font-size-xs)',
  color: 'var(--cl-text-muted)',
};
const dropBadgeStyle: React.CSSProperties = {
  flexShrink: 0,
  whiteSpace: 'nowrap',
};
const slotStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  gap: 'var(--cl-space-2)',
  fontSize: 'var(--cl-font-size-sm)',
};
const entrantSlotLabelStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 'var(--cl-space-1)',
  minWidth: 0,
};
const pendingSlotStyle: React.CSSProperties = {
  ...slotStyle,
  color: 'var(--cl-text-muted)',
  borderLeft: '2px dashed var(--cl-border-muted)',
  paddingLeft: 'var(--cl-space-2)',
};
const scoreStyle: React.CSSProperties = { fontFamily: 'var(--cl-font-mono)' };
const mutedStyle: React.CSSProperties = {
  color: 'var(--cl-text-muted)',
  fontFamily: 'var(--cl-font-mono)',
  fontSize: 'var(--cl-font-size-xs)',
};
const seriesIndicatorStyle: React.CSSProperties = {
  display: 'grid',
  gap: 'var(--cl-space-1)',
  borderTop: '1px solid var(--cl-border-muted)',
  paddingTop: 'var(--cl-space-1)',
  marginTop: 'var(--cl-space-1)',
  fontSize: 'var(--cl-font-size-xs)',
  fontFamily: 'var(--cl-font-mono)',
};
const seriesIndicatorHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};
const seriesScoreStyle: React.CSSProperties = {
  fontWeight: 'var(--cl-weight-bold)',
};
const seriesLegsStyle: React.CSSProperties = {
  color: 'var(--cl-text-muted)',
};
