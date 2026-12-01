import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuthenticatedSubject } from '@copalibre/auth';
import {
  IdentityPrincipalRepository,
  InstallationRoleRepository,
  OrganizationAccessRepository,
  OrganizationRepository,
  SYSTEM_ORGANIZATION,
  type Database,
} from '@copalibre/persistence';
import type { Kysely } from 'kysely';

async function resolveControlOrganizationId(
  db: Kysely<Database>,
  subject: AuthenticatedSubject,
  organizationAlias: string | undefined,
): Promise<string> {
  if (
    organizationAlias === SYSTEM_ORGANIZATION ||
    (organizationAlias === undefined && subject.organizationId === SYSTEM_ORGANIZATION)
  ) {
    throw new ForbiddenException('System organization cannot be streamed');
  }

  const organizations = new OrganizationRepository(db);
  const organization =
    organizationAlias !== undefined
      ? await organizations.findByAlias(organizationAlias)
      : subject.organizationId !== undefined
        ? await organizations.findById(subject.organizationId)
        : undefined;

  if (!organization) {
    throw new NotFoundException(
      organizationAlias !== undefined
        ? `No organization with alias "${organizationAlias}"`
        : 'No organization named',
    );
  }
  if (organization.organizationId === SYSTEM_ORGANIZATION) {
    throw new ForbiddenException('System organization cannot be streamed');
  }
  return organization.organizationId;
}

async function assertPrincipalAuthorizedForOrganization(
  db: Kysely<Database>,
  subject: AuthenticatedSubject,
  organizationId: string,
): Promise<void> {
  const principal = await new IdentityPrincipalRepository(db).findByOidcSubject(subject.subjectId);
  if (!principal) {
    throw new ForbiddenException('Subject has no installation principal');
  }

  const superAdmin = await new InstallationRoleRepository(db).findActiveByPrincipal(
    principal.principalId,
  );
  if (superAdmin) return;

  if (subject.organizationId && subject.organizationId !== organizationId) {
    throw new ForbiddenException('Subject is not scoped to this organization');
  }

  const assignment = await new OrganizationAccessRepository(db).findAssignment(
    organizationId,
    principal.principalId,
  );
  if (!assignment || assignment.status !== 'active') {
    throw new ForbiddenException('Subject has no active organization role');
  }
}

/**
 * Resolves the target organization for a control stream or long-poll request
 * and verifies that the authenticated subject holds either an active
 * installation `super-admin` assignment or an active role assignment in that
 * organization. Rejects `SYSTEM_ORGANIZATION` and unresolved aliases.
 */
export async function assertControlOrganizationAccess(
  db: Kysely<Database>,
  subject: AuthenticatedSubject | undefined,
  organizationAlias: string | undefined,
): Promise<string> {
  if (!subject) {
    throw new ForbiddenException('Authenticated route reached without a verified subject');
  }
  const organizationId = await resolveControlOrganizationId(db, subject, organizationAlias);
  await assertPrincipalAuthorizedForOrganization(db, subject, organizationId);
  return organizationId;
}
