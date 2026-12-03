import { fireEvent, render, screen } from '@testing-library/react';
import { jest } from '@jest/globals';
import { createIntl, createIntlCache } from 'react-intl';
import type { TableLayoutDefinition } from '@copalibre/domain';
import { messages } from '../../../i18n/messages.en.js';
import { withIntl } from '../../../i18n/test-support.js';
import { tableLayoutsEditorConfig } from '../../../lib/ruleset-editor-labels.js';
import { TableLayoutsEditor } from './table-layouts-editor.js';

const intl = createIntl(
  {
    locale: 'en',
    messages: Object.fromEntries(
      Object.values(messages).map((descriptor) => [descriptor.id, descriptor.defaultMessage]),
    ),
  },
  createIntlCache(),
);

const LAYOUTS: readonly TableLayoutDefinition[] = [
  {
    code: 'top-scorers',
    target: 'player-ranking',
    label: { en: 'Top Scorers', es: 'Goleadores' },
    entityGranularity: 'person',
    defaultSort: [{ columnCode: 'goals', direction: 'desc' }],
    columns: [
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
  },
  {
    code: 'cards',
    target: 'player-ranking',
    label: { en: 'Cards', es: 'Tarjetas' },
    entityGranularity: 'person',
    defaultSort: [{ columnCode: 'red-cards', direction: 'desc' }],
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
  },
];

describe('TableLayoutsEditor', () => {
  it('renders an informational empty state when the discipline declares no tables', () => {
    const config = tableLayoutsEditorConfig(intl);
    render(
      withIntl(
        <TableLayoutsEditor
          disciplineDefaultLayouts={[]}
          id="tl-empty"
          labels={config.labels}
          locale={config.locale}
          onChange={() => undefined}
          overrideLayouts={undefined}
        />,
      ),
    );
    expect(screen.getByText('No declared tables')).toBeDefined();
  });

  it('toggles tables, reorders enabled tables, and updates default sort', () => {
    const onChange = jest.fn();
    const config = tableLayoutsEditorConfig(intl);
    const { container } = render(
      withIntl(
        <TableLayoutsEditor
          disciplineDefaultLayouts={LAYOUTS}
          id="tl-1"
          labels={config.labels}
          locale={config.locale}
          onChange={onChange}
          overrideLayouts={undefined}
        />,
      ),
    );

    expect(screen.getByText('Top Scorers')).toBeDefined();
    expect(screen.getByText('Cards')).toBeDefined();
    expect(screen.getByText('2 columns: Player, Goals')).toBeDefined();

    // Disable Top Scorers
    fireEvent.click(screen.getByRole('checkbox', { name: 'Include table: Top Scorers' }));
    expect(onChange.mock.calls[0]?.[0]).toEqual([LAYOUTS[1]]);

    // Reorder: Move Cards up
    fireEvent.click(screen.getByRole('button', { name: 'Move up: Cards' }));
    expect((onChange.mock.calls[1]?.[0] as TableLayoutDefinition[]).map((l) => l.code)).toEqual([
      'cards',
      'top-scorers',
    ]);

    // Move Top Scorers down
    fireEvent.click(screen.getByRole('button', { name: 'Move down: Top Scorers' }));
    expect((onChange.mock.calls[2]?.[0] as TableLayoutDefinition[]).map((l) => l.code)).toEqual([
      'cards',
      'top-scorers',
    ]);

    // Change default sort column and direction on Cards
    const colSelect = container.querySelector('#tl-1-cards-sort-col') as HTMLSelectElement;
    fireEvent.change(colSelect, { target: { value: 'yellow-cards' } });
    expect((onChange.mock.calls[3]?.[0] as TableLayoutDefinition[])[1]?.defaultSort).toEqual([
      { columnCode: 'yellow-cards', direction: 'desc' },
    ]);

    const dirSelect = container.querySelector('#tl-1-cards-sort-dir') as HTMLSelectElement;
    fireEvent.change(dirSelect, { target: { value: 'asc' } });
    expect((onChange.mock.calls[4]?.[0] as TableLayoutDefinition[])[1]?.defaultSort).toEqual([
      { columnCode: 'red-cards', direction: 'asc' },
    ]);
  });

  it('shows disabled tables with a Hidden badge and allows re-enabling them', () => {
    const onChange = jest.fn();
    const config = tableLayoutsEditorConfig(intl);
    render(
      withIntl(
        <TableLayoutsEditor
          disciplineDefaultLayouts={LAYOUTS}
          id="tl-2"
          labels={config.labels}
          locale={config.locale}
          onChange={onChange}
          overrideLayouts={LAYOUTS.slice(0, 1)}
        />,
      ),
    );

    expect(screen.getByText('Hidden')).toBeDefined();
    expect(
      (screen.getByRole('button', { name: 'Move down: Top Scorers' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Include table: Cards' }));
    expect((onChange.mock.calls[0]?.[0] as TableLayoutDefinition[]).map((l) => l.code)).toEqual([
      'top-scorers',
      'cards',
    ]);
  });
});
