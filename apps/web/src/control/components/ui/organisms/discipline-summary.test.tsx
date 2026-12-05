import { render, screen } from '@testing-library/react';
import { withIntl } from '../../../i18n/test-support.js';
import { DisciplineSummary } from './discipline-summary.js';

describe('DisciplineSummary', () => {
  it('renders long mixed tiebreaker values inside compactRules summary rows without [object Object]', () => {
    const { container } = render(
      withIntl(
        <DisciplineSummary
          compactRules
          data={{
            defaults: {
              scoring: { pointsPerWin: 3 },
              tiebreakers: [
                'points',
                'score-difference',
                {
                  label: { en: 'Goal Average', es: 'Promedio de goles' },
                  ratio: { numerator: 'goals-for', denominator: 'goals-against' },
                  statisticCode: 'goal-average',
                },
                'goals-for',
                { direction: 'lower_wins', statisticCode: 'goals-against' },
              ],
            },
            fieldPolicies: {
              'scoring.pointsPerWin': {
                permission: { kind: 'replaced' },
                mutationClass: 'blocked_after_results',
                label: 'Points per win',
              },
              tiebreakers: {
                permission: { kind: 'merged', strategy: 'union-list' },
                mutationClass: 'requires_rebuild',
                label: 'Tiebreakers',
              },
            },
          }}
          sections={['rules']}
        />,
      ),
    );

    const table = container.querySelector('.cl-rule-summary-table');
    expect(table).not.toBeNull();
    expect(container.textContent).not.toContain('[object Object]');
    expect(screen.getByText('Tiebreakers').closest('.cl-rule-summary-row__label')).not.toBeNull();
    const tiebreakerValue = 'Points, Score difference, Goal Average, Goals for, Goals against';
    expect(screen.getByText(tiebreakerValue).classList.contains('cl-rule-summary-row__value')).toBe(
      true,
    );
  });
});
