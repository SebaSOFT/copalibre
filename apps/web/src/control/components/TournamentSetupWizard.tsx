import { useEffect, useMemo, useState } from 'react';
import { useIntl } from 'react-intl';
import { StepHeading } from './ui/molecules/step-heading.js';
import { WizardShell } from './ui/organisms/wizard-shell.js';
import { type WizardEmblem } from './WizardEmblemPane.js';
import {
  WIZARD_STEPS,
  canContinue,
  formatsFor,
  initialWizard,
  mutationClassOf,
  nextStep,
  previousStep,
  progress,
  resolveDecisionDescription,
  reversibilityMessageKey,
  stepProblems,
  toCreateRequest,
  type DisciplineOption,
  type TournamentProfileOption,
  type WizardState,
  type WizardStepId,
} from '../lib/wizard.js';
import { initialStages } from '../lib/stage-authoring.js';
import type { HookScriptVocabulary } from '../lib/api-client.js';
import { messages } from '../i18n/messages.en.js';
import { DisciplineAndTemplateStep } from './tournament-setup/DisciplineAndTemplateStep.js';
import { IdentityCapacityStep } from './tournament-setup/IdentityCapacityStep.js';
import { StructureAndRulesStep } from './tournament-setup/StructureAndRulesStep.js';
import { RegistrationAndReviewStep } from './tournament-setup/RegistrationAndReviewStep.js';

const EMPTY_PROFILES: readonly TournamentProfileOption[] = [];
const EMPTY_VOCABULARY: HookScriptVocabulary = { hooks: [], entries: [] };

export function TournamentSetupWizard({
  disciplines,
  profiles: initialProfiles = EMPTY_PROFILES,
  loadProfiles,
  vocabulary = EMPTY_VOCABULARY,
  onSubmit,
  initialState,
}: {
  readonly disciplines: readonly DisciplineOption[];
  readonly profiles?: readonly TournamentProfileOption[];
  readonly loadProfiles?: (
    descriptorId: string,
    version: string,
    format?: string,
  ) => Promise<readonly TournamentProfileOption[]>;
  readonly vocabulary?: HookScriptVocabulary;
  /** The emblem rides along only when the operator picked one: it is not part of the create request. */
  readonly onSubmit?: (
    request: ReturnType<typeof toCreateRequest>,
    extras?: { readonly emblem: WizardEmblem },
  ) => void;
  readonly initialState?: Partial<WizardState>;
}): React.JSX.Element {
  const intl = useIntl();
  const firstDiscipline = disciplines[0];
  const [asyncProfiles, setAsyncProfiles] = useState<readonly TournamentProfileOption[]>([]);
  const [returnToSummary, setReturnToSummary] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
  const [emblem, setEmblem] = useState<WizardEmblem | undefined>(undefined);
  const [state, setState] = useState<WizardState>(() => ({
    ...initialWizard(),
    ...(firstDiscipline === undefined
      ? {}
      : {
          descriptorId: firstDiscipline.descriptorId,
          descriptorVersion: firstDiscipline.version,
          stages: initialStages(firstDiscipline.supportedFormats[0]),
        }),
    ...initialState,
    aliasTouched: initialState?.aliasTouched ?? initialState?.alias !== undefined,
  }));

  useEffect(() => {
    if (!loadProfiles || !state.descriptorId || !state.descriptorVersion) {
      return;
    }
    let live = true;
    loadProfiles(state.descriptorId, state.descriptorVersion)
      .then((loaded) => {
        if (live) setAsyncProfiles(loaded);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [loadProfiles, state.descriptorId, state.descriptorVersion]);

  const profiles = loadProfiles ? asyncProfiles : initialProfiles;

  const problems = stepProblems(state, disciplines, vocabulary);
  const activeStepIndex = WIZARD_STEPS.findIndex((step) => step.id === state.step);
  const activeStep = WIZARD_STEPS[activeStepIndex];
  const activeStepNumber = activeStepIndex + 1;
  const formats = useMemo(
    () => formatsFor(disciplines, state.descriptorId),
    [disciplines, state.descriptorId],
  );
  const selectedDiscipline = disciplines.find(
    (discipline) => discipline.descriptorId === state.descriptorId,
  );

  function patch(next: Partial<WizardState>): void {
    setState((current) => ({ ...current, ...next }));
  }

  function decisionHintText(
    dotPath: string,
    catalogue: (typeof messages)['wizardDecisionFormat'],
  ): string {
    const description = resolveDecisionDescription(undefined, intl.formatMessage(catalogue));
    const mutationClass = mutationClassOf(selectedDiscipline?.fieldPolicies, dotPath);
    const reversibilityKey = reversibilityMessageKey(mutationClass);
    const reversibility =
      reversibilityKey === 'requiresRebuild'
        ? intl.formatMessage(messages.wizardMutationRequiresRebuild)
        : reversibilityKey === 'blockedAfterResults'
          ? intl.formatMessage(messages.wizardMutationBlockedAfterResults)
          : undefined;
    return [description, reversibility]
      .filter((part): part is string => part !== undefined)
      .join(' ');
  }

  function submit(): void {
    const request = toCreateRequest(state, vocabulary);
    if (emblem === undefined) onSubmit?.(request);
    else onSubmit?.(request, { emblem });
  }

  function jumpToStepFromReview(step: WizardStepId): void {
    setShowValidation(false);
    setReturnToSummary(true);
    patch({ step });
  }

  const isReviewStep = state.step === 'registration-and-review';
  const returningFromEdit = !isReviewStep && returnToSummary;

  const primaryAction = isReviewStep
    ? {
        label: intl.formatMessage(messages.wizardCreate),
        disabled: !canContinue(state, disciplines, vocabulary),
        onClick: submit,
      }
    : {
        label: intl.formatMessage(
          returningFromEdit ? messages.wizardReturnToSummary : messages.wizardContinue,
        ),
        disabled: !canContinue(state, disciplines, vocabulary),
        onClick: () => {
          setShowValidation(false);
          if (returningFromEdit) {
            setReturnToSummary(false);
            patch({ step: 'registration-and-review' });
            return;
          }
          patch({ step: nextStep(state) });
        },
      };

  return (
    <WizardShell
      ariaLabel={intl.formatMessage(messages.wizardTitle)}
      backLabel={intl.formatMessage(messages.wizardBack)}
      breadcrumb={intl.formatMessage(messages.wizardBreadcrumb)}
      currentStepId={state.step}
      nextStepCaption={(step) => intl.formatMessage(messages.wizardNextStep, { step })}
      onBack={() => {
        setShowValidation(false);
        if (returningFromEdit) {
          setReturnToSummary(false);
          patch({ step: 'registration-and-review' });
          return;
        }
        patch({ step: previousStep(state) });
      }}
      primaryAction={primaryAction}
      problems={showValidation ? problems.map((problem) => intl.formatMessage(problem)) : []}
      progress={progress(state, problems.length === 0)}
      progressCaption={` ${intl.formatMessage(messages.wizardConfigured)}`}
      progressTestId="wizard-progress"
      stepIndicatorVariant="badge"
      steps={WIZARD_STEPS.map((step) => ({ id: step.id, label: intl.formatMessage(step.label) }))}
      stepsAriaLabel={intl.formatMessage(messages.wizardSteps)}
      title={intl.formatMessage(messages.wizardTitle)}
    >
      <div onBlurCapture={() => setShowValidation(true)}>
        {activeStep !== undefined && (
          <StepHeading
            level={2}
            step={activeStepNumber}
            totalSteps={WIZARD_STEPS.length}
            title={intl.formatMessage(activeStep.label)}
          />
        )}

        {state.step === 'discipline' && (
          <DisciplineAndTemplateStep
            disciplines={disciplines}
            formats={formats}
            intl={intl}
            patch={patch}
            profiles={profiles}
            state={state}
          />
        )}

        {state.step === 'identity' && (
          <IdentityCapacityStep
            decisionHintText={decisionHintText}
            emblem={emblem}
            intl={intl}
            onEmblemChange={setEmblem}
            patch={patch}
            state={state}
          />
        )}

        {state.step === 'structure-and-rules' && (
          <StructureAndRulesStep
            formatHintText={decisionHintText('format', messages.wizardDecisionFormat)}
            formats={formats}
            intl={intl}
            patch={patch}
            profiles={profiles}
            selectedDiscipline={selectedDiscipline}
            showValidation={showValidation}
            state={state}
            vocabulary={vocabulary}
          />
        )}

        {state.step === 'registration-and-review' && (
          <RegistrationAndReviewStep
            decisionHintText={decisionHintText}
            emblem={emblem}
            intl={intl}
            onJumpToStep={jumpToStepFromReview}
            patch={patch}
            profiles={profiles}
            selectedDiscipline={selectedDiscipline}
            state={state}
          />
        )}
      </div>
    </WizardShell>
  );
}
