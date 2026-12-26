# Desktop announcements

Firebase-backed, owner-managed messages support public/login and private current-business audiences, optional HTTPS links, platform targeting and semantic installed-version targeting. `kind: update` requires `beforeVersion` and download coverage for each chosen platform; equal/newer installations never see it. General information/warnings may target all versions. Optional start/end times, drafts, pause and local revision-scoped dismissals are supported. No release version is incremented by this feature.

## Boundary and storage

The `desktopAnnouncements` callable uses only named `cerms` (existing Standard edition). Global records live at `desktopAnnouncements/global/messages/{uuid}`; business records live at `system/{business}/announcements/{uuid}`. Global notices are intentionally public, including before login. Business reads derive access from the verified Auth UID's saved cerms profile. Only fixed owner UID `c7D7AH07kgXmjn8tSiOgzHscLZ12` may list management records, create, version-check edit or pause. Business management requires matching saved access and an existing system. Actor metadata is server-owned and omitted from public responses. Identical retries/no-op saves do not duplicate revisions. No delete, seed, migration, profile/Auth mutation, rule/index change or direct desktop Firestore write is added.

Public/global content must not contain confidential information. Messages are bounded plain text (title 120, body 1,200); there is no HTML/Markdown execution. Up to three labeled HTTPS links can apply to all selected platforms or individually to Windows/Mac/Linux. Pausing/expiry/version eligibility is rechecked by the server when opening a link. No installer runs automatically.

## Desktop behavior

The main process supplies `app.getVersion()`/`process.platform` and mediates list/resolve through a fixed endpoint. Only the trusted main window may call announcement IPC. Link opening accepts only record scope/ID/link ID plus optional fresh Auth token; it resolves and validates the saved HTTPS address before `shell.openExternal`. Renderer-supplied arbitrary URLs are denied. The request allowlist remains strict; business writes elsewhere stay blocked.

The provider refreshes every 60 seconds and on focus/online/local publication, follows both 50-document source cursors until exhausted (including entirely mismatched batches), deduplicates and prioritizes updates/warnings. The login shows one compact notice, workspace three, with a 50-row full viewer. Expired messages are removed on a local 15-second tick. Account/business transitions discard stale responses. Failures clear the visible feed and record sanitized diagnostics. Dismissals retain at most 200 IDs/revisions locally; private keys include UID/business. Edited revisions reappear. Training has no provider/preload/backend access.

Settings → Announcements gives the owner audience selection, paginated management, editor and version/platform preview, Save draft, Publish announcement, Edit announcement and Pause announcement. Non-owner staff get refresh only. Dates are entered in local time and stored as epoch milliseconds.

## Verification and rollout

`npm run test:announcements` covers semantic prereleases, equal/newer exclusion, schedules/platforms, URL/schema/request guards, native resolution, owner/business gates, immutable metadata, retry/conflict/no-op behavior and source pagination. `node scripts/announcements-smoke.mjs` exercises the built desktop with a disposable profile and intercepted synthetic data; no real announcements or browser/installer actions. Curated help coverage includes `docs/help/announcements.md`.

Deploy only `functions:cerms-staff:desktopAnnouncements` with `firebase.announcements.json` under standing compatibility authorization. Use `scripts/announcements-deployment.mjs before/after` to compare all existing functions, rules/indexes, both databases' configuration, bucket/IAM/secret policies and schedules. No production test announcements are created. Evidence is `docs/ANNOUNCEMENTS-DEPLOYMENT.json` after successful verification.

Customers must first install a desktop release containing this feature. Earlier installers cannot receive it retroactively. Subsequent message/target/link changes need no desktop release. Publishing a banner neither publishes nor repairs an update; link installers still follow ordinary OS signing/security requirements. Desktop packaging/publication remains a separate deliberate user request.

## Deployment status — November 18, 2026

Only `desktopAnnouncements` was deployed and verified ACTIVE. Anonymous read-only listing succeeded. All existing functions, rules/indexes, both databases' configuration, bucket/IAM/secret policies and schedules matched the before-deployment baseline. No production announcement records were seeded. Evidence: [ANNOUNCEMENTS-DEPLOYMENT.json](ANNOUNCEMENTS-DEPLOYMENT.json). Thirteen focused announcement checks, three curated-help checks, typecheck/build and the intercepted desktop flow passed; editor/banner layouts were visually reviewed. Desktop changes remain unpublished for the next deliberate release.
