# native-auth Specification

## Purpose

Manages local identity, password hashing, and user credential lifecycle (login, forgot password,
email updates, account linking).

## Requirements

### Requirement: Native Password Authentication

The system MUST support creating and verifying native user passwords securely. Login, installation
bootstrap, and password-reset requests MUST be rate-limited per source IP across all API replicas
to bound automated credential-guessing and repeated-bootstrap attempts.

#### Scenario: User logs in with local credentials

- **WHEN** a user provides a valid email and correct password on the native login screen
- **THEN** the system issues a valid JWT and authenticates the user.

#### Scenario: Existing OIDC user links local password

- **WHEN** a user who previously registered via OIDC establishes a local password
- **THEN** the system links the local password hash to their existing `identity_principals` record,
  allowing them to log in via either method.

#### Scenario: Login attempts within the rate limit succeed normally

- **WHEN** a source IP submits login attempts at or below the configured per-window limit across
  all API replicas
- **THEN** the system evaluates each attempt normally (accepting valid credentials, rejecting
  invalid ones) without additional throttling behavior.

#### Scenario: Login attempts exceeding the rate limit are rejected

- **WHEN** a source IP exceeds the configured per-window limit of login attempts across one or
  more API replicas
- **THEN** the system rejects further attempts from that IP with a 429 response until the window
  resets, without evaluating the submitted credentials.

#### Scenario: Installation bootstrap attempts exceeding the rate limit are rejected

- **WHEN** a source IP exceeds the configured per-window limit of requests to the installation
  bootstrap endpoint across one or more API replicas
- **THEN** the system rejects further attempts from that IP with a 429 response until the window
  resets.

### Requirement: Password Reset Flow

The system MUST provide a secure mechanism to reset forgotten passwords. Password-reset requests
MUST be rate-limited per source IP.

#### Scenario: User requests a password reset

- **WHEN** a user requests a password reset for a valid email
- **THEN** the system generates a secure, expiring token and sends a reset link to the email.

#### Scenario: User submits a new password with a valid token

- **WHEN** a user provides a new password along with a valid, unexpired reset token
- **THEN** the system updates their password hash and invalidates the token.

#### Scenario: Password-reset requests exceeding the rate limit are rejected

- **WHEN** a source IP exceeds the configured per-window limit of password-reset requests (either
  the request-a-reset or submit-a-new-password step)
- **THEN** the system rejects further attempts from that IP with a 429 response until the window
  resets.

### Requirement: Secure Email Change Flow

The system MUST support changing the primary email address securely.

#### Scenario: User initiates an email change

- **WHEN** a user requests to change their email from the preferences screen
- **THEN** the system sends a verification link to the new email and a notification to the old
  email.

#### Scenario: User confirms the new email

- **WHEN** a user clicks the verification link for the new email
- **THEN** the system updates the email in the database and immediately invalidates all active
  sessions (forcing a logout).

### Requirement: Native login token issuance
The native login endpoint (`POST /auth/login`) SHALL issue tokens signed with asymmetric RSA (`RS256`) using the installation's private key, verified against the local or configured JWKS. When a user authenticates within the scope of an organization, the issued JWT SHALL include the RFC 9068 registered `org` claim containing the organization's unique ID.

#### Scenario: Asymmetric JWT verification of native login token
- **WHEN** a client presents a bearer token obtained from `POST /auth/login` to any authenticated API route
- **THEN** `JwtAuthGuard` and `TokenVerifier` validate the token against the JWKS without `disallowed-algorithm` or 401 Unauthorized errors.

#### Scenario: Organization-scoped guard resolution for local users
- **WHEN** a local principal with an active organization assignment accesses an organization-scoped endpoint (`/organizations/:alias/*`)
- **THEN** `OrganizationAccessGuard` successfully matches the token's `org` claim and resolves the user's role assignment without 403 Forbidden errors.

### Requirement: Local identity principal creation
When a principal is created via native registration or local bootstrap (`copalibre create-admin`), the persistence layer SHALL ensure that `oidc_subject_id` is initialized to the principal's `principal_id` so subsequent subject lookups resolve reliably across all authentication guards.

#### Scenario: Role assignment check for native principal
- **WHEN** an authenticated route checks permissions for a native principal
- **THEN** `IdentityPrincipalRepository.findByOidcSubject` returns the matching principal record and its associated permissions.

### Requirement: Invitation acceptance screen is fully localized and centered
The administrator invitation acceptance screen (`/invitations/accept`) SHALL resolve its document
language, page title, and form vocabulary through the active locale's message catalogue across all
supported languages, and SHALL render its authentication card with balanced viewport centering.

#### Scenario: Sighted visitor accepts invitation in non-English locale
- **WHEN** an administrator opens an invitation link with a non-English language preference
- **THEN** the document language attribute, document title, and all form labels and validation
  messages appear in that configured language

#### Scenario: Authentication layout centers on wide viewports
- **WHEN** an administrator views the invitation acceptance screen on a desktop viewport
- **THEN** the authentication card is horizontally centered or balanced within the main content area
  rather than pinned against the left edge

### Requirement: Native session silent renewal
The API SHALL provide `POST /auth/refresh`, which accepts an unexpired, unconsumed native
`copalibre_refresh_token` cookie, issues a fresh access JWT into the session cookie, refreshes the CSRF cookie
and rotates the refresh cookie. The body SHALL carry session metadata only. The refresh token SHALL travel only
in that `HttpOnly`, `SameSite=Strict` cookie, never in a body or script-readable storage.

#### Scenario: Successful native session renewal
- **WHEN** a client sends `POST /auth/refresh` with a valid, unexpired, unconsumed refresh cookie
- **THEN** the API sets a new session cookie with a fresh access JWT and returns its metadata, without the token
- **AND** sets a new refresh cookie, rotated
- **AND** the previously-presented refresh token can no longer be used

#### Scenario: A missing, expired, or already-consumed refresh token is rejected
- **WHEN** a client sends `POST /auth/refresh` with no cookie, an expired one, or one already
  consumed by an earlier refresh
- **THEN** the API rejects the request with 401 Unauthorized and issues no new token

#### Scenario: A script cannot mint a readable token
- **WHEN** a script on the origin calls `POST /auth/refresh` with the browser's cookies
- **THEN** the response body contains no access token

### Requirement: Native session logout revokes the refresh cookie
The API SHALL provide `POST /auth/logout`, which revokes the presented refresh token (if any) and
clears the refresh cookie, the session cookie and the CSRF cookie, regardless of whether a cookie was presented
and for native and OIDC sessions alike.

#### Scenario: Logout revokes an active refresh token
- **WHEN** a client sends `POST /auth/logout` with a valid refresh cookie
- **THEN** the API revokes that token, so a later `POST /auth/refresh` with it fails
- **AND** the response clears the refresh, session and CSRF cookies

#### Scenario: Logout with no cookie still succeeds
- **WHEN** a client sends `POST /auth/logout` with no refresh cookie present
- **THEN** the API returns success rather than an error

#### Scenario: Logout ends an OIDC browser session
- **WHEN** an operator signed in through an external provider signs out of Control
- **THEN** the session and CSRF cookies are cleared and the next Control request is unauthenticated

### Requirement: OIDC session silent renewal
An OIDC-authenticated control-web session SHALL renew itself with no stored refresh token and no
operator interaction, by requesting a fresh authorization code from the identity provider with
`prompt=none` in a hidden iframe. This is the only session mechanism this requirement applies to —
a native session renews per the requirements above instead, never via this path.

#### Scenario: The identity provider still has an active session
- **WHEN** an OIDC session's access token is within 120 seconds of its own expiry
- **AND** the identity provider's own session is still active
- **THEN** the client obtains a fresh access token with no visible interruption to the operator

#### Scenario: The identity provider has no active session
- **WHEN** a silent renewal attempt's hidden iframe receives an error (or times out with no
  response) from the identity provider
- **THEN** the client clears the local session and redirects to
  `/control/login?returnTo=<path>&reason=session_expired`

### Requirement: Silent renewal is opt-in per deployment
A deployment SHALL enable silent renewal (of either mechanism) only when `runtime-config.json`
declares `sessionMode: "pragmatic-persistent"`. Absent or any other value SHALL leave today's
behavior unchanged: no background renewal, and a page reload requires reauthentication.

#### Scenario: A deployment that says nothing about session mode gets no silent renewal
- **WHEN** `runtime-config.json` has no `sessionMode` field, or a value other than
  `"pragmatic-persistent"`
- **THEN** the client schedules no background renewal timer and attempts no renewal on a 401

### Requirement: Native tokens verify against the API's own key and refresh survives rate limiting

The API SHALL verify tokens carrying the native issuer with its own signing key in-process, and SHALL
verify other issuers through the configured remote JWKS, checking audience, expiry and algorithm in
both paths. It SHALL refuse to start when native login is enabled and a signed probe token fails
verification. The refresh endpoint SHALL have its own rate limit, separate from login. A 429 on
refresh SHALL make the client retry after `Retry-After` without ending the session.

#### Scenario: Native login then API call

- **WHEN** a user signs in with email and password and calls an organization endpoint
- **THEN** the call succeeds, with no request to any external JWKS host

#### Scenario: Forged native kid

- **WHEN** a token carries the native `kid` but is signed with another key
- **THEN** verification fails with 401

#### Scenario: Refresh rate-limited

- **WHEN** the refresh endpoint answers 429 with `Retry-After: 10`
- **THEN** the control panel shows a reconnecting status, retries after 10 seconds, and does not
  redirect to login

#### Scenario: Misconfigured verifier

- **WHEN** the API starts with native login enabled and the probe token fails verification
- **THEN** the API exits with an error naming the verifier configuration

### Requirement: Invitation acceptance keeps its token until submission

The invitation acceptance screen SHALL NOT offer a form before the form can submit its token, and SHALL explain that JavaScript is needed when it is unavailable.

#### Scenario: Scripts still loading

- **WHEN** a person opens an invitation link and the client scripts have not loaded
- **THEN** no form can be submitted and the link keeps its token

#### Scenario: Scripts loaded

- **WHEN** the person submits the form
- **THEN** the request carries the token from the link

#### Scenario: JavaScript unavailable

- **WHEN** a person opens an invitation link with JavaScript disabled
- **THEN** the page states that accepting the invitation requires JavaScript

### Requirement: Native login sets the session cookie
`POST /auth/login` SHALL, on success, set the session cookie and the CSRF cookie defined in
`platform/api-auth-contract`, and answer with session metadata only: subject, scopes, expiry and authentication
method `native`. The response body SHALL NOT contain the access token.

#### Scenario: A successful native login
- **WHEN** a person signs in with a correct email and password
- **THEN** the response sets the session cookie, the CSRF cookie and the refresh cookie
- **AND** the body carries the subject, scopes, expiry and method, and no `accessToken`

### Requirement: An OIDC browser session hands its token to the API
The API SHALL provide `POST /auth/session`, which accepts an access token from the configured external identity
provider in `Authorization: Bearer`, verifies it exactly as the API verifies any Bearer token (signature against
the configured JWKS, issuer, audience, expiry), and on success sets the session cookie and the CSRF cookie and
answers with session metadata, method `oidc`. It SHALL refuse a personal access token and a native token.

#### Scenario: A valid provider token becomes a cookie session
- **WHEN** Control posts a valid provider access token to `POST /auth/session`
- **THEN** the API sets the session cookie with that token and the CSRF cookie, and returns metadata without the
  token

#### Scenario: An invalid token sets nothing
- **WHEN** the posted token has a bad signature, a wrong issuer or audience, or has expired
- **THEN** the API answers 401 and sets no cookie

#### Scenario: Silent renewal replaces the cookie
- **WHEN** an OIDC silent renewal obtains a fresh provider token and posts it to `POST /auth/session`
- **THEN** the session cookie is replaced with the new token and its new lifetime

#### Scenario: An oversized token is refused clearly
- **WHEN** the provider's token would make the cookie exceed 4096 bytes
- **THEN** the API answers with the standard error envelope naming the limit, and sets no cookie

### Requirement: Session metadata is readable without the token
The API SHALL provide `GET /auth/session`, authenticated by the session cookie, which answers with subject,
scopes, expiry and authentication method, and never the token. With no valid cookie it SHALL answer 401.

#### Scenario: Metadata after a reload
- **WHEN** Control calls `GET /auth/session` with a valid session cookie
- **THEN** it receives subject, scopes, expiry and method, and no token

#### Scenario: No session
- **WHEN** the request carries no session cookie or an expired one
- **THEN** the API answers 401

### Requirement: Accepting an invitation lands on a working screen

After accepting an invitation, a person SHALL reach the same destination as after signing in, and SHALL NOT see an error caused by the landing address.

#### Scenario: One organization

- **WHEN** a person accepts an invitation and belongs to one organization
- **THEN** they land on that organization's panel, and no request names an organization called `app`

#### Scenario: Several organizations

- **WHEN** a person accepts an invitation and belongs to several organizations
- **THEN** they land on the list of their organizations

#### Scenario: Platform administrator with no organization

- **WHEN** a platform administrator with no organization accepts an invitation
- **THEN** they land on platform administration

#### Scenario: Session ended before landing

- **WHEN** a person opens `/control/app` with no session
- **THEN** they are sent to login, and after signing in they reach the same destination

### Requirement: Verification and invitation secrets are never stored in plaintext in outbox_events
Password-reset and organization-invitation dispatch flows SHALL NOT write plaintext `rawToken` or invitation `token` values into `outbox_events.payload`. Worker delivery SHALL retrieve one-time secret delivery material from a dedicated non-streamed store and scrub it upon delivery or expiry.

#### Scenario: Password reset outbox event contains no raw token
- **WHEN** `POST /auth/forgot-password` creates a password-reset verification
- **THEN** the emitted `outbox_events` row references only the verification identifier (`verificationId`) and contains no plaintext reset token

#### Scenario: Organization invitation outbox event contains no raw token
- **WHEN** an administrator invites a user to an organization
- **THEN** the emitted `outbox_events` row references only the invitation identifier (`invitationId`) and contains no plaintext invitation token

### Requirement: Invitation acceptance does not silently overwrite an existing principal password
`POST /auth/invitations/accept` SHALL execute principal lookup and membership assignment inside a single database transaction and SHALL NOT overwrite `password_hash` of an existing `identity_principals` record without verifying existing credentials (or requiring the existing principal to sign in to claim the invitation). Whenever an existing principal's password changes through an authorized flow, active refresh tokens SHALL be revoked.

#### Scenario: Existing principal password remains unchanged on invitation acceptance
- **WHEN** an invitation is accepted for an email that already has a registered `identity_principals` account
- **THEN** the handler refuses silent password replacement (`409 Conflict` directing existing-account sign-in, or authenticates existing credentials before granting org membership) and never overwrites `password_hash` from an unverified invitation payload
