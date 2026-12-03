import { createIntl, createIntlCache } from 'react-intl';
import type { TableLayoutDefinition } from '@copalibre/domain';
import { messages } from '../i18n/messages.en.js';
import {
  deriveTableLayoutRows,
  emitTableLayoutsOverride,
  formatTableLayoutsSummary,
  moveTableLayoutRow,
  toggleTableLayoutRow,
  updateTableLayoutSort,
} from './table-layouts-editor.js';

const intl = createIntl(
  {
    locale: 'en',
    messages: Object.fromEntries(
      Object.values(messages).map((descriptor) => [descriptor.id, descriptor.defaultMessage]),
    ),
  },
  createIntlCache(),
);

const TOP_SCORERS: TableLayoutDefinition = {
  code: 'top-scorers',
  target: 'player-ranking',
  label: { en: 'Top Scorers', es: 'Goleadores' },
  entityGranularity: 'person',
  defaultSort: [{ columnCode: 'goals', direction: 'desc' }],
  columns: [
    { code: 'rank', header: { en: 'Rank', es: 'Pos' }, source: { kind: 'rank' }, format: 'number' },
    {
      code: 'player',
      header: { en: 'Player', es: 'Jugador' },
      source: { kind: 'actor-name' },
      format: 'text',
    },
    {
      code: 'goals',
      header: { en: 'Goals', es: 'Goles' },
      source: { kind: 'collector', code: 'goals-for' },
      format: 'number',
    },
  ],
};

const CARDS: TableLayoutDefinition = {
  code: 'cards',
  target: 'player-ranking',
  label: { en: 'Cards', es: 'Tarjetas' },
  entityGranularity: 'person',
  filter: { minSamples: { collectorCode: 'yellow-cards', min: 1 } },
  defaultSort: [
    { columnCode: 'red-cards', direction: 'desc' },
    { columnCode: 'yellow-cards', direction: 'desc' },
  ],
  columns: [
    {
      code: 'red-cards',
      header: { en: 'Red cards', es: 'Tarjetas rojas' },
      source: { kind: 'collector', code: 'red-cards' },
      format: 'number',
    },
    {
      code: 'yellow-cards',
      header: { en: 'Yellow cards', es: 'Tarjetas amarillas' },
      source: { kind: 'collector', code: 'yellow-cards' },
      format: 'number',
    },
  ],
};

const ASSISTS: TableLayoutDefinition = {
  code: 'assists',
  target: 'player-ranking',
  label: { en: 'Assists', es: 'Asistencias' },
  entityGranularity: 'person',
  defaultSort: [{ columnCode: 'missing-col', direction: 'asc' }],
  columns: [
    {
      code: 'assists',
      header: { en: 'Assists', es: 'Asistencias' },
      source: { kind: 'collector', code: 'assists' },
      format: 'number',
    },
  ],
};

describe('table-layouts-editor', () => {
  it('derives all discipline defaults as enabled when override is undefined', () => {
    const rows = deriveTableLayoutRows([TOP_SCORERS, CARDS, ASSISTS], undefined);
    expect(
      rows.map((r) => [r.layout.code, r.enabled, r.defaultSortColumn, r.defaultSortDirection]),
    ).toEqual([
      ['top-scorers', true, 'goals', 'desc'],
      ['cards', true, 'red-cards', 'desc'],
      // Falls back to first declared column when defaultSort references a missing column
      ['assists', true, 'assists', 'asc'],
    ]);
  });

  it('preserves override order and appends disabled defaults so they can be re-enabled', () => {
    const overrideCards: TableLayoutDefinition = {
      ...CARDS,
      defaultSort: [{ columnCode: 'yellow-cards', direction: 'asc' }],
    };
    const rows = deriveTableLayoutRows([TOP_SCORERS, CARDS], [overrideCards]);
    expect(
      rows.map((r) => [r.layout.code, r.enabled, r.defaultSortColumn, r.defaultSortDirection]),
    ).toEqual([
      ['cards', true, 'yellow-cards', 'asc'],
      ['top-scorers', false, 'goals', 'desc'],
    ]);
  });

  it('toggles, reorders, updates default sort, and preserves full layout metadata on emit', () => {
    const initial = deriveTableLayoutRows([TOP_SCORERS, CARDS], undefined);
    const moved = moveTableLayoutRow(initial, 'cards', 'up');
    expect(moved.map((r) => r.layout.code)).toEqual(['cards', 'top-scorers']);

    // Out-of-bounds moves and unknown codes are no-ops
    expect(moveTableLayoutRow(moved, 'cards', 'up')).toBe(moved);
    expect(moveTableLayoutRow(moved, 'top-scorers', 'down')).toBe(moved);
    expect(moveTableLayoutRow(moved, 'unknown', 'up')).toBe(moved);

    const resorted = updateTableLayoutSort(moved, 'cards', 'yellow-cards', 'asc');
    const disabled = toggleTableLayoutRow(resorted, 'top-scorers', false);
    const emitted = emitTableLayoutsOverride(disabled);

    expect(emitted).toEqual([
      {
        ...CARDS,
        defaultSort: [{ columnCode: 'yellow-cards', direction: 'asc' }],
      },
    ]);
    expect(emitted[0]?.columns).toEqual(CARDS.columns);
    expect(emitted[0]?.filter).toEqual(CARDS.filter);
    expect(emitted[0]?.entityGranularity).toBe('person');
  });

  it('retains original defaultSort when a layout has no columns matching defaultSortColumn', () => {
    const noCols: TableLayoutDefinition = {
      ...ASSISTS,
      columns: [],
      defaultSort: [{ columnCode: 'assists', direction: 'desc' }],
    };
    const rows = deriveTableLayoutRows([noCols], undefined);
    expect(rows[0]?.defaultSortColumn).toBe('');
    expect(emitTableLayoutsOverride(rows)).toEqual([noCols]);
  });
});

describe('formatTableLayoutsSummary', () => {
  it('formats active table names in the operator locale and handles empty/absent values', () => {
    expect(formatTableLayoutsSummary(intl, undefined)).toBe('—');
    expect(formatTableLayoutsSummary(intl, null)).toBe('—');
    expect(formatTableLayoutsSummary(intl, 'not-an-array')).toBe('—');
    expect(formatTableLayoutsSummary(intl, [])).toBe('No active tables');
    expect(formatTableLayoutsSummary(intl, [TOP_SCORERS, CARDS])).toBe('Top Scorers, Cards');

    const intlEs = createIntl(
      { locale: 'es', defaultLocale: 'en', messages: {} },
      createIntlCache(),
    );
    expect(formatTableLayoutsSummary(intlEs, [TOP_SCORERS, CARDS])).toBe('Goleadores, Tarjetas');
  });
});
