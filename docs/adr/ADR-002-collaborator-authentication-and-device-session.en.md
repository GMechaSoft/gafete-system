# ADR-002: Collaborator authentication: strong biometrics, foreground lock and a single revocable device session

> English translation of [ADR-002-collaborator-authentication-and-device-session.es.md](ADR-002-collaborator-authentication-and-device-session.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-04 · **Related:** HU-001 (RF-02 … RF-05, RF-07, RF-10, RF-11), RNF-SEG-02, [ADR-001](ADR-001-mobile-app.en.md), [ADR-013](ADR-013-passkey-second-factor-for-admin-web.en.md)

## Context

- Impersonation and the use of devices with weak biometrics (2D face recognition without hardware backing) must be prevented, and the QR must not keep renewing indefinitely if the phone is left open.
- Asking for the password periodically adds friction without improving security, because locking on every return to the foreground already requires strong local authentication. An app-specific PIN would add storage, recovery and failed-attempt handling that the operating system already solves.
- On Android, "Class 3" applies only to biometrics. For PINs and passwords Android measures complexity (every pattern is low complexity), and reading it requires `DevicePolicyManager.getPasswordComplexity()` (Android 10+), which Expo does not expose: a custom native module is needed. Accepting only passwords is not possible either, because Android does not report the credential type and the system dialog lets the user pick any of them. iOS does not expose passcode complexity.
- Each collaborator must have a single device, and it must be possible to close the session of a specific device (loss, theft).

## Decision

1. **Local authentication policy:**

   | Platform | Accepted | Not accepted |
   | --- | --- | --- |
   | Android, MVP | Class 3 biometrics only (`BIOMETRIC_STRONG`) | Everything else |
   | Android, later iteration | Additionally, a device credential with **high** complexity (`PASSWORD_COMPLEXITY_HIGH`: PIN of 8+ digits without sequences, or a password of 6+ characters). Requires the native module, the `REQUEST_PASSWORD_COMPLEXITY` permission and Android 10+. | Class 2 or lower biometrics, patterns, low- or medium-complexity PINs or passwords |
   | iOS (later) | Biometrics (Face ID / Touch ID) | Passcode as a fallback |

   Without an accepted method, Collaborator mode is unavailable and the app explains why (CA-24). The app has **no** PIN or pattern of its own. Until the native module exists, `DeviceSecurityInspector` reports complexity as `unknown` and `resolveLocalAuthMethod` treats it as not acceptable ([ADR-001](ADR-001-mobile-app.en.md)).
2. **Lock on every entry or return to the foreground**, with no background grace timers.
3. **Code rotation** (the same code in the QR and in the typeable value, [ADR-016](ADR-016-web-verification-and-manual-code.en.md)) every **120 s**, with a **125 s** TTL (interval plus a 5 s grace; configurable), up to a continuous **5 min** window. After that, renewal stops and biometrics is required again. The rotation timer counts from the **last issuance**: a manual refresh issues a new code with its own validity and restarts the timer, so the next automatic rotation happens a full interval after the refresh and never collides with the 10 s minimum between issuances (RF-04). Neither refreshes nor rotations extend the 5 min window.
4. **Device session with no time expiry.** The collaborator types username and password only on the device's first access, and changes the generated password (initial or regenerated) at that moment. The long-lived session credential is stored in `SecureSessionStore` (Android Keystore, `requireAuthentication`) and is used to obtain short-lived *access tokens*.
5. **One active session per collaborator on the server:** a sessions table with a partial unique constraint. Each session has an id, device, creation date and revocation date. The phone's credential and the *access tokens* carry the session id.
6. **Revocation** in the same transaction as its cause: when signing in on another device (the new session replaces the previous one) and when the password is regenerated. The revoked device gets `401` on its next call and goes back to sign-in. After the transaction commits, the revoking handler deletes the collaborator's current code and its pointer in Redis (the atomic operation in [ADR-010](ADR-010-identifiers-and-qr-tokens.en.md) §6) and invalidates their status/session cache (point 7): codes issued by the revoked device are rejected even if they have not expired (CA-43). If Redis fails, the deletion is retried a bounded number of times and the failure is logged; at worst the residual code expires with its TTL (125 s with the defaults).
7. **Every code issuance or renewal** checks that the collaborator is active and that their session is still active. This lookup can be cached in Redis per collaborator; the cache is deleted when the session is revoked and whenever the collaborator moves to a status that does not allow issuance (suspended or retired), in that change's handler after the transaction commits. The next renewal thus reads the current status and is rejected (CA-05, CA-26). Client verification still checks the collaborator's status (CA-15).
8. **Passkeys on mobile: deferred.** They require a native library that Expo Go does not include. When added, they will be an alternative to the password for signing in on the device, with the same `PasskeyVerifier` and RP ID as the web ([ADR-013](ADR-013-passkey-second-factor-for-admin-web.en.md)). The RP domain will have to publish `/.well-known/assetlinks.json` with the fingerprint of the app's signing certificate.

## Consequences

- The state machine does not depend on background timers, and both each QR's validity and the issuance window are bounded.
- No repeated passwords: local security relies on the operating system's biometrics.
- Because the session does not expire, revoking access depends on the backend: regenerating the password or signing in on another phone closes the session and invalidates the current code immediately; suspending or retiring the collaborator leaves the session open, but stops issuance from the next renewal and makes their codes fail verification.
- The MVP needs no native module. Collaborators whose phones lack Class 3 biometrics have no Collaborator mode until the later iteration.
- A collaborator who changes phones without access to the old one only needs their password. If they forgot it, Human Resources – Manager regenerates it.
