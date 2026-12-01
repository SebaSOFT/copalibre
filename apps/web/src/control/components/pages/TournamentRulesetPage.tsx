import type { ConfigFieldPolicies } from '@copalibre/domain';
import { useMemo, useState } from 'react';
import { useIntl } from 'react-intl';
import { messages } from '../../i18n/messages.en.js';
import {
  createControlApiClient,
  type ControlApiClient,
  type HookScriptAttachment,
  type HookScriptVocabulary,
  type RulesetOverridesResponse,
  type TournamentSettingsResponse,
} from '../../lib/api-client.js';
import { TournamentRulesetTemplate } from '../screens/TournamentRulesetTemplate.js';
import { ReadState } from '../ui/layouts/read-state.js';
import { replaceResilientReadCache, useResilientRead } from './use-resilient-read.js';

export function TournamentRulesetPage({
  organizationAlias,
  tournamentAlias,
  client,
}: {
  readonly organizationAlias: string;
  readonly tournamentAlias: string;
  readonly client?: ControlApiClient;
}): React.JSX.Element {
  const intl = useIntl();
  const api = useMemo(
    () =>
      client ??
      createControlApiClient({
        fetch: globalThis.fetch.bind(globalThis),
      }),
    [client],
  );
  const requestKey = `control-tournament-ruleset:${organizationAlias}:${tournamentAlias}`;
  const read = useResilientRead(
    requestKey,
    async () => {
      if (!api.fetchRulesetOverrides) throw new Error('Tournament ruleset is unavailable');
      const ruleset = await api.fetchRulesetOverrides(organizationAlias, tournamentAlias);
      if (!ruleset) throw new Error('Tournament ruleset is unavailable');
      // Settings and custom-script authoring enrich the screen without gating the ruleset read.
      const [settings, customScriptsRes, customScriptVocabulary] = await Promise.all([
        (
          api.fetchTournamentSettings?.(organizationAlias, tournamentAlias) ??
          Promise.resolve(undefined)
        ).catch(() => undefined),
        (
          api.fetchCustomScripts?.(organizationAlias, tournamentAlias) ?? Promise.resolve(undefined)
        ).catch(() => undefined),
        (api.fetchCustomScriptVocabulary?.(organizationAlias) ?? Promise.resolve(undefined)).catch(
          () => undefined,
        ),
      ]);
      return {
        ruleset,
        settings,
        customScripts: Array.isArray(customScriptsRes?.customScripts)
          ? customScriptsRes.customScripts
          : undefined,
        customScriptVocabulary: Array.isArray(customScriptVocabulary?.entries)
          ? customScriptVocabulary
          : undefined,
      };
    },
    {
      thing: intl.formatMessage(messages.settingsTitle),
      onSuccess: () => {
        setRulesetOverride(undefined);
        setCustomScriptsOverride(undefined);
      },
    },
  );
  const [rulesetOverride, setRulesetOverride] = useState<
    { readonly requestKey: string; readonly ruleset: RulesetOverridesResponse } | undefined
  >(undefined);
  const [customScriptsOverride, setCustomScriptsOverride] = useState<
    { readonly requestKey: string; readonly scripts: readonly HookScriptAttachment[] } | undefined
  >(undefined);
  const ruleset =
    rulesetOverride?.requestKey === requestKey ? rulesetOverride.ruleset : read.data?.ruleset;
  const settings = read.data?.settings;
  const customScripts =
    customScriptsOverride?.requestKey === requestKey
      ? customScriptsOverride.scripts
      : read.data?.customScripts;
  const customScriptVocabulary: HookScriptVocabulary | undefined =
    read.data?.customScriptVocabulary;

  if (ruleset === undefined)
    return <ReadState {...read} title={intl.formatMessage(messages.settingsTitle)} />;
  const cachedState = (
    nextRuleset: RulesetOverridesResponse,
    nextSettings: TournamentSettingsResponse | undefined,
    nextScripts: readonly HookScriptAttachment[] | undefined,
    nextVocab: HookScriptVocabulary | undefined,
  ) => ({
    ruleset: nextRuleset,
    settings: nextSettings,
    customScripts: nextScripts,
    customScriptVocabulary: nextVocab,
  });
  const updateCustomScripts = api.updateCustomScripts;
  return (
    <ReadState {...read} title={intl.formatMessage(messages.settingsTitle)}>
      <TournamentRulesetTemplate
        key={JSON.stringify([requestKey, read.data?.ruleset])}
        customScriptVocabulary={customScriptVocabulary}
        customScripts={customScripts}
        disciplineDefaults={ruleset.disciplineDefaults}
        fieldPolicies={ruleset.fieldPolicies as ConfigFieldPolicies}
        onPreview={(request) =>
          api
            .previewRulesetOverrides?.(organizationAlias, tournamentAlias, request)
            .then((result) => result?.fields ?? []) ?? Promise.resolve([])
        }
        onSave={(request) =>
          api
            .updateRulesetOverrides?.(organizationAlias, tournamentAlias, request)
            .then((updated) => {
              if (updated) {
                setRulesetOverride({ requestKey, ruleset: updated });
                replaceResilientReadCache(
                  requestKey,
                  cachedState(updated, settings, customScripts, customScriptVocabulary),
                );
              }
            }) ?? Promise.resolve()
        }
        onSaveCustomScripts={
          updateCustomScripts
            ? (scripts) =>
                updateCustomScripts(organizationAlias, tournamentAlias, {
                  customScripts: scripts,
                }).then((updated) => {
                  setCustomScriptsOverride({ requestKey, scripts: updated.customScripts });
                  replaceResilientReadCache(
                    requestKey,
                    cachedState(ruleset, settings, updated.customScripts, customScriptVocabulary),
                  );
                })
            : undefined
        }
        organizationAlias={organizationAlias}
        overrides={ruleset.overrides}
        settings={settings}
        tournamentAlias={tournamentAlias}
      />
    </ReadState>
  );
}
