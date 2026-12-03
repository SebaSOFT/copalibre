import { jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import { parameterValueKey, type HookVocabularyEntry } from '../../../lib/rule-canvas.js';
import { RuleParamControls } from './rule-param-controls.js';

const ENTRY_WITH_PARAMS: HookVocabularyEntry = {
  kind: 'condition',
  type: 'complex_cond',
  description: 'Complex condition',
  authoring: {
    parameters: [
      {
        name: 'code',
        description: 'Event code',
        required: true,
        parameterTypes: ['simple_select'],
        allowExpression: false,
        valueSchema: { enum: ['goal', 'foul'] },
      },
      {
        name: 'threshold',
        description: 'Threshold',
        required: false,
        parameterTypes: ['simple_number'],
        allowExpression: false,
        valueSchema: { type: 'number', minimum: 0 },
      },
      {
        name: 'strict',
        description: 'Strict match',
        required: false,
        parameterTypes: ['simple_boolean'],
        allowExpression: false,
        valueSchema: { type: 'boolean' },
      },
      {
        name: 'note',
        description: 'Note',
        required: false,
        parameterTypes: ['simple_string'],
        allowExpression: true,
        valueSchema: { type: 'string' },
      },
    ],
    optionsSchema: { type: 'object' },
  },
};

describe('RuleParamControls', () => {
  it('renders enum select, number input, boolean checkbox, expression text input, and options textarea', () => {
    const onValueChange = jest.fn();
    const onOptionsChange = jest.fn();

    render(
      <RuleParamControls
        entry={ENTRY_WITH_PARAMS}
        expressionPlaceholder="{{ event.payload.value }}"
        idPrefix="param-test"
        kind="condition"
        onOptionsChange={onOptionsChange}
        onValueChange={onValueChange}
        options={{}}
        optionsLabel="Options (JSON)"
        selectPlaceholder="Select…"
        values={{
          [parameterValueKey('condition', 'complex_cond', 'code')]: 'goal',
          [parameterValueKey('condition', 'complex_cond', 'threshold')]: '2',
          [parameterValueKey('condition', 'complex_cond', 'strict')]: 'false',
        }}
      />,
    );

    fireEvent.change(screen.getByLabelText('Event code'), { target: { value: 'foul' } });
    expect(onValueChange).toHaveBeenCalledWith('condition:complex_cond:code', 'foul');

    fireEvent.change(screen.getByLabelText('Threshold'), { target: { value: '5' } });
    expect(onValueChange).toHaveBeenCalledWith('condition:complex_cond:threshold', '5');

    fireEvent.click(screen.getByRole('checkbox', { name: 'Strict match' }));
    expect(onValueChange).toHaveBeenCalledWith('condition:complex_cond:strict', 'true');

    const noteInput = screen.getByLabelText('Note') as HTMLInputElement;
    expect(noteInput.placeholder).toBe('{{ event.payload.value }}');
    fireEvent.change(noteInput, { target: { value: '{{ event.note }}' } });
    expect(onValueChange).toHaveBeenCalledWith('condition:complex_cond:note', '{{ event.note }}');

    fireEvent.change(screen.getByLabelText('Options (JSON)'), {
      target: { value: '{"mode":"strict"}' },
    });
    expect(onOptionsChange).toHaveBeenCalledWith(
      'condition:complex_cond:options',
      '{"mode":"strict"}',
    );
  });

  it('marks missing required controls invalid and returns null when entry has no parameters or options', () => {
    const { container, rerender } = render(
      <RuleParamControls
        entry={ENTRY_WITH_PARAMS}
        idPrefix="param-invalid"
        invalid
        kind="condition"
        onOptionsChange={jest.fn()}
        onValueChange={jest.fn()}
        options={{}}
        optionsLabel="Options (JSON)"
        selectPlaceholder="Select…"
        values={{}}
      />,
    );

    expect(screen.getByLabelText('Event code').getAttribute('aria-invalid')).toBe('true');

    rerender(
      <RuleParamControls
        entry={{ kind: 'action', type: 'audit', description: 'Audit' }}
        idPrefix="param-empty"
        kind="action"
        onOptionsChange={jest.fn()}
        onValueChange={jest.fn()}
        options={{}}
        optionsLabel="Options (JSON)"
        selectPlaceholder="Select…"
        values={{}}
      />,
    );

    expect(container.firstChild).toBeNull();
  });

  it('uses formatParamLabel when provided', () => {
    render(
      <RuleParamControls
        entry={ENTRY_WITH_PARAMS}
        formatParamLabel={(param) => `Custom:${param.name}`}
        idPrefix="param-custom"
        kind="condition"
        onOptionsChange={jest.fn()}
        onValueChange={jest.fn()}
        options={{}}
        optionsLabel="Options (JSON)"
        selectPlaceholder="Select…"
        values={{}}
      />,
    );

    expect(screen.getByLabelText('Custom:code')).toBeTruthy();
    expect(screen.getByLabelText('Custom:threshold')).toBeTruthy();
  });
});
