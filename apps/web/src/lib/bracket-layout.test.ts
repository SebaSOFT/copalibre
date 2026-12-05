import { describe, expect, it } from '@jest/globals';
import { buildDoubleElimination, generateFixtures, slotsOf } from '@copalibre/tournament-engine';
import {
  DEFAULT_GEOMETRY,
  placeBracket,
  type LayoutMatch,
  type LayoutSlot,
} from './bracket-layout.ts';

function toLayoutMatches(
  graphMatches: ReturnType<typeof buildDoubleElimination>['matches'],
): readonly LayoutMatch[] {
  return graphMatches.map((match) => ({
    matchId: match.id,
    bracket: match.bracket,
    round: match.round,
    position: match.position,
    slots: slotsOf(match).map((slot): LayoutSlot => {
      if (slot.kind === 'winner-of' || slot.kind === 'loser-of') {
        return { kind: slot.kind, matchId: slot.matchId };
      }
      if (slot.kind === 'bye') return { kind: 'bye' };
      return { kind: 'entrant' };
    }),
  }));
}

function makeEntrants(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    entrantId: `entrant-${index + 1}`,
    seed: index + 1,
  }));
}

function mustGet<T>(map: ReadonlyMap<string, T>, key: string): T {
  const value = map.get(key);
  if (value === undefined) throw new Error(`Expected entry for ${key}`);
  return value;
}

describe('placeBracket compactDoubleElimination', () => {
  it('separates 8-entrant double elimination into Upper/Lower bands with centred Grand Final', () => {
    const graph = buildDoubleElimination(makeEntrants(8));
    const matches = toLayoutMatches(graph.matches);
    const placed = placeBracket(matches, DEFAULT_GEOMETRY, { compactDoubleElimination: true });

    const byId = new Map(placed.nodes.map((node) => [node.matchId, node]));
    const matchById = new Map(matches.map((match) => [match.matchId, match]));

    expect(placed.bands?.map((band) => band.bracket)).toEqual(['winners', 'losers', 'grand-final']);

    // Band headers sit strictly above every node in their respective band and never overlap any node.
    for (const band of placed.bands ?? []) {
      const bandNodes = placed.nodes.filter(
        (node) => matchById.get(node.matchId)?.bracket === band.bracket,
      );
      expect(bandNodes.length).toBeGreaterThan(0);
      const minNodeY = Math.min(...bandNodes.map((node) => node.y));
      expect(band.y + 32).toBeLessThanOrEqual(minNodeY);

      for (const node of placed.nodes) {
        const overlapsX = band.x < node.x + node.width && node.x < band.x + band.width;
        const overlapsY = band.y < node.y + node.height && node.y < band.y + 28;
        expect(overlapsX && overlapsY).toBe(false);
      }
    }

    // Losers round 1 starts at column 0 directly under winners round 1.
    expect(byId.get('LB-R1-M1')?.x).toBe(0);
    expect(byId.get('LB-R1-M1')?.x).toBe(byId.get('WB-R1-M1')?.x);

    // Every losers round connects continuously, with zero cross-band WB -> LB lines.
    const connectorKeys = placed.connectors.map(
      (connector) => `${connector.fromMatchId}->${connector.toMatchId}:${connector.kind}`,
    );
    expect(connectorKeys).toContain('LB-R1-M1->LB-R2-M1:winner-of');
    expect(connectorKeys).toContain('LB-R2-M1->LB-R3-M1:winner-of');
    expect(connectorKeys).toContain('LB-R3-M1->LB-R4-M1:winner-of');
    expect(connectorKeys).toContain('WB-R3-M1->GF-R1-M1:winner-of');
    expect(connectorKeys).toContain('LB-R4-M1->GF-R1-M1:winner-of');
    expect(connectorKeys).toContain('GF-R1-M1->GF-R2-M1:winner-of');
    expect(connectorKeys).toContain('GF-R1-M1->GF-R2-M1:loser-of');

    const crossBandLosers = placed.connectors.filter((connector) => {
      const fromBracket = matchById.get(connector.fromMatchId)?.bracket;
      const toBracket = matchById.get(connector.toMatchId)?.bracket;
      return fromBracket === 'winners' && toBracket === 'losers';
    });
    expect(crossBandLosers).toHaveLength(0);

    // Drop source rounds appear only on losers minor rounds receiving winners dropouts.
    expect(byId.get('LB-R1-M1')?.dropSourceRound).toBe(1);
    expect(byId.get('LB-R2-M1')?.dropSourceRound).toBe(2);
    expect(byId.get('LB-R3-M1')?.dropSourceRound).toBeUndefined();
    expect(byId.get('LB-R4-M1')?.dropSourceRound).toBe(3);
    expect(byId.get('WB-R1-M1')?.dropSourceRound).toBeUndefined();
    expect(byId.get('GF-R1-M1')?.dropSourceRound).toBeUndefined();

    // Grand final sits to the right of both branches and vertically between both finals.
    const wbFinal = mustGet(byId, 'WB-R3-M1');
    const lbFinal = mustGet(byId, 'LB-R4-M1');
    const gf1 = mustGet(byId, 'GF-R1-M1');
    const gf2 = mustGet(byId, 'GF-R2-M1');
    expect(gf1.x).toBeGreaterThan(lbFinal.x);
    expect(gf1.x).toBeGreaterThan(wbFinal.x);
    expect(gf2.x).toBeGreaterThan(gf1.x);
    expect(gf2.y).toBe(gf1.y);
    expect(gf1.y).toBeGreaterThan(wbFinal.y);
    expect(gf1.y).toBeLessThan(lbFinal.y);
  });

  it('scales cleanly to 16-entrant double elimination with 6 connected losers rounds', () => {
    const graph = buildDoubleElimination(makeEntrants(16));
    const matches = toLayoutMatches(graph.matches);
    const placed = placeBracket(matches, DEFAULT_GEOMETRY, { compactDoubleElimination: true });
    const byId = new Map(placed.nodes.map((node) => [node.matchId, node]));

    expect(byId.get('LB-R1-M1')?.x).toBe(0);
    expect(byId.get('LB-R1-M1')?.dropSourceRound).toBe(1);
    expect(byId.get('LB-R2-M1')?.dropSourceRound).toBe(2);
    expect(byId.get('LB-R3-M1')?.dropSourceRound).toBeUndefined();
    expect(byId.get('LB-R4-M1')?.dropSourceRound).toBe(3);
    expect(byId.get('LB-R5-M1')?.dropSourceRound).toBeUndefined();
    expect(byId.get('LB-R6-M1')?.dropSourceRound).toBe(4);

    const connectorPairs = new Set(
      placed.connectors.map((connector) => `${connector.fromMatchId}->${connector.toMatchId}`),
    );
    expect(connectorPairs.has('LB-R1-M1->LB-R2-M1')).toBe(true);
    expect(connectorPairs.has('LB-R2-M1->LB-R3-M1')).toBe(true);
    expect(connectorPairs.has('LB-R3-M1->LB-R4-M1')).toBe(true);
    expect(connectorPairs.has('LB-R4-M1->LB-R5-M1')).toBe(true);
    expect(connectorPairs.has('LB-R5-M1->LB-R6-M1')).toBe(true);
    expect(connectorPairs.has('LB-R6-M1->GF-R1-M1')).toBe(true);
    expect(connectorPairs.has('WB-R4-M1->GF-R1-M1')).toBe(true);

    const wbFinal = mustGet(byId, 'WB-R4-M1');
    const lbFinal = mustGet(byId, 'LB-R6-M1');
    const gf1 = mustGet(byId, 'GF-R1-M1');
    expect(gf1.x).toBeGreaterThan(lbFinal.x);
    expect(gf1.y).toBeGreaterThan(wbFinal.y);
    expect(gf1.y).toBeLessThan(lbFinal.y);
  });

  it('preserves default non-compact double-elimination and single-elimination layouts', () => {
    const deMatches = toLayoutMatches(buildDoubleElimination(makeEntrants(8)).matches);
    const defaultDe = placeBracket(deMatches, DEFAULT_GEOMETRY);
    const defaultById = new Map(defaultDe.nodes.map((node) => [node.matchId, node]));

    expect(defaultDe.bands).toBeUndefined();
    expect(defaultById.get('LB-R1-M1')?.x).toBeGreaterThan(0);
    expect(defaultById.get('GF-R1-M1')?.y ?? 0).toBeGreaterThan(
      defaultById.get('LB-R4-M1')?.y ?? 0,
    );
    expect(
      defaultDe.connectors.some(
        (connector) => connector.kind === 'loser-of' && connector.toMatchId === 'LB-R1-M1',
      ),
    ).toBe(true);

    const seResult = generateFixtures({
      format: 'single-elimination',
      entrants: makeEntrants(8),
    });
    if (!seResult.ok) throw new Error('expected single-elimination fixtures');
    const seMatches = toLayoutMatches(
      seResult.value.matches as ReturnType<typeof buildDoubleElimination>['matches'],
    );
    expect(placeBracket(seMatches, DEFAULT_GEOMETRY, { compactDoubleElimination: true })).toEqual(
      placeBracket(seMatches, DEFAULT_GEOMETRY),
    );
  });
});
