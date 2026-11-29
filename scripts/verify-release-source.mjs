import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Refuses to publish release assets unless the checked-out commit is the one the release tag
 * names, and the event may publish at all.
 *
 * Two modes, one per publishing path:
 *
 * - `new-release` (release.yml's publish job): a push or a manual run on `main` publishes a
 *   version. The tag is absent (the first publication creates it) or already names the checked-out
 *   commit (a re-run after the tag was created). The checked-out commit must be GITHUB_SHA.
 * - `repair` (copalibre-cli-release.yml): a manual dispatch attaches missing assets to an existing
 *   release. The tag must exist and name the checked-out commit, so a same-version commit cannot
 *   attach bytes to a release it never was.
 *
 * `workflow_run` is refused in both modes: a successful upstream run alone never authorizes
 * publication. Every other event is refused too.
 */

export const MODES = Object.freeze(['new-release', 'repair']);

/**
 * @param {{
 *   mode: string,
 *   version: string,
 *   headSha: string,
 *   tagSha: string | undefined,
 *   event: string,
 *   ref: string,
 *   githubSha: string,
 * }} input
 * @returns {string[]} reasons publication is refused; empty when it may proceed
 */
export function releaseSourceProblems(input) {
  const problems = [];
  const tag = `v${input.version}`;
  if (!MODES.includes(input.mode)) {
    problems.push(`mode "${input.mode}" is not one of ${MODES.join(', ')}`);
  }
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(input.version)) {
    problems.push(`version "${input.version}" is not a release version`);
  }
  if (!/^[0-9a-f]{40}$/.test(input.headSha)) {
    problems.push('the checked-out commit is not a full SHA');
  }
  if (input.tagSha !== undefined && input.tagSha !== input.headSha) {
    problems.push(
      `tag ${tag} names ${input.tagSha}, but the checked-out commit is ${input.headSha}`,
    );
  }

  if (input.mode === 'new-release') {
    const publishes =
      (input.event === 'push' || input.event === 'workflow_dispatch') &&
      input.ref === 'refs/heads/main';
    if (!publishes) {
      problems.push(`event "${input.event}" on ${input.ref} may not publish a new release`);
    }
    if (input.githubSha !== input.headSha) {
      problems.push(
        `the checked-out commit is ${input.headSha}, but the run is for ${input.githubSha}`,
      );
    }
  } else if (input.mode === 'repair') {
    if (input.event !== 'workflow_dispatch') {
      problems.push(`event "${input.event}" may not repair an existing release`);
    }
    if (input.tagSha === undefined) {
      problems.push(`tag ${tag} does not exist; a repair needs the published release`);
    }
  }
  return problems;
}

/**
 * @param {string[]} args git arguments
 * @param {string} repoDir the checkout to ask (the release's own, not this script's location)
 * @returns {string | undefined} trimmed stdout, or undefined when git fails
 */
function git(args, repoDir) {
  try {
    return execFileSync('git', args, {
      cwd: repoDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return undefined;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const argValue = (flag) => {
    const at = process.argv.indexOf(flag);
    return at === -1 ? undefined : process.argv[at + 1];
  };
  const mode = argValue('--mode') ?? '';
  // The checkout whose HEAD, package.json and tags are verified. Defaults to the working directory.
  const repoDir = argValue('--repo-dir') ?? process.cwd();
  if (!MODES.includes(mode)) {
    process.stderr.write(
      `usage: verify-release-source.mjs --mode ${MODES.join('|')} [--repo-dir <checkout>]\n`,
    );
    process.exit(2);
  }
  const version = JSON.parse(
    readFileSync(join(repoDir, 'apps/copalibre/package.json'), 'utf8'),
  ).version;
  const problems = releaseSourceProblems({
    mode,
    version,
    headSha: git(['rev-parse', 'HEAD'], repoDir) ?? '',
    tagSha: git(['rev-parse', '--verify', '--quiet', `refs/tags/v${version}^{commit}`], repoDir),
    event: process.env.GITHUB_EVENT_NAME ?? '',
    ref: process.env.GITHUB_REF ?? '',
    githubSha: process.env.GITHUB_SHA ?? '',
  });
  if (problems.length > 0) {
    for (const problem of problems) process.stderr.write(`Refusing to publish: ${problem}\n`);
    process.exit(1);
  }
  process.stdout.write(
    `Release source verified (${mode}): v${version} is the checked-out commit.\n`,
  );
}
