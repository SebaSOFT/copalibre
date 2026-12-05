/**
 * Bracket geometry, shared by the operator canvas and the public bracket.
 *
 * A renderer, not a bracket builder. The structure — which match feeds which, how many rounds a
 * losers' bracket has, whether there is a reset final — is whatever the engine generated or the
 * fixtures recorded; this file decides only where to draw it. Nodes sit at absolute positions and
 * the links between them are polylines from the right edge of the source to the left edge of the
 * target, so a bracket needs no script to be drawn and prints as drawn.
 */

export type LayoutSlotKind = 'entrant' | 'bye' | 'winner-of' | 'loser-of' | 'qualifier' | 'pending';

export interface LayoutSlot {
  readonly kind: LayoutSlotKind;
  /** The match this slot's participant comes from, for the non-entrant kinds. */
  readonly matchId?: string;
  /**
   * Where the entrant that fills this slot came from. A played match holds its entrants rather
   * than "winner of…", and this is what keeps the two matches linked once it is.
   */
  readonly from?: { readonly matchId: string; readonly outcome: 'winner' | 'loser' };
}

/** The match a slot takes its participant from, and as what — however the slot states it. */
function sourceOfSlot(
  slot: LayoutSlot,
): { readonly matchId: string; readonly kind: 'winner-of' | 'loser-of' } | undefined {
  if ((slot.kind === 'winner-of' || slot.kind === 'loser-of') && slot.matchId !== undefined) {
    return { matchId: slot.matchId, kind: slot.kind };
  }
  return slot.from === undefined
    ? undefined
    : {
        matchId: slot.from.matchId,
        kind: slot.from.outcome === 'winner' ? 'winner-of' : 'loser-of',
      };
}

/** What the layout needs to know about a match; richer shapes extend it. */
export interface LayoutMatch {
  readonly matchId: string;
  readonly bracket: string;
  readonly round: number;
  readonly position: number;
  readonly slots: readonly LayoutSlot[];
}

export interface BracketGeometry {
  readonly nodeWidth: number;
  readonly nodeHeight: number;
  readonly columnGap: number;
  readonly rowGap: number;
  readonly bracketGap: number;
  /** Positions are snapped to this, so nodes line up under zoom. */
  readonly grid: number;
}

export const DEFAULT_GEOMETRY: BracketGeometry = {
  nodeWidth: 200,
  nodeHeight: 64,
  columnGap: 72,
  rowGap: 24,
  bracketGap: 64,
  grid: 8,
};

export interface PlacedBand {
  readonly bracket: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
}

export interface PlacedNode {
  readonly matchId: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** Centre of each slot, absolute — the connectors attach here. */
  readonly slotYs: readonly number[];
  readonly dropSourceRound?: number;
}

export interface Connector {
  readonly fromMatchId: string;
  readonly toMatchId: string;
  readonly kind: 'winner-of' | 'loser-of';
  /** Polyline in canvas coordinates: source edge, elbow, elbow, target edge. */
  readonly points: readonly { readonly x: number; readonly y: number }[];
}

export interface PlacedBracket {
  readonly nodes: readonly PlacedNode[];
  readonly connectors: readonly Connector[];
  readonly width: number;
  readonly height: number;
  readonly bands?: readonly PlacedBand[];
}

/** Winners before losers before the final, then the placement games: the order a bracket is read in. */
const BRACKET_ORDER: readonly string[] = [
  'winners',
  'losers',
  'grand-final',
  'round-robin',
  'placement',
];

const BAND_HEADER_HEIGHT = 32;

export interface PlaceOptions {
  /**
   * Draw a single-elimination tree the way a printed bracket is: the final in the middle, the two
   * halves that feed it on either side, the left half reading left to right and the right half
   * right to left. A drawing that is not one tree ending in one final is placed as usual.
   */
  readonly split?: boolean;
  /**
   * Draw a double-elimination bracket as separated Upper and Lower horizontal bands with header
   * offsets, compact drop-source metadata instead of cross-band loser lines, and the Grand Final
   * vertically centred between both finals on the right.
   */
  readonly compactDoubleElimination?: boolean;
}

export function placeBracket(
  matches: readonly LayoutMatch[],
  geometry: BracketGeometry = DEFAULT_GEOMETRY,
  options: PlaceOptions = {},
): PlacedBracket {
  if (options.split) {
    const split = placeSplit(matches, geometry);
    if (split !== undefined) return split;
  }
  if (options.compactDoubleElimination) {
    const brackets = new Set(matches.map((match) => match.bracket));
    if (brackets.has('winners') && brackets.has('losers')) {
      return placeCompactDoubleElimination(matches, geometry);
    }
  }
  const placed = new Map<string, PlacedNode & { readonly bracket: string }>();
  const columns = new Map<string, number>();
  let cursorY = 0;

  for (const bracket of bracketsOf(matches)) {
    const inBracket = matches.filter((match) => match.bracket === bracket);
    const result = placeSequentialBand(inBracket, cursorY, geometry, placed, columns);
    cursorY = result.bottom + geometry.bracketGap;
  }

  const nodes = [...placed.values()];
  return {
    nodes,
    connectors: connectorsOf(matches, placed),
    width: nodes.reduce((widest, node) => Math.max(widest, node.x + node.width), 0),
    height: nodes.reduce((tallest, node) => Math.max(tallest, node.y + node.height), 0),
  };
}

interface BandPlacementResult {
  readonly maxColumn: number;
  readonly minX: number;
  readonly maxRight: number;
  readonly bottom: number;
}

function placeSequentialBand(
  inBracket: readonly LayoutMatch[],
  baseY: number,
  geometry: BracketGeometry,
  placed: Map<string, PlacedNode & { readonly bracket: string }>,
  columns: Map<string, number>,
  options: {
    readonly sameBracketColumnsOnly?: boolean;
    readonly byId?: ReadonlyMap<string, LayoutMatch>;
  } = {},
): BandPlacementResult {
  let bottom = baseY;
  let maxColumn = 0;
  let minX = Number.POSITIVE_INFINITY;
  let maxRight = 0;
  // The lowest edge already taken in each column of this bracket: two matches fed by the same
  // sources (a fifth- and a seventh-place game) would otherwise be drawn on top of each other.
  const taken = new Map<number, number>();
  const sameBracketIds = options.sameBracketColumnsOnly
    ? new Set(inBracket.map((match) => match.matchId))
    : undefined;

  const reading = readingOrder(inBracket);
  for (const round of roundsOf(inBracket)) {
    const inRound = inBracket
      .filter((match) => match.round === round)
      .sort((a, b) => (reading.get(a.matchId) ?? 0) - (reading.get(b.matchId) ?? 0));

    for (const [index, match] of inRound.entries()) {
      const column = columnOf(match, columns, sameBracketIds);
      columns.set(match.matchId, column);
      maxColumn = Math.max(maxColumn, column);

      const x = snap(column * (geometry.nodeWidth + geometry.columnGap), geometry.grid);
      const wanted =
        sourceCentre(match, placed, geometry) ??
        baseY + index * (geometry.nodeHeight + geometry.rowGap);
      const free = (taken.get(column) ?? Number.NEGATIVE_INFINITY) + geometry.rowGap;
      const y = snap(Math.max(wanted, free), geometry.grid);
      taken.set(column, y + geometry.nodeHeight);

      const dropSourceRound =
        options.byId === undefined ? undefined : findDropSourceRound(match, options.byId);

      placed.set(match.matchId, {
        matchId: match.matchId,
        bracket: match.bracket,
        x,
        y,
        width: geometry.nodeWidth,
        height: geometry.nodeHeight,
        slotYs: match.slots.map(
          (_slot, slotIndex) => y + slotCentre(slotIndex, match.slots.length, geometry.nodeHeight),
        ),
        ...(dropSourceRound === undefined ? {} : { dropSourceRound }),
      });
      minX = Math.min(minX, x);
      maxRight = Math.max(maxRight, x + geometry.nodeWidth);
      bottom = Math.max(bottom, y + geometry.nodeHeight);
    }
  }

  return {
    maxColumn,
    minX: Number.isFinite(minX) ? minX : 0,
    maxRight,
    bottom,
  };
}

function placeCompactDoubleElimination(
  matches: readonly LayoutMatch[],
  geometry: BracketGeometry,
): PlacedBracket {
  const bandHeaderOffset = snap(BAND_HEADER_HEIGHT, geometry.grid);
  const byId = new Map(matches.map((match) => [match.matchId, match]));
  const placed = new Map<string, PlacedNode & { readonly bracket: string }>();
  const columns = new Map<string, number>();
  const bands: PlacedBand[] = [];

  const winnersMatches = matches.filter((match) => match.bracket === 'winners');
  const wbResult = placeSequentialBand(winnersMatches, bandHeaderOffset, geometry, placed, columns);
  bands.push({
    bracket: 'winners',
    x: wbResult.minX,
    y: 0,
    width: Math.max(0, wbResult.maxRight - wbResult.minX),
  });

  const losersMatches = matches.filter((match) => match.bracket === 'losers');
  const losersBaseY = snap(wbResult.bottom + geometry.bracketGap + bandHeaderOffset, geometry.grid);
  const lbResult = placeSequentialBand(losersMatches, losersBaseY, geometry, placed, columns, {
    sameBracketColumnsOnly: true,
    byId,
  });
  bands.push({
    bracket: 'losers',
    x: lbResult.minX,
    y: losersBaseY - bandHeaderOffset,
    width: Math.max(0, lbResult.maxRight - lbResult.minX),
  });

  const gfMatches = matches.filter((match) => match.bracket === 'grand-final');
  let gfBottom = 0;
  if (gfMatches.length > 0) {
    const gfResult = placeCompactGrandFinal(
      gfMatches,
      winnersMatches,
      losersMatches,
      Math.max(wbResult.maxColumn, lbResult.maxColumn) + 1,
      bandHeaderOffset,
      geometry,
      placed,
    );
    bands.push(gfResult.band);
    gfBottom = gfResult.bottom;
  }

  let cursorY = Math.max(lbResult.bottom, gfBottom) + geometry.bracketGap;
  for (const bracket of bracketsOf(matches)) {
    if (bracket === 'winners' || bracket === 'losers' || bracket === 'grand-final') continue;
    const inBracket = matches.filter((match) => match.bracket === bracket);
    const extra = placeSequentialBand(inBracket, cursorY, geometry, placed, columns);
    cursorY = extra.bottom + geometry.bracketGap;
  }

  const nodes = [...placed.values()];
  const nodeWidth = nodes.reduce((widest, node) => Math.max(widest, node.x + node.width), 0);
  const bandWidth = bands.reduce((widest, band) => Math.max(widest, band.x + band.width), 0);
  return {
    nodes,
    connectors: connectorsOf(matches, placed, { omitCrossBandLosers: true, byId }),
    width: Math.max(nodeWidth, bandWidth),
    height: nodes.reduce((tallest, node) => Math.max(tallest, node.y + node.height), 0),
    bands,
  };
}

function finalCentreY(
  bracketMatches: readonly LayoutMatch[],
  placed: ReadonlyMap<string, PlacedNode>,
): number {
  const maxRound = Math.max(...bracketMatches.map((match) => match.round));
  const finals = bracketMatches
    .filter((match) => match.round === maxRound)
    .map((match) => placed.get(match.matchId))
    .filter((node): node is PlacedNode => node !== undefined);
  if (finals.length === 0) return 0;
  const total = finals.reduce((sum, node) => sum + node.y + node.height / 2, 0);
  return total / finals.length;
}

function placeCompactGrandFinal(
  gfMatches: readonly LayoutMatch[],
  winnersMatches: readonly LayoutMatch[],
  losersMatches: readonly LayoutMatch[],
  startCol: number,
  bandHeaderOffset: number,
  geometry: BracketGeometry,
  placed: Map<string, PlacedNode & { readonly bracket: string }>,
): { readonly band: PlacedBand; readonly bottom: number } {
  const wbCentre = finalCentreY(winnersMatches, placed);
  const lbCentre = finalCentreY(losersMatches, placed);
  const gfY = Math.max(
    bandHeaderOffset,
    snap((wbCentre + lbCentre) / 2 - geometry.nodeHeight / 2, geometry.grid),
  );
  const gfRounds = roundsOf(gfMatches);
  const minRound = gfRounds[0] ?? 1;
  const startX = snap(startCol * (geometry.nodeWidth + geometry.columnGap), geometry.grid);
  let maxRight = startX;
  let bottom = gfY;

  for (const round of gfRounds) {
    const inRound = gfMatches
      .filter((match) => match.round === round)
      .sort((a, b) => a.position - b.position);
    const col = startCol + (round - minRound);
    const x = snap(col * (geometry.nodeWidth + geometry.columnGap), geometry.grid);

    for (const [index, match] of inRound.entries()) {
      const y = snap(gfY + index * (geometry.nodeHeight + geometry.rowGap), geometry.grid);
      placed.set(match.matchId, {
        matchId: match.matchId,
        bracket: match.bracket,
        x,
        y,
        width: geometry.nodeWidth,
        height: geometry.nodeHeight,
        slotYs: match.slots.map(
          (_slot, slotIndex) => y + slotCentre(slotIndex, match.slots.length, geometry.nodeHeight),
        ),
      });
      maxRight = Math.max(maxRight, x + geometry.nodeWidth);
      bottom = Math.max(bottom, y + geometry.nodeHeight);
    }
  }

  return {
    band: {
      bracket: 'grand-final',
      x: startX,
      y: gfY - bandHeaderOffset,
      width: Math.max(0, maxRight - startX),
    },
    bottom,
  };
}

function findDropSourceRound(
  match: LayoutMatch,
  byId: ReadonlyMap<string, LayoutMatch>,
): number | undefined {
  if (match.bracket !== 'losers') return undefined;
  for (const slot of match.slots) {
    const link = sourceOfSlot(slot);
    if (link?.kind !== 'loser-of') continue;
    const source = byId.get(link.matchId);
    if (source?.bracket === 'winners') return source.round;
  }
  return undefined;
}

/**
 * The split drawing: the one match nothing follows is the final, each of its two sources roots a
 * half, and the halves are placed on their own (so every centring rule holds inside each), the
 * right one flipped, with the final between them at the height of what feeds it. Undefined when
 * the matches are not a single tree with a single final fed by two matches.
 */
function placeSplit(
  matches: readonly LayoutMatch[],
  geometry: BracketGeometry,
): PlacedBracket | undefined {
  if (new Set(matches.map((match) => match.bracket)).size !== 1) return undefined;
  const byId = new Map(matches.map((match) => [match.matchId, match]));
  const sourcesOf = (match: LayoutMatch): readonly LayoutMatch[] =>
    match.slots.flatMap((slot) => {
      const source = sourceOfSlot(slot);
      const found = source === undefined ? undefined : byId.get(source.matchId);
      return found === undefined ? [] : [found];
    });
  const fed = new Set(matches.flatMap((match) => sourcesOf(match).map((m) => m.matchId)));
  const finals = matches.filter((match) => !fed.has(match.matchId));
  const final = finals[0];
  if (finals.length !== 1 || final === undefined) return undefined;
  const roots = sourcesOf(final);
  const [leftRoot, rightRoot] = roots;
  if (roots.length !== 2 || leftRoot === undefined || rightRoot === undefined) return undefined;

  const subtree = (root: LayoutMatch): ReadonlySet<string> => {
    const seen = new Set<string>();
    const walk = (match: LayoutMatch): void => {
      if (seen.has(match.matchId)) return;
      seen.add(match.matchId);
      for (const source of sourcesOf(match)) walk(source);
    };
    walk(root);
    return seen;
  };
  const leftIds = subtree(leftRoot);
  const rightIds = subtree(rightRoot);
  // A match both halves share is not a tree; draw it the ordinary way instead.
  if ([...leftIds].some((id) => rightIds.has(id))) return undefined;
  if (leftIds.size + rightIds.size + 1 !== matches.length) return undefined;

  const left = placeBracket(
    matches.filter((m) => leftIds.has(m.matchId)),
    geometry,
  );
  const right = placeBracket(
    matches.filter((m) => rightIds.has(m.matchId)),
    geometry,
  );
  const finalX = snap(left.width + geometry.columnGap, geometry.grid);
  const rightStart = finalX + geometry.nodeWidth + geometry.columnGap;
  const nodeOf = (nodes: readonly PlacedNode[], id: string): PlacedNode | undefined =>
    nodes.find((node) => node.matchId === id);
  const leftRootNode = nodeOf(left.nodes, leftRoot.matchId);
  const rightRootNode = nodeOf(right.nodes, rightRoot.matchId);
  if (leftRootNode === undefined || rightRootNode === undefined) return undefined;

  const placed = new Map<string, PlacedNode & { readonly bracket: string }>();
  for (const node of left.nodes) placed.set(node.matchId, { ...node, bracket: final.bracket });
  for (const node of right.nodes) {
    placed.set(node.matchId, {
      ...node,
      bracket: final.bracket,
      x: snap(rightStart + (right.width - (node.x + node.width)), geometry.grid),
    });
  }
  const centre = (leftRootNode.y + rightRootNode.y) / 2 + geometry.nodeHeight / 2;
  const finalY = snap(centre - geometry.nodeHeight / 2, geometry.grid);
  placed.set(final.matchId, {
    matchId: final.matchId,
    bracket: final.bracket,
    x: finalX,
    y: finalY,
    width: geometry.nodeWidth,
    height: geometry.nodeHeight,
    slotYs: final.slots.map(
      (_slot, index) => finalY + slotCentre(index, final.slots.length, geometry.nodeHeight),
    ),
  });

  const nodes = [...placed.values()];
  return {
    nodes,
    connectors: connectorsOf(matches, placed),
    width: nodes.reduce((widest, node) => Math.max(widest, node.x + node.width), 0),
    height: nodes.reduce((tallest, node) => Math.max(tallest, node.y + node.height), 0),
  };
}

/**
 * The order a band's matches are read in, so that two matches feeding the same one sit next to
 * each other.
 *
 * Walking from each final back through its sources, in slot order, visits the first round in the
 * order that keeps every pair of feeders adjacent — which is what stops lines crossing when the
 * draw did not follow the generated graph's pairing. For a bracket whose positions already agree
 * with its links the order is the positional one, so nothing moves.
 */
function readingOrder(inBracket: readonly LayoutMatch[]): ReadonlyMap<string, number> {
  const byId = new Map(inBracket.map((match) => [match.matchId, match]));
  const sourcesOf = (match: LayoutMatch): readonly LayoutMatch[] =>
    match.slots
      .map((slot) => sourceOfSlot(slot))
      .flatMap((source) => {
        const found = source === undefined ? undefined : byId.get(source.matchId);
        return found === undefined ? [] : [found];
      });
  const fed = new Set(inBracket.flatMap((match) => sourcesOf(match).map((m) => m.matchId)));
  const roots = inBracket
    .filter((match) => !fed.has(match.matchId))
    .sort((a, b) => b.round - a.round || a.position - b.position);

  const order = new Map<string, number>();
  const visit = (match: LayoutMatch): void => {
    if (order.has(match.matchId)) return;
    const sources = sourcesOf(match);
    // A match is numbered once everything that feeds it has been, so feeders come out in the
    // order of the match they feed.
    for (const source of sources) visit(source);
    order.set(match.matchId, order.size);
  };
  for (const root of roots) visit(root);
  for (const match of [...inBracket].sort((a, b) => a.round - b.round || a.position - b.position)) {
    visit(match);
  }
  return order;
}

/**
 * Which column a match belongs in: after every match that feeds it.
 *
 * Round number alone is not enough. A losers'-bracket round one takes the loser of a winners'-
 * bracket round one, so it is played *after* it — placing both in column zero would draw a
 * connector going backwards, and stack two nodes on the same coordinates.
 */
function columnOf(
  match: LayoutMatch,
  columns: ReadonlyMap<string, number>,
  allowedSourceIds?: ReadonlySet<string>,
): number {
  const sourceColumns = match.slots
    .map((slot) => {
      const source = sourceOfSlot(slot);
      if (source === undefined) return undefined;
      if (allowedSourceIds !== undefined && !allowedSourceIds.has(source.matchId)) {
        return undefined;
      }
      return columns.get(source.matchId);
    })
    .filter((column): column is number => column !== undefined);

  return Math.max(match.round - 1, ...sourceColumns.map((column) => column + 1));
}

/**
 * Where a match sits vertically: centred between the matches that feed it.
 *
 * This is what makes a bracket read as a bracket. Without it a round-two match sits beside the
 * wrong pair and a reader going down a column sees an advancement that never existed.
 *
 * Only same-bracket sources count. A losers' bracket drawing its vertical position from the
 * winners' bracket would interleave the two, and the whole point of drawing them as two bands is
 * that a reader can see at a glance which one they are looking at.
 */
function sourceCentre(
  match: LayoutMatch,
  placed: ReadonlyMap<string, PlacedNode & { readonly bracket: string }>,
  geometry: BracketGeometry,
): number | undefined {
  const sources = match.slots
    .map((slot) => {
      const source = sourceOfSlot(slot);
      return source === undefined ? undefined : placed.get(source.matchId);
    })
    .filter((source): source is PlacedNode & { readonly bracket: string } => source !== undefined)
    .filter((source) => source.bracket === match.bracket);
  if (sources.length === 0) return undefined;

  const centres = sources.map((source) => source.y + source.height / 2);
  const middle = (Math.min(...centres) + Math.max(...centres)) / 2;
  return middle - geometry.nodeHeight / 2;
}

function isOmittedCrossBandDrop(
  match: LayoutMatch,
  link: { readonly matchId: string; readonly kind: 'winner-of' | 'loser-of' },
  options: {
    readonly omitCrossBandLosers?: boolean;
    readonly byId?: ReadonlyMap<string, LayoutMatch>;
  },
): boolean {
  if (!options.omitCrossBandLosers || link.kind !== 'loser-of' || match.bracket !== 'losers') {
    return false;
  }
  return options.byId?.get(link.matchId)?.bracket === 'winners';
}

function connectorsOf(
  matches: readonly LayoutMatch[],
  placed: ReadonlyMap<string, PlacedNode>,
  options: {
    readonly omitCrossBandLosers?: boolean;
    readonly byId?: ReadonlyMap<string, LayoutMatch>;
  } = {},
): readonly Connector[] {
  const connectors: Connector[] = [];

  for (const match of matches) {
    const target = placed.get(match.matchId);
    if (!target) continue;

    for (const [index, slot] of match.slots.entries()) {
      const link = sourceOfSlot(slot);
      const source = link === undefined ? undefined : placed.get(link.matchId);
      if (link === undefined || !source) continue;
      if (isOmittedCrossBandDrop(match, link, options)) continue;
      // A link runs from the edge of the source that faces the target to the facing edge of the
      // target: rightward on the winners' side, leftward on the mirrored one.
      const leftward = source.x > target.x;
      const from = {
        x: leftward ? source.x : source.x + source.width,
        y: source.y + source.height / 2,
      };
      const to = {
        x: leftward ? target.x + target.width : target.x,
        y: target.slotYs[index] ?? target.y + target.height / 2,
      };
      // An elbow rather than a diagonal: two lines crossing at a right angle stay readable where a
      // dozen diagonals become a cat's cradle. A loser's link turns earlier than a winner's, so the
      // two kinds leaving one column never share a vertical run.
      const elbowX = from.x + (to.x - from.x) * (link.kind === 'loser-of' ? 0.3 : 0.55);

      connectors.push({
        fromMatchId: source.matchId,
        toMatchId: target.matchId,
        kind: link.kind,
        points: [from, { x: elbowX, y: from.y }, { x: elbowX, y: to.y }, to],
      });
    }
  }

  return connectors;
}

function bracketsOf(matches: readonly LayoutMatch[]): readonly string[] {
  const present = [...new Set(matches.map((match) => match.bracket))];
  return present.sort((a, b) => rankOf(a) - rankOf(b) || a.localeCompare(b));
}

function rankOf(bracket: string): number {
  const index = BRACKET_ORDER.indexOf(bracket);
  return index === -1 ? BRACKET_ORDER.length : index;
}

function roundsOf(matches: readonly LayoutMatch[]): readonly number[] {
  return [...new Set(matches.map((match) => match.round))].sort((a, b) => a - b);
}

function slotCentre(index: number, count: number, height: number): number {
  return count === 0 ? height / 2 : (height / count) * (index + 0.5);
}

export function snap(value: number, grid: number): number {
  return grid <= 0 ? value : Math.round(value / grid) * grid;
}
