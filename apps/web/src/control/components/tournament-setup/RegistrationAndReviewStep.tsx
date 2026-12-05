import { FormattedMessage, type IntlShape } from 'react-intl';
import { Button } from '../ui/atoms/button.js';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/atoms/card.js';
import { Checkbox } from '../ui/atoms/checkbox.js';
import { DecisionHint } from '../ui/atoms/decision-hint.js';
import { Input } from '../ui/atoms/input.js';
import { Label } from '../ui/atoms/label.js';
import { Inline } from '../ui/atoms/layout/inline.js';
import { Stack } from '../ui/atoms/layout/stack.js';
import { Field } from '../ui/molecules/field.js';
import { DisciplineSummary } from '../ui/organisms/discipline-summary.js';
import type { WizardEmblem } from '../WizardEmblemPane.js';
import { mergeOverrides, withDescriptorDefaults } from '../../lib/discipline-summary.js';
import { formatDateTimeInputHint, formatEnum } from '../../lib/presentation-formatting.js';
import {
  activeOverrideCount,
  eligibleRulesetFields,
  type DisciplineOption,
  type TournamentProfileOption,
  type WizardState,
  type WizardStepId,
} from '../../lib/wizard.js';
import { messages } from '../../i18n/messages.en.js';
import { localizedText } from '../../../lib/localized-label.js';

export function RegistrationAndReviewStep({
  decisionHintText,
  emblem,
  intl,
  onJumpToStep,
  patch,
  profiles,
  selectedDiscipline,
  state,
}: {
  readonly decisionHintText: (
    dotPath: string,
    catalogue: (typeof messages)['wizardDecisionFormat'],
  ) => string;
  readonly emblem: WizardEmblem | undefined;
  readonly intl: IntlShape;
  readonly onJumpToStep: (step: WizardStepId) => void;
  readonly patch: (next: Partial<WizardState>) => void;
  readonly profiles: readonly TournamentProfileOption[];
  readonly selectedDiscipline: DisciplineOption | undefined;
  readonly state: WizardState;
}): React.JSX.Element {
  const fieldPolicies = selectedDiscipline?.fieldPolicies ?? {};
  const defaults = selectedDiscipline?.defaults ?? {};
  const baseDefaults = withDescriptorDefaults(
    defaults,
    selectedDiscipline?.winCondition,
    selectedDiscipline?.tableLayouts,
  );
  const eligible = eligibleRulesetFields(selectedDiscipline);
  const overrideCount = activeOverrideCount(state, eligible);
  const selectedProfile = profiles.find((profile) => profile.profileId === state.profileId);

  return (
    <Stack gap="6">
      <section aria-labelledby="wizard-step4-registration-heading" className="cl-wizard-section">
        <h3 className="cl-wizard-section__heading" id="wizard-step4-registration-heading">
          {intl.formatMessage(messages.wizardStep4RegistrationHeading)}
        </h3>
        <Stack gap="3">
          <div>
            <Inline align="center" gap="2">
              <Checkbox
                aria-describedby="wizard-public-registration-hint"
                aria-label={intl.formatMessage(messages.wizardPublicRegistration)}
                checked={state.publicRegistration}
                id="wizard-public-registration"
                onCheckedChange={(checked) => patch({ publicRegistration: checked })}
              />
              <Label htmlFor="wizard-public-registration">
                <FormattedMessage {...messages.wizardPublicRegistration} />
              </Label>
            </Inline>
            <DecisionHint
              id="wizard-public-registration-hint"
              text={decisionHintText(
                'registration.publicOpen',
                messages.wizardDecisionPublicRegistration,
              )}
            />
          </div>

          <div>
            <Inline align="center" gap="2">
              <Checkbox
                aria-describedby="wizard-requires-check-in-hint"
                aria-label={intl.formatMessage(messages.wizardRequiresCheckIn)}
                checked={state.requiresCheckIn}
                id="wizard-requires-check-in"
                onCheckedChange={(checked) => patch({ requiresCheckIn: checked })}
              />
              <Label htmlFor="wizard-requires-check-in">
                <FormattedMessage {...messages.wizardRequiresCheckIn} />
              </Label>
            </Inline>
            <DecisionHint
              id="wizard-requires-check-in-hint"
              text={decisionHintText(
                'registration.requiresCheckIn',
                messages.wizardDecisionRequiresCheckIn,
              )}
            />
          </div>

          {state.requiresCheckIn && (
            <Field
              helpText={formatDateTimeInputHint(intl)}
              id="wizard-check-in-closes-at"
              label={intl.formatMessage(messages.wizardFieldCheckInClosesAt)}
            >
              <Input
                aria-describedby="wizard-check-in-closes-at-help wizard-check-in-closes-at-hint"
                id="wizard-check-in-closes-at"
                lang={intl.locale}
                onChange={(event) => patch({ checkInClosesAt: event.target.value })}
                type="datetime-local"
                value={state.checkInClosesAt ?? ''}
              />
              <DecisionHint
                id="wizard-check-in-closes-at-hint"
                text={decisionHintText(
                  'registration.checkInClosesAt',
                  messages.wizardDecisionCheckInClosesAt,
                )}
              />
            </Field>
          )}
        </Stack>
      </section>

      <section aria-labelledby="wizard-step4-review-heading" className="cl-wizard-section">
        <h3 className="cl-wizard-section__heading" id="wizard-step4-review-heading">
          {intl.formatMessage(messages.wizardStep4ReviewHeading)}
        </h3>

        <div className="cl-wizard-summary-grid">
          <Card>
            <CardHeader>
              <div className="cl-wizard-summary-card__head">
                <CardTitle level={3}>
                  {intl.formatMessage(messages.wizardSummaryDisciplineSection)}
                </CardTitle>
                <Button
                  onClick={() => onJumpToStep('discipline')}
                  type="button"
                  variant="secondary"
                >
                  {intl.formatMessage(messages.wizardSummaryEditDiscipline)}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="cl-wizard-summary-list">
                <li>
                  {selectedDiscipline === undefined
                    ? '—'
                    : `${localizedText(selectedDiscipline.name, intl.locale)} (${selectedDiscipline.version})`}
                </li>
                <li>
                  {selectedProfile !== undefined
                    ? intl.formatMessage(messages.wizardSummaryTemplateSelected, {
                        name: localizedText(selectedProfile.name, intl.locale),
                      })
                    : intl.formatMessage(messages.wizardSummaryTemplateCustom)}
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="cl-wizard-summary-card__head">
                <CardTitle level={3}>
                  {intl.formatMessage(messages.wizardSummaryIdentitySection)}
                </CardTitle>
                <Button onClick={() => onJumpToStep('identity')} type="button" variant="secondary">
                  {intl.formatMessage(messages.wizardSummaryEditIdentity)}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="cl-wizard-summary-list">
                <li>{state.name ?? '—'}</li>
                <li>
                  {intl.formatMessage(messages.wizardPublicUrlPreview, {
                    alias: state.alias ?? '—',
                  })}
                </li>
                <li>
                  {intl.formatMessage(
                    emblem === undefined
                      ? messages.wizardSummaryEmblemNone
                      : messages.wizardSummaryEmblemSelected,
                  )}
                </li>
                <li>
                  {state.capacity !== undefined
                    ? intl.formatMessage(messages.tournamentSummaryCapacity, {
                        capacity: state.capacity,
                      })
                    : intl.formatMessage(messages.wizardSummaryCapacityOpen)}
                </li>
                {state.region !== undefined && state.region.trim() !== '' && (
                  <li>
                    {intl.formatMessage(messages.tournamentSummaryRegion, {
                      region: state.region,
                    })}
                  </li>
                )}
                <li>
                  {intl.formatMessage(
                    state.includesMinors
                      ? messages.wizardIncludesMinorsYes
                      : messages.wizardIncludesMinorsNo,
                  )}
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="cl-wizard-summary-card__head">
                <CardTitle level={3}>
                  {intl.formatMessage(messages.wizardSummaryStructureSection)}
                </CardTitle>
                <Button
                  onClick={() => onJumpToStep('structure-and-rules')}
                  type="button"
                  variant="secondary"
                >
                  {intl.formatMessage(messages.wizardSummaryEditStructure)}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="cl-wizard-summary-list">
                {state.stages.map((stage, index) => (
                  <li key={`${stage.number}-${index}`}>
                    <p>
                      {intl.formatMessage(messages.tournamentSummaryStageLine, {
                        name: stage.name.trim() === '' ? `${index + 1}` : stage.name,
                        format: formatEnum(intl, 'format', stage.format),
                      })}
                    </p>
                    {stage.zones !== undefined && stage.zones.length > 0 && (
                      <p>
                        {intl.formatMessage(messages.tournamentSummaryStageZonesLine, {
                          zones: intl.formatList(
                            stage.zones.map(
                              (zone) =>
                                `${zone.name} (${formatEnum(intl, 'format', zone.format ?? stage.format)})`,
                            ),
                            { type: 'unit' },
                          ),
                        })}
                      </p>
                    )}
                  </li>
                ))}
                <li>
                  {intl.formatMessage(messages.wizardSummaryRuleOverridesLine, {
                    count: overrideCount,
                  })}
                </li>
                <li>
                  {intl.formatMessage(messages.wizardSummaryEventRulesLine, {
                    count: state.customRules.length,
                  })}
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="cl-wizard-summary-card__head">
                <CardTitle level={3}>
                  {intl.formatMessage(messages.wizardSummaryRegistrationSection)}
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="cl-wizard-summary-list">
                <li>
                  {intl.formatMessage(
                    state.publicRegistration
                      ? messages.tournamentSummaryPublicRegistrationOpen
                      : messages.tournamentSummaryPublicRegistrationClosed,
                  )}
                </li>
                <li>
                  {intl.formatMessage(
                    state.requiresCheckIn
                      ? messages.tournamentSummaryCheckInRequired
                      : messages.tournamentSummaryCheckInNotRequired,
                  )}
                </li>
                {state.requiresCheckIn &&
                  state.checkInClosesAt !== undefined &&
                  state.checkInClosesAt.trim() !== '' && (
                    <li>
                      {intl.formatMessage(messages.tournamentSummaryCheckInClosesAt, {
                        closesAt: state.checkInClosesAt,
                      })}
                    </li>
                  )}
              </ul>
            </CardContent>
          </Card>
        </div>

        <details className="cl-wizard-disclosure">
          <summary className="cl-wizard-disclosure__summary cl-focusable">
            <span className="cl-wizard-disclosure__summary-label">
              <FormattedMessage {...messages.tournamentSummaryFullRules} />
            </span>
          </summary>
          <div className="cl-wizard-disclosure__body">
            <DisciplineSummary
              compactRules
              data={{
                fieldPolicies,
                defaults: mergeOverrides(baseDefaults, state.ruleOverrides, fieldPolicies),
              }}
              headingLevel={3}
              sections={['rules']}
            />
          </div>
        </details>
      </section>
    </Stack>
  );
}
