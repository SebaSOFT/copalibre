import { useState } from 'react';
import { FormattedMessage, type IntlShape } from 'react-intl';
import { Badge } from '../ui/atoms/badge.js';
import { Button } from '../ui/atoms/button.js';
import { DecisionHint } from '../ui/atoms/decision-hint.js';
import { Icon } from '../ui/atoms/icon.js';
import { Inline } from '../ui/atoms/layout/inline.js';
import { Stack } from '../ui/atoms/layout/stack.js';
import { Field } from '../ui/molecules/field.js';
import { FieldSet } from '../ui/molecules/field-set.js';
import { RulesetFieldControl } from '../ui/molecules/ruleset-field-control.js';
import { DisciplineSummary } from '../ui/organisms/discipline-summary.js';
import { RuleCanvasEditor, ruleValidationLabels } from '../ui/organisms/visual-rule-builder.js';
import { StageListEditor } from '../StageListEditor.js';
import {
  fieldValueAt,
  formatFieldLabel,
  formatFieldValue,
  formatSeriesResolutionClass,
  formatSeriesStandingsAccounting,
  mergeOverrides,
  withDescriptorDefaults,
} from '../../lib/discipline-summary.js';
import {
  tableLayoutsEditorConfig,
  winConditionEditorConfig,
} from '../../lib/ruleset-editor-labels.js';
import {
  formatTiebreakerCode,
  formatTiebreakerEntry,
  humanizeCode,
} from '../../lib/tiebreaker-labels.js';
import { validateRules } from '../../lib/rule-canvas.js';
import type { HookScriptVocabulary } from '../../lib/api-client.js';
import {
  activeOverrideCount,
  customizeProfileStages,
  eligibleRulesetFields,
  groupRulesetFieldsByCategory,
  reversibilityMessageKey,
  type DisciplineOption,
  type TournamentProfileOption,
  type WizardState,
} from '../../lib/wizard.js';
import { messages } from '../../i18n/messages.en.js';
import { localizedText } from '../../../lib/localized-label.js';

function fieldHintText(
  intl: IntlShape,
  selectedDiscipline: DisciplineOption | undefined,
  dotPath: string,
): string | undefined {
  const policy = selectedDiscipline?.fieldPolicies?.[dotPath];
  const description =
    policy?.description === undefined ? undefined : localizedText(policy.description, intl.locale);
  const key = reversibilityMessageKey(policy?.mutationClass);
  const reversibility =
    key === 'requiresRebuild'
      ? intl.formatMessage(messages.wizardMutationRequiresRebuild)
      : key === 'blockedAfterResults'
        ? intl.formatMessage(messages.wizardMutationBlockedAfterResults)
        : undefined;
  const parts = [description, reversibility].filter((part): part is string => part !== undefined);
  return parts.length > 0 ? parts.join(' ') : undefined;
}

function visibleRuleErrors(
  state: WizardState,
  vocabulary: HookScriptVocabulary,
  intl: IntlShape,
  showValidation: boolean,
) {
  if (!state.customRuleEnabled && state.customRules.length === 0) return [];
  const allErrors = validateRules(state.customRules, vocabulary, ruleValidationLabels(intl));
  if (showValidation) return allErrors;
  return allErrors.filter((entry) => {
    const rule = state.customRules[entry.ruleIndex];
    if (entry.lane === 'action' && rule?.actions.length === 0) return false;
    return entry.lane !== 'hook'
      ? (entry.lane === 'condition'
          ? rule?.conditions[entry.clauseIndex]?.type
          : rule?.actions[entry.clauseIndex]?.type) !== ''
      : true;
  });
}

export function StructureAndRulesStep({
  formatHintText,
  formats,
  intl,
  patch,
  profiles,
  selectedDiscipline,
  showValidation = false,
  state,
  vocabulary,
}: {
  readonly formatHintText: string;
  readonly formats: readonly string[];
  readonly intl: IntlShape;
  readonly patch: (next: Partial<WizardState>) => void;
  readonly profiles: readonly TournamentProfileOption[];
  readonly selectedDiscipline: DisciplineOption | undefined;
  readonly showValidation?: boolean;
  readonly state: WizardState;
  readonly vocabulary: HookScriptVocabulary;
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
  const groups = groupRulesetFieldsByCategory(eligible);
  const selectedProfile = profiles.find((profile) => profile.profileId === state.profileId);

  const [rulesOpen, setRulesOpen] = useState(() => overrideCount > 0);
  const [advancedOpen, setAdvancedOpen] = useState(
    () => state.customRules.length > 0 || state.customRuleEnabled,
  );

  const ruleErrors = visibleRuleErrors(state, vocabulary, intl, showValidation);

  return (
    <Stack gap="6">
      <section aria-labelledby="wizard-step3-stages-heading" className="cl-wizard-section">
        <Inline align="center" justify="between" gap="3" wrap>
          <h3 className="cl-wizard-section__heading" id="wizard-step3-stages-heading">
            {intl.formatMessage(messages.wizardStep3StagesHeading)}
          </h3>
          {selectedProfile !== undefined && (
            <Button
              onClick={() => patch(customizeProfileStages(state))}
              type="button"
              variant="secondary"
            >
              {intl.formatMessage(messages.wizardCustomizeStages)}
            </Button>
          )}
        </Inline>

        {selectedProfile !== undefined ? (
          <Stack gap="3">
            <p className="cl-wizard-section__hint">
              <FormattedMessage {...messages.stageEditorProfilePreviewHint} />
            </p>
            <StageListEditor
              capacity={state.capacity}
              formats={formats}
              readOnly
              showAllocation
              showStructurePreview
              stages={state.stages}
            />
          </Stack>
        ) : (
          <StageListEditor
            capacity={state.capacity}
            formatHintText={formatHintText}
            formats={formats}
            onChange={(stages) => patch({ stages })}
            showAllocation
            showSeries
            showStructurePreview
            showZones
            stages={state.stages}
          />
        )}
      </section>

      <section aria-labelledby="wizard-step3-rules-heading" className="cl-wizard-section">
        <h3 className="cl-wizard-section__heading" id="wizard-step3-rules-heading">
          {intl.formatMessage(messages.wizardStep3RulesHeading)}
        </h3>
        <DisciplineSummary
          compactRules
          data={{
            fieldPolicies,
            defaults: mergeOverrides(baseDefaults, state.ruleOverrides, fieldPolicies),
          }}
          headingLevel={3}
          sections={['rules']}
        />

        <details
          className="cl-wizard-disclosure"
          data-testid="wizard-rules-disclosure"
          onToggle={(event) => setRulesOpen(event.currentTarget.open)}
          open={rulesOpen}
        >
          <summary className="cl-wizard-disclosure__summary cl-focusable">
            <span className="cl-wizard-disclosure__summary-label">
              <Icon className="cl-wizard-disclosure__chevron" name="chevron-down" />
              <span>{intl.formatMessage(messages.wizardCustomizeRulesDisclosure)}</span>
            </span>
            <Badge
              label={intl.formatMessage(messages.wizardRuleOverrideCount, {
                count: overrideCount,
              })}
              variant="section"
            />
          </summary>
          <div className="cl-wizard-disclosure__body">
            {groups.length === 0 ? (
              <p className="cl-wizard-section__hint">
                <FormattedMessage {...messages.wizardRulesetEmpty} />
              </p>
            ) : (
              groups.map((group) => (
                <FieldSet key={group.id} legend={intl.formatMessage(group.label)}>
                  <div className="cl-platform-form-grid">
                    {group.fields.map((dotPath) => {
                      const policy = fieldPolicies[dotPath];
                      const label = formatFieldLabel(dotPath, policy, intl);
                      const fieldId = `wizard-ruleset-${dotPath}`;
                      const hint = fieldHintText(intl, selectedDiscipline, dotPath);
                      const isWide = dotPath === 'winCondition' || dotPath === 'tableLayouts';
                      return (
                        <div
                          className={isWide ? 'cl-wizard-ruleset-field--wide' : undefined}
                          key={dotPath}
                        >
                          <Field id={fieldId} label={label}>
                            <RulesetFieldControl
                              addLabel={intl.formatMessage(messages.rulesetFieldListAdd)}
                              availableFormats={selectedDiscipline?.supportedFormats ?? []}
                              disciplineDefaultValue={fieldValueAt(baseDefaults, dotPath)}
                              dotPath={dotPath}
                              id={fieldId}
                              inheritedHeading={intl.formatMessage(
                                messages.rulesetFieldInheritedHeading,
                              )}
                              label={label}
                              onChange={(value) => {
                                const nextOverrides = { ...state.ruleOverrides };
                                if (value === undefined) {
                                  delete nextOverrides[dotPath];
                                } else {
                                  nextOverrides[dotPath] = value;
                                }
                                patch({ ruleOverrides: nextOverrides });
                              }}
                              overrideValue={state.ruleOverrides[dotPath]}
                              policy={policy}
                              removeLabel={intl.formatMessage(messages.rulesetOverridesRemoveField)}
                              selectPlaceholder={intl.formatMessage(messages.selectPlaceholder)}
                              seriesAccountingLabel={(code) =>
                                formatSeriesStandingsAccounting(intl, code)
                              }
                              seriesResolutionLabel={(code) =>
                                formatSeriesResolutionClass(intl, code)
                              }
                              tableLayoutsConfig={tableLayoutsEditorConfig(intl)}
                              tiebreakerEntryLabel={(entry) =>
                                formatTiebreakerEntry(intl, entry) ??
                                (typeof entry === 'string'
                                  ? humanizeCode(entry)
                                  : formatFieldValue(entry, intl))
                              }
                              tiebreakerLabel={(code) => formatTiebreakerCode(intl, code)}
                              unknownTypeText={intl.formatMessage(messages.rulesetFieldUnknownType)}
                              unrecognizedText={intl.formatMessage(
                                messages.rulesetFieldUnrecognized,
                              )}
                              winConditionConfig={winConditionEditorConfig(intl)}
                            />
                            <DecisionHint id={`${fieldId}-hint`} text={hint} />
                          </Field>
                        </div>
                      );
                    })}
                  </div>
                </FieldSet>
              ))
            )}
          </div>
        </details>
      </section>

      <details
        className="cl-wizard-disclosure"
        data-testid="wizard-advanced-rules-disclosure"
        onToggle={(event) => setAdvancedOpen(event.currentTarget.open)}
        open={advancedOpen}
      >
        <summary className="cl-wizard-disclosure__summary cl-focusable">
          <span className="cl-wizard-disclosure__summary-label">
            <Icon className="cl-wizard-disclosure__chevron" name="chevron-down" />
            <span>{intl.formatMessage(messages.wizardAdvancedEventRulesDisclosure)}</span>
          </span>
          <Badge
            label={intl.formatMessage(messages.wizardCustomRuleCount, {
              count: state.customRules.length,
            })}
            variant="section"
          />
        </summary>
        <div className="cl-wizard-disclosure__body">
          <p className="cl-wizard-section__hint">
            {intl.formatMessage(messages.wizardRuleHookHelp)}
          </p>
          <RuleCanvasEditor
            errors={ruleErrors}
            idPrefix="wizard-rule-canvas"
            onChange={(customRules) =>
              patch({ customRules, customRuleEnabled: customRules.length > 0 })
            }
            rules={state.customRules}
            vocabulary={vocabulary}
          />
        </div>
      </details>
    </Stack>
  );
}
