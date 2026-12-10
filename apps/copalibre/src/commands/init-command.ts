import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { Command, Option } from 'clipanion';
import type { CliContext } from '../cli-context.js';
import {
  appUrlValidationError,
  createQueuedLineReader,
  promptPublicApplicationUrl,
} from '../app-url.js';
import { runCommand } from '../command-support.js';
import {
  discoverJwksUri,
  formatRequiredSecrets,
  httpsAnswer,
  httpsQuestion,
  repairInstallationAssets,
  resolveOidcOptions,
  writeInstallationAssets,
} from '../init.js';
import {
  askEmail,
  emailAnswersFromFlags,
  givenEmailAnswers,
  type EmailAnswers,
  type MailgunRegion,
} from '../configurable-settings.js';
import { LOCAL_DEFAULTS } from '../init.js';
import { writeKubernetesInstallationAssets } from '../kubernetes-init.js';
import { formatPreflightReport, runPreflight } from '../preflight.js';
import { createPrompts } from '../prompts.js';

const DEFAULT_KUBERNETES_NAMESPACE = 'default';
const DEFAULT_KUBERNETES_RELEASE = 'copalibre';

export class InitCommand extends Command<CliContext> {
  static override paths = [['init']];

  args = Option.Proxy();

  async execute(): Promise<number> {
    return runCommand('init', async () => {
      const parsed = parseArgs({
        args: [...this.args],
        options: {
          'module-dev': { type: 'boolean', default: false },
          kubernetes: { type: 'boolean', default: false },
          namespace: { type: 'string' },
          release: { type: 'string' },
          context: { type: 'string' },
          proxy: { type: 'string' },
          'non-interactive': { type: 'boolean', default: false },
          repair: { type: 'boolean', default: false },
          'skip-preflight': { type: 'boolean', default: false },
          'app-url': { type: 'string' },
          'api-url': { type: 'string' },
          disciplines: { type: 'string' },
          'email-provider': { type: 'string' },
          'email-from': { type: 'string' },
          'email-credential': { type: 'string' },
          'email-domain': { type: 'string' },
          'email-region': { type: 'string' },
          'oidc-issuer': { type: 'string' },
          'oidc-client-id': { type: 'string' },
          'oidc-jwks-uri': { type: 'string' },
          https: { type: 'boolean' },
          'no-https': { type: 'boolean' },
        },
        strict: true,
      });

      if (parsed.values.kubernetes) {
        const result = await writeKubernetesInstallationAssets(process.cwd(), {
          namespace: parsed.values.namespace ?? DEFAULT_KUBERNETES_NAMESPACE,
          release: parsed.values.release ?? DEFAULT_KUBERNETES_RELEASE,
          ...(parsed.values.context === undefined ? {} : { context: parsed.values.context }),
        });
        process.stdout.write(
          `${[
            `Wrote ${result.valuesFile}`,
            `Installation recorded: CopaLibre ${result.marker.version}, id ${result.marker.installId}`,
            `Release "${result.marker.release}" in namespace "${result.marker.namespace}"` +
              (result.marker.context ? `, context "${result.marker.context}"` : ''),
          ].join('\n')}\n`,
        );
        return 0;
      }

      let appUrl = parsed.values['app-url'];
      if (appUrl !== undefined) {
        const problem = appUrlValidationError(appUrl, '--app-url');
        if (problem) throw new Error(problem);
        appUrl = appUrl.trim();
      }

      if (!parsed.values['skip-preflight']) {
        const preflight = await runPreflight();
        if (!preflight.ok) {
          process.stderr.write(formatPreflightReport(preflight) + '\n');
        }
      }

      let apiUrl = parsed.values['api-url'];
      let starterDisciplines: string[] | undefined = parsed.values.disciplines
        ? parsed.values.disciplines
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;
      let proxyChoice = parsed.values.proxy;
      const emailFlags = {
        emailProvider: parsed.values['email-provider'],
        emailCredential: parsed.values['email-credential'],
        emailFrom: parsed.values['email-from'],
        emailDomain: parsed.values['email-domain'],
        emailRegion: parsed.values['email-region'],
      };
      // Checked before any question, so a wrong flag fails before the operator answers anything.
      const givenEmail = givenEmailAnswers(emailFlags);
      let oidcIssuer = parsed.values['oidc-issuer'];
      let oidcClientId = parsed.values['oidc-client-id'];
      let oidcJwksUri = parsed.values['oidc-jwks-uri'];
      if (parsed.values.https && parsed.values['no-https']) {
        throw new Error('--https and --no-https cannot be combined');
      }
      let https: boolean | undefined = parsed.values.https
        ? true
        : parsed.values['no-https']
          ? false
          : undefined;

      const isInteractive = process.stdin.isTTY && !parsed.values['non-interactive'];
      let email: EmailAnswers | undefined = isInteractive
        ? undefined
        : emailAnswersFromFlags(emailFlags, {}, { requireAll: false });
      const hasExistingInstallation = [
        'docker-compose.yml',
        '.env',
        'jwt-private.pem',
        'jwks.json',
        '.copalibre/installation.json',
      ].some((path) => existsSync(`${process.cwd()}/${path}`));
      if (parsed.values.repair || hasExistingInstallation) {
        if (!parsed.values.repair && !isInteractive) {
          throw new Error(
            'An existing CopaLibre installation was detected. Re-run with --repair to back up and inspect it safely.',
          );
        }
        if (isInteractive && !parsed.values.repair) {
          const rl = createQueuedLineReader();
          let confirmed: string;
          try {
            confirmed = await rl.question(
              'An existing CopaLibre installation was detected. Back up, inspect and repair it? [y/N] ',
            );
          } finally {
            rl.close();
          }
          if (!/^y(es)?$/i.test(confirmed.trim())) {
            process.stdout.write('Repair cancelled; no files were changed.\n');
            return 0;
          }
        }
        const result = await repairInstallationAssets(process.cwd());
        process.stdout.write(
          [
            `Backups: ${result.backups.length ? result.backups.join(', ') : 'none (source files were absent)'}`,
            `Created or reconciled: ${result.createdAssets.length ? result.createdAssets.join(', ') : 'nothing'}`,
            result.preservedCompose ? 'Preserved docker-compose.yml without changes.' : '',
            ...(result.missingServices.length
              ? [
                  `WARNING: shipped Compose template includes services missing from this installation: ${result.missingServices.join(', ')}. Review and add the snippets below if required.`,
                  ...result.serviceSnippets.map((snippet) => `\n${snippet}`),
                ]
              : ['Compose service definitions match the shipped template.']),
          ]
            .filter(Boolean)
            .join('\n') + '\n',
        );
        return 0;
      }

      if (isInteractive) {
        const rl = createQueuedLineReader();
        try {
          if (!appUrl) {
            appUrl = await promptPublicApplicationUrl(
              (prompt) => rl.question(prompt),
              (text) => void process.stdout.write(text),
              LOCAL_DEFAULTS.COPALIBRE_APP_URL,
            );
          }
          if (!apiUrl) {
            const enteredApiUrl = await rl.question(`Public API URL [${appUrl}]: `);
            apiUrl = enteredApiUrl.trim() || appUrl;
          }
          if (https === undefined) {
            // The session cookies carry `Secure` only when browsers reach the
            // installation over HTTPS; the URL's own scheme is the default.
            https = httpsAnswer(await rl.question(httpsQuestion(appUrl)), appUrl);
          }
          if (!oidcIssuer) {
            const wantsOidc = await rl.question(
              'Sign in through an external OIDC identity provider? [y/N] ',
            );
            if (/^y(es)?$/i.test(wantsOidc.trim())) {
              oidcIssuer = (await rl.question('OIDC issuer URL (its exact "iss"): ')).trim();
            }
          }
          if (oidcIssuer && !oidcClientId) {
            oidcClientId = (await rl.question('OIDC client ID for CopaLibre: ')).trim();
          }
          if (oidcIssuer && !oidcJwksUri) {
            const discovered = await discoverJwksUri(oidcIssuer);
            const enteredJwks = await rl.question(
              discovered ? `OIDC JWKS URI [${discovered}]: ` : 'OIDC JWKS URI: ',
            );
            oidcJwksUri = enteredJwks.trim() || discovered;
          }
          if (!starterDisciplines) {
            const enteredDisciplines = await rl.question(
              'Starter sport disciplines to provision [football, tennis]: ',
            );
            starterDisciplines = enteredDisciplines.trim()
              ? enteredDisciplines
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
              : ['football', 'tennis'];
          }
          if (!proxyChoice) {
            const enteredProxy = await rl.question(
              'Export reverse proxy template? (nginx / none) [none]: ',
            );
            const val = enteredProxy.trim().toLowerCase();
            if (val === 'nginx') {
              proxyChoice = 'nginx';
            }
          }
        } finally {
          rl.close();
        }
        {
          // The same questions doctor asks, with the local trial defaults one Enter away; what the
          // flags already said is not asked.
          const prompts = createPrompts();
          try {
            email = await askEmail(
              prompts,
              {
                COPALIBRE_EMAIL_PROVIDER: LOCAL_DEFAULTS.COPALIBRE_EMAIL_PROVIDER,
                COPALIBRE_SMTP_URL: LOCAL_DEFAULTS.COPALIBRE_SMTP_URL,
                COPALIBRE_EMAIL_FROM: LOCAL_DEFAULTS.COPALIBRE_EMAIL_FROM,
              },
              { localSenderDefault: true, given: givenEmail },
            );
          } finally {
            prompts.close();
          }
        }
      }

      if (oidcIssuer && !oidcJwksUri) oidcJwksUri = await discoverJwksUri(oidcIssuer);
      const oidc = resolveOidcOptions(oidcIssuer, oidcClientId, oidcJwksUri);

      const result = await writeInstallationAssets(process.cwd(), {
        moduleDev: parsed.values['module-dev'],
        proxy: proxyChoice,
        appUrl,
        apiUrl,
        starterDisciplines,
        ...(email ? emailOptions(email) : {}),
        ...(oidc ? { oidc } : {}),
        ...(https === undefined ? {} : { https }),
      });

      const lines = [
        `Wrote ${result.composeFile}`,
        ...(result.moduleDevFile ? [`Wrote ${result.moduleDevFile}`] : []),
        `Wrote ${result.envFile}`,
        `Session cookies: COPALIBRE_SESSION_COOKIE_SECURE=${result.sessionCookieSecure}`,
        ...(result.proxyConfigFile ? [`Wrote ${result.proxyConfigFile}`] : []),
        `Scaffolded local ./modules directory (disciplines and profiles)`,
        `Installation recorded: CopaLibre ${result.marker.version}, id ${result.marker.installId}`,
        '',
        `Required secrets:\n${formatRequiredSecrets()}`,
      ];
      process.stdout.write(`${lines.join('\n')}\n`);

      if (result.proxyConfigFile) {
        const proxyConfigContent = await readFile(result.proxyConfigFile, 'utf8');
        process.stdout.write(
          `\n--- Suggested Reverse Proxy Configuration (${result.proxyConfigFile}) ---\n${proxyConfigContent}\n` +
            `Ensure your proxy sets proxy_buffering off for /events/ and client_max_body_size >= 50M.\n`,
        );
      } else {
        process.stdout.write(
          `\nTip: If using an external reverse proxy (e.g. Nginx), export a turnkey configuration with:\n` +
            `  copalibre init --proxy nginx\n` +
            `Ensure /events/ disables buffering (proxy_buffering off) and client_max_body_size allows backup/media uploads (>= 50M).\n`,
        );
      }

      return 0;
    });
  }
}

function emailOptions(email: EmailAnswers): {
  emailProvider: EmailAnswers['provider'];
  emailFrom: string;
  emailCredential: string;
  emailDomain?: string;
  emailRegion?: MailgunRegion;
} {
  return {
    emailProvider: email.provider,
    emailFrom: email.from,
    emailCredential: email.credential,
    ...(email.mailgunDomain === undefined ? {} : { emailDomain: email.mailgunDomain }),
    ...(email.mailgunRegion === undefined ? {} : { emailRegion: email.mailgunRegion }),
  };
}
