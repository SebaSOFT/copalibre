import { randomUUID } from 'node:crypto';
import { importPKCS8, SignJWT } from 'jose';
import type { Kysely } from 'kysely';
import {
  InstallationRoleRepository,
  OrganizationAccessRepository,
  type Database,
} from '@copalibre/persistence';
import { SUPER_ADMIN_SCOPE } from './access-requirement.js';
import { getLocalKeys } from './local-signing-keys.js';

export function nativeIssuer(): string {
  return process.env.COPALIBRE_NATIVE_JWT_ISSUER ?? 'http://localhost:8080';
}

/**
 * Issues a short-lived local JWT for native authentication using RS256.
 */
export async function issueLocalJwt(
  db: Kysely<Database>,
  principalId: string,
  email: string,
  organizationId?: string,
): Promise<string> {
  const { privateKey, jwks } = getLocalKeys();
  const firstKey = jwks.keys[0];
  const kid =
    (firstKey && typeof firstKey.kid === 'string' ? firstKey.kid : undefined) ??
    'copalibre-local-key-1';

  const isSuperAdmin = await new InstallationRoleRepository(db).findActiveByPrincipal(principalId);
  const scopes = ['copalibre.control', 'copalibre.participant'];
  if (isSuperAdmin) scopes.push(SUPER_ADMIN_SCOPE);

  const privateKeyObj = await importPKCS8(privateKey, 'RS256');

  const payload: Record<string, unknown> = {
    sub: principalId,
    email,
    scp: scopes.join(' '),
  };

  if (organizationId) {
    payload.org = organizationId;
  } else {
    const memberships = await new OrganizationAccessRepository(db).listOrganizationsForPrincipal(
      principalId,
    );
    const firstMembership = memberships[0];
    if (firstMembership) {
      payload.org = firstMembership.organizationId;
    }
  }

  return (
    new SignJWT(payload)
      .setProtectedHeader({ alg: 'RS256', kid })
      .setIssuedAt()
      .setExpirationTime('1h')
      // A unique id binds the CSRF cookie to this one token and correlates audit records.
      .setJti(randomUUID())
      .setIssuer(nativeIssuer())
      .setAudience(process.env.COPALIBRE_JWT_AUDIENCE ?? 'copalibre')
      .sign(privateKeyObj)
  );
}
