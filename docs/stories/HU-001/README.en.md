# HU-001: Verifiable digital badge (Client / Collaborator)

> English translation of [README.es.md](README.es.md). The Spanish version is the source of truth.

**Status:** Being defined · **Type:** Lab (personal project)

## Description

- **As a** collaborator, **I want** to present a digital badge with an ephemeral QR code protected by strong biometrics, **so that** a client can confirm my identity during a visit.
- **As a** client, **I want** to scan that QR without signing up and see the collaborator's official profile issued by the server, **so that** I know the person visiting me is who they claim to be.

## Scope

| In scope | Out of scope (later phases) |
| --- | --- |
| Single mobile app with Client / Collaborator mode selection | Client authentication |
| Strong collaborator biometrics on every entry to the foreground | Associating the verification with a specific client |
| Ephemeral opaque code, the same in the QR and for typing (120 s rotation, 125 s TTL, 5 min max window; format configurable per company) | Mandatory location |
| Backend verification: validity, consumption and active employment status | Prior validation of an authorized visit |
| Optional client location (non-blocking) | |
| Two-tier asynchronous audit via RabbitMQ | |
| Collaborator access with username and password (mandatory change of the initial one); then level 3 biometrics; non-expiring session | Sending the initial password to the corporate email |
| Web interface (Angular) for Human Resources and Administrator: onboarding, editing and status changes of collaborators | Administrator reading the audit log |
| Single-use QR, with a rate-limited manual refresh button; issuing a new one invalidates the previous | |
| Mobile app on **Android** with level 3 biometrics, with platform ports | iOS app (prepared by design, not implemented or tested); device credential as an alternative on Android (native module) |
| Random initial password per collaborator (expires the same day; Human Resources can regenerate it), behind a provisioning port; mandatory corporate email | Corporate email invitation |
| Web interface with passkey second factor (several per user); first-Administrator wizard and recovery with a server code (secret in private configuration) | Server code hardening (pending before production) |
| Roles: Collaborator, Human Resources – Viewer, Human Resources – Manager, Administrator (several; Human Resources creates them pending, only an Administrator or recovery enables them) | |
| One device per collaborator, with a revocable session; mobile app with React Native + Expo, limited to Expo Go | Passkeys in the mobile app |
| Verification from any browser, without the app: by scanning the QR (phone or webcam) or typing a short code; lightweight web app embeddable via iframe in each company's website | Maintaining the companies' public websites |

## Story documents

| Document | Contents |
| --- | --- |
| [functional-requirements.en.md](functional-requirements.en.md) | Functional requirements `RF-01` … `RF-13`, out of scope, recorded decisions and open questions |
| [non-functional-requirements.en.md](non-functional-requirements.en.md) | Non-functional requirements by category (`RNF-<CAT>-NN`) |
| [acceptance-criteria.en.md](acceptance-criteria.en.md) | Acceptance criteria `CA-01` … `CA-63` (*Given / When / Then*) |

Related documents outside the story:

- Target architecture and stack: [`../../architecture/overview.en.md`](../../architecture/overview.en.md)
- Lessons from previous projects: [`../../architecture/reference-projects.en.md`](../../architecture/reference-projects.en.md)
- Decisions: [ADR index](../../../README.en.md#adr-index). All accepted: [`ADR-001`](../../adr/ADR-001-mobile-app.en.md) to [`ADR-023`](../../adr/ADR-023-chosen-passwords-sign-in-limits-and-setup-flow.en.md).

## History

The original files `HU-001.1` (requirements + ADRs) and `HU-001.2` (architecture + stack) are kept unchanged in [`archive/`](archive/). Their content was distributed as follows:

| Source | Destination |
| --- | --- |
| HU-001.1 §1 (RF-01 … RF-09) | `functional-requirements` |
| HU-001.1 §2 (RNF-01 … RNF-05) + HU-001.2 §3 (RNF-ARC/SEG/RND/ESC/MNT/UX) | `non-functional-requirements` (consolidated; see traceability table) |
| HU-001.1 §3 (ADR-001 … ADR-005) | `docs/adr/` |
| HU-001.2 §1–2 (layers, mapping, mobile, stack) | `docs/architecture/overview` |
