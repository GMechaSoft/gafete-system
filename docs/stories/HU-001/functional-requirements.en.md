# HU-001 · Functional requirements

> English translation of [functional-requirements.es.md](functional-requirements.es.md). The Spanish version is the source of truth. · Story: [README.en.md](README.en.md)

## RF-01: Unified mode selection (Client / Collaborator)

* When the unified application starts, the user must be able to choose to operate as **Client** or **Collaborator**.
* The selection may be remembered as a local preference for future launches, while still allowing the user to switch modes when needed.

Related decision: [ADR-001](../../adr/ADR-001-mobile-app.en.md).

## RF-02: Strong biometric authentication for the collaborator

* **Collaborator** mode must require high-level, hardware-backed biometric authentication (e.g. hardware fingerprint sensor or Face ID on compatible 3D/TrueDepth hardware).
* The system must reject weak or purely optical/2D biometric methods without equivalent security backing (such as basic face unlock on tablets without a suitable sensor).
* **Android (minimum deliverable):** only level 3 biometrics is accepted.
* **Android (later iteration):** if the device has no level 3 biometrics, the **device lock credential** (the operating system's, not the app's) with **high complexity** will be accepted: a PIN of at least 8 digits with no repeating or ordered sequences, or an alphabetic or alphanumeric password of at least 6 characters; never patterns. It requires a custom native module ([ADR-002](../../adr/ADR-002-collaborator-authentication-and-device-session.en.md)).
* **iOS:** only biometrics (Face ID or Touch ID) is accepted; the passcode is not an alternative.
* If the device meets none of its platform's options, Collaborator mode is unavailable.
* Once the Android alternative is enabled, "strong biometric authentication" will include it in this document.

Related decisions: [ADR-002](../../adr/ADR-002-collaborator-authentication-and-device-session.en.md), [ADR-001](../../adr/ADR-001-mobile-app.en.md).

## RF-03: Lock on entering the foreground

* Every time the application enters or returns to the foreground in **Collaborator** mode, it must lock the badge and require strong biometric authentication before showing, activating or resuming QR code generation.

## RF-04: Time-based QR code generation and rotation

* Once authenticated in the foreground, the collaborator must be able to see their digital badge (photo, first name, last name and other defined minimal data) together with a QR code backed by a **unique temporary code**, the same one that can be typed (RF-13).
* While it stays in the foreground within the allowed window, the application must rotate the code periodically (suggested: **every 120 seconds**). Each code expires at the end of its interval plus a **5-second** grace. Both values are configurable.
* Issuing a new code (by rotation or refresh) **immediately invalidates the previous one**: at any moment the collaborator has at most one valid code.
* The collaborator has a button to **refresh** the QR, which issues a new code without waiting for the automatic rotation. It is only available with the badge unlocked and within the RF-05 window, and it does not extend that window. The refreshed code has its own full validity and restarts the rotation timer: the next automatic rotation happens one rotation interval after the refresh.
* Refresh is **rate-limited** to prevent abuse: at least **10 seconds** (suggested, configurable) must pass between two code issuances for the same collaborator. The backend enforces the limit; the app only disables the button meanwhile.
* Under the QR, the badge shows the **same code** written out, with its remaining time, for clients who cannot scan, unless the company has disabled typing (RF-13).
* Neither automatic rotations nor manual refreshes are recorded as audit events.

## RF-05: Continuous renewal limit and mandatory re-authentication

* After a biometric authentication, the system must allow continuous QR renewal only until a **maximum foreground renewal time** is reached (suggested: **5 minutes**).
* When that maximum time elapses, the application must stop automatic renewal, hide/invalidate the on-screen QR and require biometric authentication again to continue.

## RF-06: Scanning and verification from the client app (low friction)

* **Client** mode must allow scanning the collaborator's QR code without requiring login at this initial stage.
* On scanning, the client app must query the backend with the temporary code read and instantly display the collaborator's official information (photo, first name, last name, minimal identification data and verification status/seal).
* Verification is in person: whoever verifies must compare the photo returned by the server with the person in front of them, not only with what the collaborator's phone shows. The result screen says so visibly (this also applies to the verification web app, RF-13).

## RF-07: Validity, uniqueness and employment status control

* The backend must validate that the temporary code exists, has not expired and complies with the defined use/validity rule (preventing improper reuse or the use of expired/shared screenshots).
* The temporary code is **single-use**: the first lookup consumes it and any later lookup with the same code is rejected. Consuming a code does not generate another one automatically: a new verification uses the next rotation's code or one requested with the refresh button (RF-04).
* The backend must verify that the collaborator is active in the system; if suspended or terminated, it must prevent issuing new codes or reject the verification.

Related decision: [ADR-003](../../adr/ADR-003-redis-tokens-postgresql-master-data.en.md).

## RF-08: Optional context capture and future evolution

* The client flow may send optional context (such as geographic location if the user grants permission) without blocking verification if permission is denied.
* The design must allow for future evolution (in later phases) towards client authentication, associating the verification with a specific client, requiring location and prior validation of an **authorized visit**.

Related decision: [ADR-005](../../adr/ADR-005-progressive-extensibility.en.md).

## RF-09: Two-tier asynchronous audit

* Relevant auditable events (collaborator authentications/locks, QR scans/validations, collaborator onboarding, edits and status changes) must be sent asynchronously via **RabbitMQ** without blocking the main flow.
* Events that happen only on the device (local authentications and badge locks) are sent by the app to the backend in the background, without the collaborator waiting; without connectivity, they are sent later. The backend receives them and queues them for recording.
* A **lightweight audit** must be recorded in **PostgreSQL** for fast queries, and a **detailed audit** (including context/location when applicable) in an **immutable** store (S3-compatible object storage) that cannot be altered or deleted from the transactional database. The lightweight record is read through a database-engine-agnostic port, which the admin web app's queries will use (out of this story's scope). Each event must carry a correlation identifier (`event_id`).

Related decision: [ADR-004](../../adr/ADR-004-two-tier-async-audit.en.md).

## RF-10: Collaborator authentication against the backend

* The collaborator's first access on a device is done with **username and password**. On their first sign-in, and whenever they sign in with a password regenerated by Human Resources, they must change it before continuing.
* **One device per collaborator:** signing in on a new device automatically closes the previous device's session, which can no longer issue codes. Closing a session immediately invalidates the collaborator's current code.
* The device session **does not expire over time**: it only closes when signing in on another device or when Human Resources regenerates the password (RF-11). While open, the password is not requested again; later authentications (RF-03, RF-05) are local (RF-02).
* Only an authenticated, active collaborator, from their associated device, may request the issuance of temporary codes; suspending or terminating them stops issuance even if their session remains open (RF-07). Status is validated on every code issuance or renewal request.

Related decisions: [ADR-002](../../adr/ADR-002-collaborator-authentication-and-device-session.en.md), [ADR-001](../../adr/ADR-001-mobile-app.en.md).

## RF-11: Collaborator management and administrative roles

* There are four roles:

  | Role | Permissions in this phase |
  | --- | --- |
  | **Collaborator** | Only generate and show their own badge. No access to the admin interface. |
  | **Human Resources – Viewer** | Read-only access to **collaborators**: view their data and, for example, check whether they are still active. Does not see other admin users. Meant for apprentices or assistants. |
  | **Human Resources – Manager** | Onboard collaborators, edit their data, change their status (active, suspended, terminated) and regenerate their password. Create, enable and disable Human Resources accounts of both types. View the list of admin users with their roles. Create Administrator accounts **pending enablement** and **disable** Administrators. |
  | **Administrator** | Everything Human Resources – Manager can do, plus create already-enabled Administrators, **enable or reactivate** Administrators and **reset** other admin users' passkeys. In a later phase, also read the audit log. |

* There may be **several Administrators**, and there must always be **at least one enabled**: the system rejects disabling or removing the role from the last one, whoever asks.
* **Human Resources can never enable or reactivate an Administrator.** Only an enabled Administrator or the recovery procedure (RF-12) can. This way Human Resources cannot create its own Administrators.
* **Resetting passkeys** deletes the user's registered passkeys; on their next sign-in they register a new one (RF-12). The Administrator never sees or can use someone else's passkeys: a passkey's private part never leaves the user's device.
* The first Human Resources account is registered by an Administrator; afterwards, Human Resources – Manager can create others.
* Admin accounts also receive a **random initial password**, under the same rules as collaborators' (mandatory change on first sign-in, expiry at the end of the day), seen only by whoever creates the account. For an Administrator created pending by Human Resources, it is generated when the account is **enabled** and only whoever enables it sees it; Human Resources never knows it ([ADR-012](../../adr/ADR-012-initial-access-provisioning-port.en.md)).
* Human Resources and Administrator work from a **web interface** (RF-12).
* Onboarding records, all mandatory: **username**, **given names**, **family names**, **corporate email**, **employee number** and **job title**. Human Resources chooses the username, which is independent of the email and is what the collaborator signs in to the app with (RF-10).
* The username, the corporate email and the employee number are never repeated across collaborators, ignoring case ([ADR-021](../../adr/ADR-021-collaborator-onboarding.en.md)).
* How the photo shown on the badge and on the verified record (RF-04, RF-06) is recorded is decided in an ADR of its own, before the verification use case.
* When a collaborator is onboarded, the system generates a **random initial password, distinct for each one**, which they must change on their first sign-in (RF-10).
* If a collaborator forgets their password, Human Resources – Manager can **regenerate** it: another random one is issued under the same rules and **the collaborator's device session is closed**.
* Every generated password (initial or regenerated) **expires at the end of the day** it was generated (system's configured time zone) if it has not been used to set a new one.
* Initial access is delivered through a port, so that in an upcoming phase an email account can be connected and the collaborator sent an invitation with which they create their password from scratch, with no generated password ([ADR-012](../../adr/ADR-012-initial-access-provisioning-port.en.md)).
* Onboarding, edits, status changes, password regenerations and admin account changes are auditable events (RF-09).

Related decisions: [ADR-011](../../adr/ADR-011-angular-admin-web.en.md), [ADR-012](../../adr/ADR-012-initial-access-provisioning-port.en.md), [ADR-014](../../adr/ADR-014-admin-setup-and-recovery-code.en.md), [ADR-021](../../adr/ADR-021-collaborator-onboarding.en.md).

## RF-12: Web interface access, first Administrator and recovery

* Access to the web interface requires username and password plus a **second factor with a passkey**, which may be stored on an Android or iOS device or any other passkey store (password manager, physical security key).
* Each user may register **several passkeys**. An admin user without a registered passkey (new, or with their passkeys reset) must register one on their next sign-in, before using any function.
* **Server code:** a secret defined in the server's environment variables or private configuration. If undefined, neither the wizard nor recovery is available. In the minimum deliverable, whoever has access to that configuration can create or enable an Administrator.
* **First Administrator:** while no Administrator exists, the web interface shows a wizard asking for the server code, username, email and password, and registers the passkey. As soon as an Administrator exists, the wizard is no longer available.
* **Administrator recovery:** disabled by default; only enabled when starting the application with the corresponding option in its configuration. With the server code it only allows enabling a pending Administrator account or registering a new passkey for an existing Administrator who knows their password.
* **Procedure when an Administrator disappears:** Human Resources – Manager creates the new Administrator's account (pending); an enabled Administrator enables it or, if none is available, someone with server access enables recovery and enables it with the code.
* **Web session:** at sign-in the user may check **"Keep me signed in"**. Unchecked, the session ends when the browser closes or after a period of inactivity (suggested: 30 min); checked, it lasts while in use, up to a maximum (suggested: 30 days). Sensitive actions (creating or enabling Administrators, resetting passkeys, regenerating passwords, changing roles) ask for the passkey again if it was not used in the last few minutes (suggested: 5 min). Disabling the account, resetting its passkeys, changing its role or its password closes all its sessions.

Related decisions: [ADR-013](../../adr/ADR-013-passkey-second-factor-for-admin-web.en.md), [ADR-014](../../adr/ADR-014-admin-setup-and-recovery-code.en.md), [ADR-015](../../adr/ADR-015-admin-web-session.en.md).

## RF-13: Browser verification, without the app

* A client without the app, or who does not want to install it, can verify the collaborator from **any browser**: by scanning the QR (with their phone's camera, from the page itself, or with a computer's webcam, e.g. at a reception desk) or by **typing the code** the badge shows next to the QR. Both options are always available on the same screen.
* The verification web app can be opened directly or **embedded** in each company's public website (e.g. a "Verify collaborator" section), only on the sites the deployment allows. The system does not maintain that website; each company integrates it with an HTML snippet.
* **A single code:** the QR holds the same code that is shown for typing, under the same timing, expiry and single-use rules (RF-04, RF-07). Using it, by scanning or typing, consumes it.
* **Format:** the code is always **alphanumeric** (letters and digits, no special characters or characters that get confused, case-insensitive). Each company configures whether manual typing is allowed and the length. Default: typing enabled, **4 characters**. Without typing, the code is long and impossible to guess, and can only be scanned.
* If the client has little time left to type it, the collaborator can refresh the code (RF-04) to get one with the full interval.
* The server never stores the readable code, only a derived value that allows checking it (RNF-SEG-05).
* Web verification shows the same record as the app (RF-06), requires no sign-in, and location is optional (RF-08).

Related decisions: [ADR-010](../../adr/ADR-010-identifiers-and-qr-tokens.en.md), [ADR-016](../../adr/ADR-016-web-verification-and-manual-code.en.md).

## Out of scope for this story

* The Administrator reading the audit log.
* Corporate email invitation from an account configured in the app (the port is prepared, ADR-012).
* Device credential as an alternative to biometrics on Android (requires a native module, ADR-002).
* Passkeys for signing in to the mobile app (they require a native library outside Expo Go, ADR-001).
* **Pending before going to production:** hardening the server code and the first-Administrator wizard (single use, expiry, attempt limits, protection against intruders with server access) ([ADR-014](../../adr/ADR-014-admin-setup-and-recovery-code.en.md)).
* Registering a new passkey after a reset through an email invitation. Until then, after a user's passkeys are reset, whoever knows their password can register the new passkey: a known risk accepted in this phase.
* iOS app: the minimum deliverable is Android only; the app is designed with platform ports so iOS can be implemented later ([ADR-001](../../adr/ADR-001-mobile-app.en.md)).
* What RF-08 lists as future evolution.

## Recorded decisions

Product owner's answers (2026-12-04; collaborator data, 2026-12-06; passwords and sign-in attempts, 2026-12-28). Each row holds the current decision on a topic; details are in the cited RF or ADR.

| Topic | Decision | Reflected in |
| --- | --- | --- |
| QR token use | Single use. The client's lookup is a *command* that consumes the token. | RF-07 |
| Previous code when a new one is issued | It is invalidated: there is only one valid code per collaborator. | RF-04 |
| Consumed QR | Not replaced automatically. The collaborator has a refresh button, which is not audited and is rate-limited to prevent abuse. | RF-04, RF-07 |
| Collaborator access from the device | Username and password on first access; afterwards, local authentication only. The session does not expire. One device per collaborator: signing in on another one or regenerating the password closes the previous session. | RF-02, RF-10, ADR-002 |
| Accepted local authentication | MVP: Class 3 biometrics only. In a later iteration, with a native module, Android will also accept a high-complexity device credential (no patterns). iOS: biometrics only. | RF-02, ADR-002 |
| Passkeys in the mobile app | Not in the MVP, because Expo Go does not support them; deferred to a later iteration. | RF-10, ADR-002 |
| Initial credentials | Random password per collaborator, with a mandatory change on first sign-in. A port will later allow sending an email invitation. | RF-10, RF-11, ADR-012 |
| Forgotten password | Human Resources – Manager regenerates it. Generated passwords expire the same day. | RF-10, RF-11 |
| Corporate email | Mandatory at onboarding. | RF-11 |
| Collaborator data | Username, given names, family names, corporate email, employee number and job title, all mandatory. Username, email and employee number are unique, ignoring case. | RF-11, ADR-021 |
| Collaborator username | A username of its own, chosen by Human Resources, independent of the email and the employee number. | RF-10, RF-11, ADR-021 |
| Passwords chosen by the user | From 12 to 128 characters, no composition rules; common passwords are rejected. | RF-10, RF-11, RF-12, ADR-023 |
| Failed sign-in attempts | Limit per account and per IP with a progressive wait, no permanent lockout. | RF-10, RF-12, ADR-023 |
| Collaborator photo | Its storage, formats and upload are decided in an ADR of its own, before the verification use case. | RF-04, RF-06, RF-11 |
| Mobile platforms and tooling | Android only, with React Native + Expo and limited to Expo Go modules. Platform ports to add iOS later. | ADR-001 |
| Channel for Human Resources and Administrator | Web interface in Angular 21 or later. | RF-11, ADR-011 |
| Roles and permissions | Collaborator, Human Resources – Viewer, Human Resources – Manager and Administrator, with the permissions in RF-11. There may be several Administrators and at least one must always stay enabled; Human Resources never enables Administrators. Resetting passkeys deletes them and the Administrator never sees them. | RF-11 |
| Second factor on the web | Passkey; several per user are allowed. | RF-12, ADR-013 |
| First Administrator and recovery | Web wizard while no Administrator exists; recovery disabled by default. Both require the server code from the private configuration. Its hardening is pending before production. | RF-12, ADR-014 |
| Current code when the device session closes | Deleted immediately from the ephemeral store. | RF-10, ADR-002, ADR-010 |
| Collaborator status change | Status is validated on every code renewal; suspending or terminating deletes the collaborator's status cache. | RF-07, RF-10, ADR-002 |
| Client without the app or a camera | Verification from any browser, by scanning the QR (phone or webcam) or typing a short code that the server keeps only as a derived value. | RF-13, ADR-016 |
| QR code and typeable code | A single code, under the same timing, expiry and single-use rules. It rotates every 120 s and expires 5 s later (configurable). | RF-04, RF-13, ADR-016 |
| Code format | Always alphanumeric, with no special characters. Each company configures whether typing is on and the length. Default: 4 characters. | RF-13, ADR-016 |
| Verification web app | Lightweight, in React, embeddable via iframe in each company's public website; the system does not maintain those websites and can be sold to any company. | RF-13, ADR-016 |
| Admin accounts' initial password | Random, under the same rules as collaborators'. A pending Administrator's is generated on enablement, never at creation. | RF-11, ADR-012 |
| Web interface session | Optional "Keep me signed in", with an absolute cap; credential in an HttpOnly cookie backed by a revocable server-side session; sensitive actions ask for the passkey again. | RF-12, ADR-015 |
| Device audit events | The app sends them to a backend endpoint, outside the core, which queues them in RabbitMQ for the worker to record. | RF-09, ADR-004 |
| Refresh and rotation timer | A refresh obtains a new code with full validity and restarts the rotation timer. | RF-04, ADR-002 |
| Deployment | One per company that buys the software; no multi-tenancy. | RF-13, ADR-016 |
| Photo comparison | The result screen tells the verifier to compare the server's photo with the person present. | RF-06, RF-13, ADR-016 |

## Open questions

There are no open questions at the moment.
