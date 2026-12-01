import { EmailDispatchSecretRepository } from '@copalibre/persistence';
import type { JobHandler } from '../jobs/dispatcher.js';
import { payloadOf } from '../jobs/relay-runner.js';
import {
  invitationMessage,
  passwordResetMessage,
  type EmailDeliveryConfig,
  type InvitationOutboxPayload,
  type PasswordResetOutboxPayload,
} from '../invitations/email-delivery.js';
import {
  deliverWithSecretOnce,
  MissingDispatchSecretError,
  type EmailHandlerDependencies,
} from './delivery.js';
import { loadOrganizationBranding } from './organization.js';

/** Invitation email, in the invited organization's language, delivered at most once per recipient. */
export function invitationEmailHandler(
  config: EmailDeliveryConfig,
  dependencies: EmailHandlerDependencies,
): JobHandler {
  const secrets = new EmailDispatchSecretRepository(dependencies.db);
  return async (job) => {
    const payload = payloadOf<InvitationOutboxPayload>(job);
    assertInvitationPayload(payload);
    await deliverWithSecretOnce(
      dependencies,
      config,
      job.eventId,
      payload.recipientEmail,
      async () => {
        const token = await secrets.readUnconsumed(payload.dispatchId, 'invitation');
        if (!token) throw new MissingDispatchSecretError(payload.dispatchId);
        const branding = await loadOrganizationBranding(dependencies.db, job.organizationId);
        return invitationMessage(config, { ...payload, token }, branding ?? {});
      },
      async () => {
        await secrets.consume(payload.dispatchId);
      },
      { eventType: job.eventType },
    );
  };
}

/** Password-reset email: principal-scoped, so English with the CopaLibre mark only. */
export function passwordResetEmailHandler(
  config: EmailDeliveryConfig,
  dependencies: EmailHandlerDependencies,
): JobHandler {
  const secrets = new EmailDispatchSecretRepository(dependencies.db);
  return async (job) => {
    const payload = payloadOf<PasswordResetOutboxPayload>(job);
    assertPasswordResetPayload(payload);
    await deliverWithSecretOnce(
      dependencies,
      config,
      job.eventId,
      payload.recipientEmail,
      async () => {
        const token = await secrets.readUnconsumed(payload.dispatchId, 'password-reset');
        if (!token) throw new MissingDispatchSecretError(payload.dispatchId);
        return passwordResetMessage(config, { ...payload, token });
      },
      async () => {
        await secrets.consume(payload.dispatchId);
      },
      { eventType: job.eventType },
    );
  };
}

function assertInvitationPayload(payload: InvitationOutboxPayload): void {
  if (
    typeof payload.invitationId !== 'string' ||
    typeof payload.recipientEmail !== 'string' ||
    typeof payload.dispatchId !== 'string' ||
    typeof payload.expiresAt !== 'string'
  ) {
    throw new Error('organization.invite.requested payload is invalid');
  }
}

function assertPasswordResetPayload(payload: PasswordResetOutboxPayload): void {
  if (
    typeof payload.verificationId !== 'string' ||
    typeof payload.recipientEmail !== 'string' ||
    typeof payload.dispatchId !== 'string' ||
    typeof payload.expiresAt !== 'string'
  ) {
    throw new Error('password-reset-requested payload is invalid');
  }
}
