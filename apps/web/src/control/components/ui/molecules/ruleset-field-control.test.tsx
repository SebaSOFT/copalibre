import { fireEvent, render, screen } from '@testing-library/react';
import { jest } from '@jest/globals';
import { createIntl, createIntlCache } from 'react-intl';
import { footballDescriptor, type FieldPolicy } from '@copalibre/domain';
import { withIntl } from '../../../i18n/test-support.js';
import { messages } from '../../../i18n/messages.en.js';
import {
  tableLayoutsEditorConfig,
  winConditionEditorConfig,
} from '../../../lib/ruleset-editor-labels.js';
import { formatTiebreakerEntry } from '../../../lib/tiebreaker-labels.js';
import { RulesetFieldControl } from './ruleset-field-control.js';

const REPLACED_BOOLEAN: FieldPolicy = { permission: { kind: 'replaced' }, mutationClass: 'safe' };
const REPLACED_NUMBER: FieldPolicy = { permission: { kind: 'replaced' }, mutationClass: 'safe' };
const REPLACED_TEXT: FieldPolicy = { permission: { kind: 'replaced' }, mutationClass: 'safe' };
const UNION_LIST: FieldPolicy = {
  permission: { kind: 'merged', strategy: 'union-list' },
  mutationClass: 'requires_rebuild',
};
const SHALLOW_OBJECT: FieldPolicy = {
  permission: { kind: 'merged', strategy: 'shallow-object' },
  mutationClass: 'requires_rebuild',
};

const TEXT_PROPS = {
  label: 'Story field',
  addLabel: 'Add',
  removeLabel: 'Remove',
  selectPlaceholder: 'Select…',
  inheritedHeading: 'Already includes:',
  unrecognizedText: 'Not governed by a known rule policy',
  unknownTypeText: 'Unknown type',
};

describe('RulesetFieldControl', () => {
  it('renders a checkbox for a replaced boolean field and reports the toggled value', () => {
    const onChange = jest.fn();
    render(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={false}
          dotPath="venuePolicy.neutralGround"
          id="field-1"
          onChange={onChange}
          overrideValue={undefined}
          policy={REPLACED_BOOLEAN}
        />,
      ),
    );
    fireEvent.click(screen.getByRole('checkbox'));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('renders a number input for a replaced number field and reports a numeric value', () => {
    const onChange = jest.fn();
    render(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={2}
          dotPath="scoring.pointsPerWin"
          id="field-2"
          onChange={onChange}
          overrideValue={3}
          policy={REPLACED_NUMBER}
        />,
      ),
    );
    const input = screen.getByDisplayValue('3') as HTMLInputElement;
    expect(input.type).toBe('number');
    fireEvent.change(input, { target: { value: '4' } });
    expect(onChange).toHaveBeenCalledWith(4);
  });

  it('renders a text input for a replaced string field', () => {
    const onChange = jest.fn();
    render(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={undefined}
          dotPath="identityRules.federationCode"
          id="field-3"
          onChange={onChange}
          overrideValue="ORB-1"
          policy={REPLACED_TEXT}
        />,
      ),
    );
    const input = screen.getByDisplayValue('ORB-1') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'ORB-2' } });
    expect(onChange).toHaveBeenCalledWith('ORB-2');
  });

  it('constrains the format field to the available formats', () => {
    render(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={['single-elimination', 'round-robin']}
          disciplineDefaultValue={undefined}
          dotPath="format"
          id="field-4"
          onChange={() => undefined}
          overrideValue="round-robin"
          policy={REPLACED_BOOLEAN}
        />,
      ),
    );
    const options = screen.getAllByRole('option', { hidden: true }) as HTMLOptionElement[];
    expect(options.map((option) => option.value)).toEqual(['single-elimination', 'round-robin']);
  });

  it('reports only the added items for a union-list field, never the inherited ones', () => {
    const onChange = jest.fn();
    render(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={['points', 'score-difference']}
          dotPath="tiebreakers"
          id="field-5"
          label="Tiebreakers"
          onChange={onChange}
          overrideValue={[]}
          policy={UNION_LIST}
        />,
      ),
    );
    expect(screen.getByText('1. Points')).toBeDefined();
    expect(screen.getByText('2. Score Difference')).toBeDefined();
    // The "add" input is labeled with the field's human name, not its raw id.
    fireEvent.change(screen.getByLabelText('Tiebreakers'), { target: { value: 'goals-against' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(onChange).toHaveBeenCalledWith(['goals-against']);
  });

  it('renders mixed string and comparator-object tiebreakers via tiebreakerEntryLabel and preserves delta add/remove', () => {
    const onChange = jest.fn();
    const intl = createIntl({ locale: 'en', messages: messages as never });
    const { container } = render(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={[
            'points',
            {
              label: { en: 'Goal Average', es: 'Promedio de goles' },
              statisticCode: 'goal-average',
            },
            { direction: 'lower_wins', statisticCode: 'goals-against' },
          ]}
          dotPath="tiebreakers"
          id="field-5b"
          label="Tiebreakers"
          onChange={onChange}
          overrideValue={['head-to-head']}
          policy={UNION_LIST}
          tiebreakerEntryLabel={(entry) => formatTiebreakerEntry(intl, entry) ?? ''}
        />,
      ),
    );

    expect(container.textContent).not.toContain('[object Object]');
    expect(screen.getByText('1. Points')).toBeDefined();
    expect(screen.getByText('2. Goal Average')).toBeDefined();
    expect(screen.getByText('3. Goals against')).toBeDefined();
    expect(screen.getByText('4. Head-to-head')).toBeDefined();
    expect(container.querySelector('.cl-list-editor__add-row')).not.toBeNull();

    // Only the operator-added item (4th) is removable, never the 3 inherited ones.
    const removeButtons = screen.getAllByRole('button', { name: 'Remove' });
    expect(removeButtons).toHaveLength(1);
    fireEvent.click(removeButtons[0] as HTMLElement);
    expect(onChange).toHaveBeenCalledWith([]);

    fireEvent.change(screen.getByLabelText('Tiebreakers'), { target: { value: 'goals-for' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(onChange).toHaveBeenCalledWith(['head-to-head', 'goals-for']);
  });

  it('falls back safely without emitting [object Object] when tiebreakerEntryLabel is omitted', () => {
    const { container } = render(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={[
            'points',
            { label: 'Direct Label' },
            { label: { en: 'Localized Object Label', es: 'Etiqueta' } },
            { direction: 'lower_wins', statisticCode: 'goals-against' },
            { kind: 'custom', weight: 2, tags: ['a', 'b'], flag: true, empty: null },
            {},
            42,
          ]}
          dotPath="tiebreakers"
          id="field-5c"
          label="Tiebreakers"
          onChange={() => undefined}
          overrideValue={undefined}
          policy={UNION_LIST}
        />,
      ),
    );

    expect(container.textContent).not.toContain('[object Object]');
    expect(screen.getByText('1. Points')).toBeDefined();
    expect(screen.getByText('2. Direct Label')).toBeDefined();
    expect(screen.getByText('3. Localized Object Label')).toBeDefined();
    expect(screen.getByText('4. Goals Against')).toBeDefined();
    expect(
      screen.getByText('5. Kind: custom, Weight: 2, Tags: a, b, Flag: true, Empty'),
    ).toBeDefined();
    expect(screen.getByText('6. —')).toBeDefined();
    expect(screen.getByText('7. 42')).toBeDefined();
  });

  it('formats non-tiebreaker add-to-list objects safely without [object Object]', () => {
    const { container } = render(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={[{ code: 'alpha' }]}
          dotPath="customTags"
          id="field-5d"
          label="Custom Tags"
          onChange={() => undefined}
          overrideValue={[{ code: 'beta' }]}
          policy={UNION_LIST}
        />,
      ),
    );
    expect(container.textContent).not.toContain('[object Object]');
    expect(screen.getByText(/Code: alpha/)).toBeDefined();
    expect(screen.getByText('Code: beta')).toBeDefined();
  });

  it('reports only the touched subkey for a shallow-object field', () => {
    const onChange = jest.fn();
    render(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={{ regulationCount: 2, overtimeEnabled: false }}
          dotPath="segments"
          id="field-6"
          onChange={onChange}
          overrideValue={undefined}
          policy={SHALLOW_OBJECT}
        />,
      ),
    );
    fireEvent.click(screen.getByRole('checkbox'));
    expect(onChange).toHaveBeenCalledWith({ overtimeEnabled: true });
  });

  it('renders no control for a forbidden field', () => {
    const { container } = render(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={false}
          dotPath="identityRules.federationCode"
          id="field-7"
          onChange={() => undefined}
          overrideValue={undefined}
          policy={{ permission: { kind: 'forbidden' }, mutationClass: 'safe' }}
        />,
      ),
    );
    expect(container.querySelector('input, select, button')).toBeNull();
  });

  it('hides unconfigured values and never offers a raw JSON editor for unknown fields', () => {
    const onChange = jest.fn();
    const { rerender } = render(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={null}
          dotPath="legacyField"
          id="field-8"
          onChange={onChange}
          overrideValue={undefined}
          policy={undefined}
        />,
      ),
    );
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByText('null')).toBeNull();

    rerender(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={undefined}
          dotPath="legacyField"
          id="field-8"
          onChange={onChange}
          overrideValue="old"
          policy={undefined}
        />,
      ),
    );
    expect(screen.getByText(/Not governed by a known rule policy/)).toBeDefined();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('renders, edits, and clears series.span even when disciplineDefaultValue is undefined', () => {
    const onChange = jest.fn();
    const { rerender } = render(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={undefined}
          dotPath="series.span"
          id="series-span"
          onChange={onChange}
          overrideValue={undefined}
          policy={REPLACED_NUMBER}
        />,
      ),
    );
    expect(screen.queryByText(TEXT_PROPS.unknownTypeText)).toBeNull();
    const input = document.getElementById('series-span') as HTMLInputElement;
    expect(input.type).toBe('number');
    expect(input.min).toBe('2');
    expect(input.step).toBe('1');
    expect(input.value).toBe('');

    fireEvent.change(input, { target: { value: '5' } });
    expect(onChange).toHaveBeenCalledWith(5);

    rerender(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={undefined}
          dotPath="series.span"
          id="series-span"
          onChange={onChange}
          overrideValue={5}
          policy={REPLACED_NUMBER}
        />,
      ),
    );
    fireEvent.change(input, { target: { value: '' } });
    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it('renders series.resolutionClass selector with localized or humanized options when default is undefined', () => {
    const onChange = jest.fn();
    const { container } = render(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={undefined}
          dotPath="series.resolutionClass"
          id="series-resolution"
          onChange={onChange}
          overrideValue={undefined}
          policy={REPLACED_TEXT}
          seriesResolutionLabel={(code) =>
            ({
              'best-of': 'Al mejor de',
              aggregate: 'Resultado global',
              'points-per-leg': 'Puntos por partido',
            })[code] ?? code
          }
        />,
      ),
    );
    expect(screen.queryByText(TEXT_PROPS.unknownTypeText)).toBeNull();
    const options = screen.getAllByRole('option', { hidden: true }) as HTMLOptionElement[];
    expect(options.map((option) => [option.value, option.textContent])).toEqual([
      ['', 'Select…'],
      ['best-of', 'Al mejor de'],
      ['aggregate', 'Resultado global'],
      ['points-per-leg', 'Puntos por partido'],
    ]);
    const nativeSelect = container.querySelector('select') as HTMLSelectElement;
    fireEvent.change(nativeSelect, { target: { value: 'aggregate' } });
    expect(onChange).toHaveBeenCalledWith('aggregate');
  });

  it('renders series.neutralGround as a checkbox when disciplineDefaultValue is undefined', () => {
    const onChange = jest.fn();
    render(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={undefined}
          dotPath="series.neutralGround"
          id="series-neutral"
          onChange={onChange}
          overrideValue={undefined}
          policy={REPLACED_BOOLEAN}
        />,
      ),
    );
    expect(screen.queryByText(TEXT_PROPS.unknownTypeText)).toBeNull();
    const checkbox = screen.getByRole('checkbox') as HTMLInputElement;
    expect(checkbox.checked).toBe(false);
    fireEvent.click(checkbox);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('renders series.standingsAccounting selector with localized options and default humanize fallback', () => {
    const onChange = jest.fn();
    const { container, rerender } = render(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={undefined}
          dotPath="series.standingsAccounting"
          id="series-accounting"
          onChange={onChange}
          overrideValue={undefined}
          policy={REPLACED_TEXT}
          seriesAccountingLabel={(code) =>
            ({ series: 'Por serie', match: 'Por partido' })[code] ?? code
          }
        />,
      ),
    );
    expect(screen.queryByText(TEXT_PROPS.unknownTypeText)).toBeNull();
    const options = screen.getAllByRole('option', { hidden: true }) as HTMLOptionElement[];
    expect(options.map((option) => [option.value, option.textContent])).toEqual([
      ['', 'Select…'],
      ['series', 'Por serie'],
      ['match', 'Por partido'],
    ]);
    const nativeSelect = container.querySelector('select') as HTMLSelectElement;
    fireEvent.change(nativeSelect, { target: { value: 'series' } });
    expect(onChange).toHaveBeenCalledWith('series');

    rerender(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue="match"
          dotPath="series.standingsAccounting"
          id="series-accounting"
          onChange={onChange}
          overrideValue={undefined}
          policy={REPLACED_TEXT}
        />,
      ),
    );
    const defaultOptions = screen.getAllByRole('option', { hidden: true }) as HTMLOptionElement[];
    expect(defaultOptions.map((option) => option.textContent)).toEqual(['Series', 'Match']);
  });

  it('delegates winCondition and tableLayouts to guided editors and falls back cleanly when unconfigured', () => {
    const intlEn = createIntl(
      {
        locale: 'en',
        messages: Object.fromEntries(
          Object.values(messages).map((descriptor) => [descriptor.id, descriptor.defaultMessage]),
        ),
      },
      createIntlCache(),
    );
    const football = footballDescriptor();
    const onWinChange = jest.fn();
    const onLayoutsChange = jest.fn();

    const { rerender } = render(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={football.winCondition}
          dotPath="winCondition"
          id="field-win"
          onChange={onWinChange}
          overrideValue={undefined}
          policy={REPLACED_TEXT}
        />,
      ),
    );
    expect(screen.getByText('Unknown type')).toBeDefined();

    rerender(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={football.winCondition}
          dotPath="winCondition"
          id="field-win"
          onChange={onWinChange}
          overrideValue={undefined}
          policy={REPLACED_TEXT}
          winConditionConfig={winConditionEditorConfig(intlEn)}
        />,
      ),
    );
    expect(screen.getByText('Highest goals at full time')).toBeDefined();
    fireEvent.change(screen.getByLabelText('Counted unit'), { target: { value: 'points' } });
    expect(onWinChange).toHaveBeenCalled();

    rerender(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={football.tableLayouts}
          dotPath="tableLayouts"
          id="field-layouts"
          onChange={onLayoutsChange}
          overrideValue={undefined}
          policy={REPLACED_TEXT}
        />,
      ),
    );
    expect(screen.getByText('Unknown type')).toBeDefined();

    rerender(
      withIntl(
        <RulesetFieldControl
          {...TEXT_PROPS}
          availableFormats={[]}
          disciplineDefaultValue={football.tableLayouts}
          dotPath="tableLayouts"
          id="field-layouts"
          onChange={onLayoutsChange}
          overrideValue={undefined}
          policy={REPLACED_TEXT}
          tableLayoutsConfig={tableLayoutsEditorConfig(intlEn)}
        />,
      ),
    );
    expect(screen.getByText('Top Scorers')).toBeDefined();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Include table: Cards' }));
    expect(onLayoutsChange).toHaveBeenCalled();
  });
});
