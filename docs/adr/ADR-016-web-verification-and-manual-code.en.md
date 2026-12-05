# ADR-016: Browser verification: a lightweight React web app, embeddable via iframe, and a single configurable code

> English translation of [ADR-016-web-verification-and-manual-code.es.md](ADR-016-web-verification-and-manual-code.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-05 · **Related:** HU-001 (RF-04, RF-05, RF-06, RF-07, RF-08, RF-13), RNF-SEG-01, RNF-SEG-05, RNF-UX-01, [ADR-002](ADR-002-collaborator-authentication-and-device-session.en.md), [ADR-005](ADR-005-progressive-extensibility.en.md), [ADR-008](ADR-008-error-taxonomy-and-http-mapping.en.md), [ADR-009](ADR-009-backend-architecture.en.md), [ADR-010](ADR-010-identifiers-and-qr-tokens.en.md)

## Context

- A client may not have the app, not want to install it, or have no camera (RF-13). They must be able to verify from any browser, by scanning the QR or typing the code.
- The software may be sold to different companies. Each one will want to offer verification on its own public website (e.g. a "Verify collaborator" section), which we neither maintain nor control, and each will have its own security requirements.
- A client's reception desk may have a computer with a webcam: the QR can be scanned there too.
- Keeping two codes per issuance (a long one in the QR and a short one to type) adds no protection against guessing: an attacker always takes the weakest path, which is the typeable code. It only duplicates rules, timings and keys.
- A typeable code has little entropy, which brings two risks:
  - **Online guessing:** with *N* valid codes in a space of *S* values, each attempt succeeds with probability *N/S*. A hit shows some random collaborator's record and consumes their code.
- **Threat model:** verification is in person. Reception scans or types the code and compares the photo and data returned by the server with the person in front of them (and with what their phone shows, which on its own is not trustworthy). So guessing a code **does not allow impersonating** anyone: the hit belongs to a random collaborator, whose photo does not match the impostor's, and the code cannot be reused. Two risks remain:
  - **Data exposure:** whoever guesses sees some collaborator's name and photo (RNF-PRI-01).
  - **Nuisance:** the guessed code is consumed, and if its owner is being verified at that moment, they must refresh it.
  - **Offline inversion:** if a plain SHA-256 of a short code is stored, anyone with a Redis dump recovers it by trying every value in seconds.
- Hashing is not encryption: the value never needs to be recovered, only checked. For a short code, the hash must use a secret key (HMAC) that does not live in Redis.

## Decision

1. **Lightweight React verification web app:** `apps/verify-web`, a React + Vite SPA with no server-side rendering, public and separate from the admin web app (which lives only on the internal network, [ADR-009](ADR-009-backend-architecture.en.md)). It imports only `@gafete/contracts`. It has no sign-in and no cookies. A single screen offers **scan** and, if typing is enabled, **type**. Location is optional (browser Geolocation API, [ADR-005](ADR-005-progressive-extensibility.en.md)).
2. **Embedding in third-party websites via iframe:**
   - The company pastes a snippet such as `<iframe src="https://<verification-domain>/embed" allow="camera; geolocation">` into its website. Neither does our code run on their page nor theirs on ours.
   - **Allowed origins come from the deployment's configuration**, via `Content-Security-Policy: frame-ancestors <list>`. Outside that list, the browser does not render the iframe, which protects against clickjacking. With no list configured, the web app can only be opened directly.
   - API calls leave from the `verify-web` origin, never from the host website: the public API only accepts that origin through CORS.
   - Inside the iframe, camera and location only work if the host website uses HTTPS and includes the `allow` attribute. Otherwise, the page offers to type the code.
   - Logo, colors and texts are configurable per deployment. **Each company that buys the software has its own deployment** (backend, databases, verification web app and configuration); there is no multi-tenancy.
3. **A single code per issuance:** the same value appears in the QR and, if typing is enabled, written under it. The QR holds the URL `https://<verification-domain>/v#<code>`.
   - Any phone's native camera opens the web app directly. The mobile app recognizes the same format and extracts the code.
   - The code goes in the **fragment** (`#`): the browser does not send it to the server, so it ends up neither in nginx logs nor in the `Referer` header. The page reads it, removes it from the address bar (`history.replaceState`) and sends it via `POST`.
4. **Format configurable by each company** (deployment configuration, validated at startup):

   | Option | Values | Default |
   | --- | --- | --- |
   | Manual typing | enabled / disabled | enabled |
   | Length (typing only) | 4 to 12 characters | **4** |

   - **Alphabet: always alphanumeric**, Crockford Base32 (digits and letters, no `I`, `L`, `O` or `U`; case-insensitive; the grouping hyphen is optional). 32 symbols, 5 bits per character. Not configurable: neither numeric-only (the space becomes too small for many collaborators at once) nor special characters (little entropy gain, awkward to type on mobile, and some break the URL). For more security, the length is increased.
   - With typing **disabled**, nobody types the code, so 32 random bytes in base64url are used: impossible to guess, and the web app only offers scanning.
   - It is always generated with a CSPRNG and must be unique among valid codes (`SET NX`, with retry). The space must be far larger than the number of collaborators with their badge open at once: 4 characters give about 10⁶ values. If retries grow, a warning is logged.
   - At startup a `WARN` is logged if the configured length is below 6 characters, so the company decides consciously about data exposure (§8).
5. **Unified timings:** the code rotates every *R* seconds and its TTL is *R* + a **5 s** grace. *R* is configurable (default **120 s**, which makes the TTL 125 s). Since issuing a code invalidates the previous one ([ADR-010](ADR-010-identifiers-and-qr-tokens.en.md) §6), the grace only matters if the app fails to rotate it (e.g. offline). The app shows the remaining time; if the client is about to type it and little time is left, the collaborator taps refresh (RF-04) and gets a code with the full interval. The 10 s minimum between issuances and the 5 min window ([ADR-002](ADR-002-collaborator-authentication-and-device-session.en.md)) do not change.
6. **Storage:** key `badge-code:<HMAC-SHA256(pepper, normalized code)>`. The *pepper* is a secret from the private configuration, never from Redis, validated at startup. The `badge-current` pointer holds the hash of the current code ([ADR-010](ADR-010-identifiers-and-qr-tokens.en.md) §6).
7. **Same rules for scanning and typing:** the verification endpoint receives `{ code }` and the optional context. Single use, collaborator status checked, and **the same public response for any rejection** ([ADR-008](ADR-008-error-taxonomy-and-http-mapping.en.md) §4).
8. **Guessing protection** (RNF-SEG-05), always on:
   - **Per-IP failure limit** (suggested: 5 per minute) with progressive blocking: each block lasts twice as long as the previous one, up to 1 h, with `429`. Only failures count, so a reception desk behind a shared IP is not blocked by correct verifications.
   - **Global alert** when the total failure rate exceeds a threshold.
   - **Emergency exit:** disable typing in the configuration. From the next rotation on, all codes are long and can only be scanned.
   - Failures are audited in aggregate (counter per IP and window), without the attempted code.
   - Attempts needed for a ~50% chance of guessing **some** code, with 100 collaborators showing their badge at once, and the time to achieve it **from a single IP** with the 5-failures-per-minute limit (not counting progressive blocking, which stretches it much further):

     | Length | Space | Attempts (~50%) | Single IP |
     | --- | --- | --- | --- |
     | 4 characters (default) | ~10⁶ | ~7,000 | ~1 day |
     | 5 characters | ~3 × 10⁷ | ~230,000 | ~1 month |
     | 6 characters (recommended for production) | ~10⁹ | ~7 million | ~3 years |
     | 8 characters | ~10¹² | ~7.6 billion | thousands of years |
     | Typing disabled | 2²⁵⁶ | infeasible | infeasible |

     With several IPs the time is divided among them. The table measures data exposure and nuisance, not impersonation, which the in-person comparison prevents at any length. That is why 4 characters is a reasonable default; 6 or more are recommended where exposing some collaborator's name and photo is not acceptable.

9. **On-screen guidance for reception:** every screen showing the verified record (the app's Client mode and the verification web app) includes a visible prompt such as "Compare this photo with the person in front of you", next to the photo returned by the server. The text is configurable per deployment, but cannot be hidden.

## Rejected alternatives

- **One deployment for several companies (multi-tenant):** each company buys and runs its own installation, and isolating data, configuration and branding between companies would add complexity for no need.

- **Two codes per issuance** (long in the QR, short to type): duplicates rules and keys without improving guessing resistance, which is set by the short code.
- **Angular for the verification web app:** too heavy for a single screen meant to be embedded in third-party websites.
- **A JS component running directly in the host website, without an iframe:** our code would run alongside the company's scripts, and the API call would leave from their origin.
- **Numeric-only code:** 4 digits give only 10⁴ values, which run out with many collaborators at once and are guessed in minutes.
- **Special characters in the alphabet:** adding 8 specials raises entropy ~6% per character, while one more character multiplies it by 32; besides, they are awkward to type on mobile, some get confused when read, and others break the QR's URL.
- **A fixed length for every company:** each company has different requirements; the format is configuration, and the startup warning and the risk table document the consequences.
- **Unkeyed SHA-256:** a short code is brute-forced from a Redis dump.
- **Reversible encryption:** the code never needs to be recovered, and it adds a key to protect without gaining anything over HMAC.
- **Code in the URL path or query:** would end up in server and proxy logs and in history more easily than in the fragment.

## Consequences

- One rule for scanning and typing: one code, one key, one expiry and one way to consume it.
- Anyone with a browser can verify, with or without a camera, from a phone or a computer with a webcam, with nothing to install. Each company embeds it in its website with an HTML snippet.
- Each company decides the code's security through its configuration. With the default (4 characters), someone trying from many IPs can end up seeing some collaborator's name and photo within hours, but cannot impersonate them. Progressive blocking, the alert and the emergency exit slow this down, but do not prevent it.
- A code rotates more slowly than the old 30 s QR, so a screenshot is valid for up to *R* + 5 s (125 s with the default). It is still single-use, and the record shows the collaborator's real photo.
- One more public executable to deploy, with its own domain and certificate, and a list of allowed origins to configure per company.
- The verification web app uses React, like the mobile app (React Native), although they share no components.
- The *pepper* is one more secret; rotating it makes valid codes stop validating (at most *R* + 5 s of impact).
