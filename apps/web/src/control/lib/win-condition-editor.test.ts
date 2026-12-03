import { createIntl, createIntlCache } from 'react-intl';
import {
  battleRoyaleDescriptor,
  bestOfFiveWinCondition,
  footballDescriptor,
  swimmingDescriptor,
  tennisDescriptor,
  winConditionScript,
} from '@copalibre/domain';
import { messages } from '../i18n/messages.en.js';
import { CATALOGS } from '../i18n/ControlIntl.js';
import {
  defaultWinConditionDraft,
  formatWinConditionSummary,
  parseWinConditionScript,
  serializeWinConditionDraft,
} from './win-condition-editor.js';

const intl = createIntl(
  {
    locale: 'en',
    messages: Object.fromEntries(
      Object.values(messages).map((descriptor) => [descriptor.id, descriptor.defaultMessage]),
    ),
  },
  createIntlCache(),
);

function intlEs() {
  return createIntl(
    { locale: 'es', defaultLocale: 'en', messages: CATALOGS.es },
    createIntlCache(),
  );
}

describe('parseWinConditionScript & serializeWinConditionDraft', () => {
  it.each([
    ['football', footballDescriptor().winCondition],
    ['tennis best-of-3', tennisDescriptor().winCondition],
    ['tennis best-of-5', bestOfFiveWinCondition()],
    ['swimming', swimmingDescriptor().winCondition],
    ['battle-royale', battleRoyaleDescriptor().winCondition],
    [
      'volleyball best-of-5 with 15-point deciding set',
      winConditionScript('volleyball-bo5', { unit: 'set', target: 3 }, [
        { segment: 'set', target: 25, margin: 2 },
      ]),
    ],
    [
      'target-based with match margin',
      winConditionScript('first-to-21', { unit: 'points', target: 21, margin: 2 }),
    ],
  ])('round-trips standard %s winCondition script cleanly', (_name, script) => {
    const parsed = parseWinConditionScript(script);
    expect(parsed).toBeDefined();
    if (!parsed) throw new Error('Expected parsed winCondition');
    expect(serializeWinConditionDraft(parsed)).toEqual(script);
  });

  it('returns undefined for non-object, empty, or malformed scripts', () => {
    expect(parseWinConditionScript(undefined)).toBeUndefined();
    expect(parseWinConditionScript(null)).toBeUndefined();
    expect(parseWinConditionScript('goals')).toBeUndefined();
    expect(parseWinConditionScript([])).toBeUndefined();
    expect(parseWinConditionScript({})).toBeUndefined();
    expect(parseWinConditionScript({ id: 'empty', rules: [] })).toBeUndefined();
    expect(parseWinConditionScript({ id: '', rules: [{}] })).toBeUndefined();
  });

  it('returns undefined for custom scripts with conditions, unknown actions, or misordered rules', () => {
    // Non-empty conditions
    expect(
      parseWinConditionScript({
        id: 'custom-cond',
        rules: [
          {
            id: 'r1',
            type: 'simple_rule',
            options: {},
            conditions: [{ type: 'threshold', params: [] }],
            actions: [
              {
                id: 'a1',
                type: 'winMatch',
                options: {},
                params: [{ name: 'unit', value: 'goals' }],
              },
            ],
          },
        ],
      }),
    ).toBeUndefined();

    // Unknown action type
    expect(
      parseWinConditionScript({
        id: 'custom-act',
        rules: [
          {
            id: 'r1',
            type: 'simple_rule',
            options: {},
            conditions: [],
            actions: [{ id: 'a1', type: 'awardBonus', options: {}, params: [] }],
          },
        ],
      }),
    ).toBeUndefined();

    // Wrong rule type or action count
    expect(
      parseWinConditionScript({
        id: 'custom-type',
        rules: [{ id: 'r1', type: 'complex_rule', options: {}, conditions: [], actions: [] }],
      }),
    ).toBeUndefined();
    expect(
      parseWinConditionScript({
        id: 'too-many-actions',
        rules: [
          {
            id: 'r1',
            type: 'simple_rule',
            options: {},
            conditions: [],
            actions: [
              { id: 'a', type: 'requireMargin', params: [{ name: 'margin', value: 2 }] },
              { id: 'b', type: 'winMatch', params: [{ name: 'unit', value: 'points' }] },
              { id: 'c', type: 'winMatch', params: [{ name: 'unit', value: 'points' }] },
            ],
          },
        ],
      }),
    ).toBeUndefined();

    // Missing winMatch (only winSegment)
    expect(
      parseWinConditionScript({
        id: 'only-segment',
        rules: [
          {
            id: 'r1',
            type: 'simple_rule',
            options: {},
            conditions: [],
            actions: [
              {
                id: 's',
                type: 'winSegment',
                params: [
                  { name: 'segment', value: 'set' },
                  { name: 'target', value: 6 },
                ],
              },
            ],
          },
        ],
      }),
    ).toBeUndefined();

    // Segment after winMatch
    expect(
      parseWinConditionScript({
        id: 'segment-after-match',
        rules: [
          {
            id: 'r1',
            type: 'simple_rule',
            options: {},
            conditions: [],
            actions: [{ id: 'm', type: 'winMatch', params: [{ name: 'unit', value: 'set' }] }],
          },
          {
            id: 'r2',
            type: 'simple_rule',
            options: {},
            conditions: [],
            actions: [
              {
                id: 's',
                type: 'winSegment',
                params: [
                  { name: 'segment', value: 'set' },
                  { name: 'target', value: 6 },
                ],
              },
            ],
          },
        ],
      }),
    ).toBeUndefined();

    // Param with non-empty options or unknown param key
    expect(
      parseWinConditionScript({
        id: 'custom-param-options',
        rules: [
          {
            id: 'r1',
            type: 'simple_rule',
            options: {},
            conditions: [],
            actions: [
              {
                id: 'm',
                type: 'winMatch',
                params: [{ name: 'unit', value: 'points', options: { expression: true } }],
              },
            ],
          },
        ],
      }),
    ).toBeUndefined();
    expect(
      parseWinConditionScript({
        id: 'unknown-param',
        rules: [
          {
            id: 'r1',
            type: 'simple_rule',
            options: {},
            conditions: [],
            actions: [
              {
                id: 'm',
                type: 'winMatch',
                params: [
                  { name: 'unit', value: 'points' },
                  { name: 'extra', value: 1 },
                ],
              },
            ],
          },
        ],
      }),
    ).toBeUndefined();

    // Non-numeric tiebreakAt or non-positive requireMargin
    expect(
      parseWinConditionScript({
        id: 'bad-margin',
        rules: [
          {
            id: 'r1',
            type: 'simple_rule',
            options: {},
            conditions: [],
            actions: [
              { id: 'rm', type: 'requireMargin', params: [{ name: 'margin', value: 0 }] },
              { id: 'm', type: 'winMatch', params: [{ name: 'unit', value: 'points' }] },
            ],
          },
        ],
      }),
    ).toBeUndefined();
    expect(
      parseWinConditionScript({
        id: 'bad-tiebreak',
        rules: [
          {
            id: 'r1',
            type: 'simple_rule',
            options: {},
            conditions: [],
            actions: [
              {
                id: 's',
                type: 'winSegment',
                params: [
                  { name: 'segment', value: 'set' },
                  { name: 'target', value: 6 },
                  { name: 'tiebreakAt', value: 'six' },
                ],
              },
            ],
          },
          {
            id: 'r2',
            type: 'simple_rule',
            options: {},
            conditions: [],
            actions: [{ id: 'm', type: 'winMatch', params: [{ name: 'unit', value: 'set' }] }],
          },
        ],
      }),
    ).toBeUndefined();
  });

  it('provides a clean default draft and normalizes blank fields on serialize', () => {
    const draft = defaultWinConditionDraft();
    expect(draft).toEqual({
      id: 'custom-win-condition',
      match: { unit: 'points' },
      segments: [],
    });
    const serialized = serializeWinConditionDraft({
      id: ' ',
      match: { unit: ' ', margin: 0 },
      segments: [{ segment: ' ', target: 1, margin: 0, tiebreakMargin: 0 }],
    });
    expect(parseWinConditionScript(serialized)).toEqual({
      id: 'custom-win-condition',
      match: { unit: 'points' },
      segments: [{ segment: 'set', target: 1 }],
    });
  });
});

describe('formatWinConditionSummary', () => {
  it('formats full-time, target, margin, and segmented rules in plain language', () => {
    expect(formatWinConditionSummary(intl, undefined)).toBe('—');
    expect(formatWinConditionSummary(intl, footballDescriptor().winCondition)).toBe(
      'Highest goals at full time',
    );
    expect(
      formatWinConditionSummary(
        intl,
        winConditionScript('ping-pong', { unit: 'points', target: 11, margin: 2 }),
      ),
    ).toBe('First to 11 points (min. margin 2)');
    expect(formatWinConditionSummary(intl, tennisDescriptor().winCondition)).toBe(
      'First to 2 set; set to 6 (min. margin 2), tiebreak at 6 to 7 (min. margin 2)',
    );
  });

  it('returns localized custom notice for non-standard scripts', () => {
    expect(formatWinConditionSummary(intl, { id: 'custom', rules: [] })).toBe(
      'Custom win condition',
    );
    expect(formatWinConditionSummary(intlEs(), { id: 'custom', rules: [] })).toBe(
      'Condición de victoria personalizada',
    );
  });
});
