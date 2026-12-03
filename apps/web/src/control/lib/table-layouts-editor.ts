import type { IntlShape } from 'react-intl';
import type { TableLayoutDefinition } from '@copalibre/domain';
import { localizedText } from '../../lib/localized-label.js';
import { messages } from '../i18n/messages.en.js';

export interface TableLayoutRowState {
  readonly layout: TableLayoutDefinition;
  readonly enabled: boolean;
  readonly defaultSortColumn: string;
  readonly defaultSortDirection: 'asc' | 'desc';
}

function initialSortFor(layout: TableLayoutDefinition): {
  readonly columnCode: string;
  readonly direction: 'asc' | 'desc';
} {
  const firstSort = layout.defaultSort[0];
  const hasColumn =
    firstSort !== undefined && layout.columns.some((col) => col.code === firstSort.columnCode);
  if (hasColumn) {
    return { columnCode: firstSort.columnCode, direction: firstSort.direction };
  }
  return {
    columnCode: layout.columns[0]?.code ?? '',
    direction: firstSort?.direction ?? 'desc',
  };
}

function toRowState(layout: TableLayoutDefinition, enabled: boolean): TableLayoutRowState {
  const sort = initialSortFor(layout);
  return {
    layout,
    enabled,
    defaultSortColumn: sort.columnCode,
    defaultSortDirection: sort.direction,
  };
}

/**
 * Derives the editor row list by preserving active override order and sort
 * settings first, followed by any disabled discipline defaults in original
 * order so disabled tables can always be re-enabled.
 */
export function deriveTableLayoutRows(
  disciplineDefaults: readonly TableLayoutDefinition[],
  overrideLayouts: readonly TableLayoutDefinition[] | undefined,
): readonly TableLayoutRowState[] {
  if (overrideLayouts === undefined) {
    return disciplineDefaults.map((layout) => toRowState(layout, true));
  }

  const seenCodes = new Set<string>();
  const rows: TableLayoutRowState[] = [];

  for (const layout of overrideLayouts) {
    seenCodes.add(layout.code);
    rows.push(toRowState(layout, true));
  }

  for (const defaultLayout of disciplineDefaults) {
    if (!seenCodes.has(defaultLayout.code)) {
      rows.push(toRowState(defaultLayout, false));
    }
  }

  return rows;
}

/** Emits enabled rows in their current order, preserving full metadata and updating `defaultSort`. */
export function emitTableLayoutsOverride(
  rows: readonly TableLayoutRowState[],
): readonly TableLayoutDefinition[] {
  return rows
    .filter((row) => row.enabled)
    .map((row) => {
      const hasValidColumn = row.layout.columns.some((col) => col.code === row.defaultSortColumn);
      return {
        ...row.layout,
        defaultSort: hasValidColumn
          ? [{ columnCode: row.defaultSortColumn, direction: row.defaultSortDirection }]
          : row.layout.defaultSort,
      };
    });
}

export function toggleTableLayoutRow(
  rows: readonly TableLayoutRowState[],
  code: string,
  enabled: boolean,
): readonly TableLayoutRowState[] {
  return rows.map((row) => (row.layout.code === code ? { ...row, enabled } : row));
}

export function moveTableLayoutRow(
  rows: readonly TableLayoutRowState[],
  code: string,
  direction: 'up' | 'down',
): readonly TableLayoutRowState[] {
  const index = rows.findIndex((row) => row.layout.code === code);
  if (index === -1) return rows;
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= rows.length) return rows;
  const next = [...rows];
  const current = next[index];
  const swapped = next[targetIndex];
  if (current === undefined || swapped === undefined) return rows;
  next[index] = swapped;
  next[targetIndex] = current;
  return next;
}

export function updateTableLayoutSort(
  rows: readonly TableLayoutRowState[],
  code: string,
  columnCode: string,
  direction: 'asc' | 'desc',
): readonly TableLayoutRowState[] {
  return rows.map((row) =>
    row.layout.code === code
      ? { ...row, defaultSortColumn: columnCode, defaultSortDirection: direction }
      : row,
  );
}

function isTableLayoutEntry(value: unknown): value is TableLayoutDefinition {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as TableLayoutDefinition).code === 'string'
  );
}

/** Concise localized summary of active table names for `DisciplineSummary`. */
export function formatTableLayoutsSummary(intl: IntlShape, value: unknown): string {
  if (value === undefined || value === null || !Array.isArray(value)) return '—';
  if (value.length === 0) return intl.formatMessage(messages.tableLayoutsNoneEnabled);
  const names = value.filter(isTableLayoutEntry).map((layout) => {
    const label =
      layout.label !== undefined ? localizedText(layout.label, intl.locale) : layout.code;
    return label.trim() === '' ? layout.code : label;
  });
  return names.length === 0
    ? intl.formatMessage(messages.tableLayoutsNoneEnabled)
    : names.join(', ');
}
