import { type IntlShape } from 'react-intl';
import { Card } from '../ui/atoms/card.js';
import { DecisionHint } from '../ui/atoms/decision-hint.js';
import { Label } from '../ui/atoms/label.js';
import { Stack } from '../ui/atoms/layout/stack.js';
import { RadioGroup, RadioGroupItem } from '../ui/atoms/radio.js';
import {
  selectDiscipline,
  selectProfile,
  type DisciplineOption,
  type TournamentProfileOption,
  type WizardState,
} from '../../lib/wizard.js';
import { messages } from '../../i18n/messages.en.js';
import { localizedText } from '../../../lib/localized-label.js';
import { formatEnum } from '../../lib/presentation-formatting.js';

function stageChainPreview(intl: IntlShape, profile: TournamentProfileOption): string {
  return profile.stages
    .map((stage) =>
      stage.name.trim() !== '' ? stage.name : formatEnum(intl, 'format', stage.format),
    )
    .join(' → ');
}

export function DisciplineAndTemplateStep({
  disciplines,
  formats,
  intl,
  patch,
  profiles,
  state,
}: {
  readonly disciplines: readonly DisciplineOption[];
  readonly formats: readonly string[];
  readonly intl: IntlShape;
  readonly patch: (next: Partial<WizardState>) => void;
  readonly profiles: readonly TournamentProfileOption[];
  readonly state: WizardState;
}): React.JSX.Element {
  return (
    <Stack gap="6">
      <section aria-labelledby="wizard-discipline-heading" className="cl-wizard-section">
        <h3 className="cl-wizard-section__heading" id="wizard-discipline-heading">
          {intl.formatMessage(messages.wizardStep1DisciplineHeading)}
        </h3>
        <RadioGroup
          aria-describedby="wizard-discipline-hint"
          aria-labelledby="wizard-discipline-heading"
          className="cl-wizard-choice-grid"
          onValueChange={(value) => {
            const picked = disciplines.find((one) => one.descriptorId === value);
            if (picked !== undefined) patch(selectDiscipline(state, picked));
          }}
          value={state.descriptorId ?? ''}
        >
          {disciplines.map((discipline) => {
            const selected = state.descriptorId === discipline.descriptorId;
            const cardId = `wizard-discipline-${discipline.descriptorId}`;
            const name = localizedText(discipline.name, intl.locale);
            const description =
              discipline.description === undefined
                ? undefined
                : localizedText(discipline.description, intl.locale);
            const formatSummary = discipline.supportedFormats
              .map((format) => formatEnum(intl, 'format', format))
              .join(' · ');
            return (
              <Card
                className={`cl-wizard-choice-card${selected ? ' cl-wizard-choice-card--selected' : ''}`}
                data-selected={selected ? 'true' : undefined}
                key={discipline.descriptorId}
              >
                <div className="cl-wizard-choice-card__inner">
                  <RadioGroupItem id={cardId} value={discipline.descriptorId} />
                  <Label className="cl-wizard-choice-card__label" htmlFor={cardId}>
                    <span className="cl-wizard-choice-card__head">
                      <span className="cl-wizard-choice-card__title">{name}</span>
                      <span className="cl-wizard-choice-card__meta">{discipline.version}</span>
                    </span>
                    {description !== undefined && (
                      <span className="cl-wizard-choice-card__description">{description}</span>
                    )}
                    {formatSummary !== '' && (
                      <span className="cl-wizard-choice-card__formats">{formatSummary}</span>
                    )}
                  </Label>
                </div>
              </Card>
            );
          })}
        </RadioGroup>
        <DecisionHint
          id="wizard-discipline-hint"
          text={intl.formatMessage(messages.wizardDecisionDiscipline)}
        />
      </section>

      {profiles.length > 0 && (
        <section aria-labelledby="wizard-template-heading" className="cl-wizard-section">
          <h3 className="cl-wizard-section__heading" id="wizard-template-heading">
            {intl.formatMessage(messages.wizardStep1TemplateHeading)}
          </h3>
          <p className="cl-wizard-section__hint">
            {intl.formatMessage(messages.wizardStep1TemplateHint)}
          </p>
          <RadioGroup
            aria-labelledby="wizard-template-heading"
            className="cl-wizard-choice-grid"
            onValueChange={(value) => {
              const picked = profiles.find((one) => one.profileId === value);
              patch(selectProfile(state, picked, formats[0]));
            }}
            value={state.profileId ?? ''}
          >
            {profiles.map((profile) => {
              const selected = state.profileId === profile.profileId;
              const cardId = `wizard-profile-${profile.profileId}`;
              const name = localizedText(profile.name, intl.locale);
              const description =
                profile.description === undefined
                  ? undefined
                  : localizedText(profile.description, intl.locale);
              const chain = stageChainPreview(intl, profile);
              return (
                <Card
                  className={`cl-wizard-choice-card${selected ? ' cl-wizard-choice-card--selected' : ''}`}
                  data-selected={selected ? 'true' : undefined}
                  key={profile.profileId}
                >
                  <div className="cl-wizard-choice-card__inner">
                    <RadioGroupItem id={cardId} value={profile.profileId} />
                    <Label className="cl-wizard-choice-card__label" htmlFor={cardId}>
                      <span className="cl-wizard-choice-card__head">
                        <span className="cl-wizard-choice-card__title">{name}</span>
                        <span className="cl-wizard-choice-card__meta">{profile.version}</span>
                      </span>
                      {description !== undefined && (
                        <span className="cl-wizard-choice-card__description">{description}</span>
                      )}
                      {chain !== '' && (
                        <span className="cl-wizard-choice-card__formats">{chain}</span>
                      )}
                    </Label>
                  </div>
                </Card>
              );
            })}

            <Card
              className={`cl-wizard-choice-card${state.profileId === undefined ? ' cl-wizard-choice-card--selected' : ''}`}
              data-selected={state.profileId === undefined ? 'true' : undefined}
            >
              <div className="cl-wizard-choice-card__inner">
                <RadioGroupItem id="wizard-profile-custom" value="" />
                <Label className="cl-wizard-choice-card__label" htmlFor="wizard-profile-custom">
                  <span className="cl-wizard-choice-card__head">
                    <span className="cl-wizard-choice-card__title">
                      {intl.formatMessage(messages.wizardProfileCustomTitle)}
                    </span>
                  </span>
                  <span className="cl-wizard-choice-card__description">
                    {intl.formatMessage(messages.wizardProfileCustomDescription)}
                  </span>
                </Label>
              </div>
            </Card>
          </RadioGroup>
        </section>
      )}
    </Stack>
  );
}
