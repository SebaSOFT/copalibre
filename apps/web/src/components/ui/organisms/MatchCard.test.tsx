import { jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { matchCardLabels, publicIntl, sideSourceLabels } from '../../../lib/i18n/public-intl.js';
import { formatTimestamp } from '../../../lib/format-timestamp.js';
import { MatchCard, resolveCompactEntrant } from './MatchCard.js';
import { withSourceDepth, type MatchCardData } from '../../../lib/matches-view.js';
import type { MatchCardLabels } from '../../../lib/i18n/public-intl.js';

const labels: MatchCardLabels = {
  matchHeading: 'Match {match}',
  sideSource: sideSourceLabels(publicIntl('en')),
  state: {
    live: 'LIVE',
    upcoming: 'UPCOMING',
    final: 'FINAL',
    disputed: 'DISPUTED',
    winner: 'WON',
    loser: 'LOST',
    tbd: 'TBD',
    cancelled: 'CANCELLED',
  },
  filters: { all: 'All', live: 'Live', upcoming: 'Upcoming', final: 'Final' },
  empty: 'No matches in this scope yet.',
  clockAriaLabel: 'Elapsed time: {time}',
  venueAriaLabel: 'Venue: {venue}',
  latestEventAriaLabel: 'Latest event: {event}',
  zoneGroupAriaLabel: 'Zone/group: {scope}',
  positionInGroup: '{group} — position #{position}',
  position: 'Position #{position}',
  fullTraceHeading: 'Full standings comparator trace',
  seriesAriaLabel: 'Best of {bestOf} series: {home} to {away}',
  seriesPending: 'Series undecided at {home}–{away}',
  seriesDecided: '{winner} won the series',
  seriesAggregate: 'On aggregate {home}–{away}',
};

function baseMatch(overrides: Partial<MatchCardData> = {}): MatchCardData {
  return {
    matchId: 'match-1',
    stageNumber: 1,
    matchNumber: 1,
    state: 'upcoming',
    homeName: 'Norte',
    awayName: 'Sur',
    ...overrides,
  };
}

describe('MatchCard', () => {
  it('gives the title its own truncating slot with the full title as its tooltip, linked or not', () => {
    const { container, rerender } = render(
      <MatchCard
        match={baseMatch({
          state: 'final',
          homeScore: 2,
          awayScore: 1,
          groupName: 'Cuartos de final 1',
        })}
        labels={labels}
        locale="en"
        outcome={{ kind: 'won', label: 'Won' }}
      />,
    );

    const title = container.querySelector('.cl-match-card__title');
    expect(title?.textContent).toBe('Cuartos de final 1');
    expect(title?.getAttribute('title')).toBe('Cuartos de final 1');
    expect(
      container.querySelector('.cl-match-card__header .cl-match-card__outcome'),
    ).not.toBeNull();

    rerender(
      <MatchCard
        match={baseMatch({ state: 'final', homeScore: 2, awayScore: 1, groupName: 'Grupo A' })}
        labels={labels}
        locale="en"
        reportUrl="/report/1"
      />,
    );
    expect(
      container.querySelector('a.cl-match-card__report-link .cl-match-card__title')?.textContent,
    ).toBe('Grupo A');
  });

  it('renders outcomes with matching tone classes and omits badge when absent', () => {
    const cases = [
      ['won', 'cl-badge--positive', 'Won'],
      ['drawn', 'cl-badge--muted', 'Drawn'],
      ['lost', 'cl-badge--negative', 'Lost'],
    ] as const;

    const { container, rerender } = render(
      <MatchCard
        match={baseMatch({ state: 'final', homeScore: 2, awayScore: 1 })}
        labels={labels}
        locale="en"
      />,
    );
    expect(container.querySelector('.cl-match-card__outcome')).toBeNull();

    for (const [kind, toneClass, label] of cases) {
      rerender(
        <MatchCard
          match={baseMatch({ state: 'final', homeScore: 2, awayScore: 1 })}
          labels={labels}
          locale="en"
          outcome={{ kind, label }}
        />,
      );
      const badge = container.querySelector('.cl-match-card__outcome');
      expect(badge?.textContent).toBe(label);
      expect(badge?.classList.contains(toneClass)).toBe(true);
    }
  });

  it('uses the requested opaque surface band while leaving other cards at their default', () => {
    const { container } = render(
      <>
        <MatchCard
          match={baseMatch({ matchId: 'panel' })}
          labels={labels}
          locale="en"
          band="panel"
        />
        <MatchCard match={baseMatch({ matchId: 'base' })} labels={labels} locale="en" band="base" />
        <MatchCard match={baseMatch({ matchId: 'default' })} labels={labels} locale="en" />
      </>,
    );
    expect(container.querySelector('[data-match="panel"]')?.classList.contains('cl-band')).toBe(
      true,
    );
    expect(
      container.querySelector('[data-match="base"]')?.classList.contains('cl-band--base'),
    ).toBe(true);
    expect(container.querySelector('[data-match="default"]')?.classList.contains('cl-band')).toBe(
      false,
    );
  });

  it('shows heading depth, clock, live dot, tabular scores, and omits dashes when upcoming', () => {
    const { container, rerender } = render(
      <MatchCard headingLevel={3} match={baseMatch()} labels={labels} locale="en" />,
    );
    expect(screen.getByRole('heading', { level: 3, name: 'Match 1' })).toBeDefined();
    expect(container.querySelectorAll('.cl-match-card__side .cl-stat-tile__value')).toHaveLength(0);
    expect(screen.queryByTitle(/Elapsed time/)).toBeNull();

    rerender(
      <MatchCard
        match={baseMatch({ state: 'live', clockSeconds: 4726 })}
        labels={labels}
        locale="en"
      />,
    );
    expect(screen.getByTitle('Elapsed time: 78:46').textContent).toBe('78:46');
    const badge = container.querySelector('.cl-match-card__header .cl-badge');
    expect(badge?.querySelectorAll('.cl-live-dot')).toHaveLength(1);
    expect(badge?.textContent).toContain('LIVE');
    expect(
      [...container.querySelectorAll('.cl-match-card__side .cl-stat-tile__value')].map(
        (score) => score.textContent,
      ),
    ).toEqual(['0', '0']);

    rerender(
      <MatchCard match={baseMatch({ homeScore: 10, awayScore: 8 })} labels={labels} locale="en" />,
    );
    expect(
      [...container.querySelectorAll('.cl-match-card__side .cl-tabular-nums')].map(
        (score) => score.textContent,
      ),
    ).toEqual(['10', '8']);

    rerender(
      <MatchCard compact match={baseMatch({ state: 'live' })} labels={labels} locale="en" />,
    );
    expect(container.querySelector('.cl-match-card__compact-content')?.textContent).toContain(
      'Norte 0',
    );
    expect(container.querySelector('.cl-match-card__compact-content')?.textContent).toContain(
      '0 Sur',
    );
  });

  it('titles group and knockout matches appropriately and shows or omits venue line', () => {
    const { rerender } = render(
      <MatchCard
        headingLevel={3}
        match={baseMatch({
          matchNumber: 14,
          zoneName: 'Zona 1',
          groupName: 'Grupo A',
          venueName: 'Cancha 1',
        })}
        labels={{ ...labels, roundHeading: 'Round {round}' }}
        locale="en"
        reportUrl="/report"
      />,
    );

    expect(
      screen.getByRole('heading', { level: 3, name: 'Grupo A · Match 14: Norte vs Sur' }),
    ).toBeDefined();
    expect(screen.getByText('Match 14').classList.contains('cl-match-card__number')).toBe(true);
    // The scope line keeps the zone and does not repeat the group the title names.
    expect(screen.getByTitle('Zone/group: Zona 1').textContent).toBe('Zona 1');
    expect(screen.getByTitle('Venue: Cancha 1').textContent).toBe('Cancha 1');

    rerender(
      <MatchCard
        headingLevel={3}
        match={baseMatch({ matchNumber: 33, nodeKey: 'SE-R2-M1', round: 2, sourceFinalRound: 3 })}
        labels={labels}
        locale="en"
      />,
    );
    expect(screen.getByRole('heading', { level: 3, name: 'Semi-final 1 Match 33' })).toBeDefined();
    expect(screen.queryByTitle(/^Venue:/)).toBeNull();
  });

  it('shows zone and position on played matches, omits rankings while upcoming, and renders series cross', () => {
    const { rerender } = render(
      <MatchCard
        match={baseMatch({
          state: 'final',
          zoneName: 'Group B',
          homePosition: 1,
          awayPosition: 2,
        })}
        labels={labels}
        locale="en"
      />,
    );
    expect(screen.getByTitle('Zone/group: Group B').textContent).toBe('Group B');
    expect(screen.getByTitle('Position #1')).toBeDefined();
    expect(screen.getByTitle('Position #2')).toBeDefined();
    expect(screen.queryByText(/Series undecided|won the series/)).toBeNull();

    rerender(
      <MatchCard
        match={baseMatch({ homePosition: 1, awayPosition: 2 })}
        labels={labels}
        locale="en"
      />,
    );
    expect(screen.queryByTitle(/^Position/)).toBeNull();

    rerender(
      <MatchCard
        match={baseMatch({
          series: {
            span: 5,
            games: [{ number: 1, status: 'finalized', winner: 'home' }],
            homeGamesWon: 1,
            awayGamesWon: 0,
            status: 'undecided',
            explanation: 'undecided',
          },
        })}
        labels={labels}
        locale="en"
      />,
    );
    expect(screen.getByText('Series undecided at 1–0')).toBeDefined();
    expect(screen.getByTitle('Best of 5 series: 1 to 0')).toBeDefined();
    expect(screen.queryByTitle(/^Position/)).toBeNull();
  });

  it('omits standings tie-break and controls comparator trace panel visibility', () => {
    const esLabels = matchCardLabels(publicIntl('es'));
    const { container, rerender } = render(
      <MatchCard
        match={baseMatch({ state: 'final', decidingFactorCode: 'goal-average' })}
        labels={esLabels}
        locale="es"
      />,
    );
    expect(container.textContent).not.toContain('Promedio de goles');
    expect(container.querySelector('.cl-match-card__deciding-factor')).toBeNull();
    expect(screen.queryByText('Full standings comparator trace')).toBeNull();

    rerender(
      <MatchCard
        match={baseMatch({
          state: 'final',
          homeTrace: [
            'Rule 1 (Points): tied → tied-proceed',
            'Rule 2 (Head-to-head): a=1 → resolved',
          ],
        })}
        labels={labels}
        locale="en"
      />,
    );
    expect(screen.getByText('Full standings comparator trace')).toBeDefined();
    expect(screen.getByText('Rule 2 (Head-to-head): a=1 → resolved')).toBeDefined();
  });

  it('links the heading and makes the rest of the card a click target', () => {
    const { container } = render(
      <MatchCard
        match={baseMatch()}
        labels={labels}
        locale="en"
        reportUrl="/liga/tournaments/x/stages/1/matches/1"
      />,
    );
    expect(screen.getByRole('link').getAttribute('href')).toBe(
      '/liga/tournaments/x/stages/1/matches/1',
    );
    expect(screen.getByRole('link').getAttribute('aria-label')).toBe('Match 1: Norte vs Sur');
    expect(container.querySelector('.cl-match-card__heading a')).not.toBeNull();
    expect(container.querySelector('.cl-match-card')?.closest('a')).toBeNull();
  });

  it('renders badge and scheduled timestamps across locales and organization time zones', () => {
    const instant = '2025-05-18T15:30:00.000Z';
    const { container, rerender } = render(
      <MatchCard
        match={baseMatch({ state: 'final', scheduledAt: instant })}
        labels={labels}
        locale="es-AR"
      />,
    );
    expect(
      screen.getByText('FINAL').closest('.cl-badge')?.classList.contains('cl-state--positive'),
    ).toBe(true);
    const timestamp = container.querySelector('time.cl-responsive-timestamp');
    expect(timestamp?.getAttribute('datetime')).toBe(instant);
    expect(timestamp?.textContent).not.toContain('2025-05-18T');
    const expectedMonth = new Intl.DateTimeFormat('es-AR', { month: 'short' }).format(
      new Date(instant),
    );
    expect(timestamp?.textContent).toContain(expectedMonth);

    const nightInstant = '2025-05-18T03:30:00.000Z';
    const timeZone = 'America/Argentina/Buenos_Aires';
    rerender(
      <MatchCard
        match={baseMatch({ scheduledAt: nightInstant })}
        labels={labels}
        locale="en"
        timeZone={timeZone}
      />,
    );
    const expected = new Intl.DateTimeFormat('en', {
      dateStyle: 'full',
      timeStyle: 'short',
      timeZone,
    }).format(new Date(nightInstant));
    expect(container.querySelector('time.cl-responsive-timestamp')?.getAttribute('title')).toBe(
      expected,
    );

    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-11-20T12:00:00.000Z'));
    try {
      rerender(
        <MatchCard
          match={baseMatch({ scheduledAt: '2026-11-19T00:15:00.000Z' })}
          labels={labels}
          locale="es"
          timeZone={timeZone}
        />,
      );
      const text = container.querySelector('time.cl-responsive-timestamp')?.textContent ?? '';
      expect(text).toContain('18');
      expect(text).toContain('21:15');
      expect(text).not.toContain('19');
      expect(text).not.toContain('00:15');
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('MatchCard undecided sides', () => {
  const semi = (position: number): MatchCardData =>
    baseMatch({ matchId: `sf${position}`, nodeKey: `SE-R2-M${position}`, round: 2 });
  const final = baseMatch({
    matchId: 'final',
    nodeKey: 'SE-R3-M1',
    round: 3,
    homeName: undefined,
    awayName: undefined,
    homeSource: { kind: 'winner-of', nodeKey: 'SE-R2-M1', round: 2, position: 1 },
    awaySource: { kind: 'winner-of', nodeKey: 'SE-R2-M2', round: 2, position: 2 },
  });

  it('names undecided sides, partial decided side, placement labels, and compact ticker source', () => {
    const [, , card] = withSourceDepth([semi(1), semi(2), final]);
    if (!card) throw new Error('missing final');
    const { container, rerender } = render(<MatchCard match={card} labels={labels} locale="en" />);

    expect(screen.getByText('Winner of Semi-final 1')).toBeDefined();
    expect(screen.getByText('Winner of Semi-final 2')).toBeDefined();
    expect(container.querySelectorAll('.cl-entrant-name--pending')).toHaveLength(2);
    expect(screen.queryByText('TBD')).toBeNull();

    const [, , partialCard] = withSourceDepth([semi(1), semi(2), { ...final, homeName: 'Norte' }]);
    if (!partialCard) throw new Error('missing partial final');
    rerender(<MatchCard match={partialCard} labels={labels} locale="en" />);
    expect(screen.getByText('Norte')).toBeDefined();
    expect(screen.getByText('Winner of Semi-final 2')).toBeDefined();
    expect(container.querySelectorAll('.cl-entrant-name--pending')).toHaveLength(1);

    const [, , third] = withSourceDepth([
      semi(1),
      semi(2),
      baseMatch({
        matchId: 'third',
        nodeKey: 'placement-3',
        homeName: undefined,
        awayName: undefined,
        homeSource: { kind: 'loser-of', nodeKey: 'SE-R2-M1', round: 2, position: 1 },
        awaySource: { kind: 'loser-of', nodeKey: 'SE-R2-M2', round: 2, position: 2 },
      }),
    ]);
    if (!third) throw new Error('missing third-place game');
    rerender(<MatchCard match={{ ...third, sourceFinalRound: 3 }} labels={labels} locale="en" />);
    expect(screen.getByText('3rd place')).toBeDefined();
    expect(screen.getByText('Loser of Semi-final 1')).toBeDefined();
    expect(screen.getByText('Loser of Semi-final 2')).toBeDefined();

    rerender(<MatchCard compact match={card} labels={labels} locale="en" />);
    expect(
      document
        .querySelector('.cl-match-card__compact-content')
        ?.textContent?.replace(/\s+/g, ' ')
        .trim(),
    ).toContain('W Semi 1 vs W Semi 2');
  });

  it('keeps both undecided sides in the same form when only one overflows', () => {
    const [, , card] = withSourceDepth([semi(1), semi(2), final]);
    if (!card) throw new Error('missing final');
    const OriginalResizeObserver = globalThis.ResizeObserver;
    const widthMap = new WeakMap<Element, { scrollWidth: number; clientWidth: number }>();

    class MockResizeObserver {
      private readonly cb: ResizeObserverCallback;
      constructor(cb: ResizeObserverCallback) {
        this.cb = cb;
      }
      observe(target: Element): void {
        const text = target.textContent ?? '';
        const overflows = text.includes('Winner of Semi-final 2');
        Object.defineProperty(target, 'scrollWidth', {
          configurable: true,
          value: overflows ? 180 : 120,
        });
        Object.defineProperty(target, 'clientWidth', { configurable: true, value: 140 });
        widthMap.set(target, { scrollWidth: overflows ? 180 : 120, clientWidth: 140 });
        this.cb([], this as unknown as ResizeObserver);
      }
      unobserve(): void {}
      disconnect(): void {}
    }

    globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
    try {
      const { container } = render(<MatchCard match={card} labels={labels} locale="en" />);
      const names = [...container.querySelectorAll('[data-testid="entrant-name"]')];
      expect(names).toHaveLength(2);
      expect(names.every((el) => el.querySelector('abbr') !== null)).toBe(true);
      expect(names.map((el) => el.textContent?.trim())).toEqual(['W Semi 1', 'W Semi 2']);
    } finally {
      globalThis.ResizeObserver = OriginalResizeObserver;
    }
  });

  it('distinguishes placement feeders by range and position in both full and compact cards', () => {
    const feeder1 = baseMatch({
      matchId: 'pl1',
      nodeKey: 'PL5-R1-M1',
      round: 1,
      homeName: undefined,
      awayName: undefined,
    });
    const feeder2 = baseMatch({
      matchId: 'pl2',
      nodeKey: 'PL5-R1-M2',
      round: 1,
      homeName: undefined,
      awayName: undefined,
    });
    const final5th = baseMatch({
      matchId: 'pl5',
      nodeKey: 'PL5-R2-M1',
      round: 2,
      homeName: undefined,
      awayName: undefined,
      homeSource: { kind: 'winner-of', nodeKey: 'PL5-R1-M1', round: 1, position: 1 },
      awaySource: { kind: 'winner-of', nodeKey: 'PL5-R1-M2', round: 1, position: 2 },
    });
    const [, , card] = withSourceDepth([feeder1, feeder2, final5th]);
    if (!card) throw new Error('missing 5th-place final');

    const { rerender } = render(<MatchCard match={card} labels={labels} locale="en" />);
    expect(screen.getByText('Winner of 5th–8th place (1)')).toBeDefined();
    expect(screen.getByText('Winner of 5th–8th place (2)')).toBeDefined();

    rerender(<MatchCard compact match={card} labels={labels} locale="en" />);
    expect(
      document
        .querySelector('.cl-match-card__compact-content')
        ?.textContent?.replace(/\s+/g, ' ')
        .trim(),
    ).toContain('W 5–8 (1) vs W 5–8 (2)');
  });

  it('prefixes placement titles with the zone outside its section and hides implicit Grupos scope', () => {
    const [, card] = withSourceDepth([
      baseMatch({
        matchId: 'z1',
        zoneName: 'Copa Oro',
        nodeKey: 'placement-3',
        round: 1,
      }),
      baseMatch({
        matchId: 'z2',
        zoneName: 'Copa Plata',
        nodeKey: 'placement-3',
        round: 1,
      }),
    ]);
    if (!card) throw new Error('missing zone placement card');

    const { rerender } = render(
      <MatchCard
        match={card}
        labels={{ ...labels, zonePrefix: '{zone} · {placement}' }}
        locale="en"
      />,
    );
    expect(screen.getByText('Copa Plata · 3rd place')).toBeDefined();
    expect(screen.queryByTitle(/^Zone\/group:/)).toBeNull();

    rerender(
      <MatchCard
        inZoneSection
        match={card}
        labels={{ ...labels, zonePrefix: '{zone} · {placement}' }}
        locale="en"
      />,
    );
    expect(screen.getByText('3rd place')).toBeDefined();
    expect(screen.getByTitle('Zone/group: Copa Plata')).toBeDefined();

    rerender(
      <MatchCard
        match={baseMatch({ zoneName: 'Grupos', groupName: 'Grupo A' })}
        labels={labels}
        locale="en"
      />,
    );
    expect(screen.queryByTitle(/^Zone\/group:/)).toBeNull();
  });
});

describe('resolveCompactEntrant', () => {
  it('prefers persisted abbreviation, preserves full display names, and falls back when empty', () => {
    expect(resolveCompactEntrant('A definir', '  CAI  ', 'Club Atlético Independiente')).toBe(
      'CAI',
    );
    expect(resolveCompactEntrant('A definir', undefined, 'San Juan')).toBe('San Juan');
    expect(resolveCompactEntrant('A definir', undefined, 'Club Atlético Independiente')).toBe(
      'Club Atlético Independiente',
    );
    expect(resolveCompactEntrant('A definir', undefined, 'River')).toBe('River');
    expect(resolveCompactEntrant('A definir', undefined, 'Huracán')).toBe('Huracán');
    expect(resolveCompactEntrant('A definir', undefined, undefined)).toBe('A definir');
    expect(resolveCompactEntrant('A definir', '', '')).toBe('A definir');
  });
});

describe('MatchCard compact presentation', () => {
  it('supports compact live, upcoming, delayed, final, full-names, and overlay-link states', () => {
    const { container, rerender } = render(
      <MatchCard
        compact
        compactNames="full"
        match={baseMatch({
          homeName: 'Club Universitario de Buenos Aires',
          homeAbbreviation: 'CUBA',
          awayName: 'Andes Talleres',
          awayAbbreviation: 'AND',
        })}
        labels={labels}
        locale="es"
        reportUrl="/match/1"
      />,
    );

    expect(container.querySelector('.cl-match-card--compact-full-names')).not.toBeNull();
    expect(container.querySelector('.cl-match-card__sides')).toBeNull();
    expect(container.querySelector('.cl-match-card__header')).toBeNull();
    const displayedNames = Array.from(
      container.querySelectorAll('.cl-match-card__compact-side > span'),
      (name) => name.textContent,
    );
    expect(displayedNames).toContain('Club Universitario de Buenos Aires');
    expect(displayedNames).toContain('Andes Talleres');

    rerender(
      <MatchCard
        compact
        match={baseMatch({
          state: 'live',
          homeName: 'Club Atlético Independiente',
          homeScore: 4,
          awayName: 'Unión Vecinal Talcahuano',
          awayScore: 3,
        })}
        labels={labels}
        locale="en"
      />,
    );
    expect(container.querySelector('.cl-match-card--compact')).not.toBeNull();
    const dot = container.querySelector('.cl-match-card__compact-dot');
    expect(dot?.classList.contains('cl-state--live')).toBe(true);
    expect(dot?.classList.contains('cl-live-dot')).toBe(true);
    expect(dot?.getAttribute('title')).toBe('LIVE');
    expect(screen.getByText('LIVE', { selector: '.cl-visually-hidden' })).toBeDefined();
    expect(container.querySelector('.cl-match-card__compact-content')?.textContent).toBe(
      'Club Atlético Independiente 4 vs 3 Unión Vecinal Talcahuano',
    );

    const refFuture = Date.parse('2026-07-20T12:00:00.000Z');
    const scheduledFuture = '2026-08-01T18:30:00.000Z';
    rerender(
      <MatchCard
        compact
        match={baseMatch({
          state: 'upcoming',
          homeName: 'Norte',
          awayName: 'Sur',
          scheduledAt: scheduledFuture,
        })}
        labels={labels}
        locale="en-GB"
        referenceDate={refFuture}
        timeZone="UTC"
      />,
    );
    const expectedTime = formatTimestamp(scheduledFuture, {
      locale: 'en-GB',
      referenceDate: refFuture,
      timeZone: 'UTC',
    });
    expect(container.querySelector('.cl-match-card__compact-content')?.textContent).toBe(
      `Norte vs Sur ${expectedTime}`,
    );

    const refDelayed = Date.parse('2026-08-01T18:50:00.000Z');
    rerender(
      <MatchCard
        compact
        match={baseMatch({
          state: 'upcoming',
          homeName: 'Norte',
          awayName: 'Sur',
          scheduledAt: scheduledFuture,
        })}
        labels={{ ...labels, delayed: 'Delayed' }}
        locale="en"
        referenceDate={refDelayed}
        timeZone="UTC"
      />,
    );
    expect(container.querySelector('.cl-match-card__compact-dot.cl-state--delayed')).not.toBeNull();
    expect(
      container.querySelector('.cl-match-card__compact-state.cl-state--delayed')?.textContent,
    ).toBe('Delayed');
    expect(container.querySelector('.cl-match-card__compact-time')?.textContent?.trim()).toBe(
      'Today 18:30',
    );

    rerender(
      <MatchCard
        match={baseMatch({
          state: 'upcoming',
          scheduledAt: scheduledFuture,
        })}
        labels={{ ...labels, delayed: 'Delayed' }}
        locale="en"
        referenceDate={refDelayed}
        timeZone="UTC"
      />,
    );
    expect(
      screen.getByText('Delayed').closest('.cl-badge')?.classList.contains('cl-state--delayed'),
    ).toBe(true);

    rerender(
      <MatchCard
        compact
        match={baseMatch({
          state: 'final',
          homeName: 'Norte',
          awayName: 'Sur',
          homeScore: 2,
          awayScore: 1,
        })}
        labels={labels}
        locale="en"
      />,
    );
    expect(
      container
        .querySelector('.cl-match-card__compact-dot')
        ?.classList.contains('cl-state--positive'),
    ).toBe(true);
    expect(container.querySelector('.cl-match-card__compact-content')?.textContent).toBe(
      'Norte 2 vs 1 Sur',
    );

    rerender(
      <MatchCard
        compact
        match={baseMatch()}
        labels={labels}
        locale="en"
        reportUrl="/liga/tournaments/x/stages/1/matches/1"
      />,
    );
    expect(screen.getByRole('link').getAttribute('href')).toBe(
      '/liga/tournaments/x/stages/1/matches/1',
    );
    expect(screen.getByRole('link').getAttribute('aria-label')).toBe('Norte vs Sur');
    expect(screen.getByRole('link').classList.contains('cl-match-card__hit-area')).toBe(true);
    expect(container.querySelector('.cl-match-card--compact')?.closest('a')).toBeNull();
  });

  it('renders LiveMatchScoreboard with active segment label and paused indicator when clock is provided', () => {
    render(
      <MatchCard
        match={baseMatch({
          state: 'live',
          clock: {
            segmentNumber: 2,
            elapsedSeconds: 930,
            running: false,
            asOf: '2026-04-01T18:15:30.000Z',
          },
          segments: [
            {
              number: 1,
              type: 'half',
              label: { en: 'Half', es: 'Tiempo' },
              state: 'completed',
              timed: true,
            },
            {
              number: 2,
              type: 'half',
              label: { en: 'Half', es: 'Tiempo' },
              state: 'active',
              timed: true,
            },
          ],
        })}
        labels={{
          ...labels,
          clockStopped: 'Stopped',
          liveClockAriaLabel: '{segment}, {time}',
          lastUpdated: 'Last updated at {time}',
        }}
        locale="en"
      />,
    );

    const timer = screen.getByRole('timer');
    expect(timer.textContent).toContain('2nd Half');
    expect(timer.textContent).toContain('15:30');
    expect(timer.textContent).toContain('Stopped');
    expect(timer.getAttribute('aria-label')).toBe('2nd Half, 15:30');
  });

  it('links team names to club pages only on regular cards when aliases are valid, never on compact cards', () => {
    const matchWithClubs = baseMatch({
      homeClubAlias: 'club-hispano',
      awayClubAlias: 'andes-talleres',
    });

    const { container, rerender } = render(
      <MatchCard
        match={matchWithClubs}
        labels={labels}
        locale="en"
        localePrefix="/es"
        organizationAlias="liga-mendocina"
        tournamentAlias="apertura-2026"
        reportUrl="/es/liga-mendocina/tournaments/apertura-2026/stages/1/matches/1"
      />,
    );

    const teamLinks = [...container.querySelectorAll('.cl-match-card__team-link')].map((el) =>
      el.getAttribute('href'),
    );
    expect(teamLinks).toEqual([
      '/es/liga-mendocina/tournaments/apertura-2026/clubs/club-hispano',
      '/es/liga-mendocina/tournaments/apertura-2026/clubs/andes-talleres',
    ]);
    expect(container.querySelector('.cl-match-card__report-link')?.getAttribute('href')).toBe(
      '/es/liga-mendocina/tournaments/apertura-2026/stages/1/matches/1',
    );

    rerender(
      <MatchCard
        compact
        match={matchWithClubs}
        labels={labels}
        locale="en"
        localePrefix="/es"
        organizationAlias="liga-mendocina"
        tournamentAlias="apertura-2026"
        reportUrl="/es/liga-mendocina/tournaments/apertura-2026/stages/1/matches/1"
      />,
    );

    expect(container.querySelectorAll('.cl-match-card__team-link')).toHaveLength(0);
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });
});
