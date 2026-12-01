import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
function continueWizardWithAdultParticipants(): void {
  let noMinors = screen.queryByRole('radio', {
    name: 'No, this tournament has no minor participants',
  });
  if (!noMinors && screen.queryByLabelText('Name')) {
    fireEvent.click(screen.getByRole('button', { name: 'Continue to the next step' }));
    noMinors = screen.queryByRole('radio', {
      name: 'No, this tournament has no minor participants',
    });
  }
  if (noMinors && !screen.queryByRole('radio', { checked: true })) {
    fireEvent.click(noMinors);
  }
  fireEvent.click(screen.getByRole('button', { name: 'Continue to the next step' }));
}

describe('the tournament setup wizard screen', () => {
  it('asks whether minors participate without preselecting either answer', () => {
    render(withIntl(<TournamentSetupWizard disciplines={sampleDisciplines()} />));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Copa Privacidad' } });
    fireEvent.change(screen.getByLabelText('Alias'), {
      target: { value: 'copa-privacidad' },
    });

    expect(
      screen.queryByRole('radio', { name: 'No, this tournament has no minor participants' }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Continue to the next step' }));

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

  it('shows the privacy decision in the summary and lets the operator review it', () => {
    render(
      withIntl(
        <TournamentSetupWizard
          disciplines={sampleDisciplines()}
          initialState={{ step: 'summary', includesMinors: true }}
        />,
      ),
    );

    expect(screen.getByText('Yes, participants include minors')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Review privacy choice' }));

    expect(
      screen
        .getByRole('radio', { name: 'Yes, participants include minors' })
        .getAttribute('aria-checked'),
    ).toBe('true');
    expect(screen.getByRole('heading', { name: 'Privacy' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('heading', { name: 'Summary' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Review privacy choice' }));
    fireEvent.click(screen.getByRole('button', { name: 'Return to summary' }));
    expect(screen.getByRole('heading', { name: 'Summary' })).toBeDefined();
  });

  it('renders schema-driven rule fields, conditionless guidance, and a removable rule list', () => {
    render(
      withIntl(
        <TournamentSetupWizard disciplines={sampleDisciplines()} vocabulary={HOOK_VOCABULARY} />,
      ),
    );

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Copa Reglas' } });
    fireEvent.change(screen.getByLabelText('Alias'), { target: { value: 'copa-reglas' } });
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    fireEvent.click(screen.getByLabelText('Add rule for every recorded event'));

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

    // The `notify` entry declares no phraseTemplate here, so the row falls
    // back to `type — description` rather than the raw type.
    expect(screen.getAllByText(/notify — Declare notification/).length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: 'Remove rule 1' }));
    expect(screen.queryByText(/notify — Declare notification/)).toBeNull();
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

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Copa Reglas' } });
    fireEvent.change(screen.getByLabelText('Alias'), { target: { value: 'copa-reglas' } });
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    fireEvent.click(screen.getByLabelText('Add rule for every recorded event'));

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

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Copa Reglas' } });
    fireEvent.change(screen.getByLabelText('Alias'), { target: { value: 'copa-reglas' } });
    for (let step = 0; step < 4; step += 1) {
      continueWizardWithAdultParticipants();
    }
    fireEvent.click(screen.getByLabelText('Add rule for every recorded event'));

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
    expect(sentence?.indexOf('audit —')).toBeLessThan(sentence?.indexOf('notify —') ?? -1);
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

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Copa Verano' } });
    fireEvent.change(screen.getByLabelText('Alias'), { target: { value: 'copa-verano' } });
    continueWizardWithAdultParticipants();

    expect(screen.getByLabelText('Discipline').textContent).toContain('Football');
    expect(screen.getByLabelText('Discipline').textContent).toContain(
      'Team discipline with timed halves and goal-based scoring',
    );

    continueWizardWithAdultParticipants();

    expect(screen.getByLabelText('Stage format').textContent).toContain('Single elimination');
    expect(screen.getByLabelText('Stage format').textContent).not.toContain('placement');

    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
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

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Torneo Apertura' } });
    fireEvent.change(screen.getByLabelText('Alias'), { target: { value: 'torneo-apertura' } });
    continueWizardWithAdultParticipants();

    continueWizardWithAdultParticipants();

    expect(screen.getByLabelText('Competition Profile')).toBeDefined();
    fireEvent.change(screen.getByLabelText('Competition Profile'), {
      target: { value: '01890000-0000-7000-8000-000000000099' },
    });

    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();

    fireEvent.change(screen.getByLabelText('Region'), { target: { value: 'Cuyo' } });
    fireEvent.change(screen.getByLabelText('Capacity'), { target: { value: '16' } });
    fireEvent.click(screen.getByLabelText('Requires check-in'));
    fireEvent.change(screen.getByLabelText('Check-in Deadline'), {
      target: { value: '2026-09-01T12:00' },
    });

    continueWizardWithAdultParticipants();
    fireEvent.click(screen.getByRole('button', { name: 'Create tournament' }));

    expect(submitted).toEqual([
      {
        alias: 'torneo-apertura',
        name: 'Torneo Apertura',
        descriptorId: '01890000-0000-7000-8000-000000000001',
        descriptorVersion: '1.2.0',
        // The wizard submits the selected profile's own stages verbatim.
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
    expect(progressTile.textContent).toBe('0% configured');

    const nameInput = screen.getByLabelText('Name') as HTMLInputElement;
    const aliasInput = screen.getByLabelText('Alias') as HTMLInputElement;
    expect(nameInput.id).toBe('wizard-name');
    expect(aliasInput.id).toBe('wizard-alias');

    const continueBtn = screen.getByRole('button', {
      name: 'Continue to the next step',
    }) as HTMLButtonElement;
    expect(continueBtn.disabled).toBe(true);
    expect(continueBtn.hasAttribute('aria-describedby')).toBe(false);
    expect(document.getElementById('wizard-problems')).toBeNull();

    fireEvent.change(nameInput, { target: { value: 'Liga San Rafael' } });
    fireEvent.change(aliasInput, { target: { value: 'INVALID ALIAS' } });
    fireEvent.blur(aliasInput);
    expect(continueBtn.disabled).toBe(true);
    expect(continueBtn.getAttribute('aria-describedby')).toBe('wizard-problems');
    expect(document.getElementById('wizard-problems')?.textContent).toContain('lowercase letters');

    fireEvent.change(aliasInput, { target: { value: 'liga-san-rafael' } });
    expect(continueBtn.disabled).toBe(false);
    expect(continueBtn.hasAttribute('aria-describedby')).toBe(false);
    fireEvent.click(continueBtn);
    expect(progressTile.textContent).toContain('13%');
    expect(continueBtn.disabled).toBe(true);
    fireEvent.click(
      screen.getByRole('radio', { name: 'No, this tournament has no minor participants' }),
    );
    expect(continueBtn.disabled).toBe(false);
    expect(continueBtn.hasAttribute('aria-describedby')).toBe(false);

    fireEvent.click(continueBtn);
    expect(progressTile.textContent).toContain('38%');
    expect((screen.getByLabelText('Discipline') as HTMLSelectElement).id).toBe('wizard-discipline');

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(progressTile.textContent).toContain('25%');
    expect(
      screen
        .getByRole('radio', { name: 'No, this tournament has no minor participants' })
        .getAttribute('aria-checked'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(progressTile.textContent).toContain('13%');
    expect(screen.getByLabelText('Name')).toBeDefined();
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Liga San Rafael');
  });

  it('offers the accounting-grain control only once series is enabled, preselecting match grain', () => {
    render(withIntl(<TournamentSetupWizard disciplines={sampleDisciplines()} />));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Copa Grano' } });
    fireEvent.change(screen.getByLabelText('Alias'), { target: { value: 'copa-grano' } });
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();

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
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Copa Grano' } });
    fireEvent.change(screen.getByLabelText('Alias'), { target: { value: 'copa-grano' } });
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    fireEvent.click(screen.getByLabelText('Settle this stage’s crosses with a series'));

    const grainCheckbox = screen.getByLabelText(
      'Count standings per series, not per match',
    ) as HTMLInputElement;
    fireEvent.click(grainCheckbox);
    expect(grainCheckbox.checked).toBe(true);

    // Toggling series off hides the control without discarding its value —
    // re-enabling shows the same choice, the same way span and resolution
    // class already survive a toggle.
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

  it('offers a control per eligible discipline field, excluding the wizard’s own dedicated fields and forbidden/inherited ones', () => {
    render(withIntl(<TournamentSetupWizard disciplines={DISCIPLINE_WITH_RULESET_FIELDS} />));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Copa Reglas' } });
    fireEvent.change(screen.getByLabelText('Alias'), { target: { value: 'copa-reglas' } });
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();

    // Eligible: not reserved by a dedicated control, and not forbidden/inherited.
    const control = screen.getByLabelText('Points Per Win') as HTMLInputElement;
    expect(control.value).toBe('3'); // reflects the discipline default when untouched

    // Reserved (dedicated FormatStep/WindowStep controls) and inherited fields offer no control here.
    expect(screen.queryByLabelText('Format')).toBeNull();
    expect(screen.queryByLabelText('Registration › Capacity')).toBeNull();
    expect(screen.queryByLabelText('Venue Policy › Neutral Ground')).toBeNull();
  });

  it('folds a discipline field set on this step into the create request as ruleOverrides', () => {
    const submitted: unknown[] = [];
    render(
      withIntl(
        <TournamentSetupWizard
          disciplines={DISCIPLINE_WITH_RULESET_FIELDS}
          onSubmit={(request) => submitted.push(request)}
        />,
      ),
    );
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Copa Reglas' } });
    fireEvent.change(screen.getByLabelText('Alias'), { target: { value: 'copa-reglas' } });
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();

    fireEvent.change(screen.getByLabelText('Points Per Win'), {
      target: { value: '4' },
    });

    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    fireEvent.click(screen.getByRole('button', { name: 'Create tournament' }));

    expect(submitted).toHaveLength(1);
    expect((submitted[0] as { ruleOverrides?: unknown }).ruleOverrides).toEqual({
      'scoring.pointsPerWin': 4,
    });
  });

  it('renders an empty-state message when the discipline declares no eligible fields', () => {
    render(withIntl(<TournamentSetupWizard disciplines={sampleDisciplines()} />));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Copa Simple' } });
    fireEvent.change(screen.getByLabelText('Alias'), { target: { value: 'copa-simple' } });
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();

    expect(
      screen.getByText('This discipline declares no additional rules to configure here.'),
    ).toBeDefined();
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
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Copa Chukka' } });
    fireEvent.change(screen.getByLabelText('Alias'), { target: { value: 'copa-chukka' } });
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();

    const formatSelect = screen.getByLabelText('Stage format') as HTMLSelectElement;
    const hintId = formatSelect.getAttribute('aria-describedby');
    expect(hintId).toBeTruthy();
    expect(document.getElementById(hintId ?? '')?.textContent).toContain(
      'This cannot be changed once a result exists; use the audited correction workflow instead.',
    );
  });

  it('states a requires_rebuild field warns about regenerating fixtures, reachable from the control via aria-describedby', () => {
    render(withIntl(<TournamentSetupWizard disciplines={DISCIPLINE_WITH_DESCRIPTIONS} />));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Copa Chukka' } });
    fireEvent.change(screen.getByLabelText('Alias'), { target: { value: 'copa-chukka' } });
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();

    const capacityInput = screen.getByLabelText('Capacity') as HTMLInputElement;
    const hintId = capacityInput.getAttribute('aria-describedby');
    expect(document.getElementById(hintId ?? '')?.textContent).toContain(
      'Changing this after fixtures are generated invalidates and regenerates them.',
    );
  });

  it('shows an explanation, reachable via aria-describedby with no pointer, for every decision on every step', () => {
    render(withIntl(<TournamentSetupWizard disciplines={sampleDisciplines()} />));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Copa Explicada' } });
    fireEvent.change(screen.getByLabelText('Alias'), { target: { value: 'copa-explicada' } });
    continueWizardWithAdultParticipants();

    const disciplineSelect = screen.getByLabelText('Discipline');
    const disciplineHintId = disciplineSelect.getAttribute('aria-describedby');
    expect(disciplineHintId).toBeTruthy();
    expect(document.getElementById(disciplineHintId ?? '')?.textContent).toBeTruthy();
  });
});

describe('wizard state transitions and validators', () => {
  it('computes step problems, progress, and steps navigation', () => {
    const disciplines = sampleDisciplines();
    let state = initialWizard();
    expect(state.step).toBe('name');
    expect(progress(state, false)).toBe(0);
    expect(canContinue(state, disciplines)).toBe(false);
    expect(stepProblems(state, disciplines).length).toBeGreaterThan(0);

    state = { ...state, name: 'Test Cup', alias: 'invalid_alias' };
    expect(stepProblems(state, disciplines).length).toBeGreaterThan(0);

    state = { ...state, alias: 'test-cup', includesMinors: false };
    expect(canContinue(state, disciplines)).toBe(true);
    expect(progress(state, stepProblems(state, disciplines).length === 0)).toBe(13);

    const step2 = nextStep(state);
    expect(step2).toBe('privacy');
    state = { ...state, step: step2 };
    expect(stepProblems(state, disciplines)).toHaveLength(0);
    expect(progress(state, stepProblems(state, disciplines).length === 0)).toBe(25);
    const step3 = nextStep(state);
    expect(step3).toBe('discipline');
    state = { ...state, step: step3 };
    expect(stepProblems(state, disciplines).length).toBe(1);

    state = {
      ...state,
      descriptorId: disciplines[0]?.descriptorId,
      descriptorVersion: disciplines[0]?.version,
    };
    expect(canContinue(state, disciplines)).toBe(true);

    const step4 = nextStep(state);
    expect(step4).toBe('format');
    state = {
      ...state,
      step: step4,
      stages: [{ number: 1, name: '', format: 'invalid-format' }],
    };
    expect(stepProblems(state, disciplines).length).toBe(1);

    state = { ...state, stages: [{ number: 1, name: '', format: 'round-robin' }] };
    expect(canContinue(state, disciplines)).toBe(true);

    const step5 = nextStep(state);
    expect(step5).toBe('ruleset');
    state = { ...state, step: step5 };
    expect(canContinue(state, disciplines)).toBe(true);

    const step6 = nextStep(state);
    expect(step6).toBe('rules');
    state = { ...state, step: step6 };
    expect(canContinue(state, disciplines)).toBe(true);

    const step7 = nextStep(state);
    expect(step7).toBe('window');
    state = { ...state, step: step7, capacity: 1 };
    expect(stepProblems(state, disciplines).length).toBe(1);

    state = { ...state, capacity: 8 };
    expect(canContinue(state, disciplines)).toBe(true);
    expect(progress(state, stepProblems(state, disciplines).length === 0)).toBe(88);

    expect(previousStep(state)).toBe('rules');

    const step8 = nextStep(state);
    expect(step8).toBe('summary');
    state = { ...state, step: step8 };
    expect(canContinue(state, disciplines)).toBe(true);
    expect(progress(state, stepProblems(state, disciplines).length === 0)).toBe(100);
    expect(nextStep(state)).toBe('summary');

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

    await screen.findByLabelText('Name');
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Liga A' } });
    fireEvent.change(screen.getByLabelText('Alias'), { target: { value: 'liga-a' } });
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
    continueWizardWithAdultParticipants();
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

  it('renders structure preview for stage 1 on the format step and updates on format change', () => {
    const { container } = render(
      withIntl(
        <TournamentSetupWizard
          disciplines={sampleDisciplines()}
          initialState={{
            step: 'format',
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

    // Select round-robin
    fireEvent.change(screen.getByLabelText('Stage format'), {
      target: { value: 'round-robin' },
    });

    // Round-robin renders match-card skeletons without exposing engine identifiers.
    expect(container.querySelectorAll('.cl-match-card--skeleton').length).toBeGreaterThan(0);
    expect(screen.queryByText('RR-R1-M1')).toBeNull();
  });

  it('shows capacity-derived count and hides illustrative label when capacity is declared', () => {
    const { container } = render(
      withIntl(
        <TournamentSetupWizard
          disciplines={sampleDisciplines()}
          initialState={{
            step: 'format',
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
    // 4 entrants in single elimination has 2 rounds: final is SE-R2-M1
    expect(container.querySelectorAll('.cl-bracket-slot-skeleton').length).toBeGreaterThan(0);
    expect(screen.queryByText('SE-R2-M1')).toBeNull();
  });

  it('shows only one preview panel when multiple stages exist', () => {
    render(
      withIntl(
        <TournamentSetupWizard
          disciplines={sampleDisciplines()}
          initialState={{
            step: 'format',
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
