# ADR-001: Authenticate every user through University SSO

- **Status:** Accepted
- **Date:** 18 October 2026

## Context

University IT needs FindIt to use campus single sign-on. FR-05 checks the
claimant's student identity at handover. Constraint C-02 requires student IDs,
contact details, and claim answers to be encrypted at rest with AES-256 and sent
only over TLS 1.3. The security scenario requires every call to be checked with a
JWT: an unauthorised request gets HTTP 403, the attempt is written to the audit
log, and private claim answers are not returned. A second store of campus
passwords would copy identity data the university already keeps.

## Decision

FindIt stores no passwords. The application accepts only tokens issued by
University SSO. The relational database keeps a role and a stable campus
identifier for each user, which is what handover and the audit log need. Claim
answers stay behind an authorisation check in the application: a student token
cannot read them, and a desk-admin token can. A rejected call returns HTTP 403 and
is appended to the audit log.

## Reasons

- The university already owns campus identities; a second password store would
  copy them and become a breach target.
- FR-05 checks the student's campus identity at handover, so login must use the
  same identity.
- One JWT check in the application gives 401/403 and the audit entry in one
  place (QA-3).

## Alternatives considered

- Local email and password accounts, stored in the FindIt database.
- Public social login, with no check that the person is a current campus member.

## Consequences

### Positive

- Login and in-person handover use the same campus identity, which is what FR-05
  needs.
- There is no password table to breach. Contact data and claim answers stay inside
  FindIt, encrypted at rest, and leave only over TLS.
- The JWT check, the 403 response, and the audit entry are one path in the
  application container.

### Negative

- If University SSO is down, new logins fail even when the FindIt containers are
  healthy. Sessions that were already issued keep working until they expire.
  FindIt does not add a backup password, because that would recreate the
  local-account alternative.
- FindIt depends on the university identity service. Role names inside FindIt must
  be mapped from SSO identities and reviewed when campus directory groups change.

## Amendment 1 (Milestone 3, 8 November 2026)

The decision is unchanged. Implementing it changed three details:

1. **401 and 403 are separate.** A missing, expired or badly signed token gets
   401 (the caller is not identified). A valid token with the wrong role gets 403
   with a generic body and an audit entry (role, method, path).
2. **Development SSO.** Tokens are verified as RS256 against the SSO JWKS URL.
   Only when `FINDIT_ENVIRONMENT=local` and no JWKS URL is set does the
   application mount `/dev-sso/token`. The university has not issued OIDC
   credentials for the project.
3. **Users are created on first login.** The campus ID is stored with
   AES-256-GCM, and an HMAC-SHA256 hash is used for lookup.

## Amendment 2 (Milestone 4, 6 December 2026)

1. **Production cannot start with development settings.** Outside `local`,
   `create_app()` raises `UnsafeConfiguration` if the JWKS URL, the AES key, a
   non-default campus-ID hash key or the metrics token is missing. This closes the
   risk named in amendment 1 ("dev SSO would be reachable").
2. **One dev-SSO key for all instances.** With two backend instances (ADR-004),
   the development key is created once in a shared file (`O_EXCL`, mode 0600), so
   both instances accept the same tokens.
3. **Every 401/403 is also a log line and a metric** (ADR-005).
