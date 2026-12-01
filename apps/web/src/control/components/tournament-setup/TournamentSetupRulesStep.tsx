import { FormattedMessage, type IntlShape } from 'react-intl';
import { Checkbox } from '../ui/atoms/checkbox.js';
import { Inline } from '../ui/atoms/layout/inline.js';
import { Stack } from '../ui/atoms/layout/stack.js';
import { Label } from '../ui/atoms/label.js';
import { RuleCanvasEditor, ruleValidationLabels } from '../ui/organisms/visual-rule-builder.js';
import { addRule, validateRules } from '../../lib/rule-canvas.js';
import type { HookScriptVocabulary } from '../../lib/api-client.js';
import type { WizardState } from '../../lib/wizard.js';
import { messages } from '../../i18n/messages.en.js';

export function RulesStep({
  intl,
  patch,
  showValidation = false,
  state,
  vocabulary,
}: {
  readonly intl: IntlShape;
  readonly patch: (next: Partial<WizardState>) => void;
  readonly showValidation?: boolean;
  readonly state: WizardState;
  readonly vocabulary: HookScriptVocabulary;
}): React.JSX.Element {
  const allErrors = state.customRuleEnabled
    ? validateRules(state.customRules, vocabulary, ruleValidationLabels(intl))
    : [];
  const visibleErrors = showValidation
    ? allErrors
    : allErrors.filter((entry) => {
        const rule = state.customRules[entry.ruleIndex];
        if (entry.lane === 'action' && rule?.actions.length === 0) return false;
        return entry.lane !== 'hook'
          ? (entry.lane === 'condition'
              ? rule?.conditions[entry.clauseIndex]?.type
              : rule?.actions[entry.clauseIndex]?.type) !== ''
          : true;
      });

  return (
    <Stack gap="4">
      <Inline align="center" gap="2">
        <Checkbox
          aria-label={intl.formatMessage(messages.wizardEnableCustomRule)}
          checked={state.customRuleEnabled}
          id="wizard-enable-custom-rule"
          onCheckedChange={(checked) =>
            patch({
              customRuleEnabled: checked,
              ...(checked && state.customRules.length === 0
                ? { customRules: addRule([], vocabulary) }
                : {}),
            })
          }
        />
        <Label htmlFor="wizard-enable-custom-rule">
          <FormattedMessage {...messages.wizardEnableCustomRule} />
        </Label>
      </Inline>
      {state.customRuleEnabled && (
        <RuleCanvasEditor
          errors={visibleErrors}
          idPrefix="wizard-rule-canvas"
          onChange={(customRules) => patch({ customRules })}
          rules={state.customRules}
          vocabulary={vocabulary}
        />
      )}
    </Stack>
  );
}
