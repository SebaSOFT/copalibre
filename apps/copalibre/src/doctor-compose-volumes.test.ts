import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';
import {
  DEFAULT_COMPOSE_DATA_DIR,
  checkDoctorComposeVolume,
  doctorLacksDataVolume,
  resolveDoctorComposeDataDir,
  warnIfDoctorVolumeMissing,
} from './doctor-compose-volumes.js';

describe('doctorLacksDataVolume', () => {
  it('accepts the canonical shipped docker-compose.yml doctor volumes and resolves YAML merge keys', async () => {
    const shipped = await readFile(new URL('../../../docker-compose.yml', import.meta.url), 'utf8');
    const parsed = parse(shipped, { merge: true }) as {
      services?: { doctor?: { environment?: Record<string, unknown>; volumes?: unknown[] } };
    };

    expect(parsed.services?.doctor?.environment?.COPALIBRE_DATA_DIR).toBe('/var/lib/copalibre');
    expect(doctorLacksDataVolume(shipped)).toBe(false);
    // Shipped Compose pins literal /var/lib/copalibre via x-application-environment merge key.
    expect(doctorLacksDataVolume(shipped, '/srv/other-host-dir')).toBe(false);
    expect(parsed.services?.doctor?.volumes).toEqual([
      'copalibre-data:/var/lib/copalibre',
      './modules:/var/lib/copalibre/modules:ro',
    ]);
  });

  it('returns false when services.doctor is absent or YAML is unparseable', () => {
    expect(doctorLacksDataVolume('services: {}\n')).toBe(false);
    expect(doctorLacksDataVolume('services:\n  api:\n    image: copalibre\n')).toBe(false);
    expect(doctorLacksDataVolume('services: [unclosed')).toBe(false);
  });

  it('returns true when services.doctor omits volumes or mounts only ./modules', () => {
    expect(doctorLacksDataVolume('services:\n  doctor:\n    image: copalibre\n')).toBe(true);
    expect(
      doctorLacksDataVolume(
        'services:\n  doctor:\n    volumes:\n      - ./modules:/var/lib/copalibre/modules:ro\n',
      ),
    ).toBe(true);
  });

  it('accepts short syntax (with/without mode, trailing slash, anonymous) and long syntax', () => {
    expect(
      doctorLacksDataVolume(
        'services:\n  doctor:\n    volumes:\n      - copalibre-data:/var/lib/copalibre\n',
      ),
    ).toBe(false);
    expect(
      doctorLacksDataVolume(
        'services:\n  doctor:\n    volumes:\n      - ./data:/var/lib/copalibre/:rw\n',
      ),
    ).toBe(false);
    expect(
      doctorLacksDataVolume('services:\n  doctor:\n    volumes:\n      - /var/lib/copalibre\n'),
    ).toBe(false);
    expect(
      doctorLacksDataVolume(
        'services:\n  doctor:\n    volumes:\n      - type: volume\n        source: copalibre-data\n        target: /var/lib/copalibre\n',
      ),
    ).toBe(false);
  });

  it('ignores malformed volume entries and honors custom COPALIBRE_DATA_DIR targets', () => {
    expect(
      doctorLacksDataVolume(
        'services:\n  doctor:\n    volumes:\n      - ""\n      - 123\n      - type: volume\n',
      ),
    ).toBe(true);
    expect(
      doctorLacksDataVolume(
        'services:\n  doctor:\n    volumes:\n      - custom-vol:/srv/copalibre-data\n',
        '/srv/copalibre-data',
      ),
    ).toBe(false);
  });

  it('honors literal absolute COPALIBRE_DATA_DIR in services.doctor.environment (mapping and array) and ignores interpolations', () => {
    const mappingCompose = [
      'services:',
      '  doctor:',
      '    environment:',
      '      PRODUCT_ROLE: doctor',
      '      COPALIBRE_DATA_DIR: /srv/doctor-map',
      '    volumes:',
      '      - copalibre-data:/var/lib/copalibre',
      '',
    ].join('\n');
    expect(doctorLacksDataVolume(mappingCompose)).toBe(true);
    expect(
      doctorLacksDataVolume(mappingCompose.replace('/var/lib/copalibre', '/srv/doctor-map')),
    ).toBe(false);

    const arrayCompose = [
      'services:',
      '  doctor:',
      '    environment:',
      '      - PRODUCT_ROLE=doctor',
      '      - 123',
      '      - COPALIBRE_DATA_DIR=/srv/doctor-array',
      '    volumes:',
      '      - copalibre-data:/var/lib/copalibre',
      '',
    ].join('\n');
    expect(doctorLacksDataVolume(arrayCompose)).toBe(true);
    expect(
      doctorLacksDataVolume(arrayCompose.replace('/var/lib/copalibre', '/srv/doctor-array')),
    ).toBe(false);

    const interpolatedCompose = [
      'services:',
      '  doctor:',
      '    environment:',
      '      COPALIBRE_DATA_DIR: ${COPALIBRE_DATA_DIR:-/var/lib/copalibre}',
      '    volumes:',
      '      - copalibre-data:/var/lib/copalibre',
      '',
    ].join('\n');
    expect(doctorLacksDataVolume(interpolatedCompose, '/srv/from-env')).toBe(true);
    expect(doctorLacksDataVolume(interpolatedCompose, '/var/lib/copalibre')).toBe(false);
  });
});

describe('resolveDoctorComposeDataDir', () => {
  it('ignores relative paths and falls back to DEFAULT_COMPOSE_DATA_DIR', () => {
    expect(resolveDoctorComposeDataDir({})).toBe(DEFAULT_COMPOSE_DATA_DIR);
    expect(resolveDoctorComposeDataDir({ COPALIBRE_DATA_DIR: '' })).toBe(DEFAULT_COMPOSE_DATA_DIR);
    expect(resolveDoctorComposeDataDir({ COPALIBRE_DATA_DIR: './data' })).toBe(
      DEFAULT_COMPOSE_DATA_DIR,
    );
    expect(resolveDoctorComposeDataDir({ COPALIBRE_DATA_DIR: 'data/copalibre' })).toBe(
      DEFAULT_COMPOSE_DATA_DIR,
    );
    expect(resolveDoctorComposeDataDir({ COPALIBRE_DATA_DIR: ' /srv/copalibre ' })).toBe(
      '/srv/copalibre',
    );
  });
});

describe('checkDoctorComposeVolume & warnIfDoctorVolumeMissing', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'copalibre-doctor-compose-vol-'));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('warns under filesystem storage when services.doctor lacks the data volume mount', async () => {
    await writeFile(
      join(directory, 'docker-compose.yml'),
      'services:\n  doctor:\n    image: copalibre\n',
    );
    const messages: string[] = [];
    await warnIfDoctorVolumeMissing(directory, {}, (text) => messages.push(text));

    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('WARN compose:doctor-volume:');
    expect(messages[0]).toContain('/var/lib/copalibre');
    expect(messages[0]).toContain('copalibre-data:/var/lib/copalibre');
  });

  it('uses custom absolute COPALIBRE_DATA_DIR from environment or .env and ignores relative ./data in .env', async () => {
    await writeFile(
      join(directory, 'docker-compose.yml'),
      'services:\n  doctor:\n    volumes:\n      - copalibre-data:/var/lib/copalibre\n',
    );
    await writeFile(join(directory, '.env'), 'COPALIBRE_DATA_DIR=./data\n');
    await expect(checkDoctorComposeVolume(directory, {})).resolves.toBeUndefined();

    await writeFile(join(directory, '.env'), 'COPALIBRE_DATA_DIR=/srv/from-dotenv\n');
    const dotenvCheck = await checkDoctorComposeVolume(directory, {});
    expect(dotenvCheck).toMatchObject({
      name: 'compose:doctor-volume',
      status: 'warn',
    });
    expect(dotenvCheck?.message).toContain('/srv/from-dotenv');

    const envCheck = await checkDoctorComposeVolume(directory, {
      COPALIBRE_DATA_DIR: '/custom/data',
    });
    expect(envCheck?.message).toContain('/custom/data');

    await writeFile(
      join(directory, 'docker-compose.yml'),
      [
        'services:',
        '  doctor:',
        '    environment:',
        '      COPALIBRE_DATA_DIR: /srv/compose-override',
        '    volumes:',
        '      - copalibre-data:/var/lib/copalibre',
        '',
      ].join('\n'),
    );
    const composeOverrideCheck = await checkDoctorComposeVolume(directory, {
      COPALIBRE_DATA_DIR: '/custom/data',
    });
    expect(composeOverrideCheck?.message).toContain('/srv/compose-override');
  });

  it('stays silent when S3 is active via environment or .env, when mounted, or when Compose is absent', async () => {
    await expect(checkDoctorComposeVolume(directory, {})).resolves.toBeUndefined();

    await writeFile(
      join(directory, 'docker-compose.yml'),
      'services:\n  doctor:\n    image: copalibre\n',
    );
    await writeFile(
      join(directory, '.env'),
      [
        'COPALIBRE_OBJECT_STORAGE_URL=https://s3.example.test',
        'COPALIBRE_OBJECT_STORAGE_ACCESS_KEY=ak',
        'COPALIBRE_OBJECT_STORAGE_SECRET_KEY=sk',
        'COPALIBRE_OBJECT_STORAGE_BUCKET=copalibre',
      ].join('\n'),
    );
    const s3Messages: string[] = [];
    await warnIfDoctorVolumeMissing(directory, {}, (text) => s3Messages.push(text));
    expect(s3Messages).toEqual([]);

    await writeFile(join(directory, '.env'), '');
    await writeFile(
      join(directory, 'docker-compose.yml'),
      'services:\n  doctor:\n    volumes:\n      - copalibre-data:/var/lib/copalibre\n',
    );
    await expect(checkDoctorComposeVolume(directory, {})).resolves.toBeUndefined();
  });
});
