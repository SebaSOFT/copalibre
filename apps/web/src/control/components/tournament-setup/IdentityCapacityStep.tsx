import { useState } from 'react';
import { type IntlShape } from 'react-intl';
import { Button } from '../ui/atoms/button.js';
import { DecisionHint } from '../ui/atoms/decision-hint.js';
import { Input } from '../ui/atoms/input.js';
import { Label } from '../ui/atoms/label.js';
import { Inline } from '../ui/atoms/layout/inline.js';
import { Stack } from '../ui/atoms/layout/stack.js';
import { RadioGroup, RadioGroupItem } from '../ui/atoms/radio.js';
import { Field } from '../ui/molecules/field.js';
import { WizardEmblemPane, type WizardEmblem } from '../WizardEmblemPane.js';
import { aliasFromTournamentName, type WizardState } from '../../lib/wizard.js';
import { messages } from '../../i18n/messages.en.js';

export function IdentityCapacityStep({
  decisionHintText,
  emblem,
  intl,
  onEmblemChange,
  patch,
  state,
}: {
  readonly decisionHintText: (
    dotPath: string,
    catalogue: (typeof messages)['wizardDecisionFormat'],
  ) => string;
  readonly emblem: WizardEmblem | undefined;
  readonly intl: IntlShape;
  readonly onEmblemChange: (emblem: WizardEmblem | undefined) => void;
  readonly patch: (next: Partial<WizardState>) => void;
  readonly state: WizardState;
}): React.JSX.Element {
  const [aliasOpen, setAliasOpen] = useState(
    () => state.aliasTouched && (state.alias ?? '') !== '',
  );
  const aliasPreview = state.alias && state.alias.trim() !== '' ? state.alias : '—';

  return (
    <div className="cl-wizard-step-split">
      <WizardEmblemPane emblem={emblem} onChange={onEmblemChange} />
      <Stack gap="4">
        <Field id="wizard-name" label={intl.formatMessage(messages.wizardFieldName)} required>
          <Input
            id="wizard-name"
            onChange={(event) => {
              const name = event.target.value;
              patch({
                name,
                ...(state.aliasTouched ? {} : { alias: aliasFromTournamentName(name) }),
              });
            }}
            value={state.name ?? ''}
          />
        </Field>

        <div className="cl-wizard-url-preview">
          <p className="cl-wizard-url-preview__text" data-testid="wizard-url-preview">
            {intl.formatMessage(messages.wizardPublicUrlPreview, { alias: aliasPreview })}
          </p>
          <Button
            aria-controls="wizard-alias-disclosure"
            aria-expanded={aliasOpen}
            onClick={() => setAliasOpen((open) => !open)}
            type="button"
            variant="secondary"
          >
            {intl.formatMessage(aliasOpen ? messages.wizardHideUrl : messages.wizardEditUrl)}
          </Button>
        </div>

        {aliasOpen && (
          <div id="wizard-alias-disclosure">
            <Field id="wizard-alias" label={intl.formatMessage(messages.wizardFieldAlias)}>
              <Input
                id="wizard-alias"
                onChange={(event) => patch({ alias: event.target.value, aliasTouched: true })}
                value={state.alias ?? ''}
              />
            </Field>
          </div>
        )}

        <div className="cl-platform-form-grid">
          <Field id="wizard-capacity" label={intl.formatMessage(messages.wizardFieldCapacity)}>
            <Input
              aria-describedby="wizard-capacity-hint"
              id="wizard-capacity"
              min={2}
              onChange={(event) =>
                patch({
                  capacity: event.target.value === '' ? undefined : Number(event.target.value),
                })
              }
              type="number"
              value={state.capacity ?? ''}
            />
            <DecisionHint
              id="wizard-capacity-hint"
              text={decisionHintText('registration.capacity', messages.wizardDecisionCapacity)}
            />
          </Field>

          <Field id="wizard-region" label={intl.formatMessage(messages.wizardFieldRegion)}>
            <Input
              aria-describedby="wizard-region-hint"
              id="wizard-region"
              onChange={(event) => patch({ region: event.target.value })}
              value={state.region ?? ''}
            />
            <DecisionHint
              id="wizard-region-hint"
              text={decisionHintText('registration.region', messages.wizardDecisionRegion)}
            />
          </Field>
        </div>

        <section aria-labelledby="wizard-includes-minors-label" className="cl-wizard-section">
          <h3 className="cl-wizard-section__heading" id="wizard-includes-minors-label">
            {intl.formatMessage(messages.wizardIncludesMinorsQuestion)}
          </h3>
          <p className="cl-wizard-section__hint" id="wizard-includes-minors-help">
            {intl.formatMessage(messages.wizardIncludesMinorsHelp)}
          </p>
          <RadioGroup
            aria-describedby="wizard-includes-minors-help"
            aria-labelledby="wizard-includes-minors-label"
            aria-required="true"
            onValueChange={(value) => patch({ includesMinors: value === 'yes' })}
            value={state.includesMinors === undefined ? '' : state.includesMinors ? 'yes' : 'no'}
          >
            <Inline align="center" gap="2">
              <RadioGroupItem id="wizard-includes-minors-yes" value="yes" />
              <Label htmlFor="wizard-includes-minors-yes">
                {intl.formatMessage(messages.wizardIncludesMinorsYes)}
              </Label>
            </Inline>
            <Inline align="center" gap="2">
              <RadioGroupItem id="wizard-includes-minors-no" value="no" />
              <Label htmlFor="wizard-includes-minors-no">
                {intl.formatMessage(messages.wizardIncludesMinorsNo)}
              </Label>
            </Inline>
          </RadioGroup>
        </section>
      </Stack>
    </div>
  );
}
