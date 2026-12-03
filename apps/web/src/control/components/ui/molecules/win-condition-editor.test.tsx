import { fireEvent, render, screen } from '@testing-library/react';
import { jest } from '@jest/globals';
import { createIntl, createIntlCache } from 'react-intl';
import { footballDescriptor, tennisDescriptor } from '@copalibre/domain';
import { messages } from '../../../i18n/messages.en.js';
import { withIntl } from '../../../i18n/test-support.js';
import { winConditionEditorConfig } from '../../../lib/ruleset-editor-labels.js';
import { parseWinConditionScript } from '../../../lib/win-condition-editor.js';
import { WinConditionEditor } from './win-condition-editor.js';

const intl = createIntl(
  {
    locale: 'en',
    messages: Object.fromEntries(
      Object.values(messages).map((descriptor) => [descriptor.id, descriptor.defaultMessage]),
    ),
  },
  createIntlCache(),
);

describe('WinConditionEditor', () => {
  it('renders match controls, edits mode/target/margin/unit, and emits valid RuleScript', () => {
    const onChange = jest.fn();
    const config = winConditionEditorConfig(intl);
    const { container, rerender } = render(
      withIntl(
        <WinConditionEditor
          formatSummary={config.formatSummary}
          id="wc-1"
          labels={config.labels}
          onChange={onChange}
          value={footballDescriptor().winCondition}
        />,
      ),
    );

    expect(screen.getByRole('status').textContent).toContain('Highest goals at full time');
    expect((screen.getByLabelText('Counted unit') as HTMLInputElement).value).toBe('goals');

    // Switch mode from full-time to target
    const modeSelect = container.querySelector('#wc-1-mode') as HTMLSelectElement;
    fireEvent.change(modeSelect, { target: { value: 'target' } });
    expect(parseWinConditionScript(onChange.mock.calls[0]?.[0])).toEqual({
      id: 'football-win-condition',
      match: { unit: 'goals', target: 1 },
      segments: [],
    });

    // Re-render with target mode active, test target & margin editing and clearing
    const targetScript = onChange.mock.calls[0]?.[0];
    rerender(
      withIntl(
        <WinConditionEditor
          formatSummary={config.formatSummary}
          id="wc-1"
          labels={config.labels}
          onChange={onChange}
          value={targetScript}
        />,
      ),
    );

    const targetInput = screen.getByLabelText('Target') as HTMLInputElement;
    // Empty intermediate state preserves target mode while user types
    fireEvent.change(targetInput, { target: { value: '' } });
    expect(targetInput.value).toBe('');
    fireEvent.change(targetInput, { target: { value: '21' } });
    expect(parseWinConditionScript(onChange.mock.calls[1]?.[0])?.match.target).toBe(21);

    fireEvent.blur(targetInput);

    fireEvent.change(screen.getByLabelText('Minimum margin (optional)'), {
      target: { value: '2' },
    });
    expect(parseWinConditionScript(onChange.mock.calls[2]?.[0])?.match.margin).toBe(2);

    fireEvent.change(screen.getByLabelText('Counted unit'), {
      target: { value: 'points' },
    });
    expect(parseWinConditionScript(onChange.mock.calls[3]?.[0])?.match.unit).toBe('points');

    // Switch back to full-time mode
    fireEvent.change(modeSelect, { target: { value: 'full-time' } });
    expect(parseWinConditionScript(onChange.mock.calls[4]?.[0])?.match.target).toBeUndefined();
  });

  it('adds, edits, and removes segment rules including tiebreak parameters', () => {
    const onChange = jest.fn();
    const config = winConditionEditorConfig(intl);
    const { rerender } = render(
      withIntl(
        <WinConditionEditor
          formatSummary={config.formatSummary}
          id="wc-2"
          labels={config.labels}
          onChange={onChange}
          value={undefined}
        />,
      ),
    );

    // undefined starts with default draft
    expect(screen.getByRole('status').textContent).toContain('Highest points at full time');

    fireEvent.click(screen.getByRole('button', { name: 'Add segment rule' }));
    const withSeg = onChange.mock.calls[0]?.[0];
    expect(parseWinConditionScript(withSeg)?.segments).toEqual([{ segment: 'set', target: 6 }]);

    rerender(
      withIntl(
        <WinConditionEditor
          formatSummary={config.formatSummary}
          id="wc-2"
          labels={config.labels}
          onChange={onChange}
          value={tennisDescriptor().winCondition}
        />,
      ),
    );

    fireEvent.change(screen.getByLabelText('Segment name'), { target: { value: 'game' } });
    expect(parseWinConditionScript(onChange.mock.calls[1]?.[0])?.segments[0]?.segment).toBe('game');

    const segTarget = screen.getByLabelText('Segment target') as HTMLInputElement;
    fireEvent.change(segTarget, { target: { value: '' } });
    fireEvent.change(segTarget, { target: { value: '25' } });
    fireEvent.blur(segTarget);
    expect(parseWinConditionScript(onChange.mock.calls[2]?.[0])?.segments[0]?.target).toBe(25);

    fireEvent.change(screen.getByLabelText('Segment margin (optional)'), {
      target: { value: '2' },
    });
    fireEvent.change(screen.getByLabelText('Tiebreak at (optional)'), {
      target: { value: '6' },
    });
    fireEvent.change(screen.getByLabelText('Tiebreak target (optional)'), {
      target: { value: '7' },
    });
    fireEvent.change(screen.getByLabelText('Tiebreak margin (optional)'), {
      target: { value: '' },
    });
    expect(
      parseWinConditionScript(onChange.mock.calls.at(-1)?.[0])?.segments[0]?.tiebreakMargin,
    ).toBeUndefined();

    fireEvent.click(screen.getByRole('button', { name: 'Remove segment rule' }));
    expect(parseWinConditionScript(onChange.mock.calls.at(-1)?.[0])?.segments).toEqual([]);
  });

  it('protects non-standard custom scripts behind an explicit replace button', () => {
    const onChange = jest.fn();
    const config = winConditionEditorConfig(intl);
    render(
      withIntl(
        <WinConditionEditor
          formatSummary={config.formatSummary}
          id="wc-custom"
          labels={config.labels}
          onChange={onChange}
          value={{ id: 'custom-script', rules: [{ type: 'custom_rule' }] }}
        />,
      ),
    );

    expect(screen.getByText(/custom win condition script/i)).toBeDefined();
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Replace with guided configuration' }));
    expect(parseWinConditionScript(onChange.mock.calls[0]?.[0])).toEqual({
      id: 'custom-win-condition',
      match: { unit: 'points' },
      segments: [],
    });
  });
});
