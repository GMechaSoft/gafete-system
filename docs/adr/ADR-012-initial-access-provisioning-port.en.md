# ADR-012: Initial access provisioning port (random password today, email invitation later)

> English translation of [ADR-012-initial-access-provisioning-port.es.md](ADR-012-initial-access-provisioning-port.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-05 · **Related:** RF-10, RF-11, RF-12, RNF-SEG-03, RNF-ARC-03

## Context

- When a collaborator is onboarded, they must be given an initial access.
- A password shared by everyone would allow signing in as any collaborator who has not changed it yet.
- The short-term goal is to connect a corporate email account and send an invitation with which the collaborator creates their password from scratch; today that integration would be extra complexity.

## Decision

1. An application port, invoked by the onboarding use case:

   ```ts
   type InitialAccessResult =
     | { kind: 'TEMPORARY_PASSWORD'; temporaryPassword: string }
     | { kind: 'INVITATION_SENT'; expiresAt: Date };

   interface InitialAccessProvisioner {
     provision(collaborator: CollaboratorAccessTarget): Promise<InitialAccessResult>;
   }
   ```

2. **Current adapter — random password:** generated with a CSPRNG, distinct per collaborator and compliant with the password policy; only its hash is stored (slow algorithm: Argon2id or PBKDF2) with a "must change" flag. The plaintext only travels in the onboarding response to Human Resources; it is never written to logs or audit.
3. **Future adapter — email invitation:** single-use, expiring invitation token (same treatment as the QR token: random, only the hash is stored), sent through an `EmailSender` port connected to the configured corporate account. The collaborator creates their password when accepting the invitation; no generated password exists.
4. The active adapter is chosen by configuration. The web interface shows the password or the invitation-sent notice depending on the result's `kind`.
5. **Admin accounts** (Human Resources and Administrator): they get their initial access through the same port and under the same rules: random password, only the hash stored, mandatory change on first sign-in, and expiry at the end of the day (RF-11). Only whoever creates the account sees it, in the creation response. There are two exceptions:
   - **Administrator created pending by Human Resources:** no password is generated at creation. It is generated when the account is **enabled**, and only whoever enables it sees it: an Administrator or the recovery procedure ([ADR-014](ADR-014-admin-setup-and-recovery-code.en.md)). If Human Resources knew that password, they could sign in before the legitimate person as soon as the account was enabled, register their own passkey (RF-12) and take over an Administrator, which is exactly what RF-11 forbids.
   - **First-Administrator wizard:** the person sets their own password; none is generated.

## Consequences

- Switching to invitations does not change the onboarding use case or the API contract; only an adapter and its configuration are added.
- The web interface must handle both results from the start.
- While the random password is used, delivering it to the collaborator depends on Human Resources (a channel outside the system).
- The invitation will use the collaborator's corporate email, mandatory since onboarding (RF-11).
