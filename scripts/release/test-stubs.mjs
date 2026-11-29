import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Test-only stand-ins for the gh and skopeo executables. Each stub is a Node script that
 * appends its argv to a log and answers from a JSON state file, so a test controls what the
 * "network" holds and reads back every call in order. Not used by the release itself.
 *
 * State (state.json, all optional):
 *   releases: { [tag]: { isDraft, target, assets: string[] } }
 *   tags:     { [tag]: commit SHA }          what `gh api .../commits/<tag>` resolves to, and
 *                                            the names `gh api .../tags` lists
 *   raw:      { [ref]: string }              what `skopeo inspect --raw docker://<ref>` prints
 *   pushRaw:  { [ref]: string }              what `skopeo copy` leaves at <ref>
 * Attached assets are kept as files under <state dir>/attached/<name>.
 */

const COMMON = `
const fs = require('node:fs');
const path = require('node:path');
const STATE_DIR = process.env.STUB_STATE;
const STATE_FILE = path.join(STATE_DIR, 'state.json');
const ATTACHED = path.join(STATE_DIR, 'attached');
const args = process.argv.slice(2);
fs.appendFileSync(process.env.STUB_LOG, [path.basename(process.argv[1]), ...args].join(' ') + '\\n');
const load = () => JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
const save = (state) => fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
const fail = (message) => {
  process.stderr.write(message + '\\n');
  process.exit(1);
};
const valueOf = (flag) => {
  const at = args.indexOf(flag);
  return at === -1 ? undefined : args[at + 1];
};
`;

const GH = `
const state = load();
const [group, verb] = args;
if (group === 'release' && verb === 'view') {
  const rel = state.releases[args[2]];
  if (!rel) fail('release not found');
  const expr = valueOf('--jq');
  if (expr === '.assets[].name') rel.assets.forEach((name) => console.log(name));
  else if (expr === '.isDraft') console.log(String(rel.isDraft));
  else if (expr === '.targetCommitish') console.log(rel.target);
  else console.log(JSON.stringify(rel));
} else if (group === 'release' && verb === 'create') {
  const tag = args[2];
  if (state.releases[tag]) fail('a release for ' + tag + ' already exists');
  state.releases[tag] = { isDraft: true, target: valueOf('--target'), assets: [] };
  save(state);
} else if (group === 'release' && verb === 'delete') {
  delete state.releases[args[2]];
  save(state);
} else if (group === 'release' && verb === 'edit') {
  const tag = args[2];
  const rel = state.releases[tag];
  if (!rel) fail('release not found');
  rel.isDraft = false;
  state.tags[tag] ??= rel.target;
  save(state);
} else if (group === 'release' && verb === 'download') {
  const tag = args[2];
  const name = valueOf('--pattern');
  const rel = state.releases[tag];
  if (!rel || !rel.assets.includes(name)) fail('no asset ' + name);
  fs.copyFileSync(path.join(ATTACHED, name), path.join(valueOf('--dir'), name));
} else if (group === 'release' && verb === 'upload') {
  const tag = args[2];
  const rel = state.releases[tag];
  if (!rel) fail('release not found');
  fs.mkdirSync(ATTACHED, { recursive: true });
  for (const file of args.slice(3).filter((arg) => !arg.startsWith('--'))) {
    const name = path.basename(file);
    fs.copyFileSync(file, path.join(ATTACHED, name));
    if (!rel.assets.includes(name)) rel.assets.push(name);
  }
  save(state);
} else if (group === 'api' && /\\/tags$/.test(verb)) {
  for (const name of Object.keys(state.tags ?? {})) console.log(name);
} else if (group === 'api' && /\\/git\\/matching-refs\\/tags\\//.test(verb)) {
  // Real gh applies --jq; the stub prints what publish.sh's filter yields: "<type> <sha>" for the
  // exact tag, nothing when it does not exist (the API answers 200 with []).
  const tag = verb.split('/matching-refs/tags/')[1];
  if (state.tags?.[tag]) console.log('commit ' + state.tags[tag]);
} else if (group === 'api' && /\\/commits\\/v/.test(verb)) {
  // Like real gh: a missing ref answers HTTP 422, the error body goes to stdout and gh exits 1.
  const tag = verb.split('/commits/')[1];
  if (!state.tags[tag]) {
    process.stdout.write('{"message":"No commit found for SHA: ' + tag + '","status":"422"}');
    fail('gh: No commit found for SHA: ' + tag + ' (HTTP 422)');
  }
  console.log(state.tags[tag]);
} else {
  fail('stub: unexpected gh ' + args.join(' '));
}
`;

const SKOPEO = `
const state = load();
if (args[0] === 'copy') {
  const ref = args[args.length - 1].replace(/^docker:\\/\\//, '');
  if (state.pushRaw?.[ref] !== undefined) {
    state.raw = { ...state.raw, [ref]: state.pushRaw[ref] };
    save(state);
  }
} else if (args[0] === 'inspect' && args[1] === '--raw') {
  const ref = args[2].replace(/^docker:\\/\\//, '');
  if (state.raw?.[ref] === undefined) fail('manifest unknown');
  process.stdout.write(state.raw[ref]);
} else {
  fail('stub: unexpected skopeo ' + args.join(' '));
}
`;

/**
 * Writes the stub executables into a bin directory, plus an empty state file.
 *
 * @param {string} dir a directory the test owns
 * @returns {{
 *   bin: string, log: string, state: string,
 *   env: (extra?: Record<string, string>) => NodeJS.ProcessEnv,
 *   calls: () => string[],
 *   readState: () => Record<string, any>,
 *   writeState: (state: Record<string, any>) => void,
 * }}
 */
export function installStubs(dir) {
  const bin = join(dir, 'bin');
  const stateDir = join(dir, 'stub-state');
  const log = join(dir, 'stub.log');
  const stateFile = join(stateDir, 'state.json');
  mkdirSync(bin, { recursive: true });
  mkdirSync(stateDir, { recursive: true });
  for (const [name, body] of Object.entries({ gh: GH, skopeo: SKOPEO })) {
    const file = join(bin, name);
    writeFileSync(file, `#!${process.execPath}\n${COMMON}${body}`);
    chmodSync(file, 0o755);
  }
  writeFileSync(stateFile, JSON.stringify({ releases: {}, tags: {}, raw: {}, pushRaw: {} }));
  return {
    bin,
    log,
    state: stateFile,
    env(extra = {}) {
      return {
        ...process.env,
        PATH: `${bin}:${process.env.PATH}`,
        STUB_LOG: log,
        STUB_STATE: stateDir,
        ...extra,
      };
    },
    calls() {
      return existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter(Boolean) : [];
    },
    readState() {
      return JSON.parse(readFileSync(stateFile, 'utf8'));
    },
    writeState(state) {
      writeFileSync(stateFile, JSON.stringify(state, null, 2));
    },
  };
}
