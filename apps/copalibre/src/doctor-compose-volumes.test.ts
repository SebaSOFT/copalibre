import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';
import {
  checkDoctorComposeVolume,
  doctorLacksDataVolume,
  warnIfDoctorVolumeMissing,
} from './doctor-compose-volumes.js';

describe('doctorLacksDataVolume', () => {
  it('accepts the canonical shipped docker-compose.yml doctor volumes', async () => {
    const shipped = await readFile(new URL('../../../docker-compose.yml', import.meta.url), 'utf8');
    const parsed = parse(shipped) as { services?: { doctor?: { volumes?: unknown[] } } };

    expect(doctorLacksDataVolume(shipped)).toBe(false);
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

  it('uses COPALIBRE_DATA_DIR when checking custom mount targets', async () => {
    await writeFile(
      join(directory, 'docker-compose.yml'),
      'services:\n  doctor:\n    volumes:\n      - copalibre-data:/var/lib/copalibre\n',
    );
    const check = await checkDoctorComposeVolume(directory, {
      COPALIBRE_DATA_DIR: '/custom/data',
    });

    expect(check).toMatchObject({
      name: 'compose:doctor-volume',
      status: 'warn',
    });
    expect(check?.message).toContain('/custom/data');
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
