import type {
  ConfigFieldPolicies,
  LocalizedLabel,
  MutationClass,
  RuleScript,
  RulesetConfig,
  TableLayoutDefinition,
} from '@copalibre/domain';
import {
  invalidAuthoringInput,
  invalidRuleDraft,
  toHookScriptAttachments,
  type RuleCardDraft,
  type RuleClauseDraft,
} from './rule-canvas.js';
import type { MessageDescriptor } from 'react-intl';
import { messages } from '../i18n/messages.en.js';
import type {
  CreateTournamentRequest,
  HookScriptVocabulary,
  SeriesDeclaration,
} from './api-client.js';
import {
  initialStages,
  stageProblems,
  type StageAllocationDraft,
  type StageSeriesDraft,
  type WizardStageDraft,
} from './stage-authoring.js';
import { nextStepId, previousStepId } from './wizard-steps.js';

export {
  appendStage,
  emptySeriesDraft,
  removeStage,
  replaceStage,
  ALLOCATION_MODES,
  PLACEMENT_FORMATS,
  SERIES_RESOLUTION_CLASSES,
  type AllocationMode,
  type SeedDirection,
  type SeriesAccountingGrain,
  type SeriesResolutionClass,
  type StageAllocationDraft,
  type StageSeriesDraft,
  type WizardStageDraft,
} from './stage-authoring.js';
export {
  DEFAULT_PREVIEW_ENTRANT_COUNT,
  derivePreviewEntrantCount,
  derivePreviewPlaceholders,
  generatePreviewEntrants,
  generatePreviewMatches,
  generatePreviewNames,
  isIllustrativePreview,
  mapFixtureGraphToCanvasMatches,
} from './wizard-preview.js';

/**
 * The tournament setup wizard: four human-first steps where each step supplies
 * the context the next step needs (`discipline` -> `identity` ->
 * `structure-and-rules` -> `registration-and-review`), and a step may not be
 * left while it has validation problems.
 */

export type WizardStepId =
  'discipline' | 'identity' | 'structure-and-rules' | 'registration-and-review';

export const WIZARD_STEPS: readonly {
  readonly id: WizardStepId;
  readonly label: MessageDescriptor;
}[] = [
  { id: 'discipline', label: messages.wizardStepDisciplineAndTemplate },
  { id: 'identity', label: messages.wizardStepIdentityAndCapacity },
  { id: 'structure-and-rules', label: messages.wizardStepStructureAndRules },
  { id: 'registration-and-review', label: messages.wizardStepRegistrationAndReview },
];

export interface DisciplineOption {
  readonly descriptorId: string;
  /** The discipline's catalogue alias — used to validate an authored profile's stage formats against it. */
  readonly alias?: string;
  readonly version: string;
  readonly name: string | LocalizedLabel;
  readonly description?: string | LocalizedLabel;
  readonly supportedFormats: readonly string[];
  /** The discipline's own explanation of a format it supports, keyed by format. */
  readonly formatDescriptions?: Readonly<Record<string, string | LocalizedLabel>>;
  /** Read to warn an organizer before a hard-to-reverse decision; never enforced client-side. */
  readonly fieldPolicies?: ConfigFieldPolicies;
  /** The discipline's own default configuration tree, before any override. */
  readonly defaults?: RulesetConfig;
  /** Descriptor-level win condition script, outside `defaults`. */
  readonly winCondition?: RuleScript;
  /** Descriptor-level standard table layouts, outside `defaults`. */
  readonly tableLayouts?: readonly TableLayoutDefinition[];
}

export interface ProfileStageOption {
  readonly number: number;
  readonly name: string;
  readonly format: string;
  readonly allocation?: StageAllocationDraft;
  readonly groupConfiguration?: WizardStageDraft['groupConfiguration'];
}

export interface TournamentProfileOption {
  readonly profileId: string;
  readonly alias: string;
  readonly version: string;
  readonly name: string | LocalizedLabel;
  readonly description?: string | LocalizedLabel;
  readonly stages: readonly ProfileStageOption[];
}

export {
  elementOptionsKey,
  parameterValueKey,
  renderRulePhrase,
  type RuleCardDraft,
  type RuleClauseDraft,
} from './rule-canvas.js';

export type WizardRuleElementDraft = RuleClauseDraft;
export type WizardRuleDraft = RuleCardDraft;

export interface WizardState {
  readonly step: WizardStepId;
  readonly alias?: string;
  /** Tracks whether the organizer manually edited `alias`, pausing auto-sync from `name`. */
  readonly aliasTouched: boolean;
  readonly name?: string;
  readonly descriptorId?: string;
  readonly descriptorVersion?: string;
  /** Every stage of the tournament, in order — add/remove/append only, no reorder. */
  readonly stages: readonly WizardStageDraft[];
  readonly profileId?: string;
  readonly profileVersion?: string;
  readonly region?: string;
  readonly capacity?: number;
  readonly publicRegistration: boolean;
  readonly requiresCheckIn: boolean;
  readonly checkInClosesAt?: string;
  /** Explicit organizer choice; undefined until the identity-step minors question is answered. */
  readonly includesMinors?: boolean;
  /** Dot-path -> value for a discipline-declared ruleset field beyond format/registration.*. */
  readonly ruleOverrides: Readonly<Record<string, unknown>>;
  readonly customRuleEnabled: boolean;
  readonly customRuleConditionType?: string;
  readonly customRuleActionType?: string;
  readonly customRuleConditions: readonly WizardRuleElementDraft[];
  readonly customRuleActions: readonly WizardRuleElementDraft[];
  readonly customRuleConditionValues: Readonly<Record<string, string>>;
  readonly customRuleConditionOptions: Readonly<Record<string, string>>;
  readonly customRuleActionValues: Readonly<Record<string, string>>;
  readonly customRuleActionOptions: Readonly<Record<string, string>>;
  readonly customRules: readonly WizardRuleDraft[];
}

export function initialWizard(): WizardState {
  return {
    step: 'discipline',
    aliasTouched: false,
    stages: initialStages(),
    publicRegistration: false,
    requiresCheckIn: false,
    ruleOverrides: {},
    customRuleEnabled: false,
    customRuleConditions: [],
    customRuleActions: [],
    customRuleConditionValues: {},
    customRuleConditionOptions: {},
    customRuleActionValues: {},
    customRuleActionOptions: {},
    customRules: [],
  };
}

const TOURNAMENT_ALIAS_MAX_LENGTH = 64;
const ALIAS_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Derives a valid kebab-case URL alias from a tournament's human display name,
 * stripping diacritics (e.g. `á/é/í/ó/ú/ñ`) and clamping to the schema max length.
 */
export function aliasFromTournamentName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, TOURNAMENT_ALIAS_MAX_LENGTH)
    .replace(/-+$/g, '');
}

/**
 * Fields the wizard's own dedicated steps already capture — excluded from the
 * discipline-override disclosure.
 */
export const RESERVED_RULESET_FIELDS = new Set([
  'format',
  'registration.publicOpen',
  'registration.requiresCheckIn',
  'registration.checkInClosesAt',
  'registration.region',
  'registration.capacity',
]);

export type RulesetFieldCategoryId = 'scoring' | 'timing' | 'standings' | 'eligibility' | 'other';

export interface RulesetFieldGroup {
  readonly id: RulesetFieldCategoryId;
  readonly label: MessageDescriptor;
  readonly fields: readonly string[];
}

const RULESET_CATEGORY_ORDER: readonly {
  readonly id: RulesetFieldCategoryId;
  readonly label: MessageDescriptor;
}[] = [
  { id: 'scoring', label: messages.wizardRulesGroupScoring },
  { id: 'timing', label: messages.wizardRulesGroupTiming },
  { id: 'standings', label: messages.wizardRulesGroupStandings },
  { id: 'eligibility', label: messages.wizardRulesGroupEligibility },
  { id: 'other', label: messages.wizardRulesGroupOther },
];

const CATEGORY_PREFIXES: readonly {
  readonly id: Exclude<RulesetFieldCategoryId, 'other'>;
  readonly prefixes: readonly string[];
}[] = [
  { id: 'scoring', prefixes: ['scoring'] },
  { id: 'timing', prefixes: ['timing', 'segments'] },
  { id: 'standings', prefixes: ['tiebreaker', 'standings'] },
  { id: 'eligibility', prefixes: ['roster', 'eligibility'] },
];

/** Maps a ruleset dot-path to a human-readable category for Step 3 grouping. */
export function rulesetFieldCategoryOf(dotPath: string): RulesetFieldCategoryId {
  for (const entry of CATEGORY_PREFIXES) {
    if (
      entry.prefixes.some(
        (prefix) =>
          dotPath === prefix ||
          dotPath.startsWith(`${prefix}.`) ||
          (prefix === 'tiebreaker' && dotPath.startsWith('tiebreaker')),
      )
    ) {
      return entry.id;
    }
  }
  return 'other';
}

/** Deterministically groups eligible ruleset dot-paths into non-empty human categories. */
export function groupRulesetFieldsByCategory(
  dotPaths: readonly string[],
): readonly RulesetFieldGroup[] {
  const buckets = new Map<RulesetFieldCategoryId, string[]>(
    RULESET_CATEGORY_ORDER.map((category) => [category.id, []]),
  );
  for (const dotPath of dotPaths) {
    buckets.get(rulesetFieldCategoryOf(dotPath))?.push(dotPath);
  }
  return RULESET_CATEGORY_ORDER.flatMap((category) => {
    const fields = buckets.get(category.id) ?? [];
    return fields.length > 0 ? [{ id: category.id, label: category.label, fields }] : [];
  });
}

/** Returns editable discipline field paths outside the wizard's dedicated controls. */
export function eligibleRulesetFields(discipline: DisciplineOption | undefined): readonly string[] {
  const fieldPolicies = discipline?.fieldPolicies ?? {};
  return Object.keys(fieldPolicies).filter(
    (dotPath) =>
      !RESERVED_RULESET_FIELDS.has(dotPath) &&
      fieldPolicies[dotPath]?.permission.kind !== 'forbidden' &&
      fieldPolicies[dotPath]?.permission.kind !== 'inherited',
  );
}

/** Counts active overrides among eligible discipline fields. */
export function activeOverrideCount(state: WizardState, eligibleFields: readonly string[]): number {
  return eligibleFields.filter((dotPath) => state.ruleOverrides[dotPath] !== undefined).length;
}

function stagesCompatibleWithDiscipline(
  stages: readonly WizardStageDraft[],
  supportedFormats: readonly string[],
): boolean {
  if (stages.length === 0) return false;
  return stages.every(
    (stage) =>
      supportedFormats.includes(stage.format) &&
      (stage.zones ?? []).every(
        (zone) => zone.format === undefined || supportedFormats.includes(zone.format),
      ),
  );
}

/**
 * Selects a discipline and resets incompatible stages/profiles/overrides while
 * preserving identity, capacity, minors declaration, and registration fields.
 */
export function selectDiscipline(state: WizardState, discipline: DisciplineOption): WizardState {
  if (
    state.descriptorId === discipline.descriptorId &&
    state.descriptorVersion === discipline.version
  ) {
    return state;
  }
  const keepStages =
    state.profileId === undefined &&
    stagesCompatibleWithDiscipline(state.stages, discipline.supportedFormats);
  return {
    ...state,
    descriptorId: discipline.descriptorId,
    descriptorVersion: discipline.version,
    profileId: undefined,
    profileVersion: undefined,
    ruleOverrides: {},
    stages: keepStages ? state.stages : initialStages(discipline.supportedFormats[0]),
  };
}

/** Applies a tournament profile's stages verbatim, or switches back to custom stages. */
export function selectProfile(
  state: WizardState,
  profile: TournamentProfileOption | undefined,
  fallbackFormat?: string,
): WizardState {
  if (profile === undefined) {
    return {
      ...state,
      profileId: undefined,
      profileVersion: undefined,
      stages: state.profileId === undefined ? state.stages : initialStages(fallbackFormat),
    };
  }
  return {
    ...state,
    profileId: profile.profileId,
    profileVersion: profile.version,
    stages: profile.stages.map((stage) => ({
      number: stage.number,
      name: stage.name,
      format: stage.format,
      ...(stage.allocation === undefined ? {} : { allocation: stage.allocation }),
      ...(stage.groupConfiguration === undefined
        ? {}
        : { groupConfiguration: stage.groupConfiguration }),
    })),
  };
}

/** Forks the active profile's stages into editable custom stages (`profileId` cleared). */
export function customizeProfileStages(state: WizardState): WizardState {
  return {
    ...state,
    profileId: undefined,
    profileVersion: undefined,
    stages: state.stages.map((stage) => ({
      ...stage,
      ...(stage.zones === undefined ? {} : { zones: stage.zones.map((zone) => ({ ...zone })) }),
    })),
  };
}

/**
 * Formats the chosen discipline declares.
 *
 * Read from the API's discipline list, never from a copy in the client: a
 * hardcoded list disagrees with the installation the day somebody adds a
 * module, and the disagreement shows up as a format that cannot be generated.
 */
export function formatsFor(
  disciplines: readonly DisciplineOption[],
  descriptorId: string | undefined,
): readonly string[] {
  return disciplines.find((one) => one.descriptorId === descriptorId)?.supportedFormats ?? [];
}

/**
 * Resolves one decision's description: the descriptor's own declaration
 * first, then the platform's catalogued text, then nothing. A discipline's
 * vocabulary is its own to explain; the platform fills only what no module
 * owns declares.
 */
export function resolveDecisionDescription(
  descriptorText: string | undefined,
  catalogueText: string | undefined,
): string | undefined {
  return descriptorText ?? catalogueText ?? undefined;
}

/** The mutation class a dot-path's field policy declares, if any is known. */
export function mutationClassOf(
  fieldPolicies: ConfigFieldPolicies | undefined,
  dotPath: string,
): MutationClass | undefined {
  return fieldPolicies?.[dotPath]?.mutationClass;
}

/**
 * Which catalogued reversibility sentence a mutation class appends, if any —
 * `safe` (or an unknown field) appends nothing. Derived from the policy
 * itself so the sentence can never drift from what a mutation attempt is
 * later evaluated against; never authored per field.
 */
export function reversibilityMessageKey(
  mutationClass: MutationClass | undefined,
): 'requiresRebuild' | 'blockedAfterResults' | undefined {
  switch (mutationClass) {
    case 'requires_rebuild':
      return 'requiresRebuild';
    case 'blocked_after_results':
      return 'blockedAfterResults';
    default:
      return undefined;
  }
}

function hasLegacyRuleDraft(state: WizardState): boolean {
  return (
    state.customRuleActionType !== undefined ||
    state.customRuleConditionType !== undefined ||
    state.customRuleConditions.length > 0 ||
    state.customRuleActions.length > 0
  );
}

function validateCustomRulesList(
  rules: readonly WizardRuleDraft[],
  vocabulary?: HookScriptVocabulary,
): readonly MessageDescriptor[] {
  if (rules.some((rule) => rule.actions.length === 0)) {
    return [messages.wizardProblemChooseAction];
  }
  return rules.some((rule) => invalidRuleDraft(rule, vocabulary))
    ? [messages.wizardProblemCompleteRule]
    : [];
}

function ruleStepProblems(
  state: WizardState,
  vocabulary?: HookScriptVocabulary,
): readonly MessageDescriptor[] {
  if (!state.customRuleEnabled && state.customRules.length === 0) return [];
  const hasDraft = hasLegacyRuleDraft(state);
  if (!hasDraft && state.customRules.length > 0) {
    return validateCustomRulesList(state.customRules, vocabulary);
  }
  if (state.customRuleActionType === undefined && state.customRuleActions.length === 0) {
    return [messages.wizardProblemChooseAction];
  }
  return invalidRuleDraft(currentRuleDraft(state), vocabulary) ||
    state.customRules.some((rule) => invalidRuleDraft(rule, vocabulary))
    ? [messages.wizardProblemCompleteRule]
    : [];
}

function identityStepProblems(state: WizardState): readonly MessageDescriptor[] {
  const problems: MessageDescriptor[] = [];
  if (state.name === undefined || state.name.trim() === '') {
    problems.push(messages.wizardProblemMissingName);
  }
  if (state.alias === undefined || !ALIAS_PATTERN.test(state.alias)) {
    problems.push(messages.wizardProblemAliasFormat);
  }
  if (state.capacity !== undefined && (!Number.isInteger(state.capacity) || state.capacity < 2)) {
    problems.push(messages.wizardProblemMinParticipants);
  }
  if (state.includesMinors === undefined) {
    problems.push(messages.wizardProblemChooseMinors);
  }
  return problems;
}

function structureAndRulesStepProblems(
  state: WizardState,
  disciplines: readonly DisciplineOption[],
  vocabulary?: HookScriptVocabulary,
): readonly MessageDescriptor[] {
  const stageErrors: readonly MessageDescriptor[] =
    state.stages.length === 0
      ? [messages.wizardProblemChooseFormat]
      : (() => {
          const supported = formatsFor(disciplines, state.descriptorId);
          return state.stages.flatMap((stage) =>
            !supported.includes(stage.format)
              ? [messages.wizardProblemFormatNotSupported]
              : stageProblems(stage),
          );
        })();
  return [...stageErrors, ...ruleStepProblems(state, vocabulary)];
}

/** What is missing on this step, as message descriptors the caller formats via `useIntl()`. */
export function stepProblems(
  state: WizardState,
  disciplines: readonly DisciplineOption[],
  vocabulary?: HookScriptVocabulary,
): readonly MessageDescriptor[] {
  switch (state.step) {
    case 'discipline':
      return state.descriptorId === undefined ? [messages.wizardProblemChooseDiscipline] : [];
    case 'identity':
      return identityStepProblems(state);
    case 'structure-and-rules':
      return structureAndRulesStepProblems(state, disciplines, vocabulary);
    case 'registration-and-review':
      return [];
  }
}

export function canContinue(
  state: WizardState,
  disciplines: readonly DisciplineOption[],
  vocabulary?: HookScriptVocabulary,
): boolean {
  return stepProblems(state, disciplines, vocabulary).length === 0;
}

export function nextStep(state: WizardState): WizardStepId {
  return nextStepId(WIZARD_STEPS, state.step);
}

export function previousStep(state: WizardState): WizardStepId {
  return previousStepId(WIZARD_STEPS, state.step);
}

export function progress(state: WizardState, currentStepComplete: boolean): number {
  const currentStepIndex = WIZARD_STEPS.findIndex((step) => step.id === state.step);
  const completedSteps = currentStepIndex + Number(currentStepComplete);
  return Math.round((completedSteps / WIZARD_STEPS.length) * 100);
}

/**
 * The submission, which records the descriptor **version**.
 *
 * A ruleset that tracked "latest" would change under a tournament already being
 * played; the version chosen here is the one frozen with it.
 */
export function toCreateRequest(
  state: WizardState,
  vocabulary?: HookScriptVocabulary,
): CreateTournamentRequest {
  if (
    state.alias === undefined ||
    state.name === undefined ||
    state.descriptorId === undefined ||
    state.descriptorVersion === undefined ||
    state.includesMinors === undefined ||
    state.stages.length === 0
  ) {
    throw new Error('The wizard is not complete');
  }
  return {
    alias: state.alias,
    name: state.name,
    descriptorId: state.descriptorId,
    descriptorVersion: state.descriptorVersion,
    stages: state.stages.map(stageRequestFrom),
    publicRegistration: state.publicRegistration,
    requiresCheckIn: state.requiresCheckIn,
    includesMinors: state.includesMinors,
    ...(state.checkInClosesAt !== undefined && state.checkInClosesAt.trim() !== ''
      ? { checkInClosesAt: state.checkInClosesAt }
      : {}),
    ...(state.region !== undefined && state.region.trim() !== '' ? { region: state.region } : {}),
    ...(state.capacity !== undefined ? { capacity: state.capacity } : {}),
    ...(state.profileId !== undefined ? { profileId: state.profileId } : {}),
    ...(state.profileVersion !== undefined ? { profileVersion: state.profileVersion } : {}),
    ...(Object.keys(state.ruleOverrides).length > 0 ? { ruleOverrides: state.ruleOverrides } : {}),
    customScripts: customScriptsFrom(state, vocabulary),
  };
}

function stageRequestFrom(stage: WizardStageDraft): CreateTournamentRequest['stages'][number] {
  return {
    number: stage.number,
    ...(stage.name.trim() === '' ? {} : { name: stage.name }),
    format: stage.format,
    ...seriesRequestFrom(stage.series),
    ...(stage.allocation === undefined ? {} : { allocation: stage.allocation }),
    ...(stage.groupConfiguration === undefined
      ? {}
      : { groupConfiguration: stage.groupConfiguration }),
    ...((stage.zones ?? []).length === 0
      ? {}
      : {
          zones: (stage.zones ?? []).map((zone) => ({
            name: zone.name.trim(),
            ...(zone.format === undefined ? {} : { format: zone.format }),
            ...seriesRequestFrom(zone.series),
          })),
        }),
  };
}

/** The `series` request entry for a draft, or nothing while the draft has no span. */
function seriesRequestFrom(
  series: StageSeriesDraft | undefined,
): { readonly series: SeriesDeclaration } | Record<string, never> {
  if (series === undefined || series.span === undefined) return {};
  return {
    series: {
      span: series.span,
      ...(series.resolutionClass === undefined ? {} : { resolutionClass: series.resolutionClass }),
      ...(series.neutralGround ? { neutralGround: true } : {}),
      ...(series.standingsAccounting === 'series'
        ? { standingsAccounting: 'series' as const }
        : {}),
    },
  };
}

export function addCustomRule(state: WizardState, vocabulary?: HookScriptVocabulary): WizardState {
  const draft = currentRuleDraft(state);
  if (draft.actions.length === 0 || invalidRuleDraft(draft, vocabulary)) {
    throw new Error('The custom rule is not complete');
  }
  return {
    ...state,
    customRules: [...state.customRules, draft],
    customRuleConditions: [],
    customRuleActions: [],
    customRuleConditionType: undefined,
    customRuleActionType: undefined,
    customRuleConditionValues: {},
    customRuleConditionOptions: {},
    customRuleActionValues: {},
    customRuleActionOptions: {},
  };
}

export function canAddCustomRule(state: WizardState, vocabulary?: HookScriptVocabulary): boolean {
  const draft = currentRuleDraft(state);
  return draft.actions.length > 0 && !invalidRuleDraft(draft, vocabulary);
}

export function addRuleCondition(
  state: WizardState,
  vocabulary?: HookScriptVocabulary,
): WizardState {
  const type = state.customRuleConditionType;
  if (type === undefined) throw new Error('Choose a condition before adding it');
  const entry = vocabulary?.entries.find(
    (candidate) => candidate.kind === 'condition' && candidate.type === type,
  );
  const element = {
    type,
    values: state.customRuleConditionValues,
    options: state.customRuleConditionOptions,
  };
  if (!entry || invalidAuthoringInput('condition', entry, element)) {
    throw new Error('Complete the condition before adding it');
  }
  return {
    ...state,
    customRuleConditions: [...state.customRuleConditions, element],
    customRuleConditionType: undefined,
    customRuleConditionValues: {},
    customRuleConditionOptions: {},
  };
}

export function canAddRuleCondition(
  state: WizardState,
  vocabulary?: HookScriptVocabulary,
): boolean {
  const type = state.customRuleConditionType;
  if (type === undefined) return false;
  const entry = vocabulary?.entries.find(
    (candidate) => candidate.kind === 'condition' && candidate.type === type,
  );
  return (
    entry !== undefined &&
    !invalidAuthoringInput('condition', entry, {
      type,
      values: state.customRuleConditionValues,
      options: state.customRuleConditionOptions,
    })
  );
}

export function addRuleAction(state: WizardState, vocabulary?: HookScriptVocabulary): WizardState {
  const type = state.customRuleActionType;
  if (type === undefined) throw new Error('Choose an action before adding it');
  const entry = vocabulary?.entries.find(
    (candidate) => candidate.kind === 'action' && candidate.type === type,
  );
  const element = {
    type,
    values: state.customRuleActionValues,
    options: state.customRuleActionOptions,
  };
  if (!entry || invalidAuthoringInput('action', entry, element)) {
    throw new Error('Complete the action before adding it');
  }
  return {
    ...state,
    customRuleActions: [...state.customRuleActions, element],
    customRuleActionType: undefined,
    customRuleActionValues: {},
    customRuleActionOptions: {},
  };
}

export function canAddRuleAction(state: WizardState, vocabulary?: HookScriptVocabulary): boolean {
  const type = state.customRuleActionType;
  if (type === undefined) return false;
  const entry = vocabulary?.entries.find(
    (candidate) => candidate.kind === 'action' && candidate.type === type,
  );
  return (
    entry !== undefined &&
    !invalidAuthoringInput('action', entry, {
      type,
      values: state.customRuleActionValues,
      options: state.customRuleActionOptions,
    })
  );
}

export function removeRuleCondition(state: WizardState, index: number): WizardState {
  return {
    ...state,
    customRuleConditions: state.customRuleConditions.filter((_, candidate) => candidate !== index),
  };
}

export function removeRuleAction(state: WizardState, index: number): WizardState {
  return {
    ...state,
    customRuleActions: state.customRuleActions.filter((_, candidate) => candidate !== index),
  };
}

export function moveRuleAction(state: WizardState, index: number, offset: -1 | 1): WizardState {
  const destination = index + offset;
  if (index < 0 || destination < 0 || destination >= state.customRuleActions.length) return state;
  const actions = [...state.customRuleActions];
  const current = actions[index];
  const next = actions[destination];
  if (current === undefined || next === undefined) return state;
  [actions[index], actions[destination]] = [next, current];
  return { ...state, customRuleActions: actions };
}

export function removeCustomRule(state: WizardState, index: number): WizardState {
  return { ...state, customRules: state.customRules.filter((_, candidate) => candidate !== index) };
}

function currentRuleDraft(state: WizardState): WizardRuleDraft {
  const conditions = [...state.customRuleConditions];
  const actions = [...state.customRuleActions];
  if (state.customRuleConditionType !== undefined) {
    conditions.push({
      type: state.customRuleConditionType,
      values: state.customRuleConditionValues,
      options: state.customRuleConditionOptions,
    });
  }
  if (state.customRuleActionType !== undefined) {
    actions.push({
      type: state.customRuleActionType,
      values: state.customRuleActionValues,
      options: state.customRuleActionOptions,
    });
  }
  return {
    conditions,
    actions,
  };
}

function customScriptsFrom(
  state: WizardState,
  vocabulary: HookScriptVocabulary | undefined,
): CreateTournamentRequest['customScripts'] {
  if (!state.customRuleEnabled && state.customRules.length === 0) return [];
  const drafts = [
    ...state.customRules,
    ...(state.customRuleActionType === undefined && state.customRuleActions.length === 0
      ? []
      : [currentRuleDraft(state)]),
  ];
  return toHookScriptAttachments(drafts, vocabulary, state.alias ?? 'tournament');
}
