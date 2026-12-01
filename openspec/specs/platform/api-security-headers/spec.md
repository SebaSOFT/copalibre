# platform/api-security-headers Specification

## Purpose
Sets baseline HTTP security response headers on every `apps/api` response, independent of any
single endpoint's own behavior, as defense-in-depth against MIME-sniffing, clickjacking, and
referrer leakage.

## Requirements

### Requirement: API responses carry baseline security headers
Every response `apps/api` serves, success or error, SHALL include `X-Content-Type-Options: nosniff`,
`X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and
`Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`.

#### Scenario: A successful API response carries the baseline headers
- **WHEN** a client makes any request to `apps/api` that returns a 2xx response
- **THEN** the response includes `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin`, and the deny-all `Content-Security-Policy`

#### Scenario: An error response also carries the baseline headers
- **WHEN** a client makes a request that `apps/api` rejects with a 4xx or 5xx response
- **THEN** the response still includes `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin`, and the deny-all `Content-Security-Policy`

### Requirement: Realtime events service carries baseline security headers and opaque auth failures
Every HTTP response served by `apps/events` SHALL include the same baseline security headers as `apps/api` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`). `StreamAuthGuard` SHALL respond to token verification errors with a generic `'Invalid or expired token'` message without exposing internal verification details.

#### Scenario: Events endpoint sets baseline security headers
- **WHEN** a client requests any route on `apps/events`
- **THEN** the response includes `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`

#### Scenario: Invalid JWT on stream returns opaque 401 message
- **WHEN** a client sends a JWT failing issuer, audience, or signature checks to `GET /events/control/org-a`
- **THEN** `StreamAuthGuard` returns `401 Unauthorized` with a generic message that does not name the specific claim mismatch
