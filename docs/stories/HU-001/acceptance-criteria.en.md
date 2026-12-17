# HU-001 · Acceptance criteria

> English translation of [acceptance-criteria.es.md](acceptance-criteria.es.md). The Spanish version is the source of truth. · Story: [README.en.md](README.en.md)

*Given / When / Then* format. Times (120 s rotation, 125 s expiry, 5 min window) are the values suggested by the FRs and must be configurable; tests use a controlled clock. There are no criteria for the still unanswered [open questions](functional-requirements.en.md#open-questions). In the minimum deliverable, mobile app criteria are verified **on Android only** (ADR-001).

## Mode selection

### CA-01: Choose a mode at startup (RF-01)
- **Given** the app is opened for the first time on a device,
- **when** it finishes loading,
- **then** it asks to choose between **Client** and **Collaborator** before showing any other screen.

### CA-02: Remember and switch the mode (RF-01)
- **Given** the user chose a mode and asked to remember it,
- **when** they open the app again,
- **then** it goes straight into that mode, and they can switch to the other mode from within the app without reinstalling it.

## Collaborator authentication

### CA-03: First access with username and password (RF-10)
- **Given** an onboarded, active collaborator and a device where they never signed in,
- **when** they enter their correct username and password,
- **then** they enter Collaborator mode (on their first sign-in to the system, after changing the password: CA-22) and the app enables local authentication for later accesses.

### CA-04: Wrong credentials (RF-10, RNF-SEG-03)
- **Given** an unknown user, a wrong password, or empty or whitespace-only fields,
- **when** they try to sign in,
- **then** access is rejected with the same message in every case (without revealing whether the user exists) and no QR is issued.

### CA-05: Inactive collaborator (RF-07, RF-10)
- **Given** a suspended or terminated collaborator,
- **when** they sign in or, with an earlier session, request a temporary code,
- **then** the backend rejects the request and issues no code.

### CA-06: Later accesses with level 3 biometrics (RF-02, RF-10)
- **Given** a collaborator with a valid session on a device with level 3 biometrics,
- **when** they open the app in Collaborator mode,
- **then** they are asked for biometrics (not the password) and, if it passes, they see their badge.

### CA-07: Weak biometrics rejected (RF-02, RNF-SEG-02)
- **Given** a device whose only biometric method is weak (e.g. 2D face unlock, Class 2 or lower on Android),
- **when** the collaborator tries to authenticate with biometrics,
- **then** the app does not accept that method and shows neither the badge nor the QR (CA-24).

### CA-08: Lock on returning to the foreground (RF-03)
- **Given** a collaborator viewing their badge,
- **when** the app goes to the background and comes back to the foreground, however much time has passed,
- **then** the badge and the QR are hidden and local authentication (level 3 biometrics) is required before showing them or resuming rotation.

### CA-22: Mandatory change of a generated password (RF-10, RF-11)
- **Given** a collaborator with a system-generated password (initial or regenerated),
- **when** they sign in for the first time,
- **then** they must set a new password before seeing their badge, and the initial password stops working.

### CA-23: The device session does not expire (RF-10)
- **Given** a collaborator who has already signed in on a device,
- **when** they open the app again days later, or after closing it or restarting the device,
- **then** they are not asked for username or password, only for local authentication.

### CA-24: Android without level 3 biometrics (RF-02, ADR-002)
- **Given** an Android device without level 3 biometrics set up,
- **when** the collaborator tries to enter Collaborator mode,
- **then** the mode is unavailable, the app offers no PIN, pattern or password as an alternative, and explains why and what the device needs.

## Badge and QR

### CA-09: Badge with an opaque QR (RF-04, RNF-SEG-01)
- **Given** an authenticated active collaborator in the foreground,
- **when** the badge is shown,
- **then** they see their photo, first name, last name and minimal data next to a QR whose content is only an opaque code, with no readable personal data.

### CA-10: QR rotation (RF-04)
- **Given** the badge visible in the foreground within the allowed window,
- **when** 120 s pass,
- **then** the code (in the QR and the typeable one) is replaced with a new one; each code expires 125 s after being issued, and automatic rotations produce no audit events.

### CA-11: End of the continuous window (RF-05)
- **Given** the collaborator authenticated and the badge has been in the foreground for 5 min,
- **when** that time is reached,
- **then** rotation stops, the QR is hidden and local authentication is required to continue.

### CA-27: Issuing a code invalidates the previous one (RF-04)
- **Given** a valid, unconsumed QR,
- **when** the collaborator refreshes it or the app rotates it,
- **then** scanning or typing the previous code is rejected even before it expires, and the new one verifies correctly.

### CA-25: Manual QR refresh (RF-04, RF-07)
- **Given** the badge unlocked within the 5 min window, whose QR has just been consumed by a client,
- **when** the collaborator does nothing,
- **then** the QR is not replaced until the next rotation; and **when** they press the refresh button, a new code with full validity is shown immediately, the next automatic rotation happens a full interval (120 s) after the refresh, and the 5 min window is not extended.

### CA-29: Refresh limit (RF-04)
- **Given** a code was issued for the collaborator less than 10 s ago,
- **when** they request another refresh (from the app or by calling the API directly),
- **then** the backend rejects it without issuing a code, the app keeps the button disabled until the interval passes, and neither the refresh nor the rejection produce audit events.

## Verification by the client

### CA-12: Successful verification without signing in (RF-06, RNF-SEG-01, RNF-PRI-01, RNF-UX-01)
- **Given** a valid, unconsumed QR of an active collaborator,
- **when** a client, without signing in, scans it in Client mode,
- **then** they see the profile returned by the backend: photo, first name, last name, minimal identification data and verification seal, and nothing else.

### CA-13: Single-use code (RF-07)
- **Given** a QR that has already been scanned once,
- **when** this or another client scans or types it again, even before it expires,
- **then** verification is rejected and no collaborator data is shown.

### CA-14: Expired code or screenshot (RF-07)
- **Given** a code issued more than 125 s ago (for example, a shared screenshot),
- **when** it is scanned,
- **then** verification is rejected and no collaborator data is shown.

### CA-15: Collaborator deactivated after the code was issued (RF-07)
- **Given** a valid QR whose collaborator was suspended or terminated after issuance,
- **when** it is scanned,
- **then** verification is rejected.

### CA-16: Optional location (RF-08, RNF-PRI-01)
- **Given** a client who denies the location permission,
- **when** they scan a valid QR,
- **then** verification completes exactly as with the permission; if they grant it, the location is attached as verification context.

## Audit

### CA-17: Events audited in two tiers (RF-09)
- **Given** a sign-in, a lock, a verification (successful or rejected), a collaborator onboarding or status change,
- **when** it happens,
- **then** an event with an `event_id` is published, and a lightweight record in PostgreSQL and a detailed one in the immutable object archive are written, both with the same `event_id`.

### CA-18: Audit does not block (RF-09, RNF-RND-01)
- **Given** RabbitMQ or an audit consumer is unavailable,
- **when** a client verifies a valid QR,
- **then** verification responds normally, with no noticeable increase in latency.

## Collaborator management

### CA-19: Onboarding by authorized staff (RF-11)
- **Given** an authenticated user with the Administrator or Human Resources – Manager role,
- **when** they onboard a collaborator with valid data,
- **then**, from the web interface, the collaborator is registered as active, Human Resources sees their random initial password, the collaborator can sign in (CA-03, CA-22), and the onboarding is audited (CA-17), with the password appearing neither in logs nor in the audit.

### CA-28: Random initial passwords (RF-11, ADR-012)
- **Given** two onboarded collaborators,
- **when** their initial passwords are compared,
- **then** they are different, neither follows a predictable pattern, and both comply with the password policy.

### CA-30: Regenerating a forgotten password (RF-11)
- **Given** a collaborator who forgot their password,
- **when** Human Resources – Manager regenerates it from the web interface,
- **then** a new random password is shown, the previous one stops working, the collaborator's device session is closed (it returns to the sign-in screen and can no longer issue codes), the collaborator must change it on sign-in (CA-22), and the action is audited without the password.

### CA-31: Expiry of generated passwords (RF-11)
- **Given** an unused generated password (initial or regenerated),
- **when** the collaborator tries to sign in with it after the end of the day it was generated,
- **then** sign-in is rejected and Human Resources must regenerate it.

### CA-20: Restricted admin access (RF-11)
- **Given** an onboarding request without authentication, or from an authenticated user with neither the Administrator nor the Human Resources – Manager role (for example, a collaborator or Human Resources – Viewer),
- **when** it is sent,
- **then** it is rejected (`401` without authentication, `403` without the role) and no collaborator is registered. A collaborator cannot sign in to the web interface either.

### CA-21: Invalid onboarding data (RF-11, RNF-SEG-03)
- **Given** an authenticated Administrator or Human Resources – Manager user,
- **when** they send an onboarding with empty required fields (username, given names, family names, corporate email, employee number or job title), whitespace-only values, values outside length limits, an email, username or employee number with an invalid format, or unexpected properties,
- **then** it is rejected with `400` and the list of every error, and nothing is registered.

### CA-63: Unique collaborator data (RF-11)
- **Given** a registered collaborator,
- **when** an Administrator or Human Resources – Manager onboards another one with the same username, corporate email or employee number, even in a different case,
- **then** it is rejected with `409` naming the repeated value and nothing is registered; **and if** two onboardings with the same value arrive at once, only one is registered.

### CA-26: Editing and status change (RF-11, RF-07)
- **Given** an Administrator or Human Resources – Manager user signed in to the web interface,
- **when** they edit a collaborator's data or suspend or terminate them,
- **then** the change is saved and audited (CA-17); if they suspended or terminated them, from then on no new codes are issued for them (CA-05) and their valid codes are rejected when scanned (CA-15).

## Web interface access

### CA-32: Mandatory second factor (RF-12, ADR-013)
- **Given** an admin user (any Human Resources role or Administrator) with a registered passkey,
- **when** they enter a correct username and password,
- **then** they must complete verification with their passkey before gaining access; without it, or with another user's or another domain's passkey, access is rejected.

### CA-33: Passkey registration on first sign-in (RF-12)
- **Given** an admin user with no registered passkey,
- **when** they sign in for the first time,
- **then** they must register a passkey before using any function of the interface.

### CA-34: First-Administrator wizard (RF-12)
- **Given** a freshly deployed system with no Administrator,
- **when** the web interface is opened,
- **then** a wizard asks for the server code, username, email and password and registers the passkey; with the correct code, when it finishes exactly one Administrator exists and the wizard is no longer available; **and if** two correct submissions arrive at once, only one creates the Administrator and the other gets `409` (ADR-014 §6).

### CA-36: Invalid server code (RF-12)
- **Given** the first-Administrator wizard,
- **when** it is submitted without a code or with a wrong code, or the server has no code configured,
- **then** no account is created and the code never appears in HTTP responses or logs. (Single use, expiry and attempt limits: pending before production, ADR-014.)

### CA-35: The wizard is no longer available (RF-12)
- **Given** at least one Administrator already exists,
- **when** someone tries to open the wizard or call its API,
- **then** the request is rejected and no account is created.

### CA-37: Several passkeys (RF-12)
- **Given** an authenticated admin user,
- **when** they register a second passkey,
- **then** they can sign in with either.

## Admin accounts

### CA-38: Admin user list (RF-11)
- **Given** an authenticated Administrator or Human Resources – Manager,
- **when** they open the admin account list,
- **then** they see the admin users with their roles, including Administrators. For Human Resources – Viewer the list does not exist in the interface and the API answers `403`.

### CA-39: Creating admin accounts (RF-11)
- **Given** an authenticated Administrator,
- **when** they register a Human Resources – Viewer, Human Resources – Manager or another Administrator account,
- **then** the account is created with that role, the Administrator sees its random initial password once (it must be changed on first sign-in and expires at the end of the day, as in CA-22 and CA-31), it must register its passkey on first sign-in (CA-33), and the creation is audited without the password.

### CA-40: Last Administrator (RF-11)
- **Given** a single active Administrator,
- **when** someone tries to remove their role or deactivate them,
- **then** the operation is rejected.

### CA-41: Human Resources – Viewer is read-only (RF-11)
- **Given** a user with the Human Resources – Viewer role,
- **when** they view collaborators, or try to create, edit, suspend, terminate, regenerate a password or view admin accounts (from the interface or by calling the API),
- **then** viewing works and everything else is rejected with `403`; the interface does not show those actions.

## Collaborator device

### CA-42: Withdrawn
Passkeys in the mobile app were left out of the minimum deliverable ([ADR-001](../../adr/ADR-001-mobile-app.en.md)). The identifier is not reused.

### CA-43: One device per collaborator (RF-10, ADR-002)
- **Given** a collaborator with an open session on device A,
- **when** they sign in on device B,
- **then** A's session is closed automatically: A returns to the sign-in screen on its next call, cannot issue codes, and codes issued by A are rejected.

## Administrator enablement and recovery

### CA-44: Human Resources – Manager creates Human Resources accounts (RF-11)
- **Given** an authenticated Human Resources – Manager user,
- **when** they create a Human Resources – Viewer or Human Resources – Manager account, or enable or disable a Human Resources account,
- **then** the change is applied (a new account is enabled with that role and its creator sees its random initial password once) and audited without the password.

### CA-45: An Administrator created by Human Resources stays pending (RF-11)
- **Given** an authenticated Human Resources – Manager user,
- **when** they create an Administrator account,
- **then** it stays **pending enablement**: it has no password (Human Resources receives none), it cannot sign in, and any Human Resources attempt to enable it or to reactivate a disabled Administrator (from the interface or the API) is rejected with `403`.

### CA-46: Human Resources – Manager disables an Administrator (RF-11)
- **Given** two enabled Administrators,
- **when** Human Resources – Manager disables one,
- **then** that account can no longer sign in and the change is audited; a later attempt to disable the last enabled Administrator is rejected (CA-40).

### CA-47: An Administrator enables another (RF-11)
- **Given** an enabled Administrator and a pending or disabled Administrator account,
- **when** they enable it,
- **then** that account can sign in (registering its passkey on first sign-in, CA-33) and the change is audited. If it was pending, its random initial password is generated at that moment and only the enabling Administrator sees it.

### CA-48: Recovery disabled by default (RF-12, ADR-014)
- **Given** a server without recovery enabled in its configuration,
- **when** someone calls the recovery routes,
- **then** they answer `404` and no code is accepted.

### CA-49: Recovery with the server code (RF-12, ADR-014)
- **Given** recovery is enabled and there is a pending Administrator account, or an Administrator who knows their password but lost their passkeys,
- **when** the valid server code is submitted,
- **then** the pending account is enabled (showing its random initial password only in that response) or the new passkey is registered, and the action is audited. Recovery does not allow creating users or changing roles.

### CA-50: Withdrawn
It referred to the **server code** of the first-Administrator wizard and recovery, not to QR codes. Rejecting it when expired or reused is pending before production ([ADR-014](../../adr/ADR-014-admin-setup-and-recovery-code.en.md)). The identifier is not reused. Expired, already used or replaced QR codes are **always** rejected: CA-13, CA-14 and CA-27 still apply.

### CA-51: Resetting another admin user's passkeys (RF-11)
- **Given** an enabled Administrator and another admin user with registered passkeys,
- **when** the Administrator resets their passkeys,
- **then** the user's passkeys are deleted, the user must register a new one on their next sign-in (CA-33), the Administrator neither sees nor receives any passkey, and the action is audited. Human Resources cannot do it (`403`).

## Public and admin API separation

### CA-52: Admin routes do not exist in the public API (RNF-SEG-04, ADR-009)
- **Given** the public API is running,
- **when** any admin route is called (collaborator or account management, first-Administrator wizard, recovery), with or without valid credentials,
- **then** it answers `404`, the same as for a nonexistent route, and its OpenAPI contract includes none of those routes.

### CA-53: One API's credentials do not work on the other (RNF-SEG-04, ADR-009)
- **Given** a valid collaborator device credential and a valid admin session,
- **when** the device credential is used on the admin API or the admin session on the public API,
- **then** it is rejected with `401`.

## Device events

### CA-54: Auditing local device events (RF-09, ADR-004)
- **Given** a collaborator who authenticates locally, fails local authentication, or whose badge locks (on returning to the foreground or when the 5 min window ends),
- **when** the app has connectivity, immediately or later if it had none,
- **then** the event is recorded in both tiers with its `event_id`, with collaborator and session taken from the credential even if the body claims others; the collaborator never waits for the upload, and resending the same event does not duplicate the record.

## Web interface session

### CA-55: Web session lifetime (RF-12, ADR-015)
- **Given** an admin user who completed username, password and passkey,
- **when** they did not check "Keep me signed in" and close the browser or the inactivity period elapses, or they checked it and the absolute cap is reached,
- **then** the next request answers `401` and they must sign in again; meanwhile, the credential lives only in a cookie the page's JavaScript cannot read.

### CA-56: Re-authentication and revocation (RF-12, ADR-015)
- **Given** an admin user with an open session who has not used their passkey in the last 5 min,
- **when** they attempt a sensitive action (creating or enabling an Administrator, resetting passkeys, regenerating a password, changing a role),
- **then** they are asked for the passkey before it runs; and **when** their account is disabled or their passkeys are reset, all their open sessions answer `401` on the next request.

## Browser verification

### CA-57: Scanning the QR without the app (RF-13)
- **Given** a client without the app and a valid QR of an active collaborator,
- **when** they scan it with their phone's camera or from the verification web app,
- **then** they see in the browser, without signing in, the same record as in CA-12, and the code is not written to any server log.

### CA-58: Typing the code (RF-13)
- **Given** a badge showing a valid code next to its QR,
- **when** the client types it in the verification web app (upper or lower case, with or without the hyphen),
- **then** they see the collaborator's record and the code is consumed: scanning the QR afterwards, which holds the same code, is rejected, and vice versa. An expired, used or replaced code is rejected just like in CA-13, CA-14 and CA-27.

### CA-59: Code guessing attempts (RF-13, RNF-SEG-05)
- **Given** a single origin sending wrong codes,
- **when** it exceeds the configured attempt limit,
- **then** its next code verifications are rejected with `429` without looking up any code; before the limit, all rejections get the same response, and the store never contains the readable code.

### CA-60: Code format configurable by the company (RF-13, RNF-SEG-05)
- **Given** a deployment with no format configuration,
- **when** a code is issued,
- **then** it has 4 alphanumeric characters with no special characters, the badge shows it under the QR with its remaining time, and at startup the server logs a warning that the length is below the one recommended for production; **and given** the company configures another length, the following codes use it; **and given** it disables typing, the following codes are long, the badge shows only the QR, and the verification web app only offers scanning.

### CA-61: Embedded verification web app (RF-13)
- **Given** a deployment that allows the company's public website as an origin,
- **when** that website embeds the verification web app via iframe, with camera permission, on a computer with a webcam,
- **then** the client can scan the QR or type the code from the iframe; and if another, unauthorized site tries to embed it, the browser does not show it.

### CA-62: Prompt to compare the photo (RF-06, RF-13, RNF-UX-01)
- **Given** a successful verification, in the app's Client mode or in the verification web app,
- **when** the collaborator's record is shown,
- **then** next to the photo returned by the server there is an always-visible prompt to compare that photo with the person present (text configurable per deployment, which cannot be hidden).
