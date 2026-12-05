import { useState, type ReactNode } from 'react';
import { useIntl, type IntlShape } from 'react-intl';
import { messages } from '../../../i18n/messages.en.js';
import {
  addAction,
  addCondition,
  addRule,
  defaultHookFor,
  duplicateRule,
  formatRuleSentence,
  moveAction,
  removeAction,
  removeCondition,
  removeRule,
  setRuleHook,
  updateAction,
  updateCondition,
  type HookScriptVocabulary,
  type HookVocabularyEntry,
  type RegistryParameterDefinition,
  type RuleCardDraft,
  type RuleClauseError,
  type RuleValidationLabels,
} from '../../../lib/rule-canvas.js';
import {
  formatVocabularyHint,
  formatVocabularyLabel,
  formatVocabularyParamLabel,
  formatVocabularyPhrase,
} from '../../../lib/rule-vocabulary-labels.js';
import { Alert } from '../atoms/alert.js';
import { Badge } from '../atoms/badge.js';
import { Button } from '../atoms/button.js';
import { Icon } from '../atoms/icon.js';
import { Select } from '../atoms/select.js';
import { EmptyState } from '../molecules/empty-state.js';
import { RuleClauseRow } from '../molecules/rule-clause-row.js';

const EXPRESSION_PLACEHOLDER = '{{ event.payload.value }}';

export interface RuleCanvasEditorProps {
  readonly idPrefix?: string;
  readonly vocabulary: HookScriptVocabulary;
  readonly rules: readonly RuleCardDraft[];
  readonly onChange: (rules: readonly RuleCardDraft[]) => void;
  readonly errors?: readonly RuleClauseError[];
  readonly readOnly?: boolean;
  readonly allowMultipleRules?: boolean;
  readonly hookDescriptions?: Readonly<Record<string, string>>;
}

export function ruleValidationLabels(intl: IntlShape): RuleValidationLabels {
  return {
    missingAction: intl.formatMessage(messages.ruleCanvasMissingAction),
    invalidHook: (hook) => intl.formatMessage(messages.ruleCanvasInvalidHook, { hook }),
    unregisteredCondition: (type) =>
      intl.formatMessage(messages.ruleCanvasUnregisteredCondition, { type }),
    unregisteredAction: (type) =>
      intl.formatMessage(messages.ruleCanvasUnregisteredAction, { type }),
    missingParameter: (name) => intl.formatMessage(messages.ruleCanvasMissingParameter, { name }),
    invalidParameter: (name) => intl.formatMessage(messages.ruleCanvasInvalidParameter, { name }),
    invalidOptions: intl.formatMessage(messages.ruleCanvasInvalidOptions),
  };
}

function findClauseError(
  errors: readonly RuleClauseError[],
  ruleIndex: number,
  lane: RuleClauseError['lane'],
  clauseIndex: number,
): string | undefined {
  return errors.find(
    (entry) =>
      entry.ruleIndex === ruleIndex && entry.lane === lane && entry.clauseIndex === clauseIndex,
  )?.message;
}

/**
 * Controlled, reusable `GIVEN / WHEN / THEN` (`DADO QUE / CUANDO / ENTONCES`) rule canvas.
 *
 * Purely presentational: receives vocabulary, controlled `rules`, and `onChange`.
 */
export function RuleCanvasEditor({
  idPrefix = 'rule-canvas',
  vocabulary,
  rules,
  onChange,
  errors = [],
  readOnly = false,
  allowMultipleRules = true,
  hookDescriptions,
}: RuleCanvasEditorProps): React.JSX.Element {
  const intl = useIntl();
  const [collapsed, setCollapsed] = useState<Readonly<Record<number, boolean>>>({});

  const entries = Array.isArray(vocabulary.entries) ? vocabulary.entries : [];
  const vocabHooks = Array.isArray(vocabulary.hooks) ? vocabulary.hooks : [];
  const conditionEntries = entries.filter((entry) => entry.kind === 'condition');
  const actionEntries = entries.filter((entry) => entry.kind === 'action');
  const hooks = vocabHooks.length > 0 ? vocabHooks : [defaultHookFor(vocabulary)];

  const formatEntryLabel = (entry: HookVocabularyEntry) => formatVocabularyLabel(intl, entry);
  const formatEntryHint = (entry: HookVocabularyEntry) => formatVocabularyHint(intl, entry);
  const formatParamLabel = (entry: HookVocabularyEntry, param: RegistryParameterDefinition) =>
    formatVocabularyParamLabel(intl, entry, param);

  const sentenceLabels = {
    alwaysLabel: intl.formatMessage(messages.ruleCanvasAlwaysChip),
    andLabel: intl.formatMessage(messages.wizardRuleAnd),
    chooseActionLabel: intl.formatMessage(messages.wizardRuleChooseAction),
    chooseConditionLabel: intl.formatMessage(messages.ruleCanvasChooseCondition),
    renderPhrase: (
      kind: 'condition' | 'action',
      type: string,
      entry: HookVocabularyEntry | undefined,
      clause: RuleCardDraft['conditions'][number],
    ) => (entry === undefined ? type : formatVocabularyPhrase(intl, kind, entry, clause)),
  };

  if (rules.length === 0) {
    return (
      <div className="cl-rule-canvas">
        {readOnly ? (
          <EmptyState
            description={intl.formatMessage(messages.ruleCanvasEmptyDescription)}
            heading={intl.formatMessage(messages.ruleCanvasEmptyTitle)}
            headingLevel={3}
            icon="event"
            reason="informational"
          />
        ) : (
          <EmptyState
            action={{
              label: `+ ${intl.formatMessage(messages.ruleCanvasNewRule)}`,
              onClick: () => onChange(addRule(rules, vocabulary)),
            }}
            description={intl.formatMessage(messages.ruleCanvasEmptyDescription)}
            heading={intl.formatMessage(messages.ruleCanvasEmptyTitle)}
            headingLevel={3}
            icon="event"
          />
        )}
      </div>
    );
  }

  return (
    <div className="cl-rule-canvas">
      <div className="cl-rule-canvas__cards">
        {rules.map((rule, ruleIndex) => {
          const isCollapsed = collapsed[ruleIndex] === true;
          const activeHook = rule.hook ?? defaultHookFor(vocabulary);
          const hookDescription =
            hookDescriptions?.[activeHook] ?? intl.formatMessage(messages.wizardRuleGivenEvent);
          const hookError = findClauseError(errors, ruleIndex, 'hook', 0);
          const emptyActionError =
            rule.actions.length === 0 ? findClauseError(errors, ruleIndex, 'action', 0) : undefined;
          const sentence = formatRuleSentence(rule, vocabulary, sentenceLabels);
          const ruleNumber = ruleIndex + 1;

          return (
            <section
              aria-label={`${intl.formatMessage(messages.wizardRuleGiven)} / ${intl.formatMessage(messages.wizardRuleWhen)} / ${intl.formatMessage(messages.wizardRuleThen)} #${ruleNumber}`}
              className="cl-rule-card cl-chamfer cl-chamfer--control"
              key={`${idPrefix}-card-${ruleIndex}`}
            >
              <header className="cl-rule-card__header">
                <div className="cl-rule-card__summary">
                  <Badge
                    className="cl-rule-card__index"
                    label={`#${ruleNumber}`}
                    variant="section"
                  />
                  <span className="cl-rule-card__preview">{sentence}</span>
                </div>
                <div className="cl-rule-card__actions">
                  <Button
                    aria-expanded={!isCollapsed}
                    aria-label={intl.formatMessage(
                      isCollapsed ? messages.ruleCanvasExpandRule : messages.ruleCanvasCollapseRule,
                      { number: ruleNumber },
                    )}
                    className="cl-rule-clause__icon-btn"
                    onClick={() =>
                      setCollapsed((current) => ({ ...current, [ruleIndex]: !isCollapsed }))
                    }
                    type="button"
                    variant="secondary"
                  >
                    <Icon name={isCollapsed ? 'chevron-down' : 'minus'} size={16} />
                  </Button>
                  {!readOnly && allowMultipleRules && (
                    <Button
                      aria-label={intl.formatMessage(messages.ruleCanvasDuplicateRule, {
                        number: ruleNumber,
                      })}
                      className="cl-rule-clause__icon-btn"
                      onClick={() => {
                        setCollapsed((current) => {
                          const next: Record<number, boolean> = {};
                          for (const [key, value] of Object.entries(current)) {
                            const idx = Number(key);
                            next[idx > ruleIndex ? idx + 1 : idx] = value;
                          }
                          return next;
                        });
                        onChange(duplicateRule(rules, ruleIndex));
                      }}
                      type="button"
                      variant="secondary"
                    >
                      <Icon name="copy" size={16} />
                    </Button>
                  )}
                  {!readOnly && (
                    <Button
                      aria-label={intl.formatMessage(messages.ruleCanvasRemoveRule, {
                        number: ruleNumber,
                      })}
                      className="cl-rule-clause__icon-btn"
                      onClick={() => {
                        setCollapsed((current) => {
                          const next: Record<number, boolean> = {};
                          for (const [key, value] of Object.entries(current)) {
                            const idx = Number(key);
                            if (idx < ruleIndex) next[idx] = value;
                            else if (idx > ruleIndex) next[idx - 1] = value;
                          }
                          return next;
                        });
                        onChange(removeRule(rules, ruleIndex));
                      }}
                      type="button"
                      variant="secondary"
                    >
                      <Icon name="close" size={16} />
                    </Button>
                  )}
                </div>
              </header>

              {!isCollapsed && (
                <div className="cl-rule-card__body">
                  <div className="cl-rule-lane cl-rule-lane--given">
                    <div className="cl-rule-lane__head">
                      <Badge
                        className="cl-rule-lane__tag cl-rule-lane__tag--given"
                        label={intl.formatMessage(messages.wizardRuleGiven)}
                        variant="eyebrow"
                      />
                      {hooks.length > 1 && !readOnly ? (
                        <div className="cl-rule-lane__hook-select">
                          <Select
                            aria-label={intl.formatMessage(messages.ruleCanvasHookLabel)}
                            id={`${idPrefix}-rule-${ruleIndex}-hook`}
                            invalid={hookError !== undefined}
                            onValueChange={(hook) => onChange(setRuleHook(rules, ruleIndex, hook))}
                            options={hooks.map((hook) => ({
                              value: hook,
                              label: hookDescriptions?.[hook]
                                ? `${hook} — ${hookDescriptions[hook]}`
                                : hook,
                            }))}
                            value={activeHook}
                          />
                        </div>
                      ) : (
                        <Badge className="cl-rule-hook-chip" label={activeHook} variant="section" />
                      )}
                    </div>
                    <p className="cl-rule-lane__description">{hookDescription}</p>
                    {hookError !== undefined && <Alert tone="destructive">{hookError}</Alert>}
                  </div>

                  <div aria-hidden="true" className="cl-rule-flow-step">
                    ↓
                  </div>

                  <div className="cl-rule-lane cl-rule-lane--when">
                    <div className="cl-rule-lane__head">
                      <Badge
                        className="cl-rule-lane__tag"
                        label={intl.formatMessage(messages.wizardRuleWhen)}
                        variant="eyebrow"
                      />
                    </div>
                    {rule.conditions.length === 0 ? (
                      <div className="cl-rule-always">
                        <Badge
                          className="cl-rule-always__chip"
                          label={intl.formatMessage(messages.ruleCanvasAlwaysChip)}
                          variant="section"
                        />
                        <span className="cl-rule-always__note">
                          {intl.formatMessage(messages.wizardRuleConditionlessExplanation)}
                        </span>
                      </div>
                    ) : (
                      <div className="cl-rule-lane__clauses">
                        {rule.conditions.map((condition, clauseIndex) => (
                          <RuleClauseRow
                            clause={condition}
                            connectorLabel={
                              clauseIndex > 0
                                ? intl.formatMessage(messages.wizardRuleAnd)
                                : undefined
                            }
                            entries={conditionEntries}
                            errorMessage={findClauseError(
                              errors,
                              ruleIndex,
                              'condition',
                              clauseIndex,
                            )}
                            expressionPlaceholder={EXPRESSION_PLACEHOLDER}
                            formatEntryHint={formatEntryHint}
                            formatEntryLabel={formatEntryLabel}
                            formatParamLabel={formatParamLabel}
                            idPrefix={`${idPrefix}-rule-${ruleIndex}-cond-${clauseIndex}`}
                            key={`${idPrefix}-rule-${ruleIndex}-cond-${clauseIndex}`}
                            kind="condition"
                            onOptionsChange={(key, value) =>
                              onChange(
                                updateCondition(rules, ruleIndex, clauseIndex, (current) => ({
                                  ...current,
                                  options: { ...current.options, [key]: value },
                                })),
                              )
                            }
                            onRemove={() =>
                              onChange(removeCondition(rules, ruleIndex, clauseIndex))
                            }
                            onTypeChange={(type) =>
                              onChange(updateCondition(rules, ruleIndex, clauseIndex, { type }))
                            }
                            onValueChange={(key, value) =>
                              onChange(
                                updateCondition(rules, ruleIndex, clauseIndex, (current) => ({
                                  ...current,
                                  values: { ...current.values, [key]: value },
                                })),
                              )
                            }
                            optionsLabel={intl.formatMessage(messages.wizardRuleOptions)}
                            readOnly={readOnly}
                            removeLabel={intl.formatMessage(messages.ruleCanvasRemoveCondition, {
                              number: clauseIndex + 1,
                            })}
                            selectLabel={intl.formatMessage(messages.wizardRuleCondition)}
                            selectPlaceholder={intl.formatMessage(
                              messages.ruleCanvasChooseCondition,
                            )}
                          />
                        ))}
                      </div>
                    )}
                    {!readOnly && conditionEntries.length > 0 && (
                      <div className="cl-rule-lane__add">
                        <Button
                          onClick={() => onChange(addCondition(rules, ruleIndex))}
                          type="button"
                          variant="secondary"
                        >
                          {`+ ${intl.formatMessage(messages.wizardRuleAddCondition)}`}
                        </Button>
                      </div>
                    )}
                  </div>

                  <div aria-hidden="true" className="cl-rule-flow-step">
                    ↓
                  </div>

                  <div className="cl-rule-lane cl-rule-lane--then">
                    <div className="cl-rule-lane__head">
                      <Badge
                        className="cl-rule-lane__tag cl-rule-lane__tag--then"
                        label={intl.formatMessage(messages.wizardRuleThen)}
                        variant="eyebrow"
                      />
                    </div>
                    {rule.actions.length === 0 ? (
                      <div className="cl-rule-lane__empty">
                        <p className="cl-rule-lane__description">
                          {intl.formatMessage(messages.wizardRuleChooseAction)}
                        </p>
                      </div>
                    ) : (
                      <div className="cl-rule-lane__clauses">
                        {rule.actions.map((action, clauseIndex) => (
                          <RuleClauseRow
                            canMoveDown={clauseIndex < rule.actions.length - 1}
                            canMoveUp={clauseIndex > 0}
                            clause={action}
                            connectorLabel={String(clauseIndex + 1)}
                            entries={actionEntries}
                            errorMessage={findClauseError(errors, ruleIndex, 'action', clauseIndex)}
                            expressionPlaceholder={EXPRESSION_PLACEHOLDER}
                            formatEntryHint={formatEntryHint}
                            formatEntryLabel={formatEntryLabel}
                            formatParamLabel={formatParamLabel}
                            idPrefix={`${idPrefix}-rule-${ruleIndex}-act-${clauseIndex}`}
                            key={`${idPrefix}-rule-${ruleIndex}-act-${clauseIndex}`}
                            kind="action"
                            moveDownLabel={intl.formatMessage(messages.wizardRuleMoveActionDown)}
                            moveUpLabel={intl.formatMessage(messages.wizardRuleMoveActionUp)}
                            onMoveDown={() =>
                              onChange(moveAction(rules, ruleIndex, clauseIndex, 1))
                            }
                            onMoveUp={() => onChange(moveAction(rules, ruleIndex, clauseIndex, -1))}
                            onOptionsChange={(key, value) =>
                              onChange(
                                updateAction(rules, ruleIndex, clauseIndex, (current) => ({
                                  ...current,
                                  options: { ...current.options, [key]: value },
                                })),
                              )
                            }
                            onRemove={() => onChange(removeAction(rules, ruleIndex, clauseIndex))}
                            onTypeChange={(type) =>
                              onChange(updateAction(rules, ruleIndex, clauseIndex, { type }))
                            }
                            onValueChange={(key, value) =>
                              onChange(
                                updateAction(rules, ruleIndex, clauseIndex, (current) => ({
                                  ...current,
                                  values: { ...current.values, [key]: value },
                                })),
                              )
                            }
                            optionsLabel={intl.formatMessage(messages.wizardRuleOptions)}
                            readOnly={readOnly}
                            removeLabel={intl.formatMessage(messages.ruleCanvasRemoveAction, {
                              number: clauseIndex + 1,
                            })}
                            selectLabel={intl.formatMessage(messages.wizardRuleAction)}
                            selectPlaceholder={intl.formatMessage(messages.wizardRuleChooseAction)}
                          />
                        ))}
                      </div>
                    )}
                    {!readOnly && (
                      <div className="cl-rule-lane__add">
                        <Button
                          disabled={actionEntries.length === 0}
                          onClick={() => onChange(addAction(rules, ruleIndex))}
                          type="button"
                          variant="secondary"
                        >
                          {`+ ${intl.formatMessage(messages.wizardRuleAddAction)}`}
                        </Button>
                      </div>
                    )}
                    {rule.actions.length === 0 && emptyActionError !== undefined && (
                      <Alert tone="destructive">{emptyActionError}</Alert>
                    )}
                  </div>

                  <footer className="cl-rule-card__footer">
                    <span className="cl-rule-card__footer-label">
                      {intl.formatMessage(messages.ruleCanvasSentenceLabel)}
                    </span>
                    <p className="cl-rule-card__sentence">{sentence}</p>
                  </footer>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {!readOnly && allowMultipleRules && (
        <div className="cl-rule-canvas__toolbar">
          <Button
            onClick={() => onChange(addRule(rules, vocabulary))}
            type="button"
            variant="secondary"
          >
            {`+ ${intl.formatMessage(messages.ruleCanvasNewRule)}`}
          </Button>
        </div>
      )}
    </div>
  );
}

/** Presentation shell for a rule whose GIVEN execution context comes from the system. */
export function VisualRuleBuilder({
  givenLabel,
  given,
  whenLabel,
  when,
  thenLabel,
  then,
}: {
  readonly givenLabel: string;
  readonly given: ReactNode;
  readonly whenLabel: string;
  readonly when: ReactNode;
  readonly thenLabel: string;
  readonly then: ReactNode;
}): React.JSX.Element {
  return (
    <section
      aria-label={`${givenLabel}, ${whenLabel}, ${thenLabel}`}
      className="cl-visual-rule-builder"
    >
      <div className="cl-visual-rule-builder__given">
        <strong>{givenLabel}</strong>
        <span>{given}</span>
      </div>
      <div className="cl-visual-rule-builder__logic">
        <section
          aria-label={whenLabel}
          className="cl-visual-rule-builder__block cl-visual-rule-builder__block--when"
        >
          <h3>{whenLabel}</h3>
          {when}
        </section>
        <section
          aria-label={thenLabel}
          className="cl-visual-rule-builder__block cl-visual-rule-builder__block--then"
        >
          <h3>{thenLabel}</h3>
          {then}
        </section>
      </div>
    </section>
  );
}
