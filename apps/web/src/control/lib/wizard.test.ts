import {
  activeOverrideCount,
  aliasFromTournamentName,
  canContinue,
  customizeProfileStages,
  eligibleRulesetFields,
  groupRulesetFieldsByCategory,
  initialWizard,
  nextStep,
  previousStep,
  progress,
  rulesetFieldCategoryOf,
  selectDiscipline,
  selectProfile,
  stepProblems,
  toCreateRequest,
  WIZARD_STEPS,
  type DisciplineOption,
  type TournamentProfileOption,
} from './wizard.js';

const FOOTBALL: DisciplineOption = {
  descriptorId: 'football',
  version: '1.2.0',
  name: 'Fútbol',
  supportedFormats: ['round-robin', 'single-elimination'],
  defaults: {
    scoring: { pointsPerWin: 3, pointsPerDraw: 1 },
    timing: { halfMinutes: 45 },
    tiebreakers: ['points', 'goal-difference'],
    roster: { maxSquadSize: 23 },
    customMisc: { allowSubstitutions: true },
  },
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
    'timing.halfMinutes': { permission: { kind: 'replaced' }, mutationClass: 'safe' },
    tiebreakers: { permission: { kind: 'merged', strategy: 'union-list' }, mutationClass: 'safe' },
    'roster.maxSquadSize': { permission: { kind: 'replaced' }, mutationClass: 'safe' },
    'customMisc.allowSubstitutions': {
      permission: { kind: 'replaced' },
      mutationClass: 'safe',
    },
    'venuePolicy.neutralGround': { permission: { kind: 'inherited' }, mutationClass: 'safe' },
  },
};

const SWIMMING: DisciplineOption = {
  descriptorId: 'swimming',
  version: '2.0.0',
  name: 'Natación',
  supportedFormats: ['free-for-all', 'heats'],
};

const PROFILE: TournamentProfileOption = {
  profileId: 'prof-1',
  alias: 'grupos-y-copas',
  version: '1.0.0',
  name: 'Grupos y Copas',
  stages: [
    { number: 1, name: 'Grupos', format: 'round-robin', allocation: { mode: 'automatic' } },
    { number: 2, name: 'Copa Oro', format: 'single-elimination' },
  ],
};

describe('4-step tournament setup wizard state', () => {
  it('orders the four human-first steps', () => {
    expect(WIZARD_STEPS.map((step) => step.id)).toEqual([
      'discipline',
      'identity',
      'structure-and-rules',
      'registration-and-review',
    ]);
  });

  it('starts on discipline with aliasTouched false and includesMinors unanswered', () => {
    const state = initialWizard();
    expect(state.step).toBe('discipline');
    expect(state.aliasTouched).toBe(false);
    expect(state.includesMinors).toBeUndefined();
    expect(stepProblems(state, [FOOTBALL]).map((p) => p.id)).toEqual([
      'control.wizard.problem.chooseDiscipline',
    ]);
    expect(progress(state, false)).toBe(0);
    expect(progress({ ...state, descriptorId: 'football' }, true)).toBe(25);
  });

  it('navigates cleanly across the four steps and bounds ends', () => {
    const s1 = initialWizard();
    expect(previousStep(s1)).toBe('discipline');
    expect(nextStep(s1)).toBe('identity');
    expect(nextStep({ ...s1, step: 'identity' })).toBe('structure-and-rules');
    expect(nextStep({ ...s1, step: 'structure-and-rules' })).toBe('registration-and-review');
    expect(nextStep({ ...s1, step: 'registration-and-review' })).toBe('registration-and-review');
    expect(previousStep({ ...s1, step: 'registration-and-review' })).toBe('structure-and-rules');
  });

  it('requires name, valid alias, valid capacity, and explicit minors answer on identity step', () => {
    const base = { ...initialWizard(), step: 'identity' as const, descriptorId: 'football' };
    expect(stepProblems(base, [FOOTBALL]).map((p) => p.id)).toEqual([
      'control.wizard.problem.missingName',
      'control.wizard.problem.aliasFormat',
      'control.wizard.problem.chooseMinors',
    ]);

    expect(
      stepProblems(
        {
          ...base,
          name: 'Copa',
          alias: 'copa',
          capacity: 1,
          includesMinors: false,
        },
        [FOOTBALL],
      ).map((p) => p.id),
    ).toEqual(['control.wizard.problem.minParticipants']);

    expect(
      canContinue(
        {
          ...base,
          name: 'Copa Verano',
          alias: 'copa-verano',
          capacity: 16,
          includesMinors: false,
        },
        [FOOTBALL],
      ),
    ).toBe(true);
  });

  it('normalizes Spanish accents and punctuation in aliasFromTournamentName', () => {
    expect(aliasFromTournamentName('Panamericano Clubes 2026')).toBe('panamericano-clubes-2026');
    expect(aliasFromTournamentName('Torneo Ñandú — Edición Águila (Sub-17)!')).toBe(
      'torneo-nandu-edicion-aguila-sub-17',
    );
    expect(aliasFromTournamentName('   ---   ')).toBe('');
    const long = 'a'.repeat(63) + '-extra-tail';
    expect(aliasFromTournamentName(long)).toBe('a'.repeat(63));
  });

  it('resets incompatible stages and profile on discipline change while preserving identity and capacity', () => {
    const populated = {
      ...initialWizard(),
      descriptorId: FOOTBALL.descriptorId,
      descriptorVersion: FOOTBALL.version,
      profileId: PROFILE.profileId,
      profileVersion: PROFILE.version,
      stages: PROFILE.stages.map((s) => ({ ...s })),
      ruleOverrides: { 'scoring.pointsPerWin': 4 },
      name: 'Torneo Regional',
      alias: 'torneo-regional',
      aliasTouched: true,
      capacity: 16,
      includesMinors: false,
    };

    const switched = selectDiscipline(populated, SWIMMING);
    expect(switched.descriptorId).toBe('swimming');
    expect(switched.descriptorVersion).toBe('2.0.0');
    expect(switched.profileId).toBeUndefined();
    expect(switched.profileVersion).toBeUndefined();
    expect(switched.ruleOverrides).toEqual({});
    expect(switched.stages).toEqual([{ number: 1, name: '', format: 'free-for-all' }]);
    expect(switched.name).toBe('Torneo Regional');
    expect(switched.alias).toBe('torneo-regional');
    expect(switched.aliasTouched).toBe(true);
    expect(switched.capacity).toBe(16);
    expect(switched.includesMinors).toBe(false);
    expect(selectDiscipline(switched, SWIMMING)).toBe(switched);
  });

  it('applies a profile verbatim and forks it cleanly into custom stages', () => {
    const withProfile = selectProfile(initialWizard(), PROFILE, 'round-robin');
    expect(withProfile.profileId).toBe(PROFILE.profileId);
    expect(withProfile.profileVersion).toBe(PROFILE.version);
    expect(withProfile.stages).toHaveLength(2);
    expect(withProfile.stages[0]?.allocation).toEqual({ mode: 'automatic' });

    const forked = customizeProfileStages(withProfile);
    expect(forked.profileId).toBeUndefined();
    expect(forked.profileVersion).toBeUndefined();
    expect(forked.stages).toEqual(withProfile.stages);

    const cleared = selectProfile(withProfile, undefined, 'round-robin');
    expect(cleared.profileId).toBeUndefined();
    expect(cleared.stages).toEqual([{ number: 1, name: '', format: 'round-robin' }]);
  });

  it('groups eligible discipline ruleset fields deterministically by category', () => {
    const eligible = eligibleRulesetFields(FOOTBALL);
    expect(eligible).toEqual([
      'scoring.pointsPerWin',
      'timing.halfMinutes',
      'tiebreakers',
      'roster.maxSquadSize',
      'customMisc.allowSubstitutions',
    ]);
    expect(rulesetFieldCategoryOf('segments.extraTime')).toBe('timing');
    expect(rulesetFieldCategoryOf('standings.mode')).toBe('standings');
    expect(rulesetFieldCategoryOf('eligibility.minAge')).toBe('eligibility');

    const groups = groupRulesetFieldsByCategory(eligible);
    expect(groups.map((g) => [g.id, g.fields])).toEqual([
      ['scoring', ['scoring.pointsPerWin']],
      ['timing', ['timing.halfMinutes']],
      ['standings', ['tiebreakers']],
      ['eligibility', ['roster.maxSquadSize']],
      ['other', ['customMisc.allowSubstitutions']],
    ]);

    const state = {
      ...initialWizard(),
      ruleOverrides: { 'scoring.pointsPerWin': 4, format: 'round-robin' },
    };
    expect(activeOverrideCount(state, eligible)).toBe(1);
  });

  it('emits identical create request payload including includesMinors false', () => {
    const state = {
      ...initialWizard(),
      alias: 'copa-verano',
      name: 'Copa Verano',
      descriptorId: 'football',
      descriptorVersion: '1.2.0',
      includesMinors: false,
      capacity: 16,
      stages: [{ number: 1, name: 'Groups', format: 'round-robin' }],
    };

    const req = toCreateRequest(state);
    expect(req).toEqual({
      alias: 'copa-verano',
      name: 'Copa Verano',
      descriptorId: 'football',
      descriptorVersion: '1.2.0',
      stages: [{ number: 1, name: 'Groups', format: 'round-robin' }],
      publicRegistration: false,
      requiresCheckIn: false,
      includesMinors: false,
      capacity: 16,
      customScripts: [],
    });
  });
});
