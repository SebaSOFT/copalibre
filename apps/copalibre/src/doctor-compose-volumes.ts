import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { parse } from 'yaml';
import { objectStorageConfigFromEnv } from '@copalibre/object-storage';
import type { DoctorCheck } from './doctor.js';

export const DEFAULT_COMPOSE_DATA_DIR = '/var/lib/copalibre';
export const DOCTOR_COMPOSE_VOLUME_CHECK = 'compose:doctor-volume';

interface ComposeDocument {
  readonly services?: Record<string, { readonly volumes?: unknown[] } | undefined>;
}

function normalizeMountTarget(value: string): string {
  const trimmed = value.trim().replace(/\/+$/, '');
  return trimmed.length > 0 ? trimmed : '/';
}

function extractShortVolumeTarget(entry: string): string | undefined {
  const trimmed = entry.trim();
  if (trimmed.length === 0) return undefined;
  const parts = trimmed.split(':');
  return parts.length === 1 ? parts[0] : parts[1];
}

function extractVolumeTarget(entry: unknown): string | undefined {
  if (typeof entry === 'string') {
    return extractShortVolumeTarget(entry);
  }
  if (entry !== null && typeof entry === 'object' && 'target' in entry) {
    const { target } = entry as { target?: unknown };
    return typeof target === 'string' && target.trim().length > 0 ? target : undefined;
  }
  return undefined;
}

/**
 * Inspects a Compose YAML file and returns `true` when `services.doctor` is defined
 * without a volume mount targeting `dataDir`. Returns `false` when `services.doctor`
 * is absent or when the file cannot be parsed so synthetic test fixtures or unrelated
 * overrides do not trigger false positives.
 */
export function doctorLacksDataVolume(
  composeContent: string,
  dataDir: string = DEFAULT_COMPOSE_DATA_DIR,
): boolean {
  let document: ComposeDocument | null;
  try {
    document = parse(composeContent) as ComposeDocument | null;
  } catch {
    return false;
  }
  const doctor = document?.services?.doctor;
  if (!doctor || typeof doctor !== 'object') return false;
  const targetDir = normalizeMountTarget(dataDir);
  const volumes = Array.isArray(doctor.volumes) ? doctor.volumes : [];
  return !volumes.some((entry) => {
    const target = extractVolumeTarget(entry);
    return target !== undefined && normalizeMountTarget(target) === targetDir;
  });
}

/** Resolves the container data directory from `COPALIBRE_DATA_DIR`, defaulting to `/var/lib/copalibre`. */
export function resolveDoctorComposeDataDir(environment: NodeJS.ProcessEnv): string {
  const configured = environment.COPALIBRE_DATA_DIR?.trim();
  return configured ? configured : DEFAULT_COMPOSE_DATA_DIR;
}

/** Formats the actionable warning emitted when `services.doctor` omits the `COPALIBRE_DATA_DIR` volume mount. */
export function formatDoctorComposeVolumeWarning(dataDir: string): string {
  return (
    `services.doctor in docker-compose.yml does not mount ${dataDir}; ` +
    'under filesystem storage, doctor inspects an ephemeral container directory instead of copalibre-data. ' +
    `Mount copalibre-data:${dataDir} under services.doctor.volumes or run "copalibre upgrade" to update docker-compose.yml.`
  );
}

async function mergeInstallationEnv(
  cwd: string,
  environment: NodeJS.ProcessEnv,
): Promise<NodeJS.ProcessEnv> {
  try {
    const rawEnv = await readFile(join(cwd, '.env'), 'utf8');
    return { ...parseEnv(rawEnv), ...environment };
  } catch {
    return environment;
  }
}

/**
 * Checks the installation's `docker-compose.yml` when active storage resolves to `filesystem`
 * and returns a non-blocking `WARN compose:doctor-volume` check if `services.doctor` omits
 * the `COPALIBRE_DATA_DIR` volume mount.
 */
export async function checkDoctorComposeVolume(
  cwd: string,
  environment: NodeJS.ProcessEnv,
): Promise<DoctorCheck | undefined> {
  const effectiveEnv = await mergeInstallationEnv(cwd, environment);
  if (objectStorageConfigFromEnv(effectiveEnv).profile !== 'filesystem') {
    return undefined;
  }
  let composeContent: string;
  try {
    composeContent = await readFile(join(cwd, 'docker-compose.yml'), 'utf8');
  } catch {
    return undefined;
  }
  const dataDir = resolveDoctorComposeDataDir(effectiveEnv);
  if (!doctorLacksDataVolume(composeContent, dataDir)) {
    return undefined;
  }
  return {
    name: DOCTOR_COMPOSE_VOLUME_CHECK,
    status: 'warn',
    message: formatDoctorComposeVolumeWarning(dataDir),
  };
}

/**
 * Writes `WARN compose:doctor-volume: ...` via `write` when `checkDoctorComposeVolume`
 * detects a missing `doctor` data volume mount under `filesystem` storage.
 */
export async function warnIfDoctorVolumeMissing(
  cwd: string,
  environment: NodeJS.ProcessEnv,
  write: (text: string) => void = (text) => void process.stdout.write(text),
): Promise<void> {
  const check = await checkDoctorComposeVolume(cwd, environment);
  if (check) {
    write(`${check.status.toUpperCase()} ${check.name}: ${check.message}\n`);
  }
}
