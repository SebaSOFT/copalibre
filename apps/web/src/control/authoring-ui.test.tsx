import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { footballDescriptor, winConditionScript } from '@copalibre/domain';
import { RegistrationReviewTemplate } from './components/screens/RegistrationReviewTemplate.js';
import { TournamentSetupWizard } from './components/TournamentSetupWizard.js';
import { sampleDisciplines, sampleRegistrations } from './lib/sample.js';
import { withIntl } from './i18n/test-support.js';
import {
  canContinue,
  initialWizard,
  nextStep,
  previousStep,
  progress,
  stepProblems,
  toCreateRequest,
} from './lib/wizard.js';
import { createControlApiClient, type HookScriptVocabulary } from './lib/api-client.js';

const HOOK_VOCABULARY: HookScriptVocabulary = {
  hooks: ['event.recorded'],
  entries: [
    {
      kind: 'condition',
      type: 'score-event',
      description: 'the event is a score',
      phraseTemplate: 'the event is a score',
    },
    {
      kind: 'action',
      type: 'notify',
      description: 'Declare notification',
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
          {
            name: 'message',
            description: 'Notification message',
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

function openDisclosure(testId: string): HTMLElement {
  const details = screen.getByTestId(testId);
  const summary = details.querySelector('summary');
  if (!summary) throw new Error(`Missing <summary> in ${testId}`);
  fireEvent.click(summary);
  return details;
}

function clickContinue(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Continue to the next step' }));
}

function fillIdentityStep(name: string, capacity?: string): void {
  fireEvent.change(screen.getByLabelText(/^Name/i), { target: { value: name } });
  if (capacity !== undefined) {
    fireEvent.change(screen.getByLabelText('Capacity'), { target: { value: capacity } });
  }
  fireEvent.click(
    screen.getByRole('radio', { name: 'No, this tournament has no minor participants' }),
  );
}

describe('the 4-step tournament setup wizard screen', () => {
  it('renders Step 1 discipline radio cards and template cards with custom fallback', () => {
    const profiles = [
      {
        profileId: 'prof-1',
        alias: 'grupos-y-copas',
        version: '1.0.0',
        name: 'Groups & Gold Cup',
        stages: [
          { number: 1, name: 'Groups', format: 'round-robin' },
          { number: 2, name: 'Gold Cup', format: 'single-elimination' },
        ],
      },
    ];
    render(
      withIntl(<TournamentSetupWizard disciplines={sampleDisciplines()} profiles={profiles} />),
    );

    expect(screen.getByRole('radiogroup', { name: 'Choose a discipline' })).toBeDefined();
    expect(screen.getByRole('radio', { name: /Football/i })).toBeDefined();
    expect(screen.getByRole('radio', { name: /Natación/i })).toBeDefined();
    expect(screen.getByText('Groups → Gold Cup')).toBeDefined();
    expect(screen.getByRole('radio', { name: /Build structure from scratch/i })).toBeDefined();
  });

  it('auto-generates alias from name behind Edit URL disclosure and keeps manual edits', () => {
    render(withIntl(<TournamentSetupWizard disciplines={sampleDisciplines()} />));
    clickContinue();

    const nameInput = screen.getByLabelText(/^Name/i);
    fireEvent.change(nameInput, { target: { value: 'Panamericano Clubes 2026' } });
    expect(screen.getByTestId('wizard-url-preview').textContent).toContain(
      'panamericano-clubes-2026',
    );
    expect(screen.queryByLabelText('Alias')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Edit URL' }));
    const aliasInput = screen.getByLabelText('Alias') as HTMLInputElement;
    expect(aliasInput.value).toBe('panamericano-clubes-2026');

    fireEvent.change(aliasInput, { target: { value: 'pana-2026' } });
    fireEvent.change(nameInput, { target: { value: 'Panamericano Modificado' } });
    expect((screen.getByLabelText('Alias') as HTMLInputElement).value).toBe('pana-2026');
    expect(screen.getByTestId('wizard-url-preview').textContent).toContain('pana-2026');
  });

  it('asks whether minors participate without preselecting either answer on Step 2', () => {
    render(withIntl(<TournamentSetupWizard disciplines={sampleDisciplines()} />));
    clickContinue();

    fireEvent.change(screen.getByLabelText(/^Name/i), { target: { value: 'Copa Privacidad' } });

    const noMinors = screen.getByRole('radio', {
      name: 'No, this tournament has no minor participants',
    });
    const continueButton = screen.getByRole('button', {
      name: 'Continue to the next step',
    }) as HTMLButtonElement;
    expect(noMinors.getAttribute('aria-checked')).toBe('false');
    expect(continueButton.disabled).toBe(true);

    fireEvent.click(noMinors);
    expect(continueButton.disabled).toBe(false);
  });

  it('propagates capacity from Step 2 into Step 3 stage structure preview immediately', () => {
    render(withIntl(<TournamentSetupWizard disciplines={sampleDisciplines()} />));
    clickContinue();
    fillIdentityStep('Copa Capacidad', '16');
    clickContinue();

    expect(screen.getByTestId('stage-structure-preview')).toBeDefined();
    expect(screen.queryByTestId('wizard-preview-demonstration')).toBeNull();
    expect(screen.getByTestId('wizard-preview-capacity').textContent).toContain('16 entrants');
  });

  it('keeps discipline overrides and advanced event rules collapsed by default on Step 3', () => {
    render(
      withIntl(
        <TournamentSetupWizard disciplines={sampleDisciplines()} vocabulary={HOOK_VOCABULARY} />,
      ),
    );
    clickContinue();
    fillIdentityStep('Copa Reglas');
    clickContinue();

    const rulesDisclosure = screen.getByTestId('wizard-rules-disclosure') as HTMLDetailsElement;
    const advancedDisclosure = screen.getByTestId(
      'wizard-advanced-rules-disclosure',
    ) as HTMLDetailsElement;
    expect(rulesDisclosure.open).toBe(false);
    expect(advancedDisclosure.open).toBe(false);
    expect(rulesDisclosure.textContent).toContain('0 changes');
    expect(advancedDisclosure.textContent).toContain('0 rules');
  });

  it('forks a selected profile into editable stages when Customize stages is clicked', () => {
    const submitted: unknown[] = [];
    const profiles = [
      {
        profileId: '01890000-0000-7000-8000-000000000099',
        alias: 'grupos-y-playoff',
        version: '1.0.0',
        name: 'Groups and playoff',
        stages: [
          { number: 1, name: 'Groups', format: 'round-robin' },
          { number: 2, name: 'Playoff', format: 'single-elimination' },
        ],
      },
    ];
    render(
      withIntl(
        <TournamentSetupWizard
          disciplines={sampleDisciplines()}
          onSubmit={(request) => submitted.push(request)}
          profiles={profiles}
        />,
      ),
    );

    fireEvent.click(screen.getByRole('radio', { name: /Groups and playoff/i }));
    clickContinue();
    fillIdentityStep('Torneo Fork', '16');
    clickContinue();

    const stageNames = screen.getAllByLabelText('Stage name') as HTMLInputElement[];
    expect(stageNames).toHaveLength(2);
    expect(stageNames[0]?.disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Customize stages' }));
    const firstEditableStage = screen.getAllByLabelText('Stage name')[0] as
      HTMLInputElement | undefined;
    if (!firstEditableStage) throw new Error('Stage name input missing');
    expect(firstEditableStage.disabled).toBe(false);
    fireEvent.change(firstEditableStage, {
      target: { value: 'Zona Única' },
    });

    clickContinue();
    fireEvent.click(screen.getByRole('button', { name: 'Create tournament' }));
    expect(submitted).toHaveLength(1);
    expect((submitted[0] as { profileId?: string }).profileId).toBeUndefined();
    expect((submitted[0] as { stages: readonly { name?: string }[] }).stages[0]?.name).toBe(
      'Zona Única',
    );
  });

  it('shows the 4-section summary in Step 4 and lets the operator jump back to edit Steps 1–3', () => {
    render(
      withIntl(
        <TournamentSetupWizard
          disciplines={sampleDisciplines()}
          initialState={{
            step: 'registration-and-review',
            name: 'Copa Resumen',
            alias: 'copa-resumen',
            includesMinors: true,
          }}
        />,
      ),
    );

    expect(screen.getByText('Yes, participants include minors')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Edit identity' }));

    expect(
      screen
        .getByRole('radio', { name: 'Yes, participants include minors' })
        .getAttribute('aria-checked'),
    ).toBe('true');
    expect(screen.getByRole('heading', { name: 'Identity & capacity' })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('heading', { name: 'Registration & review' })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Edit discipline' }));
    expect(screen.getByRole('heading', { name: 'Discipline & template' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Return to summary' }));
    expect(screen.getByRole('heading', { name: 'Registration & review' })).toBeDefined();
  });

  it('renders schema-driven rule fields, conditionless guidance, and a removable rule list inside Advanced disclosure', () => {
    render(
      withIntl(
        <TournamentSetupWizard disciplines={sampleDisciplines()} vocabulary={HOOK_VOCABULARY} />,
      ),
    );

    clickContinue();
    fillIdentityStep('Copa Reglas');
    clickContinue();

    openDisclosure('wizard-advanced-rules-disclosure');
    fireEvent.click(screen.getByRole('button', { name: '+ New rule' }));

    expect(screen.getByText(/fires for every recorded event/i)).toBeDefined();
    expect(screen.getByText('Always')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: '+ Add action' }));
    fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'notify' } });
    const continueButton = screen.getByRole('button', {
      name: 'Continue to the next step',
    }) as HTMLButtonElement;
    expect(continueButton.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Notification title'), {
      target: { value: 'Match update' },
    });
    fireEvent.change(screen.getByLabelText('Notification message'), {
      target: { value: '{{ event.definitionCode }}' },
    });
    expect(continueButton.disabled).toBe(false);

    expect(screen.getAllByText(/Notify: Match update/).length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: 'Remove rule 1' }));
    expect(screen.queryByText(/Notify: Match update/)).toBeNull();
  });

  it('renders a configured rule using its phrase template rendered against the operator’s own values', () => {
    const vocabularyWithPhrase: HookScriptVocabulary = {
      hooks: ['event.recorded'],
      entries: [
        {
          kind: 'action',
          type: 'notify',
          description: 'Declare notification',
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
      withIntl(
        <TournamentSetupWizard
          disciplines={sampleDisciplines()}
          vocabulary={vocabularyWithPhrase}
        />,
      ),
    );

    clickContinue();
    fillIdentityStep('Copa Reglas');
    clickContinue();

    openDisclosure('wizard-advanced-rules-disclosure');
    fireEvent.click(screen.getByRole('button', { name: '+ New rule' }));

    const givenText = screen.getByText(/system supplies the recorded discipline-defined event/i);
    expect(givenText.parentElement?.textContent).toContain('event.recorded');
    expect(givenText.parentElement?.querySelector('input, select, textarea, button')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '+ Add action' }));
    fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'notify' } });
    fireEvent.change(screen.getByLabelText('Notification title'), {
      target: { value: 'Match update' },
    });

    expect(screen.getAllByText(/Notify: Match update/).length).toBeGreaterThanOrEqual(1);
  });

  it('builds AND conditions and keeps THEN actions in the selected order', () => {
    const orderedVocabulary: HookScriptVocabulary = {
      ...HOOK_VOCABULARY,
      entries: [
        ...HOOK_VOCABULARY.entries,
        { kind: 'action', type: 'audit', description: 'Record an audit event' },
      ],
    };
    render(
      withIntl(
        <TournamentSetupWizard disciplines={sampleDisciplines()} vocabulary={orderedVocabulary} />,
      ),
    );

    clickContinue();
    fillIdentityStep('Copa Reglas');
    clickContinue();

    openDisclosure('wizard-advanced-rules-disclosure');
    fireEvent.click(screen.getByRole('button', { name: '+ New rule' }));

    fireEvent.click(screen.getByRole('button', { name: '+ Add condition' }));
    fireEvent.change(screen.getByLabelText('Condition'), { target: { value: 'score-event' } });
    expect(screen.getAllByText(/the event is a score/).length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: 'Remove condition 1' }));
    expect(screen.queryByText(/the event is a score/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '+ Add condition' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Add condition' }));
    const [firstCondSelect, secondCondSelect] = screen.getAllByLabelText('Condition');
    if (!firstCondSelect || !secondCondSelect) throw new Error('Condition selects missing');
    fireEvent.change(firstCondSelect, { target: { value: 'score-event' } });
    fireEvent.change(secondCondSelect, { target: { value: 'score-event' } });

    fireEvent.click(screen.getByRole('button', { name: '+ Add action' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Add action' }));
    const [firstActionSelect, secondActionSelect] = screen.getAllByLabelText('Action');
    if (!firstActionSelect || !secondActionSelect) throw new Error('Action selects missing');
    fireEvent.change(firstActionSelect, { target: { value: 'notify' } });
    fireEvent.change(screen.getByLabelText('Notification title'), {
      target: { value: 'First action' },
    });
    fireEvent.change(screen.getByLabelText('Notification message'), {
      target: { value: 'First message' },
    });
    fireEvent.change(secondActionSelect, { target: { value: 'audit' } });

    const moveSecondUp = screen.getAllByRole('button', { name: 'Move action up' })[1];
    if (!moveSecondUp) throw new Error('Second action move control is missing');
    fireEvent.click(moveSecondUp);

    const sentence = screen
      .getAllByText(/the event is a score And the event is a score →/)
      .at(-1)?.textContent;
    expect(sentence).toBeDefined();
    expect(sentence?.indexOf('audit —')).toBeLessThan(
      sentence?.indexOf('Notify: First action') ?? -1,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove rule 1' }));
    expect(screen.queryByText(/the event is a score And/)).toBeNull();
  });

  it('gates progression and submits the descriptor version', () => {
    const submitted: unknown[] = [];
    render(
      withIntl(
        <TournamentSetupWizard
          disciplines={sampleDisciplines()}
          onSubmit={(request) => submitted.push(request)}
        />,
      ),
    );

    expect(screen.getByText('Football')).toBeDefined();
    expect(
      screen.getByText('Team discipline with timed halves and goal-based scoring'),
    ).toBeDefined();
    clickContinue();

    fillIdentityStep('Copa Verano');
    clickContinue();

    expect(screen.getByLabelText('Stage format').textContent).toContain('Single elimination');
    expect(screen.getByLabelText('Stage format').textContent).not.toContain('placement');
    clickContinue();

    fireEvent.click(screen.getByRole('button', { name: 'Create tournament' }));

    expect(submitted).toEqual([
      {
        alias: 'copa-verano',
        name: 'Copa Verano',
        descriptorId: '01890000-0000-7000-8000-000000000001',
        descriptorVersion: '1.2.0',
        stages: [{ number: 1, format: 'single-elimination' }],
        publicRegistration: false,
        requiresCheckIn: false,
        includesMinors: false,
        customScripts: [],
      },
    ]);
  });

  it('submits region, capacity, check-in deadline, and selected profile preset', () => {
    const submitted: unknown[] = [];
    const profiles = [
      {
        profileId: '01890000-0000-7000-8000-000000000099',
        alias: 'grupos-y-playoff',
        version: '1.0.0',
        name: 'Groups and playoff',
        stages: [
          { number: 1, name: 'Groups', format: 'round-robin' },
          { number: 2, name: 'Playoff', format: 'single-elimination' },
        ],
      },
    ];

    render(
      withIntl(
        <TournamentSetupWizard
          disciplines={sampleDisciplines()}
          profiles={profiles}
          onSubmit={(request) => submitted.push(request)}
        />,
      ),
    );

    fireEvent.click(screen.getByRole('radio', { name: /Groups and playoff/i }));
    clickContinue();

    fillIdentityStep('Torneo Apertura', '16');
    fireEvent.change(screen.getByLabelText('Region'), { target: { value: 'Cuyo' } });
    clickContinue();

    expect(screen.getByTestId('wizard-preview-capacity').textContent).toContain('16 entrants');
    clickContinue();

    fireEvent.click(screen.getByLabelText('Requires check-in'));
    fireEvent.change(screen.getByLabelText('Check-in Deadline'), {
      target: { value: '2026-09-01T12:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create tournament' }));

    expect(submitted).toEqual([
      {
        alias: 'torneo-apertura',
        name: 'Torneo Apertura',
        descriptorId: '01890000-0000-7000-8000-000000000001',
        descriptorVersion: '1.2.0',
        stages: [
          { number: 1, name: 'Groups', format: 'round-robin' },
          { number: 2, name: 'Playoff', format: 'single-elimination' },
        ],
        publicRegistration: false,
        requiresCheckIn: true,
        includesMinors: false,
        region: 'Cuyo',
        capacity: 16,
        checkInClosesAt: '2026-09-01T12:00',
        profileId: '01890000-0000-7000-8000-000000000099',
        profileVersion: '1.0.0',
        customScripts: [],
      },
    ]);
  });

  it('associates labels with inputs, updates progress, and disables continue on invalid input', () => {
    render(withIntl(<TournamentSetupWizard disciplines={sampleDisciplines()} />));

    const progressTile = screen.getByTestId('wizard-progress');
    expect(progressTile.textContent).toBe('25% configured');
    clickContinue();
    expect(progressTile.textContent).toBe('25% configured');

    const nameInput = screen.getByLabelText(/^Name/i) as HTMLInputElement;
    expect(nameInput.id).toBe('wizard-name');

    const continueBtn = screen.getByRole('button', {
      name: 'Continue to the next step',
    }) as HTMLButtonElement;
    expect(continueBtn.disabled).toBe(true);
    expect(continueBtn.hasAttribute('aria-describedby')).toBe(false);
    expect(document.getElementById('wizard-problems')).toBeNull();

    fireEvent.change(nameInput, { target: { value: 'Liga San Rafael' } });
    fireEvent.click(screen.getByRole('button', { name: 'Edit URL' }));
    const aliasInput = screen.getByLabelText('Alias') as HTMLInputElement;
    fireEvent.change(aliasInput, { target: { value: 'INVALID ALIAS' } });
    fireEvent.blur(aliasInput);
    expect(continueBtn.disabled).toBe(true);
    expect(continueBtn.getAttribute('aria-describedby')).toBe('wizard-problems');
    expect(document.getElementById('wizard-problems')?.textContent).toContain('lowercase letters');

    fireEvent.change(aliasInput, { target: { value: 'liga-san-rafael' } });
    fireEvent.click(
      screen.getByRole('radio', { name: 'No, this tournament has no minor participants' }),
    );
    expect(continueBtn.disabled).toBe(false);
    expect(continueBtn.hasAttribute('aria-describedby')).toBe(false);

    clickContinue();
    expect(progressTile.textContent).toContain('75%');

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect((screen.getByLabelText(/^Name/i) as HTMLInputElement).value).toBe('Liga San Rafael');
  });

  it('offers the accounting-grain control only once series is enabled, preselecting match grain', () => {
    render(withIntl(<TournamentSetupWizard disciplines={sampleDisciplines()} />));
    clickContinue();
    fillIdentityStep('Copa Grano');
    clickContinue();

    expect(screen.queryByLabelText('Count standings per series, not per match')).toBeNull();

    fireEvent.click(screen.getByLabelText('Settle this stage’s crosses with a series'));

    const grainCheckbox = screen.getByLabelText(
      'Count standings per series, not per match',
    ) as HTMLInputElement;
    expect(grainCheckbox.checked).toBe(false);

    fireEvent.click(screen.getByLabelText('Settle this stage’s crosses with a series'));
    expect(screen.queryByLabelText('Count standings per series, not per match')).toBeNull();
  });

  it('captures an explicit choice of series grain in the control’s own value', () => {
    render(withIntl(<TournamentSetupWizard disciplines={sampleDisciplines()} />));
    clickContinue();
    fillIdentityStep('Copa Grano');
    clickContinue();
    fireEvent.click(screen.getByLabelText('Settle this stage’s crosses with a series'));

    const grainCheckbox = screen.getByLabelText(
      'Count standings per series, not per match',
    ) as HTMLInputElement;
    fireEvent.click(grainCheckbox);
    expect(grainCheckbox.checked).toBe(true);

    fireEvent.click(screen.getByLabelText('Settle this stage’s crosses with a series'));
    fireEvent.click(screen.getByLabelText('Settle this stage’s crosses with a series'));
    expect(
      (screen.getByLabelText('Count standings per series, not per match') as HTMLInputElement)
        .checked,
    ).toBe(true);
  });
});

describe('discipline rule overrides at creation', () => {
  const DISCIPLINE_WITH_RULESET_FIELDS = [
    {
      descriptorId: 'd-ruleset',
      version: '1.0.0',
      name: 'Ruleset Discipline',
      supportedFormats: ['round-robin'],
      defaults: { scoring: { pointsPerWin: 3 }, venuePolicy: { neutralGround: false } },
      fieldPolicies: {
        format: { permission: { kind: 'replaced' }, mutationClass: 'blocked_after_results' },
        'registration.capacity': {
          permission: { kind: 'replaced' },
          mutationClass: 'requires_rebuild',
        },
        'scoring.pointsPerWin': {
          permission: { kind: 'replaced' },
          mutationClass: 'blocked_after_results',
        },
        'venuePolicy.neutralGround': { permission: { kind: 'inherited' }, mutationClass: 'safe' },
      },
    },
  ] as const;

  it('offers grouped controls per eligible discipline field behind the disclosure, excluding reserved and inherited ones', () => {
    render(withIntl(<TournamentSetupWizard disciplines={DISCIPLINE_WITH_RULESET_FIELDS} />));
    clickContinue();
    fillIdentityStep('Copa Reglas');
    clickContinue();

    const rulesDisclosure = screen.getByTestId('wizard-rules-disclosure') as HTMLDetailsElement;
    expect(rulesDisclosure.open).toBe(false);
    openDisclosure('wizard-rules-disclosure');

    expect(screen.getByText('Scoring')).toBeDefined();
    const control = screen.getByLabelText('Points Per Win') as HTMLInputElement;
    expect(control.value).toBe('3');

    expect(screen.queryByLabelText('Format')).toBeNull();
    expect(screen.queryByLabelText('Registration › Capacity')).toBeNull();
    expect(screen.queryByLabelText('Venue Policy › Neutral Ground')).toBeNull();
  });

  it('folds a discipline field set on Step 3 into the create request as ruleOverrides', () => {
    const submitted: unknown[] = [];
    render(
      withIntl(
        <TournamentSetupWizard
          disciplines={DISCIPLINE_WITH_RULESET_FIELDS}
          onSubmit={(request) => submitted.push(request)}
        />,
      ),
    );
    clickContinue();
    fillIdentityStep('Copa Reglas');
    clickContinue();

    const rulesDisclosure = openDisclosure('wizard-rules-disclosure');
    fireEvent.change(screen.getByLabelText('Points Per Win'), {
      target: { value: '4' },
    });
    expect(rulesDisclosure.textContent).toContain('1 change');

    clickContinue();
    fireEvent.click(screen.getByRole('button', { name: 'Create tournament' }));

    expect(submitted).toHaveLength(1);
    expect((submitted[0] as { ruleOverrides?: unknown }).ruleOverrides).toEqual({
      'scoring.pointsPerWin': 4,
    });
  });

  it('renders an empty-state message inside the rules disclosure when the discipline declares no eligible fields', () => {
    render(withIntl(<TournamentSetupWizard disciplines={sampleDisciplines()} />));
    clickContinue();
    fillIdentityStep('Copa Simple');
    clickContinue();

    openDisclosure('wizard-rules-disclosure');

    expect(
      screen.getByText('This discipline declares no additional rules to configure here.'),
    ).toBeDefined();
  });

  it('offers typed controls for series.* ruleset fields with unset defaults and formats selected values in the summary', () => {
    const submitted: unknown[] = [];
    const disciplineWithSeries = [
      {
        descriptorId: 'd-series',
        version: '1.0.0',
        name: 'Series Discipline',
        supportedFormats: ['round-robin'],
        defaults: {},
        fieldPolicies: {
          'series.span': { permission: { kind: 'replaced' }, mutationClass: 'requires_rebuild' },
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
      },
    ] as const;

    render(
      withIntl(
        <TournamentSetupWizard
          disciplines={disciplineWithSeries}
          onSubmit={(request) => submitted.push(request)}
        />,
      ),
    );
    clickContinue();
    fillIdentityStep('Copa Series');
    clickContinue();

    const rulesDisclosure = openDisclosure('wizard-rules-disclosure');
    expect(rulesDisclosure.textContent).not.toContain('no supported editor');

    fireEvent.change(document.getElementById('wizard-ruleset-series.span') as HTMLInputElement, {
      target: { value: '3' },
    });
    const resolutionSelect = document
      .getElementById('wizard-ruleset-series.resolutionClass')
      ?.parentElement?.querySelector('select') as HTMLSelectElement;
    fireEvent.change(resolutionSelect, { target: { value: 'best-of' } });
    fireEvent.click(document.getElementById('wizard-ruleset-series.neutralGround') as HTMLElement);
    const accountingSelect = document
      .getElementById('wizard-ruleset-series.standingsAccounting')
      ?.parentElement?.querySelector('select') as HTMLSelectElement;
    fireEvent.change(accountingSelect, { target: { value: 'series' } });

    expect(rulesDisclosure.textContent).toContain('4 changes');
    const summaryTable = document.querySelector('.cl-rule-summary-table');
    expect(summaryTable?.textContent).toContain('Best of');
    expect(summaryTable?.textContent).toContain('Per series');

    clickContinue();
    fireEvent.click(screen.getByRole('button', { name: 'Create tournament' }));
    expect((submitted[0] as { ruleOverrides?: unknown }).ruleOverrides).toEqual({
      'series.span': 3,
      'series.resolutionClass': 'best-of',
      'series.neutralGround': true,
      'series.standingsAccounting': 'series',
    });
  });

  it('offers guided winCondition and tableLayouts editors using descriptor-level defaults and persists overrides', () => {
    const submitted: unknown[] = [];
    const football = footballDescriptor();
    const discipline = [
      {
        descriptorId: 'd-wc-tl',
        version: '1.0.0',
        name: 'Football Guided',
        supportedFormats: ['round-robin'],
        defaults: {},
        winCondition: football.winCondition,
        tableLayouts: football.tableLayouts,
        fieldPolicies: {
          winCondition: { permission: { kind: 'replaced' }, mutationClass: 'requires_rebuild' },
          tableLayouts: { permission: { kind: 'replaced' }, mutationClass: 'safe' },
        },
      },
    ] as const;

    render(
      withIntl(
        <TournamentSetupWizard
          disciplines={discipline}
          onSubmit={(request) => submitted.push(request)}
        />,
      ),
    );
    clickContinue();
    fillIdentityStep('Copa Guided');
    clickContinue();

    const summaryTable = document.querySelector('.cl-rule-summary-table');
    expect(summaryTable?.textContent).toContain('Highest goals at full time');
    expect(summaryTable?.textContent).toContain('Top Scorers, Assists, Cards');

    const rulesDisclosure = openDisclosure('wizard-rules-disclosure');
    expect(rulesDisclosure.textContent).not.toContain('no supported editor');

    const modeSelect = document
      .getElementById('wizard-ruleset-winCondition-mode')
      ?.parentElement?.querySelector('select') as HTMLSelectElement;
    fireEvent.change(modeSelect, { target: { value: 'target' } });
    fireEvent.change(screen.getByLabelText('Target'), { target: { value: '5' } });

    fireEvent.click(screen.getByRole('checkbox', { name: 'Include table: Cards' }));
    fireEvent.click(screen.getByRole('button', { name: 'Move up: Assists' }));

    expect(rulesDisclosure.textContent).toContain('2 changes');
    clickContinue();
    fireEvent.click(screen.getByRole('button', { name: 'Create tournament' }));

    const ruleOverrides = (submitted[0] as { ruleOverrides?: Record<string, unknown> })
      .ruleOverrides;
    expect(ruleOverrides?.winCondition).toEqual(
      winConditionScript('football-win-condition', { unit: 'goals', target: 5 }),
    );
    expect((ruleOverrides?.tableLayouts as Array<{ code: string }>).map((t) => t.code)).toEqual([
      'assists',
      'top-scorers',
    ]);
  });
});

describe('decision descriptions', () => {
  const DISCIPLINE_WITH_DESCRIPTIONS = [
    {
      descriptorId: '01890000-0000-7000-8000-000000000010',
      version: '1.0.0',
      name: 'Chukka Polo',
      supportedFormats: ['round-robin'],
      formatDescriptions: { 'round-robin': 'Every chukka counts toward the season table' },
      fieldPolicies: {
        format: { permission: { kind: 'replaced' }, mutationClass: 'blocked_after_results' },
        'registration.capacity': {
          permission: { kind: 'replaced' },
          mutationClass: 'requires_rebuild',
        },
      },
    },
  ] as const;

  it('states a blocked_after_results field cannot change once a result exists, before it is chosen, naming the audited correction workflow', () => {
    render(withIntl(<TournamentSetupWizard disciplines={DISCIPLINE_WITH_DESCRIPTIONS} />));
    clickContinue();
    fillIdentityStep('Copa Chukka');
    clickContinue();

    const formatSelect = screen.getByLabelText('Stage format') as HTMLSelectElement;
    const hintId = formatSelect.getAttribute('aria-describedby');
    expect(hintId).toBeTruthy();
    expect(document.getElementById(hintId ?? '')?.textContent).toContain(
      'This cannot be changed once a result exists; use the audited correction workflow instead.',
    );
  });

  it('states a requires_rebuild field warns about regenerating fixtures, reachable from the control via aria-describedby', () => {
    render(withIntl(<TournamentSetupWizard disciplines={DISCIPLINE_WITH_DESCRIPTIONS} />));
    clickContinue();

    const capacityInput = screen.getByLabelText('Capacity') as HTMLInputElement;
    const hintId = capacityInput.getAttribute('aria-describedby');
    expect(document.getElementById(hintId ?? '')?.textContent).toContain(
      'Changing this after fixtures are generated invalidates and regenerates them.',
    );
  });

  it('shows an explanation, reachable via aria-describedby with no pointer, for every decision on Step 1', () => {
    render(withIntl(<TournamentSetupWizard disciplines={sampleDisciplines()} />));

    const disciplineGroup = screen.getByRole('radiogroup', { name: 'Choose a discipline' });
    const disciplineHintId = disciplineGroup.getAttribute('aria-describedby');
    expect(disciplineHintId).toBeTruthy();
    expect(document.getElementById(disciplineHintId ?? '')?.textContent).toBeTruthy();
  });
});

describe('wizard state transitions and validators', () => {
  it('computes step problems, progress, and steps navigation', () => {
    const disciplines = sampleDisciplines();
    let state = initialWizard();
    expect(state.step).toBe('discipline');
    expect(progress(state, false)).toBe(0);
    expect(canContinue(state, disciplines)).toBe(false);
    expect(stepProblems(state, disciplines).length).toBeGreaterThan(0);

    state = {
      ...state,
      descriptorId: disciplines[0]?.descriptorId,
      descriptorVersion: disciplines[0]?.version,
    };
    expect(canContinue(state, disciplines)).toBe(true);
    expect(progress(state, stepProblems(state, disciplines).length === 0)).toBe(25);

    const step2 = nextStep(state);
    expect(step2).toBe('identity');
    state = { ...state, step: step2, name: 'Test Cup', alias: 'invalid_alias' };
    expect(stepProblems(state, disciplines).length).toBeGreaterThan(0);

    state = { ...state, alias: 'test-cup', capacity: 8, includesMinors: false };
    expect(canContinue(state, disciplines)).toBe(true);
    expect(progress(state, stepProblems(state, disciplines).length === 0)).toBe(50);

    const step3 = nextStep(state);
    expect(step3).toBe('structure-and-rules');
    state = {
      ...state,
      step: step3,
      stages: [{ number: 1, name: '', format: 'invalid-format' }],
    };
    expect(stepProblems(state, disciplines).length).toBe(1);

    state = { ...state, stages: [{ number: 1, name: '', format: 'round-robin' }] };
    expect(canContinue(state, disciplines)).toBe(true);
    expect(progress(state, stepProblems(state, disciplines).length === 0)).toBe(75);
    expect(previousStep(state)).toBe('identity');

    const step4 = nextStep(state);
    expect(step4).toBe('registration-and-review');
    state = { ...state, step: step4 };
    expect(canContinue(state, disciplines)).toBe(true);
    expect(progress(state, stepProblems(state, disciplines).length === 0)).toBe(100);
    expect(nextStep(state)).toBe('registration-and-review');

    expect(() => toCreateRequest(initialWizard())).toThrow('The wizard is not complete');

    const request = toCreateRequest(state);
    expect(request.name).toBe('Test Cup');
    expect(request.capacity).toBe(8);
  });
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('TournamentAuthoringTemplate component', () => {
  it('renders loading, empty, and creation failure states gracefully', async () => {
    const { TournamentAuthoringTemplate } =
      await import('./components/screens/TournamentAuthoringTemplate.js');
    const mockClient = createControlApiClient({
      fetch: async (input) => {
        const url = String(input);
        if (url === '/api/disciplines') return json([]);
        if (url.endsWith('/custom-script-vocabulary')) {
          return json({ hooks: ['event.recorded'], entries: [] });
        }
        return new Response('Not found', { status: 404 });
      },
    });

    const { rerender } = render(
      withIntl(
        <TournamentAuthoringTemplate organizationAlias="liga-mendocina" client={mockClient} />,
      ),
    );

    expect(await screen.findByText(/No disciplines are installed/i)).toBeDefined();

    const failedClient = createControlApiClient({
      fetch: async () => {
        throw new Error('network error');
      },
    });

    rerender(
      withIntl(
        <TournamentAuthoringTemplate organizationAlias="liga-mendocina" client={failedClient} />,
      ),
    );

    expect(await screen.findByText(/Could not load the disciplines/i)).toBeDefined();
  });

  it('submits a new tournament through the authoring page', async () => {
    const { TournamentAuthoringTemplate } =
      await import('./components/screens/TournamentAuthoringTemplate.js');
    const calls: Array<{ url: string; body: unknown }> = [];
    const client = createControlApiClient({
      fetch: async (input, init) => {
        const url = String(input);
        const body = init?.body ? JSON.parse(String(init.body)) : undefined;
        calls.push({ url, body });
        if (url === '/api/disciplines') return json(sampleDisciplines());
        if (url.endsWith('/custom-script-vocabulary')) {
          return json({ hooks: ['event.recorded'], entries: [] });
        }
        if (url.startsWith('/api/tournament-profiles/compatible')) return json([]);
        if (url === '/api/organizations/liga-mendocina/tournaments') {
          return json(
            {
              tournamentId: 't-1',
              alias: (body as { alias: string }).alias,
              name: (body as { name: string }).name,
            },
            201,
          );
        }
        return new Response('Not found', { status: 404 });
      },
    });

    render(
      withIntl(<TournamentAuthoringTemplate organizationAlias="liga-mendocina" client={client} />),
    );

    await screen.findByRole('radiogroup', { name: 'Choose a discipline' });
    clickContinue();
    fillIdentityStep('Liga A');
    clickContinue();
    clickContinue();
    fireEvent.click(screen.getByRole('button', { name: 'Create tournament' }));

    await waitFor(() => {
      expect(screen.getByText(/Tournament created: liga-a/i)).toBeDefined();
    });
    expect(calls.some((c) => c.url === '/api/organizations/liga-mendocina/tournaments')).toBe(true);
  });
});

describe('the registration review screen', () => {
  it('filters rows, selects visible rows and exposes row details', () => {
    render(
      withIntl(
        <RegistrationReviewTemplate
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
          tournamentName="Apertura 2026"
          rows={sampleRegistrations()}
          now="2026-08-01T17:00:00.000Z"
        />,
      ),
    );

    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'pending' } });
    expect(screen.getByText(/Apertura 2026/)).toBeDefined();
    expect(screen.queryByText(/apertura-2026/)).toBeNull();
    expect(screen.getByText('Talleres Azul')).toBeDefined();
    expect(screen.queryByText('Casa de Italia')).toBeNull();

    fireEvent.click(screen.getByLabelText('Select visible'));
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(
      false,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show details: Talleres Azul' }));
    expect(screen.getByText('delegado@talleres.test')).toBeDefined();
  });

  it('shows the check-in team-membership lock when the server would reject the edit', () => {
    render(
      withIntl(
        <RegistrationReviewTemplate
          organizationAlias="liga-mendocina"
          tournamentAlias="apertura-2026"
          tournamentName="Apertura 2026"
          rows={sampleRegistrations()}
          now="2026-08-01T19:00:00.000Z"
        />,
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show details: San Martín' }));

    expect(screen.getByText(/Check-in closed/)).toBeDefined();
    expect(
      screen
        .getAllByRole('button', { name: 'Edit members' })
        .some((button) => (button as HTMLButtonElement).disabled),
    ).toBe(true);
  });

  it('renders structure preview for stage 1 on Step 3 and updates on format change', () => {
    const { container } = render(
      withIntl(
        <TournamentSetupWizard
          disciplines={sampleDisciplines()}
          initialState={{
            step: 'structure-and-rules',
            stages: [{ number: 1, name: 'Main Stage', format: 'single-elimination' }],
          }}
          vocabulary={HOOK_VOCABULARY}
        />,
      ),
    );

    expect(screen.getByTestId('stage-structure-preview')).toBeDefined();
    expect(screen.getByText('Structure preview')).toBeDefined();
    expect(screen.getByTestId('wizard-preview-demonstration')).toBeDefined();
    expect(screen.getByText('Illustrative preview (8 entrants)')).toBeDefined();
    expect(container.querySelectorAll('.cl-bracket-slot-skeleton').length).toBeGreaterThan(0);
    expect(screen.queryByText('SE-R3-M1')).toBeNull();

    fireEvent.change(screen.getByLabelText('Stage format'), {
      target: { value: 'round-robin' },
    });

    expect(container.querySelectorAll('.cl-match-card--skeleton').length).toBeGreaterThan(0);
    expect(screen.queryByText('RR-R1-M1')).toBeNull();
  });

  it('shows capacity-derived count and hides illustrative label when capacity is declared', () => {
    const { container } = render(
      withIntl(
        <TournamentSetupWizard
          disciplines={sampleDisciplines()}
          initialState={{
            step: 'structure-and-rules',
            capacity: 4,
            stages: [{ number: 1, name: 'Main Stage', format: 'single-elimination' }],
          }}
          vocabulary={HOOK_VOCABULARY}
        />,
      ),
    );

    expect(screen.getByTestId('stage-structure-preview')).toBeDefined();
    expect(screen.queryByTestId('wizard-preview-demonstration')).toBeNull();
    expect(screen.getByTestId('wizard-preview-capacity')).toBeDefined();
    expect(screen.getByText('4 entrants')).toBeDefined();
    expect(container.querySelectorAll('.cl-bracket-slot-skeleton').length).toBeGreaterThan(0);
    expect(screen.queryByText('SE-R2-M1')).toBeNull();
  });

  it('shows only one preview panel when multiple stages exist', () => {
    render(
      withIntl(
        <TournamentSetupWizard
          disciplines={sampleDisciplines()}
          initialState={{
            step: 'structure-and-rules',
            stages: [
              { number: 1, name: 'Stage 1', format: 'round-robin' },
              { number: 2, name: 'Stage 2', format: 'single-elimination' },
            ],
          }}
          vocabulary={HOOK_VOCABULARY}
        />,
      ),
    );

    const previewPanels = screen.getAllByTestId('stage-structure-preview');
    expect(previewPanels).toHaveLength(1);
    expect(screen.getByText('Stage 1')).toBeDefined();
    expect(screen.getByText('Stage 2')).toBeDefined();
  });
});
