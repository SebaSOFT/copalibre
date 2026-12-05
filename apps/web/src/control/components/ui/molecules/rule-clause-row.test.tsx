import { jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import { parameterValueKey, type HookVocabularyEntry } from '../../../lib/rule-canvas.js';
import { RuleClauseRow } from './rule-clause-row.js';

const ACTION_ENTRIES: readonly HookVocabularyEntry[] = [
  {
    kind: 'action',
    type: 'notify',
    description: 'Send notification',
    authoring: {
      parameters: [
        {
          name: 'title',
          description: 'Title',
          required: true,
          parameterTypes: ['simple_string'],
          allowExpression: false,
          valueSchema: { type: 'string', minLength: 1 },
        },
      ],
    },
  },
  {
    kind: 'action',
    type: 'audit',
    description: 'Record audit entry',
  },
];

describe('RuleClauseRow', () => {
  it('renders connector badge, selector, inline params, reorder controls, and remove button', () => {
    const onTypeChange = jest.fn();
    const onValueChange = jest.fn();
    const onMoveUp = jest.fn();
    const onMoveDown = jest.fn();
    const onRemove = jest.fn();

    render(
      <RuleClauseRow
        canMoveDown
        canMoveUp={false}
        clause={{
          type: 'notify',
          values: { [parameterValueKey('action', 'notify', 'title')]: 'Alert' },
          options: {},
        }}
        connectorLabel="1"
        entries={ACTION_ENTRIES}
        idPrefix="clause-1"
        kind="action"
        moveDownLabel="Move action down"
        moveUpLabel="Move action up"
        onMoveDown={onMoveDown}
        onMoveUp={onMoveUp}
        onOptionsChange={jest.fn()}
        onRemove={onRemove}
        onTypeChange={onTypeChange}
        onValueChange={onValueChange}
        optionsLabel="Options (JSON)"
        removeLabel="Remove action 1"
        selectLabel="Action"
        selectPlaceholder="Choose action"
      />,
    );

    expect(screen.getByText('1')).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Move action up' }) as HTMLButtonElement).disabled,
    ).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Move action down' }));
    expect(onMoveDown).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Goal!' } });
    expect(onValueChange).toHaveBeenCalledWith('action:notify:title', 'Goal!');

    fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'audit' } });
    expect(onTypeChange).toHaveBeenCalledWith('audit');

    fireEvent.click(screen.getByRole('button', { name: 'Remove action 1' }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('pinpoints inline error messages for unregistered references and supports readOnly mode', () => {
    const { rerender } = render(
      <RuleClauseRow
        clause={{ type: 'stale-action', values: {}, options: {} }}
        connectorLabel="And"
        entries={ACTION_ENTRIES}
        errorMessage='Action "stale-action" is not registered.'
        idPrefix="clause-err"
        kind="condition"
        onOptionsChange={jest.fn()}
        onRemove={jest.fn()}
        onTypeChange={jest.fn()}
        onValueChange={jest.fn()}
        optionsLabel="Options (JSON)"
        removeLabel="Remove condition"
        selectLabel="Condition"
        selectPlaceholder="Choose condition"
      />,
    );

    expect(screen.getByRole('alert').textContent).toContain('stale-action');
    expect((screen.getByLabelText('Condition') as HTMLSelectElement).value).toBe('stale-action');

    rerender(
      <RuleClauseRow
        clause={{ type: 'audit', values: {}, options: {} }}
        connectorLabel="1"
        entries={ACTION_ENTRIES}
        idPrefix="clause-ro"
        kind="action"
        onOptionsChange={jest.fn()}
        onRemove={jest.fn()}
        onTypeChange={jest.fn()}
        onValueChange={jest.fn()}
        optionsLabel="Options (JSON)"
        readOnly
        removeLabel="Remove action"
        selectLabel="Action"
        selectPlaceholder="Choose action"
      />,
    );

    expect(screen.getByText('Record audit entry')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('uses optional entry label, hint, and param label formatters when provided', () => {
    render(
      <RuleClauseRow
        clause={{
          type: 'notify',
          values: {},
          options: {},
        }}
        connectorLabel="1"
        entries={ACTION_ENTRIES}
        formatEntryHint={(entry) => (entry.type === 'notify' ? 'Emits an alert' : undefined)}
        formatEntryLabel={(entry) => (entry.type === 'notify' ? 'Enviar notificación' : entry.type)}
        formatParamLabel={(_entry, param) =>
          param.name === 'title' ? 'Título de la notificación' : param.name
        }
        idPrefix="clause-fmt"
        kind="action"
        onOptionsChange={jest.fn()}
        onRemove={jest.fn()}
        onTypeChange={jest.fn()}
        onValueChange={jest.fn()}
        optionsLabel="Options (JSON)"
        removeLabel="Remove action"
        selectLabel="Action"
        selectPlaceholder="Choose action"
      />,
    );

    const select = screen.getByLabelText('Action') as HTMLSelectElement;
    expect(select.options[0]?.text).toBe('Enviar notificación');
    expect(screen.getByText('Emits an alert')).toBeTruthy();
    expect(screen.getByLabelText('Título de la notificación')).toBeTruthy();
  });
});
