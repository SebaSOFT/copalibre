import { jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { withIntl } from '../../i18n/test-support.js';
import type { ControlApiClient } from '../../lib/api-client.js';
import { TournamentRulesetPage } from '../pages/TournamentRulesetPage.js';
import { expectFirstReadFailure } from './resilient-read.test-support.js';
import { clearResilientReadCache } from './use-resilient-read.js';

function stubClient(overrides: Partial<ControlApiClient> = {}): ControlApiClient {
  return {
    fetchRulesetOverrides: () =>
      Promise.resolve({
        overrides: { 'scoring.pointsPerWin': 3, 'scoring.pointsPerDraw': 1 },
        fieldPolicies: {
          'scoring.pointsPerWin': {
            permission: { kind: 'replaced' },
            mutationClass: 'blocked_after_results',
            label: 'Points per win',
          },
          'scoring.pointsPerLoss': {
            permission: { kind: 'replaced' },
            mutationClass: 'safe',
            label: 'Points per loss',
          },
        },
        disciplineDefaults: { scoring: { pointsPerWin: 2, pointsPerLoss: 0 } },
      }),
    ...overrides,
  } as unknown as ControlApiClient;
}

describe('TournamentRulesetPage', () => {
  beforeEach(() => clearResilientReadCache());

  it('loads and shows the current override fields', async () => {
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient()}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    expect(await screen.findByLabelText('Points per win')).toBeDefined();
    expect((screen.getByLabelText('Points per win') as HTMLInputElement).value).toBe('3');
    expect(screen.getByText('scoring.pointsPerDraw')).toBeDefined();
    expect(screen.queryByRole('spinbutton', { name: 'scoring.pointsPerDraw' })).toBeNull();
  });

  it("shows the discipline's plain-language rule context alongside the edit fields", async () => {
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient()}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    expect(await screen.findByText('Rules')).toBeDefined();
    // Appears twice now: the read-only summary's label, and the editor field's own label.
    expect(screen.getAllByText('Points per win').length).toBeGreaterThanOrEqual(1);
    // The tournament's override (3) is shown, not the discipline default (2).
    expect(screen.getByText('Current value: 3')).toBeDefined();
    expect(screen.queryByText('Segments')).toBeNull();
    expect(screen.queryByText('Events')).toBeNull();
  });

  it('shows a load-failure message when the ruleset fails to load', async () => {
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({
            fetchRulesetOverrides: () => Promise.reject(new Error('network down')),
          })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await expectFirstReadFailure();
  });

  it('keeps the last successful ruleset visible and marks it stale when a later read fails', async () => {
    const organizationAlias = 'stale-ruleset-league';
    const tournamentAlias = 'stale-ruleset-cup';
    const firstRead = render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient()}
          organizationAlias={organizationAlias}
          tournamentAlias={tournamentAlias}
        />,
      ),
    );

    expect(await screen.findByLabelText('Points per win')).toBeDefined();
    firstRead.unmount();

    const { container } = render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({
            fetchRulesetOverrides: () => Promise.reject(new Error('network down')),
          })}
          organizationAlias={organizationAlias}
          tournamentAlias={tournamentAlias}
        />,
      ),
    );

    expect(await screen.findByLabelText('Points per win')).toBeDefined();
    await waitFor(() =>
      expect(container.querySelector('.cl-stale-mark')?.textContent).toContain('Stale'),
    );
  });

  it('retries loading the ruleset after the failure state', async () => {
    let attempts = 0;
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({
            fetchRulesetOverrides: () => {
              attempts += 1;
              return attempts === 1
                ? Promise.reject(new Error('temporary failure'))
                : Promise.resolve({
                    overrides: { 'scoring.pointsPerWin': 3 },
                    fieldPolicies: {
                      'scoring.pointsPerWin': {
                        permission: { kind: 'replaced' },
                        mutationClass: 'safe',
                        label: 'Points per win',
                      },
                    },
                    disciplineDefaults: {},
                  });
            },
          })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await expectFirstReadFailure();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByLabelText('Points per win')).toBeDefined();
    expect(attempts).toBe(2);
  });

  it('previews a changed field and reports its classification', async () => {
    const previewRulesetOverrides = jest.fn<
      NonNullable<ControlApiClient['previewRulesetOverrides']>
    >(() =>
      Promise.resolve({
        fields: [
          { field: 'scoring.pointsPerWin', mutationClass: 'blocked_after_results' as const },
        ],
      }),
    );
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({ previewRulesetOverrides })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await screen.findByLabelText('Points per win');
    fireEvent.change(screen.getByLabelText('Points per win'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));

    await waitFor(() =>
      expect(previewRulesetOverrides).toHaveBeenCalledWith('liga-mendocina', 'apertura-2026', {
        overrides: { 'scoring.pointsPerWin': 4 },
      }),
    );
    expect(await screen.findByText(/Blocked after results/)).toBeDefined();
  });

  it('refuses to save once the preview reports a blocked field', async () => {
    const updateRulesetOverrides = jest.fn<NonNullable<ControlApiClient['updateRulesetOverrides']>>(
      () => Promise.resolve({ overrides: {}, fieldPolicies: {}, disciplineDefaults: {} }),
    );
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({
            previewRulesetOverrides: () =>
              Promise.resolve({
                fields: [
                  {
                    field: 'scoring.pointsPerWin',
                    blocked: true,
                    reason: 'Blocked after results; use the audited correction workflow',
                  },
                ],
              }),
            updateRulesetOverrides,
          })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await screen.findByLabelText('Points per win');
    fireEvent.change(screen.getByLabelText('Points per win'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));

    await screen.findByText(/audited correction workflow/);
    expect(
      (screen.getByRole('button', { name: 'Save changes' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(updateRulesetOverrides).not.toHaveBeenCalled();
  });

  it('adds a declared numeric field and saves it', async () => {
    const updateRulesetOverrides = jest.fn<NonNullable<ControlApiClient['updateRulesetOverrides']>>(
      () =>
        Promise.resolve({
          overrides: { 'scoring.pointsPerWin': 3, 'scoring.pointsPerDraw': 1, winCondition: {} },
          fieldPolicies: {},
          disciplineDefaults: {},
        }),
    );
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({ updateRulesetOverrides })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await screen.findByLabelText('Points per win');
    fireEvent.change(screen.getByLabelText('Field (dot-path)'), {
      target: { value: 'scoring.pointsPerLoss' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add field' }));
    fireEvent.change(screen.getByLabelText('Points per loss'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(updateRulesetOverrides).toHaveBeenCalledWith('liga-mendocina', 'apertura-2026', {
        overrides: { 'scoring.pointsPerLoss': 2 },
      }),
    );
    expect(await screen.findByText('Settings saved.')).toBeDefined();
  });

  it('ignores an empty or duplicate new-field name', async () => {
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient()}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await screen.findByLabelText('Points per win');
    expect((screen.getByRole('button', { name: 'Add field' }) as HTMLButtonElement).disabled).toBe(
      true,
    );

    // Already present from the initial load — the duplicate guard makes this a no-op.
    fireEvent.change(screen.getByLabelText('Field (dot-path)'), {
      target: { value: 'scoring.pointsPerWin' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add field' }));
    expect(screen.getAllByLabelText('Points per win')).toHaveLength(1);
  });

  it('does not offer a raw-JSON editor for a field without a declared policy', async () => {
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient()}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await screen.findByText('scoring.pointsPerDraw');
    expect(
      screen.getByText('Not governed by a known rule policy; editing is unavailable.'),
    ).toBeDefined();
    expect(screen.queryByRole('textbox', { name: 'scoring.pointsPerDraw' })).toBeNull();
  });

  it('does nothing when preview/save are unavailable on the client', async () => {
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({
            previewRulesetOverrides: undefined,
            updateRulesetOverrides: undefined,
          })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await screen.findByLabelText('Points per win');
    fireEvent.change(screen.getByLabelText('Points per win'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    // Neither call throws or crashes the screen; the fields remain as edited.
    await waitFor(() =>
      expect((screen.getByLabelText('Points per win') as HTMLInputElement).value).toBe('4'),
    );
  });

  it('does nothing when saving with no changed fields', async () => {
    const updateRulesetOverrides = jest.fn<NonNullable<ControlApiClient['updateRulesetOverrides']>>(
      () => Promise.resolve({ overrides: {}, fieldPolicies: {}, disciplineDefaults: {} }),
    );
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({ updateRulesetOverrides })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await screen.findByLabelText('Points per win');
    // With nothing changed there is no save control to press.
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();

    expect(updateRulesetOverrides).not.toHaveBeenCalled();
  });

  it('marks an edited parameter Modified, lists it in the unsaved bar, and Reset restores it', async () => {
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient()}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    const input = (await screen.findByLabelText('Points per win')) as HTMLInputElement;
    expect(screen.queryByText('Modified')).toBeNull();
    expect(screen.getAllByText('Tournament value').length).toBeGreaterThan(0);

    fireEvent.change(input, { target: { value: '4' } });
    expect(screen.getByText('Modified')).toBeDefined();
    expect(screen.getByRole('status').textContent).toContain('1 unsaved change');
    expect(screen.getByRole('list', { name: 'Changed fields' }).textContent).toContain(
      'Points per win',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect((screen.getByLabelText('Points per win') as HTMLInputElement).value).toBe('3');
    expect(screen.queryByText('Modified')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('lists a declared field the tournament has not overridden as a discipline default, and replaces it on request', async () => {
    const updateRulesetOverrides = jest.fn<NonNullable<ControlApiClient['updateRulesetOverrides']>>(
      () =>
        Promise.resolve({
          overrides: { 'scoring.pointsPerWin': 3, 'scoring.pointsPerDraw': 1 },
          fieldPolicies: {},
          disciplineDefaults: {},
        }),
    );
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({ updateRulesetOverrides })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await screen.findByLabelText('Points per win');
    expect(screen.getByText('Discipline default')).toBeDefined();
    expect(screen.queryByLabelText('Points per loss')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Replace value' }));
    const lossInput = screen.getByLabelText('Points per loss');
    expect(screen.queryByRole('button', { name: 'Replace value' })).toBeNull();
    fireEvent.change(lossInput, { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(updateRulesetOverrides).toHaveBeenCalledWith('liga-mendocina', 'apertura-2026', {
        overrides: { 'scoring.pointsPerLoss': 1 },
      }),
    );
  });

  it('shows the parameter table with its key column headers', async () => {
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient()}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await screen.findByLabelText('Points per win');
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
    expect(headers).toEqual(['Parameter', 'Value', 'Source', 'Action']);
  });

  it('does not expose an undeclared null value as raw JSON', async () => {
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient()}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await screen.findByLabelText('Points per win');
    fireEvent.change(screen.getByLabelText('Field (dot-path)'), {
      target: { value: 'venuePolicy.neutralGround' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add field' }));

    expect(screen.getByText('venuePolicy.neutralGround')).toBeDefined();
    expect(screen.queryByDisplayValue('null')).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'venuePolicy.neutralGround' })).toBeNull();
  });

  it('renders a field with neither mutationClass nor blocked as safe', async () => {
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({
            previewRulesetOverrides: () =>
              Promise.resolve({ fields: [{ field: 'scoring.pointsPerWin' }] }),
          })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await screen.findByLabelText('Points per win');
    fireEvent.change(screen.getByLabelText('Points per win'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));

    expect(await screen.findByText(/Safe/)).toBeDefined();
  });

  it('removes a field from the draft list', async () => {
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient()}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await screen.findByLabelText('Points per win');
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[0] as HTMLButtonElement);

    expect(screen.queryByLabelText('Points per win')).toBeNull();
  });

  it('reports an error when saving fails', async () => {
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({
            updateRulesetOverrides: () => Promise.reject(new Error('conflict')),
          })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await screen.findByLabelText('Points per win');
    fireEvent.change(screen.getByLabelText('Points per win'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('conflict')).toBeDefined();
  });

  it('reports an error when previewing fails', async () => {
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({
            previewRulesetOverrides: () => Promise.reject(new Error('preview down')),
          })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await screen.findByLabelText('Points per win');
    fireEvent.change(screen.getByLabelText('Points per win'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));

    expect(await screen.findByText('preview down')).toBeDefined();
  });

  it('folds the sibling tournament-settings fetch into the plain-language summary', async () => {
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({
            fetchTournamentSettings: () =>
              Promise.resolve({
                name: 'Copa Orbital',
                region: 'South Sector',
                featured: false,
                includesMinors: false,
                showYouthProfiles: false,
              }),
          })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    expect(await screen.findByText('Copa Orbital')).toBeDefined();
    expect(screen.getByText('Region: South Sector')).toBeDefined();
  });

  it('renders the summary from the ruleset alone when the client offers no settings fetch', async () => {
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient()}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    // Falls back to the tournament alias — the only name-like fact available
    // without the sibling fetch.
    expect(await screen.findByText('apertura-2026')).toBeDefined();
  });

  it('links to the tournament settings screen', async () => {
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient()}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await screen.findByLabelText('Points per win');
    const link = screen.getByRole('link', { name: 'Tournament settings' }) as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe(
      '/control/liga-mendocina/tournaments/apertura-2026/settings',
    );
  });

  it('saves a boolean field as a real boolean, not a JSON-encoded string', async () => {
    const updateRulesetOverrides = jest.fn<NonNullable<ControlApiClient['updateRulesetOverrides']>>(
      () => Promise.resolve({ overrides: {}, fieldPolicies: {}, disciplineDefaults: {} }),
    );
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({
            fetchRulesetOverrides: () =>
              Promise.resolve({
                overrides: { 'venuePolicy.neutralGround': false },
                fieldPolicies: {
                  'venuePolicy.neutralGround': {
                    permission: { kind: 'replaced' },
                    mutationClass: 'safe',
                    label: 'Neutral ground required',
                  },
                },
                disciplineDefaults: {},
              }),
            updateRulesetOverrides,
          })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    await screen.findByLabelText('Neutral ground required');
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(updateRulesetOverrides).toHaveBeenCalledWith('liga-mendocina', 'apertura-2026', {
        overrides: { 'venuePolicy.neutralGround': true },
      }),
    );
  });

  it('saves a union-list field as only the added items, never the inherited ones', async () => {
    const updateRulesetOverrides = jest.fn<NonNullable<ControlApiClient['updateRulesetOverrides']>>(
      () => Promise.resolve({ overrides: {}, fieldPolicies: {}, disciplineDefaults: {} }),
    );
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({
            fetchRulesetOverrides: () =>
              Promise.resolve({
                overrides: { tiebreakers: [] },
                fieldPolicies: {
                  tiebreakers: {
                    permission: { kind: 'merged', strategy: 'union-list' },
                    mutationClass: 'requires_rebuild',
                    label: 'Tiebreakers',
                  },
                },
                disciplineDefaults: { tiebreakers: ['points', 'score-difference'] },
              }),
            updateRulesetOverrides,
          })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    fireEvent.change(await screen.findByLabelText('Tiebreakers'), {
      target: { value: 'goals-against' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(updateRulesetOverrides).toHaveBeenCalledWith('liga-mendocina', 'apertura-2026', {
        overrides: { tiebreakers: ['goals-against'] },
      }),
    );
  });

  it('authors, reorders, and saves per-event rules through RuleCanvasEditor', async () => {
    const updateCustomScripts = jest.fn<NonNullable<ControlApiClient['updateCustomScripts']>>(() =>
      Promise.resolve({ customScripts: [] }),
    );
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({
            fetchCustomScripts: () => Promise.resolve({ customScripts: [] }),
            fetchCustomScriptVocabulary: () =>
              Promise.resolve({
                hooks: ['event.recorded'],
                entries: [
                  {
                    kind: 'condition',
                    type: 'is_goal',
                    description: 'Event is a goal',
                    phraseTemplate: 'event is goal',
                  },
                  {
                    kind: 'action',
                    type: 'notify',
                    description: 'Send alert',
                    phraseTemplate: 'Notify: {{title}}',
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
                ],
              }),
            updateCustomScripts,
          })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    fireEvent.click(await screen.findByRole('button', { name: '+ New rule' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Add condition' }));
    fireEvent.change(screen.getByLabelText('Condition'), { target: { value: 'is_goal' } });
    fireEvent.click(screen.getByRole('button', { name: '+ Add action' }));
    fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'notify' } });
    fireEvent.change(screen.getByLabelText('Notification title'), {
      target: { value: 'Goal scored' },
    });

    expect(
      screen.getAllByText('event is goal → Notify: Goal scored').length,
    ).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(updateCustomScripts).toHaveBeenCalledWith(
        'liga-mendocina',
        'apertura-2026',
        expect.objectContaining({
          customScripts: [
            expect.objectContaining({
              hook: 'event.recorded',
            }),
          ],
        }),
      ),
    );
  });

  it('pinpoints invalid per-event rule references without sending a save request', async () => {
    const updateCustomScripts = jest.fn<NonNullable<ControlApiClient['updateCustomScripts']>>(() =>
      Promise.resolve({ customScripts: [] }),
    );
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({
            fetchCustomScripts: () =>
              Promise.resolve({
                customScripts: [
                  {
                    hook: 'event.recorded',
                    script: {
                      id: 'apertura-event-recorded',
                      rules: [
                        {
                          id: 'rule-1',
                          type: 'simple_rule',
                          conditions: [],
                          actions: [{ type: 'stale-action', options: {}, params: [] }],
                        },
                      ],
                    },
                  },
                ],
              }),
            fetchCustomScriptVocabulary: () =>
              Promise.resolve({
                hooks: ['event.recorded'],
                entries: [{ kind: 'action', type: 'audit', description: 'Record audit' }],
              }),
            updateCustomScripts,
          })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    expect(await screen.findByRole('alert')).toBeDefined();
    expect(screen.getByRole('alert').textContent).toContain('stale-action');
    expect(updateCustomScripts).not.toHaveBeenCalled();
  });

  it('renders typed controls and localized enum labels for series.* fields even when defaults omit series', async () => {
    const updateRulesetOverrides = jest.fn<NonNullable<ControlApiClient['updateRulesetOverrides']>>(
      () => Promise.resolve({ overrides: {}, fieldPolicies: {}, disciplineDefaults: {} }),
    );
    render(
      withIntl(
        <TournamentRulesetPage
          client={stubClient({
            fetchRulesetOverrides: () =>
              Promise.resolve({
                overrides: {
                  'series.span': undefined,
                  'series.resolutionClass': undefined,
                  'series.neutralGround': undefined,
                  'series.standingsAccounting': undefined,
                },
                fieldPolicies: {
                  'series.span': {
                    permission: { kind: 'replaced' },
                    mutationClass: 'requires_rebuild',
                  },
                  'series.resolutionClass': {
                    permission: { kind: 'replaced' },
                    mutationClass: 'blocked_after_results',
                  },
                  'series.neutralGround': {
                    permission: { kind: 'replaced' },
                    mutationClass: 'requires_rebuild',
                  },
                  'series.standingsAccounting': {
                    permission: { kind: 'replaced' },
                    mutationClass: 'requires_rebuild',
                  },
                },
                disciplineDefaults: {},
              }),
            updateRulesetOverrides,
          })}
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
        />,
      ),
    );

    const spanInput = (await screen.findByLabelText('Matches per series')) as HTMLInputElement;
    expect(spanInput.type).toBe('number');
    expect(spanInput.min).toBe('2');
    fireEvent.change(spanInput, { target: { value: '3' } });

    const resolutionRow = screen.getByRole('row', { name: /Decided by/ });
    const resolutionSelect = resolutionRow.querySelector('select') as HTMLSelectElement;
    expect(Array.from(resolutionSelect.options).map((o) => o.textContent)).toEqual([
      'Select…',
      'Best of',
      'Aggregate',
      'Points per leg',
    ]);
    fireEvent.change(resolutionSelect, { target: { value: 'best-of' } });

    const neutralRow = screen.getByRole('row', { name: /Neutral ground/ });
    fireEvent.click(neutralRow.querySelector('[role="checkbox"]') as HTMLElement);

    const accountingRow = screen.getByRole('row', { name: /Counts towards standings as/ });
    const accountingSelect = accountingRow.querySelector('select') as HTMLSelectElement;
    expect(Array.from(accountingSelect.options).map((o) => o.textContent)).toEqual([
      'Select…',
      'Per series',
      'Per match',
    ]);
    fireEvent.change(accountingSelect, { target: { value: 'series' } });

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(updateRulesetOverrides).toHaveBeenCalledWith('liga-mendocina', 'apertura-2026', {
        overrides: {
          'series.span': 3,
          'series.resolutionClass': 'best-of',
          'series.neutralGround': true,
          'series.standingsAccounting': 'series',
        },
      }),
    );
  });
});
