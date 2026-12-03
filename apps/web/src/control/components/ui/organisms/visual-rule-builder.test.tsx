import { useState } from 'react';
import { jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { messages as spanishMessages } from '../../../i18n/messages.es.js';
import { withIntl } from '../../../i18n/test-support.js';
import { ToastProvider } from '../../ToastProvider.js';
import {
  parameterValueKey,
  type HookScriptVocabulary,
  type RuleCardDraft,
} from '../../../lib/rule-canvas.js';
import { RuleCanvasEditor, VisualRuleBuilder } from './visual-rule-builder.js';

const VOCABULARY: HookScriptVocabulary = {
  hooks: ['event.recorded', 'match.completed'],
  entries: [
    {
      kind: 'condition',
      type: 'event_is',
      description: 'Event code matches',
      phraseTemplate: 'event is {{code}}',
      authoring: {
        parameters: [
          {
            name: 'code',
            description: 'Event code',
            required: true,
            parameterTypes: ['simple_select'],
            allowExpression: false,
            valueSchema: { enum: ['goal', 'red_card'] },
          },
        ],
      },
    },
    {
      kind: 'action',
      type: 'notify',
      description: 'Send notification',
      phraseTemplate: 'Notify: {{title}}',
      authoring: {
        parameters: [
          {
            name: 'title',
            description: 'Notification title',
            required: true,
            parameterTypes: ['simple_string'],
            allowExpression: true,
            valueSchema: { type: 'string', minLength: 1 },
          },
        ],
      },
    },
    {
      kind: 'action',
      type: 'audit',
      description: 'Record audit event',
      phraseTemplate: 'Log audit',
    },
  ],
};

function ControlledEditor({
  initialRules = [],
  vocabulary = VOCABULARY,
  onRulesChange,
}: {
  readonly initialRules?: readonly RuleCardDraft[];
  readonly vocabulary?: HookScriptVocabulary;
  readonly onRulesChange?: (rules: readonly RuleCardDraft[]) => void;
}) {
  const [rules, setRules] = useState(initialRules);
  return (
    <RuleCanvasEditor
      onChange={(next) => {
        setRules(next);
        onRulesChange?.(next);
      }}
      rules={rules}
      vocabulary={vocabulary}
    />
  );
}

describe('VisualRuleBuilder', () => {
  it('shows system-provided GIVEN context and WHEN/THEN blocks', () => {
    render(
      withIntl(
        <VisualRuleBuilder
          given={<span>Match event is recorded</span>}
          givenLabel="GIVEN"
          then={<span>Apply outcome</span>}
          thenLabel="THEN"
          when={<span>Condition</span>}
          whenLabel="WHEN"
        />,
      ),
    );

    expect(screen.getByRole('region', { name: 'GIVEN, WHEN, THEN' })).toBeTruthy();
    expect(screen.getByText('Match event is recorded')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'WHEN' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'THEN' })).toBeTruthy();
  });
});

describe('RuleCanvasEditor', () => {
  it('renders empty state and creates a rule with explicit Always condition state', () => {
    render(withIntl(<ControlledEditor />));

    expect(screen.getByText('No event rules yet')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '+ New rule' }));

    expect(screen.getByText('#1')).toBeTruthy();
    expect(screen.getByText('Always')).toBeTruthy();
    expect(screen.getByText(/Without a condition, this rule fires/)).toBeTruthy();
  });

  it('grows AND-joined conditions and ordered actions, reorders actions, and updates live sentence', () => {
    const onRulesChange = jest.fn();
    render(
      withIntl(
        <ControlledEditor
          initialRules={[{ hook: 'event.recorded', conditions: [], actions: [] }]}
          onRulesChange={onRulesChange}
        />,
      ),
    );

    // Switch hook when multiple hooks exist
    fireEvent.change(screen.getByLabelText('Trigger event'), {
      target: { value: 'match.completed' },
    });

    // Add two conditions -> joined by And
    fireEvent.click(screen.getByRole('button', { name: '+ Add condition' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Add condition' }));
    const [cond1, cond2] = screen.getAllByLabelText('Condition');
    if (!cond1 || !cond2) throw new Error('Condition selects missing');
    fireEvent.change(cond1, { target: { value: 'event_is' } });
    fireEvent.change(screen.getByLabelText('Event code'), { target: { value: 'goal' } });
    fireEvent.change(cond2, { target: { value: 'event_is' } });
    const secondEventCode = screen.getAllByLabelText('Event code')[1];
    if (!secondEventCode) throw new Error('Second event code select missing');
    fireEvent.change(secondEventCode, { target: { value: 'red_card' } });
    expect(screen.getByText('And')).toBeTruthy();

    // Add two actions, fill inline params, and reorder action 2 above action 1
    fireEvent.click(screen.getByRole('button', { name: '+ Add action' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Add action' }));
    const [act1, act2] = screen.getAllByLabelText('Action');
    if (!act1 || !act2) throw new Error('Action selects missing');
    fireEvent.change(act1, { target: { value: 'notify' } });
    fireEvent.change(screen.getByLabelText('Notification title'), {
      target: { value: 'Goal scored' },
    });
    fireEvent.change(act2, { target: { value: 'audit' } });

    const moveUpBtn = screen.getAllByRole('button', { name: 'Move action up' })[1];
    if (!moveUpBtn) throw new Error('Move up button missing');
    fireEvent.click(moveUpBtn);

    const lastEmit = onRulesChange.mock.calls.at(-1)?.[0] as readonly RuleCardDraft[];
    expect(lastEmit[0]?.actions.map((a) => a.type)).toEqual(['audit', 'notify']);
    expect(
      screen.getAllByText('event is goal And event is red_card → Log audit; Notify: Goal scored')
        .length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('supports duplicating, collapsing, expanding, and removing rule cards', () => {
    render(
      withIntl(
        <ControlledEditor
          initialRules={[
            {
              hook: 'event.recorded',
              conditions: [],
              actions: [{ type: 'audit', values: {}, options: {} }],
            },
          ]}
        />,
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Duplicate rule 1' }));
    expect(screen.getByText('#2')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Collapse rule 1' }));
    expect(screen.getByRole('button', { name: 'Expand rule 1' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Remove rule 2' }));
    expect(screen.queryByText('#2')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Remove rule 1' }));
    expect(screen.getByText('No event rules yet')).toBeTruthy();
  });

  it('pinpoints inline clause errors and supports readOnly mode', () => {
    const singleHookVocabulary: HookScriptVocabulary = {
      hooks: ['event.recorded'],
      entries: VOCABULARY.entries,
    };
    const { rerender } = render(
      withIntl(
        <RuleCanvasEditor
          errors={[
            {
              ruleIndex: 0,
              lane: 'action',
              clauseIndex: 0,
              message: 'Action "stale-action" is not registered.',
            },
          ]}
          onChange={jest.fn()}
          rules={[
            {
              hook: 'event.recorded',
              conditions: [
                {
                  type: 'event_is',
                  values: { [parameterValueKey('condition', 'event_is', 'code')]: 'goal' },
                  options: {},
                },
              ],
              actions: [{ type: 'stale-action', values: {}, options: {} }],
            },
          ]}
          vocabulary={singleHookVocabulary}
        />,
      ),
    );

    expect(screen.getByRole('alert').textContent).toContain('stale-action');
    expect(screen.queryByLabelText('Trigger event')).toBeNull();
    expect(screen.getByText('event.recorded')).toBeTruthy();

    rerender(
      withIntl(
        <RuleCanvasEditor
          onChange={jest.fn()}
          readOnly
          rules={[]}
          vocabulary={singleHookVocabulary}
        />,
      ),
    );
    expect(screen.getByText('No event rules yet')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '+ New rule' })).toBeNull();
  });

  it('localizes built-in conditions, actions, hints, parameters, and summary without raw {{...}} tokens', () => {
    const builtinVocab: HookScriptVocabulary = {
      hooks: ['event.recorded'],
      entries: [
        {
          kind: 'condition',
          type: 'value_in_set',
          description: 'Tests membership of the list declared in options.values',
          phraseTemplate: '{{value}} is in the declared list',
          authoring: {
            parameters: [
              {
                name: 'value',
                description: 'Value to find',
                required: true,
                parameterTypes: ['simple_string'],
                allowExpression: true,
                valueSchema: {},
              },
            ],
          },
        },
        {
          kind: 'action',
          type: 'notify',
          description: 'Declares a notification with a stable identity',
          phraseTemplate: 'Notify: {{title}}',
          authoring: {
            parameters: [
              {
                name: 'title',
                description: 'Notification title',
                required: true,
                parameterTypes: ['simple_string'],
                allowExpression: true,
                valueSchema: { type: 'string', minLength: 1 },
              },
            ],
          },
        },
      ],
    };

    render(
      <IntlProvider defaultLocale="en" locale="es" messages={spanishMessages}>
        <ToastProvider>
          <ControlledEditor
            initialRules={[
              {
                hook: 'event.recorded',
                conditions: [{ type: 'value_in_set', values: {}, options: {} }],
                actions: [{ type: 'notify', values: {}, options: {} }],
              },
            ]}
            vocabulary={builtinVocab}
          />
        </ToastProvider>
      </IntlProvider>,
    );

    const conditionSelect = screen.getByLabelText('Condición') as HTMLSelectElement;
    expect(conditionSelect.options[0]?.text).toBe('Valor en lista');
    const actionSelect = screen.getByLabelText('Acción') as HTMLSelectElement;
    expect(actionSelect.options[0]?.text).toBe('Enviar notificación');

    expect(screen.getByLabelText(/Valor a buscar/)).toBeTruthy();
    expect(screen.getByLabelText(/Título de la notificación/)).toBeTruthy();
    expect(
      screen.getByText('Comprueba si un valor coincide con algún elemento de la lista.'),
    ).toBeTruthy();

    const summary = screen.getAllByText('… está en la lista declarada → Notificar: …');
    expect(summary.length).toBeGreaterThanOrEqual(1);
    expect(document.body.textContent).not.toMatch(/\{\{value\}\}|\{\{title\}\}/);
  });
});
