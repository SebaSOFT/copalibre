import type { DisciplineOption, TournamentProfileOption } from '../../lib/wizard.js';
import { discipline } from '../screen-story-fixtures.js';

export const disciplineWithDoubleElimination: DisciplineOption = {
  ...discipline,
  supportedFormats: ['single-elimination', 'double-elimination', 'round-robin'],
};

export const disciplineWithRulesetFields: DisciplineOption = {
  ...discipline,
  defaults: {
    scoring: { pointsPerWin: 3, pointsPerDraw: 1 },
    timing: { halfMinutes: 45 },
    tiebreakers: ['points', 'goals-for'],
    roster: { maxSquadSize: 23 },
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
    'scoring.pointsPerDraw': {
      permission: { kind: 'replaced' },
      mutationClass: 'blocked_after_results',
    },
    'timing.halfMinutes': {
      permission: { kind: 'replaced' },
      mutationClass: 'safe',
    },
    tiebreakers: {
      permission: { kind: 'merged', strategy: 'union-list' },
      mutationClass: 'requires_rebuild',
    },
    'roster.maxSquadSize': {
      permission: { kind: 'replaced' },
      mutationClass: 'safe',
    },
  },
};

export const sampleProfiles: readonly TournamentProfileOption[] = [
  {
    profileId: '01890000-0000-7000-8000-000000000099',
    alias: 'grupos-y-copas',
    version: '1.0.0',
    name: { en: 'Groups and Gold/Silver Cup', es: 'Fase de grupos y Copas' },
    description: {
      en: 'Initial round-robin groups feeding into knockout playoffs.',
      es: 'Grupos iniciales todos contra todos con definición eliminatoria.',
    },
    stages: [
      { number: 1, name: 'Grupos', format: 'round-robin' },
      { number: 2, name: 'Copa Oro', format: 'single-elimination' },
    ],
  },
];
