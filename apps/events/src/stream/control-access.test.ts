import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { SYSTEM_ORGANIZATION, type Database } from '@copalibre/persistence';
import type { Kysely } from 'kysely';
import { assertControlOrganizationAccess } from './control-access.js';

interface StubRows {
  readonly org?: Record<string, unknown>;
  readonly principal?: Record<string, unknown>;
  readonly superAdmin?: Record<string, unknown>;
  readonly assignment?: Record<string, unknown>;
}

function stubDb(rows: StubRows): Kysely<Database> {
  const rowFor = (table: string) => {
    if (table === 'organizations') return rows.org;
    if (table === 'identity_principals') return rows.principal;
    if (table === 'installation_role_assignments') return rows.superAdmin;
    if (table === 'organization_role_assignments') return rows.assignment;
    return undefined;
  };
  const builder = (table: string) => {
    const chain = {
      selectAll: () => chain,
      select: () => chain,
      where: () => chain,
      orderBy: () => chain,
      limit: () => chain,
      executeTakeFirst: async () => rowFor(table),
    };
    return chain;
  };
  return { selectFrom: (table: string) => builder(table) } as unknown as Kysely<Database>;
}

const ORG_ROW = {
  organization_id: 'org-1',
  alias: 'liga',
  name: 'Liga',
  primary_language: 'es',
  timezone: 'UTC',
  created_at: new Date(),
};

const PRINCIPAL_ROW = {
  principal_id: 'principal-1',
  oidc_subject_id: 'sub-1',
  email: 'op@liga.test',
  name: null,
  picture: null,
  created_at: new Date(),
  updated_at: new Date(),
};

describe('assertControlOrganizationAccess', () => {
  it('rejects missing subjects', async () => {
    await expect(assertControlOrganizationAccess(stubDb({}), undefined, 'liga')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('rejects SYSTEM_ORGANIZATION as alias, omitted org, or resolved org id', async () => {
    await expect(
      assertControlOrganizationAccess(
        stubDb({}),
        { subjectId: 'sub-1', scopes: [] },
        SYSTEM_ORGANIZATION,
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      assertControlOrganizationAccess(
        stubDb({}),
        { subjectId: 'sub-1', organizationId: SYSTEM_ORGANIZATION, scopes: [] },
        undefined,
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      assertControlOrganizationAccess(
        stubDb({ org: { ...ORG_ROW, organization_id: SYSTEM_ORGANIZATION } }),
        { subjectId: 'sub-1', scopes: [] },
        'system',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('throws 404 when the organization alias or subject organization does not resolve', async () => {
    await expect(
      assertControlOrganizationAccess(stubDb({}), { subjectId: 'sub-1', scopes: [] }, 'missing'),
    ).rejects.toThrow(NotFoundException);

    await expect(
      assertControlOrganizationAccess(stubDb({}), { subjectId: 'sub-1', scopes: [] }, undefined),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects subjects with no installation principal or mismatched org claim', async () => {
    await expect(
      assertControlOrganizationAccess(
        stubDb({ org: ORG_ROW }),
        { subjectId: 'sub-1', scopes: [] },
        'liga',
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      assertControlOrganizationAccess(
        stubDb({ org: ORG_ROW, principal: PRINCIPAL_ROW }),
        { subjectId: 'sub-1', organizationId: 'org-other', scopes: [] },
        'liga',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects inactive or missing organization assignments and allows active members or super-admins', async () => {
    await expect(
      assertControlOrganizationAccess(
        stubDb({ org: ORG_ROW, principal: PRINCIPAL_ROW }),
        { subjectId: 'sub-1', scopes: [] },
        'liga',
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      assertControlOrganizationAccess(
        stubDb({
          org: ORG_ROW,
          principal: PRINCIPAL_ROW,
          assignment: {
            assignment_id: 'a-1',
            organization_id: 'org-1',
            principal_id: 'principal-1',
            email: 'op@liga.test',
            role: 'admin',
            status: 'inactive',
            created_at: new Date(),
            updated_at: new Date(),
            deleted_at: null,
            club_id: null,
            tournament_id: null,
          },
        }),
        { subjectId: 'sub-1', scopes: [] },
        'liga',
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      assertControlOrganizationAccess(
        stubDb({
          org: ORG_ROW,
          principal: PRINCIPAL_ROW,
          superAdmin: {
            assignment_id: 'sa-1',
            principal_id: 'principal-1',
            role: 'super-admin',
            status: 'active',
            created_at: new Date(),
            updated_at: new Date(),
            deleted_at: null,
          },
        }),
        { subjectId: 'sub-1', scopes: ['copalibre.admin'] },
        'liga',
      ),
    ).resolves.toBe('org-1');

    await expect(
      assertControlOrganizationAccess(
        stubDb({
          org: ORG_ROW,
          principal: PRINCIPAL_ROW,
          superAdmin: {
            assignment_id: 'sa-1',
            principal_id: 'principal-1',
            role: 'super-admin',
            status: 'active',
            created_at: new Date(),
            updated_at: new Date(),
            deleted_at: null,
          },
        }),
        { subjectId: 'sub-1', organizationId: 'org-other', scopes: ['copalibre.admin'] },
        'liga',
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      assertControlOrganizationAccess(
        stubDb({
          org: ORG_ROW,
          principal: PRINCIPAL_ROW,
          assignment: {
            assignment_id: 'a-1',
            organization_id: 'org-1',
            principal_id: 'principal-1',
            email: 'op@liga.test',
            role: 'admin',
            status: 'active',
            created_at: new Date(),
            updated_at: new Date(),
            deleted_at: null,
            club_id: null,
            tournament_id: null,
          },
        }),
        { subjectId: 'sub-1', organizationId: 'org-1', scopes: [] },
        undefined,
      ),
    ).resolves.toBe('org-1');
  });
});
