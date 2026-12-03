import { createIntl, createIntlCache } from 'react-intl';
import { CATALOGS } from '../i18n/ControlIntl.js';
import {
  elementOptionsKey,
  parameterValueKey,
  type HookVocabularyEntry,
  type RegistryParameterDefinition,
} from './rule-canvas.js';
import {
  formatVocabularyHint,
  formatVocabularyLabel,
  formatVocabularyParamLabel,
  formatVocabularyPhrase,
} from './rule-vocabulary-labels.js';

const LANGUAGES = ['en', 'es', 'pt', 'fr', 'it', 'de', 'ru', 'zh'] as const;

function intlFor(locale: (typeof LANGUAGES)[number]) {
  const translations = CATALOGS[locale];
  return createIntl(
    {
      locale,
      defaultLocale: 'en',
      ...(translations === undefined ? {} : { messages: translations }),
    },
    createIntlCache(),
  );
}

function param(name: string, description: string, required = true): RegistryParameterDefinition {
  return {
    name,
    description,
    required,
    parameterTypes: ['simple_string'],
    allowExpression: true,
    valueSchema: { type: 'string' },
  };
}

const BUILTIN_CONDITIONS: readonly (HookVocabularyEntry & { readonly kind: 'condition' })[] = [
  {
    kind: 'condition',
    type: 'compare_two_numbers',
    description: 'Compares two numbers',
    phraseTemplate: '{{op1}} {{comp}} {{op2}}',
    authoring: {
      parameters: [
        param('op1', 'Left operand'),
        param('comp', 'Comparison operator'),
        param('op2', 'Right operand'),
      ],
    },
  },
  {
    kind: 'condition',
    type: 'compare_two_strings',
    description: 'Compares two strings',
    phraseTemplate: '{{op1}} {{comp}} {{op2}}',
    authoring: {
      parameters: [
        param('op1', 'Left text operand'),
        param('comp', 'Comparison operator'),
        param('op2', 'Right text operand'),
      ],
    },
  },
  {
    kind: 'condition',
    type: 'value_in_set',
    description: 'Tests membership of the list declared in options.values',
    phraseTemplate: '{{value}} is in the declared list',
    authoring: { parameters: [param('value', 'Value to find')] },
  },
  {
    kind: 'condition',
    type: 'value_exists',
    description: 'Tests whether options.path was recorded at all',
    phraseTemplate: '{{path}} was recorded',
    authoring: { parameters: [] },
  },
  {
    kind: 'condition',
    type: 'compare_two_instants',
    description: 'Compares two instants',
    phraseTemplate: '{{op1}} {{comp}} {{op2}}',
    authoring: {
      parameters: [
        param('op1', 'Left instant'),
        param('comp', 'Comparison operator'),
        param('op2', 'Right instant'),
      ],
    },
  },
];

const BUILTIN_ACTIONS: readonly (HookVocabularyEntry & { readonly kind: 'action' })[] = [
  {
    kind: 'action',
    type: 'notify',
    description: 'Declares a notification',
    phraseTemplate: 'Notify: {{title}}',
    authoring: {
      parameters: [
        param('title', 'Notification title'),
        param('message', 'Notification message'),
        param('severity', 'Notification severity', false),
        param('targetRole', 'Recipient role', false),
      ],
    },
  },
  {
    kind: 'action',
    type: 'startTimer',
    description: 'Declares a timer starting at the causing event',
    phraseTemplate: 'Start timer {{timerId}} for {{durationSeconds}}s',
    authoring: {
      parameters: [
        param('timerId', 'Stable timer identifier'),
        param('durationSeconds', 'Timer duration in seconds'),
      ],
    },
  },
  {
    kind: 'action',
    type: 'stopTimer',
    description: 'Declares a timer stopping at the causing event',
    phraseTemplate: 'Stop timer {{timerId}}',
    authoring: { parameters: [param('timerId', 'Timer identifier to stop')] },
  },
  {
    kind: 'action',
    type: 'adjustStatistic',
    description: 'Declares a statistic adjustment',
    phraseTemplate: 'Adjust {{collectorCode}} for {{actorGranularity}} {{actorId}} by {{delta}}',
    authoring: {
      parameters: [
        param('collectorCode', 'Statistic collector code'),
        param('actorGranularity', 'Actor granularity'),
        param('actorId', 'Actor identifier'),
        param('delta', 'Signed statistic movement'),
        param('reason', 'Human-readable reason', false),
      ],
    },
  },
  {
    kind: 'action',
    type: 'applyTag',
    description: 'Declares a tag',
    phraseTemplate: 'Apply tag {{code}} to {{actorGranularity}} {{actorId}}',
    authoring: {
      parameters: [
        param('code', 'Tag code'),
        param('actorGranularity', 'Actor granularity'),
        param('actorId', 'Actor identifier'),
        param('competitionGranularity', 'Competition granularity'),
        param('competitionId', 'Competition identifier'),
        param('action', 'Apply or lift tag', false),
        param('reason', 'Human-readable reason', false),
      ],
    },
  },
  {
    kind: 'action',
    type: 'winSeries',
    description: 'Declares the winning entrant for a series',
    phraseTemplate: 'Declare {{winner}} winner of the series ({{reason}})',
    authoring: {
      parameters: [
        param('winner', 'Entrant ID of the winner'),
        param('reason', 'Reason for series victory'),
      ],
    },
  },
];

describe('rule-vocabulary-labels', () => {
  it.each(LANGUAGES)(
    '%s provides concise labels, hints, param labels, and leak-free phrases for all built-in entries',
    (locale) => {
      const intl = intlFor(locale);
      for (const entry of [...BUILTIN_CONDITIONS, ...BUILTIN_ACTIONS]) {
        const label = formatVocabularyLabel(intl, entry);
        expect(label.length).toBeGreaterThan(0);
        expect(label).not.toBe(entry.type);

        const hint = formatVocabularyHint(intl, entry);
        expect(hint).toBeDefined();
        expect(hint?.length).toBeGreaterThan(0);

        for (const p of entry.authoring?.parameters ?? []) {
          const pLabel = formatVocabularyParamLabel(intl, entry, p);
          expect(pLabel.length).toBeGreaterThan(0);
        }

        const blankPhrase = formatVocabularyPhrase(intl, entry.kind, entry, {
          type: entry.type,
          values: {},
          options: {},
        });
        expect(blankPhrase).not.toMatch(/\{\{[^}]+\}\}/);
        expect(blankPhrase.length).toBeGreaterThan(0);
      }
    },
  );

  function entryByType<T extends HookVocabularyEntry>(list: readonly T[], type: string): T {
    const found = list.find((entry) => entry.type === type);
    if (found === undefined) throw new Error(`Missing test fixture entry: ${type}`);
    return found;
  }

  it('renders localized English and Spanish labels, parameters, and filled phrases', () => {
    const en = intlFor('en');
    const es = intlFor('es');

    const valueInSet = entryByType(BUILTIN_CONDITIONS, 'value_in_set');
    expect(formatVocabularyLabel(en, valueInSet)).toBe('Value in list');
    expect(formatVocabularyLabel(es, valueInSet)).toBe('Valor en lista');
    expect(formatVocabularyParamLabel(es, valueInSet, param('value', 'Value to find'))).toBe(
      'Valor a buscar',
    );
    expect(
      formatVocabularyPhrase(es, 'condition', valueInSet, {
        type: 'value_in_set',
        values: { [parameterValueKey('condition', 'value_in_set', 'value')]: 'roja' },
        options: {},
      }),
    ).toBe('roja está en la lista declarada');
    expect(
      formatVocabularyPhrase(es, 'condition', valueInSet, {
        type: 'value_in_set',
        values: { [parameterValueKey('condition', 'value_in_set', 'value')]: '   ' },
        options: {},
      }),
    ).toBe('… está en la lista declarada');

    const valueExists = entryByType(BUILTIN_CONDITIONS, 'value_exists');
    expect(formatVocabularyLabel(es, valueExists)).toBe('Campo registrado');
    expect(
      formatVocabularyPhrase(es, 'condition', valueExists, {
        type: 'value_exists',
        values: {},
        options: { [elementOptionsKey('condition', 'value_exists')]: '{"path":"match.winner"}' },
      }),
    ).toBe('match.winner fue registrado');
    expect(
      formatVocabularyPhrase(es, 'condition', valueExists, {
        type: 'value_exists',
        values: {},
        options: {},
      }),
    ).toBe('… fue registrado');

    const notify = entryByType(BUILTIN_ACTIONS, 'notify');
    expect(formatVocabularyLabel(en, notify)).toBe('Send notification');
    expect(formatVocabularyLabel(es, notify)).toBe('Enviar notificación');
    expect(formatVocabularyParamLabel(es, notify, param('title', 'Notification title'))).toBe(
      'Título de la notificación',
    );
    expect(
      formatVocabularyPhrase(es, 'action', notify, {
        type: 'notify',
        values: { [parameterValueKey('action', 'notify', 'title')]: 'Expulsión' },
        options: {},
      }),
    ).toBe('Notificar: Expulsión');

    const winSeries = entryByType(BUILTIN_ACTIONS, 'winSeries');
    expect(formatVocabularyLabel(es, winSeries)).toBe('Declarar ganador de serie');
    expect(
      formatVocabularyPhrase(es, 'action', winSeries, {
        type: 'winSeries',
        values: {
          [parameterValueKey('action', 'winSeries', 'winner')]: 'Talleres',
          [parameterValueKey('action', 'winSeries', 'reason')]: '2-0',
        },
        options: {},
      }),
    ).toBe('Declarar a Talleres ganador de la serie (2-0)');

    // Preserves user expressions like {{ event.title }} in phrases without stripping them
    expect(
      formatVocabularyPhrase(es, 'action', notify, {
        type: 'notify',
        values: {
          [parameterValueKey('action', 'notify', 'title')]: '{{ event.definitionCode }}',
        },
        options: {},
      }),
    ).toBe('Notificar: {{ event.definitionCode }}');
  });

  it('falls back cleanly to server-provided strings for unknown community-module types', () => {
    const es = intlFor('es');
    const customCondition: HookVocabularyEntry = {
      kind: 'condition',
      type: 'community_streak',
      description: 'Entrant holds win streak',
      phraseTemplate: 'streak >= {{count}}',
      authoring: {
        parameters: [param('count', 'Win streak count')],
      },
    };
    const noDescriptionParam = param('rawKey', '');
    const customNoDesc: HookVocabularyEntry = {
      kind: 'action',
      type: 'community_audit',
      description: '',
    };

    expect(formatVocabularyLabel(es, customCondition)).toBe('Entrant holds win streak');
    expect(formatVocabularyLabel(es, customNoDesc)).toBe('community_audit');
    expect(formatVocabularyHint(es, customCondition)).toBeUndefined();
    expect(
      formatVocabularyParamLabel(es, customCondition, param('count', 'Win streak count')),
    ).toBe('Win streak count');
    expect(formatVocabularyParamLabel(es, customCondition, noDescriptionParam)).toBe('rawKey');
    expect(
      formatVocabularyPhrase(es, 'condition', customCondition, {
        type: 'community_streak',
        values: { [parameterValueKey('condition', 'community_streak', 'count')]: '3' },
        options: {},
      }),
    ).toBe('streak >= 3');
    expect(
      formatVocabularyPhrase(es, 'condition', customCondition, {
        type: 'community_streak',
        values: {},
        options: {},
      }),
    ).toBe('streak >= …');
    expect(
      formatVocabularyPhrase(es, 'action', undefined, {
        type: 'stale_action',
        values: {},
        options: {},
      }),
    ).toBe('stale_action');
  });
});
