import type { TableLayoutDefinition } from '@copalibre/domain';
import { localizedText } from '../../../../lib/localized-label.js';
import {
  deriveTableLayoutRows,
  emitTableLayoutsOverride,
  moveTableLayoutRow,
  toggleTableLayoutRow,
  updateTableLayoutSort,
} from '../../../lib/table-layouts-editor.js';
import { Badge } from '../atoms/badge.js';
import { Button } from '../atoms/button.js';
import { Checkbox } from '../atoms/checkbox.js';
import { Select } from '../atoms/select.js';
import { Inline } from '../atoms/layout/inline.js';
import { Stack } from '../atoms/layout/stack.js';
import { EmptyState } from './empty-state.js';
import { Field } from './field.js';

export interface TableLayoutsEditorLabels {
  readonly emptyHeading: string;
  readonly emptyDescription: string;
  readonly enableTableLabel: string;
  readonly columnsSummary: (count: number, columnNames: string) => string;
  readonly moveUpLabel: string;
  readonly moveDownLabel: string;
  readonly defaultSortColumnLabel: string;
  readonly defaultSortDirectionLabel: string;
  readonly sortDescLabel: string;
  readonly sortAscLabel: string;
  readonly disabledBadgeLabel: string;
}

export interface TableLayoutsEditorProps {
  readonly id: string;
  readonly locale: string;
  readonly disciplineDefaultLayouts: readonly TableLayoutDefinition[];
  readonly overrideLayouts: readonly TableLayoutDefinition[] | undefined;
  readonly onChange: (nextLayouts: readonly TableLayoutDefinition[]) => void;
  readonly labels: TableLayoutsEditorLabels;
}

/**
 * Option A editor for `tableLayouts`: toggles declared discipline tables,
 * reorders active tables, and selects each table's default sort column and direction.
 * Accepts all localized labels via props so this molecule stays free of `react-intl`.
 */
export function TableLayoutsEditor({
  id,
  locale,
  disciplineDefaultLayouts,
  overrideLayouts,
  onChange,
  labels,
}: TableLayoutsEditorProps): React.JSX.Element {
  const rows = deriveTableLayoutRows(disciplineDefaultLayouts, overrideLayouts);

  if (rows.length === 0) {
    return (
      <div className="cl-table-layouts-editor" id={id}>
        <EmptyState
          description={labels.emptyDescription}
          heading={labels.emptyHeading}
          headingLevel={3}
          icon="scoreboard"
          reason="informational"
        />
      </div>
    );
  }

  const enabledCount = rows.filter((row) => row.enabled).length;

  return (
    <Stack className="cl-table-layouts-editor" gap="3" id={id}>
      {rows.map((row, index) => {
        const title = localizedText(row.layout.label, locale);
        const columnNames = row.layout.columns
          .map((column) => localizedText(column.header, locale))
          .join(', ');
        const rowId = `${id}-${row.layout.code}`;
        const canMoveUp = row.enabled && index > 0;
        const canMoveDown = row.enabled && index < enabledCount - 1;

        return (
          <div
            className={`cl-table-layouts-editor__row${row.enabled ? '' : ' cl-table-layouts-editor__row--disabled'}`}
            key={row.layout.code}
          >
            <Inline align="center" justify="between" gap="2" wrap>
              <Inline align="center" gap="2" wrap>
                <Checkbox
                  aria-label={`${labels.enableTableLabel}: ${title}`}
                  checked={row.enabled}
                  id={`${rowId}-enabled`}
                  onCheckedChange={(checked) =>
                    onChange(
                      emitTableLayoutsOverride(
                        toggleTableLayoutRow(rows, row.layout.code, checked),
                      ),
                    )
                  }
                />
                <span className="cl-table-layouts-editor__title">{title}</span>
                <Badge label={row.layout.code} variant="eyebrow" />
                <Badge label={row.layout.entityGranularity} variant="section" />
                {!row.enabled && <Badge label={labels.disabledBadgeLabel} variant="default" />}
              </Inline>
              <Inline align="center" gap="1">
                <Button
                  aria-label={`${labels.moveUpLabel}: ${title}`}
                  disabled={!canMoveUp}
                  onClick={() =>
                    onChange(
                      emitTableLayoutsOverride(moveTableLayoutRow(rows, row.layout.code, 'up')),
                    )
                  }
                  type="button"
                  variant="secondary"
                >
                  {labels.moveUpLabel}
                </Button>
                <Button
                  aria-label={`${labels.moveDownLabel}: ${title}`}
                  disabled={!canMoveDown}
                  onClick={() =>
                    onChange(
                      emitTableLayoutsOverride(moveTableLayoutRow(rows, row.layout.code, 'down')),
                    )
                  }
                  type="button"
                  variant="secondary"
                >
                  {labels.moveDownLabel}
                </Button>
              </Inline>
            </Inline>

            <p className="cl-table-layouts-editor__columns">
              {labels.columnsSummary(row.layout.columns.length, columnNames)}
            </p>

            {row.layout.columns.length > 0 && (
              <div className="cl-table-layouts-editor__sort">
                <Field id={`${rowId}-sort-col`} label={labels.defaultSortColumnLabel}>
                  <Select
                    disabled={!row.enabled}
                    id={`${rowId}-sort-col`}
                    onValueChange={(columnCode) =>
                      onChange(
                        emitTableLayoutsOverride(
                          updateTableLayoutSort(
                            rows,
                            row.layout.code,
                            columnCode,
                            row.defaultSortDirection,
                          ),
                        ),
                      )
                    }
                    options={row.layout.columns.map((column) => ({
                      value: column.code,
                      label: localizedText(column.header, locale),
                    }))}
                    value={row.defaultSortColumn}
                  />
                </Field>

                <Field id={`${rowId}-sort-dir`} label={labels.defaultSortDirectionLabel}>
                  <Select
                    disabled={!row.enabled}
                    id={`${rowId}-sort-dir`}
                    onValueChange={(direction) =>
                      onChange(
                        emitTableLayoutsOverride(
                          updateTableLayoutSort(
                            rows,
                            row.layout.code,
                            row.defaultSortColumn,
                            direction === 'asc' ? 'asc' : 'desc',
                          ),
                        ),
                      )
                    }
                    options={[
                      { value: 'desc', label: labels.sortDescLabel },
                      { value: 'asc', label: labels.sortAscLabel },
                    ]}
                    value={row.defaultSortDirection}
                  />
                </Field>
              </div>
            )}
          </div>
        );
      })}
    </Stack>
  );
}
