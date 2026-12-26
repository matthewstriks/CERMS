# Firebase protection — explicit user requirement

## Future Migration Manager — December 26, 2026

The user requested a planning note only. See [CERMS Migration Manager](docs/MIGRATION-MANAGER.md)
before planning a future import. The Z SA (`TheZSATX`) is the first proposed
business. Leave Club Pittsburgh untouched. The user accepts read-only history
for older transactions. This note authorizes no implementation, migration,
deployment, business switch, release or changes to either database or Storage.

## Desktop alpha.13 release — November 18, 2026

The user explicitly requested validating the prepared local signing files,
updating the next changelog and uploading/releasing both desktop platforms.
Version 5.0.0-alpha.13 was built once, Windows x64 and universal Mac were packaged,
and both were published to the existing isolated CERMS 5 release bucket. Both
public alpha feeds now advertise .13. Mac signing/private-key/expiry and Apple
authentication passed; the targeted cerms5-notary profile was restored using
Apple's secure prompt. Signing used the local P12 and notarization used that
profile, with no secrets printed or put into command arguments. Apple accepted
notarization, the ticket was stapled, and Gatekeeper accepted the Mac app.

The release includes the shared live-screen role courses, History/rental lookup,
pagination, announcements and Ollama redirect fix. Fourteen scoped release and
publisher checks, typecheck/build, package metadata/private-file exclusion and
public hash/feed/range checks passed. Earlier scoped feature checks were reused;
no broad rerun, real business test writes or physical installer tests occurred.
Read-only Firebase comparison verified existing rules, databases/indexes,
functions and legacy/private image bucket settings unchanged. No backend deploy,
Auth mutation or legacy Storage write occurred. Exact evidence is in
docs/DESKTOP-ALPHA13-RELEASE.json. Preserve all immutable .12/.13 objects and do
not replace them with a rebuild. Future releases still require a new explicit
release request; the saved credentials do not authorize automatic publication.

## Persistent local Mac signing files — November 18, 2026

The user requested a fresh signing setup with files kept in this project and
ignored by Git. `private-signing/` is root-ignored; its `mac-signing.env` and
`cerms-developer-id.p12` are private local credentials, never source/assets.
The blank tracked template is `config/mac-signing.env.example`; instructions
are in docs/DESKTOP-RELEASES.md. Reuse the existing valid Developer ID Application
certificate/team `XHRFRBM2Z2`; do not revoke certificates or change the team as
part of starting the configuration over. Read credential files programmatically
only when needed; never display their values, dump Keychain contents, put secrets
in command arguments/logs, or embed them in desktop/VITE configuration. Load the
file explicitly into a later authorized release process; it is not auto-loaded.
Credential setup/checks do not authorize packaging, versioning or publication.

## Shared live-screen training and role courses — November 18, 2026

The user requested identical live forms/POS in training, separate employee and
manager/owner courses, management creation exercises, and removing the top entry
after full completion while keeping Settings retakes. This supersedes the earlier
simplified training screens and twelve-tab/four-exercise course. Render the actual
App/features with local practice adapters and the existing injected business
handlers. Preserve the nonpersistent isolated partition, no preload/privileged
IPC, external-network denial, synthetic records and live-session protection.
Employee courses omit catalog/staff/settings lessons and actions; advanced
courses simulate owner capabilities locally without granting live rights.
Membership/staff creation retain their actual live owner/business restrictions.

Course v2 requires every applicable reviewed tab and successful saved outcome
(employee: 8 lessons/5 exercises; advanced: 12/10). Native completion evaluation
must verify the local proof before returning completion. Remember only a local
per-user/business/course/version marker in the live profile, never a Firebase
profile field. Partial courses keep the top entry; completed courses hide it and
remain in Settings. Fresh retakes/reset preserve earlier completion. No Firebase
deployment, production writes, real Auth accounts, emails/print/installer actions,
desktop release/package/publication or version bump is authorized by this change.
See docs/STAFF-TRAINING.md and both training help guides.

Verified with 21 focused practice/help checks, 25 live-service/read-only checks,
TypeScript/build and complete synthetic management and employee Electron courses.
Both courses verified completion/Settings/reload/retake/per-user behavior and
session/network/native-menu isolation with zero external practice requests,
production writes or real output. Reuse this build for further scoped review.

## Guided-installer redirect repair — November 18, 2026

The user reported Start setup failing with “Redirect was cancelled” at the installer-download stage. Replace only the incompatible Electron `net.fetch` manual-redirect transport with the scoped GET-only `net.request` response bridge; expose redirects for the existing destination allowlist before each next request. Preserve omitted credentials, system proxies, bounded streaming, deadlines/cancellation, redirect limits, size/range/SHA-256 verification, cached retries and normal OS installer prompts. Do not enable automatic unvalidated redirects, arbitrary renderer URLs, silent installation or security bypasses. Verify the exact old failure and fixed Windows/Mac asset paths with real Electron against loopback synthetic fixtures, plus setup-only UI and focused help checks. No real installer/model/native actions, Firebase changes, production writes, packaging/publication or version bump. Current installed clients require a deliberately requested release for the fix; manual official Ollama installation followed by Retry setup is the no-command-prompt workaround. See docs/ASSISTANT-SETUP.md.

## Firebase announcement banners — November 18, 2026

The user requested Firebase-managed banner announcements with optional links, including manual-update notices shown only on older installed versions, plus general messages. The prepared `desktopAnnouncements` callable uses only named `cerms`: public records at `desktopAnnouncements/global/messages/{uuid}` and private current-business records at `system/{business}/announcements/{uuid}`. Only the fixed owner UID manages drafts/publishing/version-checked edits/pausing; verified saved business gates private reads/management. Global content is public including login. Preserve direct-desktop-write denial and all existing profile/Auth/Storage/rules/index behavior. No live test notices, seeds, migrations, deletes or automatic installer execution. Standing compatible Firebase deployment authorization applies to this new callable only. Desktop packaging/release/version increment remains separately requested; customers need an initial release containing banner support before remote notices can work. See docs/ANNOUNCEMENTS.md and deployment evidence after verification.

Deployed only `functions:cerms-staff:desktopAnnouncements` under standing authorization on November 18, 2026; verified ACTIVE with a successful anonymous read-only list. Evidence: `docs/ANNOUNCEMENTS-DEPLOYMENT.json`. All pre-existing functions, rules/indexes (baseline remains `firebase/releases/discounts-2026-11-17.rules`), both database configurations, bucket/IAM/secret policies and schedules were verified unchanged. Thirteen focused client/server checks, three help checks, typecheck/build and the intercepted disposable-profile announcement flow passed. Login/private visibility, full source pagination, platform-specific links, drafts/publish/pause, dismissal/revision, version preview, trusted-window IPC and hiding at the target installed version were verified. Editor/banner layouts were visually reviewed. No production notices, customer/account changes, browser/installer actions, emails, desktop packaging/publication or version increment.

## Dedicated History and rental lookup — November 18, 2026

The user requested removing POS controls from History and adding searchable past
activity by member, rental product and assignment. History has only Sales &
payments and Activity & rentals; preserve its independent route and POS draft
isolation. The read-only named-cerms reader scans same-business saved activity in
50-document batches, including legacy rental array fields, with match cursors,
progress and cancellation. Do not restrict the lookup to loaded rows, add a
silent source cap, conflate assignment 50 with 150, query the legacy default
database, or change active Admissions & rentals. Existing permissions remain.
Saved visit/current-profile/same-business receipt identities are labeled; missing
names and unresolved member filters remain explicit. No names/times/assignment
revisions may be invented. Training uses local sample activity only. No backend,
rules/index deployment, production writes or release/version bump is requested.
See docs/ACTIVITY-HISTORY.md and docs/help/activity-history.md.

Verified with 18 focused history/training/help checks, typecheck/build and the
disposable intercepted `--history-only` Electron flow. It covered 105 older
matches, 50/50/5 pages, exact product/assignment behavior, saved/current/deleted/
foreign identities, cancel/retry, explicit unresolved-name filters, preserved POS
drafts and the training lookup. No production writes or deployment occurred.

## Fifty-result list pages — November 18, 2026

The user requested pagination throughout the app, capped at 50 results per page,
except Admissions & rentals. Keep active visit displays/services unchanged.
Preserve shared Previous/Next controls, scope/filter resets, complete aggregates,
exports, carts/receipts, read-only named-cerms member/history cursors and current
permission gates. Member history sections page independently without truncating
older records. Required notes/duplicate review must reach the last page; chat read
receipts must not acknowledge newer unseen messages while browsing older pages.
Use synthetic/intercepted checks only. No Firebase/rules/index deployment, live
test writes or desktop release/version increment is authorized by this change.
See docs/PAGINATION.md and docs/help/pagination.md.

Verified with 25 focused pagination/cursor/help/report checks, typecheck/build and
disposable-profile Electron checks using 105 records per list. Main lists,
independent histories, notes/files, favorites, conversations/message search,
recipient selection and training traversed bounded pages with no production
writes. Older-message pages preserved unread state; latest visible/focused pages
resumed acknowledgements. Reuse the existing build for further scoped checks.

## Staff training — November 18, 2026

The user requested a prefilled training database, walkthrough chat, tab guide and
staff scenarios. Training uses a separate local IndexedDB database in a fresh
nonpersistent Electron partition, never a live Firebase database. Preserve its
no-preload boundary, external-network denial, CSP and synthetic-only fixtures.
Training roles and actions must never call live services, change permissions,
create Auth accounts, send messages/emails, print or write production records.
The live window is hidden during training and restored on exit with its session
unchanged. Closing training clears its data/progress; resetting requires the
in-product confirmation. The offline guide needs no Ollama/model installation.
The twelve-tab tour and four exercises verify saved practice outcomes. Simplified
training views must not claim unavailable live workflows. See docs/STAFF-TRAINING.md
and docs/help/training.md. This feature does not authorize release packaging,
versioning, publication, Firebase deployment or seeding a remote training database.

Eight focused training checks, three help checks, typecheck/build and the isolated
Electron/IndexedDB training flow passed. Native New Member/New Order commands
must remain disabled throughout training, including when live availability
changes, and restore current availability on exit. Tests verified all lessons and
scenarios, split tender, fulfillment, reset/reload, roles/settings, fresh re-entry,
process logging and live-session/storage preservation with zero live mutations.

## Desktop alpha.12 release — November 18, 2026

The user explicitly requested changelog updates and publishing Windows and Mac
updates to test the guided installer. Version/lock/changelog are now alpha.12,
with one shared build reused for packaging. The real Windows installer, blockmap
and immutable version manifest were uploaded to the existing isolated release
bucket and publicly hash/range verified. The user subsequently reported that
alpha.11 was not receiving the update. Both public feeds still advertised .11;
the Windows feed was then advanced independently to .12 under the original
release request. The Mac feed remains .11 pending notarization. Preserve the
original immutable public Windows files; never overwrite alpha.12 artifacts.

The current local Windows .12 installer/blockmap/manifest have different bytes
from the uploaded originals (release notes match). Do not publish those local
rebuilt files or blindly run the combined upload command. Windows publication
used the original public version manifest and artifacts, checking all three
against the recorded original hashes/sizes before the existing publisher ran.
Public Windows feed, installer hashes and byte ranges were verified; Mac feed
bytes and existing Firebase metadata remained unchanged. No new packaging,
version increment or database writes were performed. When completing Mac,
preserve the already-announced Windows manifest and original public artifacts.

Signing identities are installed and `~/Downloads/cerms-developer-id.p12` exists,
as the user indicated. This session has no exported Apple notarization login, and
the targeted `cerms5-notary` Keychain-profile check found no saved item. A broad
Keychain metadata search was rejected by automatic approval review; do not retry
or bypass that search. Never inspect shell history or retrieve unrelated secrets.
The targeted profile was checked again after the update report and remains
missing; the current Mac bundle also has no stapled ticket. The user must supply
a release environment-file location/profile name or save the
notarization profile locally; never request passwords in chat.

The universal Mac app was prepared with the installed RocMTSSolutions Developer ID
identity using deferred notarization (`--mac dir --universal`, only for local
staging). Final publication still requires strict Developer ID and notarization
verification. Once the login is available, notarize/staple the existing app, package
DMG/ZIP from that prepackaged app, verify both platform assets, then publish both
feeds with the exact staged Windows artifacts. Never announce an unnotarized or
unsigned Mac package. Release tooling now accepts `CSC_NAME` with
`APPLE_KEYCHAIN_PROFILE` in addition to the previous certificate/password inputs.
No credentials are embedded in the app or recorded here. Evidence/status:
`docs/DESKTOP-ALPHA12-RELEASE.json`; compatibility metadata was verified unchanged.

## Guided Ollama installation — November 18, 2026

The user explicitly requested building the proposed easy guided installer. A
deliberate trusted assistant-window Start setup may download/verify/open ONLY the
official Windows/Mac Ollama installer and automatically download the fixed local
model afterward. This supersedes the browser-only setup restriction for this flow.
No installation/download may start merely by opening the assistant or Settings.
Preserve normal installer/OS prompts, existing-runtime/model reuse, published
SHA-256 and size verification, HTTPS official-release redirect restrictions,
private checksum-named cache/resume, cancellation and fail-closed opening.
Renderer questions must never supply installer URLs/paths/flags. Native launches
use fixed known GUI paths or verified private-cache files only. Preserve Windows
Internet-zone/macOS quarantine marking; never remove quarantine, run install
scripts or silent installers, elevate privileges or bypass OS checks.

Pause/Continue/Retry and Set up later must remain usable. Closing or changing
account/business cancels CERMS setup; an already-open normal installer remains
under the user's control. Keep setup separate from Firebase/customer data and
retain permission-aware support, fixed local-model/no-cloud behavior, model-only
removal and independent bug reporting. All test installer/model bytes, native
launches/commands and cloud/email effects must be synthetic or intercepted; never
install real software or download a real model as a test. No Firebase deployment,
desktop release packaging/publication or version increment is requested. See
`docs/ASSISTANT-SETUP.md` and updated customer-facing setup/removal guides.

Verification passed 31 scoped synthetic/help checks, TypeScript/build and the
intercepted assistant/permission smoke flow, including deferred setup, download
failure/retry, reopen, pause/cache resume and automatic runtime/model detection.
Screens were visually reviewed. Preserve transport revision ordering so stale IPC
replies cannot overwrite newer setup state. Native installer/model downloads,
commands/launches and email delivery were mocked; no real installation, Firebase
change, desktop package/publication or version increment was performed.

## Permission-aware CERMS Assistant — November 18, 2026

The user requested support that knows all of the current user's permissions and
uses them to explain whether the requested action is allowed. This authorizes
fresh read-only own-profile and own-current-business staff-permission lookups in
named cerms for each question. Only normalized capability booleans and derived
owner/Dev/new-member-creation status may reach the local model; never send names,
emails, UIDs, business IDs, tokens, raw documents or customer data. Preserve the
existing effective-permission defaults, fixed UID owner and owner-in-Dev creation
gate. All actual actions remain protected by existing rules/server checks.

Validate context against the active chat UID/business, reject account/business
changes, time out/cancel failed checks and never reuse old grants. Signed-out or
unavailable context must not confirm staff rights. Refresh every question; omit
older model history when access changes. Keep the per-answer permission snapshot
visible on demand. Raw permission maps stay in memory and are excluded from the
existing evaluation-email/outbox schema and process diagnostics. This does not
authorize changing any permissions, profiles, Auth, Firebase rules or backend
services. Use synthetic/intercepted verification only. See
`docs/LOCAL-AI-SUPPORT.md` and `docs/help/local-ai.md`; no desktop release/version
change or Firebase deployment is needed for this feature.

Verification passed 24 scoped synthetic checks, TypeScript/build and
`node scripts/assistant-smoke.mjs --permissions` with mocked grants/revocations,
failed reads, signed-out support, snapshot display and unchanged evaluation email
payloads. Layout was visually reviewed. No production data, real inference/emails,
Firebase deployment, desktop package/publication or version increment occurred.

## Application process diagnostics — November 18, 2026

The user requested process logging throughout CERMS so support reports show the
steps leading to an error and which operations completed. Preserve the shared
metadata-only lifecycle logger and bounded private local journal (400 events,
seven-day filtering while the app runs). Service boundaries cover login,
members/creation/check-in, rentals, registers, POS, catalog, staff, settings,
reports and desktop actions. Keep check-in/order preparation separate from
server-confirmed fulfillment, and checkout commit separate from receipt loading.
Unconfirmed/canceled operations must never be relabeled as successful writes.

Never serialize credentials, raw error/console text, request/response payloads,
member/customer forms, payment values, notes/messages, file contents or AI chats
into process diagnostics. Only safe codes, source basename/positions and validated
opaque checkout request UUIDs are permitted alongside lifecycle metadata. Do not
add business/profile writes or automatic remote log uploads. Bug reports reuse
the existing private diagnostic field and stable opening-time snapshot for retry;
logs remain excluded from public issues. Renderer events require the trusted
workspace main frame; other windows cannot inject history. Logging/storage
failure must not change application operation results or write/retry behavior.

Use `npm run test:diagnostics` and the intercepted disposable-profile
`scripts/diagnostics-smoke.mjs`, reusing a needed desktop build. Synthetic lifecycle,
privacy, persistence, recovery, checkout/check-in/settings tests and focused
existing register/report/assistant/update/help checks passed, as did TypeScript,
build and intercepted support delivery/restart checks. No Firebase deployment,
production tests, real emails/printing, release packaging or version increment.
See `docs/PROCESS-DIAGNOSTICS.md` and `docs/help/support-tickets.md`.

## Release and verification preferences — latest user instruction

Do not package or publish a desktop release, increment a release version, or run release commands unless the user explicitly requests a release. Implementing a feature or fix, and standing Firebase deployment authorization, do not authorize desktop packaging or publication. This supersedes earlier assumptions about shipping each requested update automatically. Leave completed desktop changes for the user's next deliberate release.

Keep verification limited to what is necessary to confirm the specific new feature or fix works. Do not run unrelated suites, broad regressions, repeated builds, or packaging as routine validation. Build only when needed to verify the change, and reuse that build. Continue required scoped Firebase compatibility checks when deploying, without adding unrelated tests.

## Database boundary

The user authorized the initial security rules for `cerms`. The tested baseline in `firebase/cerms.rules` was deployed only to `cerms`; `(default)` rules were verified unchanged. Preserve own-profile privacy, club-scoped read-only business access, the designated UID-only access switch, and default denial for undefined collections/subcollections. Future rules changes require authorization for their scope. Run `npm run test:rules` for synthetic local policy tests; never probe production writes. See `docs/CERMS-SECURITY-RULES.md`.

The user explicitly authorized trimming every `cerms/users` document to `uid`, `displayName`, `email`, `access`, `rank`, and `version`, removing permissions and all other profile fields. Use the document ID for `uid` and preserve existing values of the other retained fields. The user explicitly requested leaving missing versions absent; do not populate them automatically. Preserve other missing profile values rather than inventing them. This maintenance authorization applies only to `cerms`, does not permit changes to `(default)` or Firebase Auth, and does not enable general desktop profile writes.

The user explicitly authorized a one-time import of all legacy Firestore `users` profiles from `(default)` into `cerms`, preserving document IDs and profile fields so existing project-level Auth accounts can use CERMS 5.0. Source access remains read-only. This does not authorize copying other collections, changing Auth accounts, deploying rules, or enabling general desktop profile writes.

The `(default)` Firestore database in project `cerms-7af24` is the current live legacy CERMS database. Do not change its data, rules, indexes, configuration, backups, or services. CERMS 5.0 targets the separate named database `cerms` in that same project. Keep both desktop Firestore clients and the request guard restricted to `cerms`; never fall back to `(default)`. The system-switch write exception below applies only to the CERMS 5.0 target `cerms`, never to `(default)`.

The user intends to build the new version on `cerms`. This database selection does not by itself authorize migrations, copying legacy records, deployments, or additional live writes. The specific permissions and write protections below still apply. Authentication and Storage remain project-level/shared resources and must not be treated as isolated by selecting a named Firestore database.

Never create, update, delete, migrate, seed, import, deploy, or otherwise change the existing Firebase database, documents, indexes, rules, configuration, Storage objects, or backend services without the user's explicit permission for that action. Permission to connect, inspect, or develop a screen is not permission to write data.

The current Membership integration must remain read-only. Do not add working create/edit/delete/check-in/renewal actions or enable database writes as part of unrelated work. Do not use Admin SDK credentials in the desktop. Never change access profiles or user-version fields on sign-in. Preserve the read-only network protection and its tests.

Use synthetic records for automated tests. Never seed production or test write protection by attempting real production mutations. Existing Firebase email/password sign-in is allowed for the requested connection; do not create accounts, change passwords, or deploy authentication changes without permission.

The user explicitly requested Forgot password on the opening login screen. User-triggered Firebase password-reset emails are authorized for that flow only. Keep direct account/password changes blocked; mock reset email requests in automated tests, and never send real emails as a test.

The user explicitly authorized a system switcher restricted to Firebase Auth UID `c7D7AH07kgXmjn8tSiOgzHscLZ12`. A deliberate selection may update ONLY `users/c7D7AH07kgXmjn8tSiOgzHscLZ12.access` to an existing `system` document ID. This is the sole Firestore-write exception. Keep it separate from the read-only membership reader. Never write access on sign-in, change another user, modify system documents, add profile fields, or loosen other write protections. Do not perform live switches for testing; all automated switch tests must use synthetic intercepted responses. Backend rules/configuration changes still require separate permission.

Admissions & rentals is authorized for live READ-ONLY Firestore subscriptions. Preserve the legacy `activity` query (`active == true`, `access == current system`) and hide `goingInactive` visits. Never port the legacy check-in/out, rental, renewal, in/out, waitlist, or automatic profile mutations as part of this integration. The Listen stream is allowed only for the existing database; the Write stream remains blocked. Tests may change synthetic records in an isolated local `demo-` emulator project, never in production.

The user authorized auditing and building member creation ONLY in an isolated test environment, with all legacy form options except waiver handling. `npm run dev:members` and `npm run test:member-creation` use a disposable loopback emulator fixed to `demo-cerms-members`; synthetic writes there are permitted. Keep the local creator out of the desktop entry point/build, keep live creation disabled, and preserve production request guards. Do not interpret this authorization as permission to deploy, migrate, seed production, or enable production member writes. See docs/MEMBER-CREATION.md for the compatibility boundary and unresolved cross-client allocation/payment requirements.

## Dev System member creation — subsequent authorization

The user authorized implementing desktop member creation only for Dev System (`access: "dev"`) in the named `cerms` database. The initial implementation restricts creation to the designated owner UID and uses a development membership without checkout or waiver handling. This supersedes the earlier local-only limitation for this specific flow. Preserve read-only behavior for all other business scopes and existing members; no member edits, deletes, renewals, check-in, other collection migrations, or general profile writes are authorized. Automated tests must remain synthetic and intercepted or local-emulator only. Backend rules/index deployment still requires separate permission; see docs/DEV-MEMBER-CREATION.md for status.

The user explicitly authorized deploying the Dev-only member-creation rules and member-list index. They were deployed to `cerms` on September 18, 2026; see `docs/DEV-MEMBER-DEPLOYMENT.json` for read-only verification and index status. This authorization covers that deployment, not additional backend changes or live test writes.

The user requested relocating member-number and identity reservations beneath each business document instead of using root collection prefixes. The prepared Dev paths are `system/dev/memberNumbers/{number}` and `system/dev/memberIdentities/{hash}`. Preserve the existing member documents and reservation values. The user subsequently authorized all pending rules; the temporary creation-pause, two-claim relocation, and final nested deployment completed on September 18, 2026. See docs/DEV-MEMBER-CREATION.md.

The user requested member activity logging beneath notes. The local implementation adds owner-only Dev view-event creation at `system/dev/memberLogs/{memberId}/events/{eventId}`, with authenticated actor metadata and a server timestamp; other businesses remain read-only. Creation history is derived from existing member creation metadata without backfill. Log rules were deployed with the user-authorized all-pending-rules deployment on September 18, 2026. See docs/MEMBER-LOG.md.

The user requested a legacy-like business-admin Products page with product/category creation and editing. A future per-employee permissions page is intended; no exact admin rank mapping was supplied. The interim catalog gate is the designated owner UID with saved access matching the selected business. Local catalog paths are `system/{business}/products/{id}` and `system/{business}/categories/{id}`. No employee rights, user profiles, legacy data, Storage or checkout behavior may be changed as part of this work. Catalog rules were included in the authorized September 18, 2026 deployment. See docs/PRODUCTS.md.

## Completed all-pending-rules deployment

The user explicitly authorized deploying all rules needed up to this point. The exact current `firebase/cerms.rules` was deployed only to `cerms` on September 18, 2026, after 182 synthetic checks. Two existing Dev member reservations were moved to their business subcollections and verified; member documents were not changed. The existing member-list index is READY and the legacy `(default)` release was verified unchanged. Evidence: `docs/CERMS-FEATURES-DEPLOYMENT.json`. The desktop’s scoped create/edit/log operations are authorized as described above; no live test writes were performed. This completed deployment does not authorize unrelated future backend changes or additional migrations.

## Registers — subsequent authorization

The user authorized business-scoped register opening and closing in CERMS 5.0, with denomination counts saved at both stages. Each signed-in staff member may open one register per business and close only their own; all registers are readable within the staff member's saved business. Register paths are `system/{business}/registers/{id}` and `system/{business}/registerOwners/{uid}`. Preserve immutable opening values and closed records. The user deferred cash movements and POS integration; no manual cash entries, checkout writes, profile changes, legacy register migration, or accounting exports are authorized by this work. Rules and index changes are prepared locally; deployment requires separate authorization. Tests use synthetic intercepted responses or the isolated `demo-cerms-rules` emulator only. See `docs/REGISTERS.md`.

## Catalog membership selection — subsequent authorization

The user requested removing the fixed Development membership and enabling membership products from Products in the creation selector, superseding the earlier preview-only request. The prepared owner-only Dev creation flow saves the selected active, permitted catalog product's ID/name and derives expiration from its configured duration. This does not enable member creation for other users/businesses, payment processing, waiver collection, renewals, edits or migrations, and does not authorize activating inactive product documents. The client and prepared rules revalidate catalog availability and duration. These membership rule changes, together with the register rules/index, still require separate deployment authorization. See `docs/DEV-MEMBER-CREATION.md`.

## Member and membership-product management — subsequent request

The user requested editing and deleting both individual member records and membership products, and clarified that employee access will be a permission configured when new users are set up. The prepared implementation keeps an interim designated-owner-only gate in the selected business, consistent with catalog management, until that permission system exists. This supersedes the earlier prohibition on member edits/deletes for this requested flow, without granting employee rights or general profile writes. Member updates preserve business access, number, creation metadata, notes, waiver/check-in state and unrelated fields. Managed Dev identity edits/deletions must coordinate identity reservations atomically; number reservations remain. Membership-product deletion retains member snapshots/order history; retail product/category deletion remains blocked. No live edits/deletes, migrations or backend deployment were performed. Rules deployment still requires separate authorization. See `docs/MEMBER-MANAGEMENT.md`.

## Register-only deployment — September 30, 2026

The user explicitly approved deploying register rules and the register index to `cerms`, conditional on preserving the legacy CERMS register system. The register-only release was deployed from the verified live baseline; exact source is archived in `firebase/releases/registers-2026-09-30.rules`. All legacy `(default)` rules and indexes were verified unchanged, and no document data, Auth or Storage was modified. Evidence and index readiness are in `docs/REGISTERS-DEPLOYMENT.json`. This approval does not deploy or authorize deployment of the additional member-management, membership-product deletion or catalog-backed creation changes still present in `firebase/cerms.rules`. Future deployments must compare against this new live baseline instead of the older September 18 release.

## Users & permissions — subsequent authorization

The user requested Users & permissions, protected full owner access for `matthew@striks.com`, and clarified that creation here means **staff login accounts**, not customer memberships. Read-only inspection verified that email against the existing owner UID. The prepared feature allows the owner to create new staff Auth logins with minimal profiles in named `cerms`, and inspect/assign per-business permissions in `system/{business}/staffPermissions/{uid}`. This supersedes the earlier owner-only member/catalog fallback for specifically assigned staff actions and the earlier no-account-creation restriction only for deliberate owner-triggered new staff creation. The owner role remains UID-based; no sign-in writes or general desktop profile mutations are authorized. Existing Auth logins must not be reset, linked or reassigned, and `(default)`/Storage stay unchanged. No real accounts were created for testing. The staff callable and revised rules remain local; separate deployment approval is still required. See `docs/STAFF-PERMISSIONS.md`.

## Product image uploads — subsequent request

The user requested product image upload in product configuration. The prepared implementation allows deliberate catalog-admin image uploads only to new immutable objects under `cerms5/catalog/{business}/products/{productId}/` in the existing shared bucket, and stores an optional `imagePath` on that business's product in named `cerms`. It uses server-only image processing and authenticated image reads; direct desktop Storage mutations remain blocked. This supersedes the earlier exclusion of product images only for this specific flow. Never overwrite/delete legacy Storage objects, change shared Storage rules/bucket configuration, migrate old images or upload production test files. Removing/replacing an attachment does not delete Storage objects. Image functions and the optional product-field rules remain local; deployment requires separate approval. An image-only release based on the deployed register baseline is prepared in `firebase/releases/product-images-prepared.rules` with config `firebase.product-images.json`; pending staff/membership deployments are separate. See `docs/PRODUCT-IMAGES.md`.

## Staff and membership deployment — September 30, 2026

The user explicitly approved deploying the staff-account service and prepared `cerms` rules including the pending membership changes. `createStaffAccount` was deployed alone in the `cerms-staff` codebase and verified ACTIVE. The exact deployed rules are `firebase/releases/staff-memberships-2026-09-30.rules`, covering staff permissions, catalog-backed owner-only Dev creation, member edit/delete and membership-product deletion. This supersedes earlier pending-deployment statements for that scope. Evidence: `docs/STAFF-MEMBERSHIPS-DEPLOYMENT.json`. The exact release passed 282 synthetic rules checks and four server checks. Legacy rules/indexes, both cerms indexes, database configuration and all existing functions were verified unchanged. No live test accounts/documents or existing Auth accounts were changed. Future deployments must use this baseline. Product images remain undeployed and require separate approval; their prepared rules were rebased onto this new live release without publishing them.

## Standing Firebase deployment authorization — September 30, 2026

The user explicitly authorized future Firebase deployments for requested CERMS 5.0 updates without asking for deployment approval each time, provided they do not impact the old database or legacy system functionality. This supersedes earlier separate-approval requirements for compatible requested feature deployments, including the pending product-image service/rules. Preserve `(default)` data/rules/indexes/configuration, existing legacy functions and shared Auth/Storage behavior. Review shared-resource effects before deploying; use scoped targets and compare legacy metadata before/after. This does not authorize unrelated features, destructive migrations, production test writes, overwriting legacy Storage objects, or changing existing Auth accounts. If legacy compatibility cannot be established, pause the affected deployment and explain the concrete issue.

## Product-image deployment — September 30, 2026

Applied the standing deployment approval to product images. Compatibility inspection found public read/write rules on the legacy shared bucket, so the new functions instead use the isolated private bucket `cerms-7af24-cerms5-product-images` (uniform access, public-access prevention enforced). This supersedes the earlier prepared shared-bucket design; never redirect new images to the legacy bucket. Only `uploadProductImage` and `getProductImage` were deployed; both are ACTIVE. Exact rules: `firebase/releases/product-images-2026-09-30.rules`. Evidence: `docs/PRODUCT-IMAGES-DEPLOYMENT.json`. Legacy rules, indexes, database settings, all pre-existing functions, legacy bucket configuration and shared Storage rules were verified unchanged. No live test images/accounts/documents were written. This is the current live baseline; product images no longer await approval.

## Point of sale — subsequent authorization

The user requested a comprehensive POS with category/search/barcode catalog, split payment methods, cash received/change, receipts and receipt-printer output, register cash effects and card tracking. They confirmed CERMS only records external payments and never processes cards; tax must be configurable. The supplied printer is a Rongta RP326. Implement server-owned sales and register totals under each business in named `cerms`, with atomic inventory updates, owner-configured POS settings, permission-controlled cashier checkout and idempotent retries. New `processSales` rights default off for existing staff; the fixed owner has full access. This supersedes the earlier deferral of POS/cash movements for these checkout operations. Standing Firebase deployment approval applies when legacy compatibility is verified. Do not modify `(default)`, existing Auth accounts, legacy functions or Storage. Use only synthetic/intercepted tests and no live test sales. Membership/rental fulfillment, direct payment processing, refunds/voids and cash drops are outside this release. See `docs/POINT-OF-SALE.md`.

## POS deployment — September 30, 2026

Deployed `completeSale`, `savePosSettings`, the CERMS 5 `createStaffAccount` POS-permission extension, and the exact `cerms` rules archived in `firebase/releases/pos-2026-09-30.rules` under standing approval. All targeted functions are ACTIVE. Evidence: `docs/POS-DEPLOYMENT.json`. Legacy and image functions, `(default)` rules/indexes, cerms indexes, database configuration, shared Storage rules and legacy bucket settings were verified unchanged. No live test sales, account mutations or print jobs were performed. The current deployment configs preserve the POS rules baseline. Receipt printing was exercised with a synthetic installed printer; physical output still requires the connected RP326 and its driver.

## All-product editing and deletion — subsequent authorization

The user requested edit/delete for all products with staff permission control, superseding the membership-only product deletion restriction. `manageProducts` retains existing create/edit rights for all products and categories; new optional `deleteProducts` grants deletion of any product type in the assigned business and defaults off for existing non-owner staff. The fixed owner has both rights. Delete-only staff may read the catalog but may not create/edit categories/products. Category deletion remains denied. Preserve version-checked deletion, existing receipts/member snapshots/payment history, POS/register totals, and Storage files. Standing deployment authorization applies only to named cerms rules and the CERMS 5 staff-account permission extension. No live product deletions are permitted as tests.

## All-product management deployment — September 30, 2026

The all-product deletion rules and backward-compatible CERMS 5 staff-account permission extension were deployed under standing approval. Current rules baseline: `firebase/releases/products-2026-09-30.rules`. Evidence: `docs/PRODUCT-MANAGEMENT-DEPLOYMENT.json`. Exact rules passed 303 synthetic policy checks, the focused edit/cancel/delete flow passed, and the build passed. Legacy, POS and image functions, both databases’ indexes/configuration, default rules and shared Storage settings were verified unchanged. No live products were deleted or edited for testing.

## Manager register closeout — September 30, 2026

The user authorized an independent staff permission to enter ending counts and close other staff’s registers in the same business. This supersedes the earlier own-register-only restriction for staff with `closeOtherRegisters`; it defaults off for other existing staff, with full access retained for the fixed owner. New closes record verified closer UID/name and server time. Preserve original register ownership/opening counts, owner claims, immutable closed records and POS totals. No cross-business closing or live test writes.

Deployed the backward-compatible staff-account permission extension and exact named-cerms rules archived in `firebase/releases/register-managers-2026-09-30.rules` under standing approval. Evidence: `docs/REGISTER-MANAGERS-DEPLOYMENT.json`. Required rules checks (311), focused client/service checks, build and intercepted Electron manager closeout passed. Legacy, POS and image functions; both databases’ indexes/configuration; default rules; and shared Storage settings were verified unchanged. This is the current deployed rules baseline.

## Linked membership and rental checkout — October 11, 2026

The user requested new membership checkout with the chosen product already in a member-linked order, fulfillment only after the order succeeds, additional items/rentals, member-table Create order and Check in actions, and a required Assigned Room/Number for each rental visible in Overview and Admissions & rentals. This supersedes the prior separate member creation/payment flow and the exclusion of rental fulfillment, only for these deliberate checkout operations. New-member creation remains owner-only in Dev System; existing-member orders and rental check-in require `processSales` in the staff member's saved business.

`completeSale` now owns atomic member creation, Dev identity/number reservations, member-linked receipt snapshots, inventory/register totals, rental activity records and server-only `system/{business}/memberVisits/{memberId}` admission claims in named `cerms`. Existing-member updates through this flow change only `checkedIn: true`; admitted, expired, foreign-business or DNA members cannot start another rental visit. Each selected rental type is one unit with a required free-text assignment; no room uniqueness/inventory management is added. Direct desktop member creation is blocked by rules and the request guard. Preserve identical-request retries and never fulfill members/rentals in separate post-sale client writes. Checkout/out, renewals, rental extensions, waitlist changes, refunds/voids, migrations and general profile writes remain outside this request.

Deployed only `completeSale` in codebase `cerms-staff` and the exact rules archived in `firebase/releases/checkout-2026-10-11.rules` under standing deployment approval. Evidence: `docs/MEMBER-CHECKOUT-DEPLOYMENT.json`; design: `docs/MEMBER-CHECKOUT.md`. All 311 synthetic rules checks, eight server checkout tests, the intercepted member-checkout and POS flows, membership regression, client tests and build passed. Default/Storage rules, both databases' settings/indexes, legacy bucket and every other function were verified unchanged. No live test documents, sales, accounts, rentals, emails or print jobs were written. This is the current deployed rules baseline. Regenerate shared server member validation/encoding with `npm run build:checkout-domain` before a checkout deployment.

## Multiple memberships and rental recipients — October 11, 2026

The user requested multiple memberships/rentals per order, including switching the order's linked member among existing and pending members, and independent rental recipients defaulting to that linked member. This supersedes the single-member/order and one-unit-per-rental-type limitation for this checkout flow. Pending new memberships still require the fixed owner in Dev System; existing-member orders and rental fulfillment still require `processSales` in the saved business. This does not authorize renewals, wider staff member creation, cross-business recipients, or additional mutations of existing members beyond checkout-owned `checkedIn` updates.

`completeSale` now validates every pending member and rental unit, and atomically fulfills all involved recipients with the sale, reservations, admission claims, inventory and register totals. Repeated products remain grouped into quantity-checked lines; each membership unit has its own pending details and each rental unit has a stable ID, member recipient and required Assigned Room/Number. Explicit recipient assignments survive changing the order link. Preserve old single-member request/retry compatibility and receipt privacy (only server-derived member snapshots, never pending drafts). Limits are 20 pending new memberships, 100 rentals, 50 involved members and 100 unique product lines. Room uniqueness, check-out, extensions, renewals and other earlier exclusions remain outside this request.

Deployed only `functions:cerms-staff:completeSale` under standing approval, and verified ACTIVE. Rules remain exactly `firebase/releases/checkout-2026-10-11.rules`; all rules releases, both databases' settings/indexes, shared Storage and every other function were verified unchanged. Evidence: `docs/MULTI-MEMBER-ORDERS-DEPLOYMENT.json`; design: `docs/MULTI-MEMBER-ORDERS.md`. Twelve synthetic server tests, 172 client checks, all 311 unchanged rules checks, build and intercepted group/single-member/retail checkout flows passed. No live test orders, members, rentals, accounts, emails or print jobs were created. `npm run test:checkout` now includes both single-member and group-order flows.

## POS images, categories, favorites and unrestricted source sizes — October 11, 2026

The user requested saved product images in POS tiles, collapsible categories, and Favorites always displayed at the top. They subsequently required no original upload file-size or dimension limits, allowing recommendations only. Source image selection now has no application byte/pixel cutoff; the desktop automatically prepares a bounded WebP display copy before upload, with an optional recommendation for square images around 512 × 512. This supersedes the prior 5 MB/16-megapixel source restrictions, without removing authenticated transport/processing protections. Do not reintroduce original source-size or dimension rejection. Originals are not stored remotely or altered locally.

Existing Products image uploads remain deliberate catalog-manager actions targeting new immutable objects in the isolated private image bucket; no direct desktop Storage writes, overwrites/deletions, legacy images or shared bucket changes are authorized. POS-only staff with `processSales` may now read attached images for active products permitted to their UID in their saved business. This supersedes the earlier catalog-manager-only image-read requirement for that specific flow. Upload rights remain owner/`manageProducts`; no staff/profile permission maps or Auth accounts are changed. Text fallback preserves usable tiles on missing/failed images; image tiles retain accessible product names and visible prices. Favorites stay above keyboard-accessible collapsible categories even through search/category filters, with existing product/permission/rental eligibility checks preserved.

Deployed only `functions:cerms-staff:getProductImage` under standing authorization; it is verified ACTIVE. All rules releases (current baseline remains `firebase/releases/checkout-2026-10-11.rules`), both databases' settings/indexes, legacy and private bucket configuration, and every other function were verified unchanged. Evidence: `docs/POS-CATALOG-DEPLOYMENT.json`; design: `docs/POS-CATALOG.md`. Three synthetic image-service checks, 172 client tests, build, intercepted POS catalog/group checkout and image-upload flows passed. The upload flow explicitly accepted an original over 5 MB and 16 megapixels by optimizing the display copy. No live test images, products, sales, accounts, emails or print jobs were written. `npm run test:pos-catalog` runs the image/catalog checks sequentially.

## Active rental management — November 13, 2026

The user requested editing active rentals from Overview and Admissions & rentals, in/out and waitlist toggles, and paid renewal at any point. This supersedes the prior exclusion only for these actions. Owner and saved-business `processSales` staff may edit room/number, notes, `currIn` and `waitlist` through server-owned `updateRental`, with revision checks. In/out does not end a visit or change member admission claims. No direct desktop activity writes or arbitrary time edits are enabled.

Renewal opens a normal existing-member order with a rental unit linked by `renewalVisitId`. Only successful atomic `completeSale` adds the configured purchased duration to `max(current expiry, server checkout time)`; canceled/failed payment adds nothing and identical retries cannot double time. Preserve active/same-business/recipient checks, original rental metadata, admission claims, existing members, receipts and register totals. Duplicate targets within one order are denied. All tests remain synthetic/intercepted; no live test renewals or edits. Standing scoped deployment authorization applies to only `completeSale` and `updateRental`, with rules and all legacy/shared services unchanged. See `docs/RENTAL-MANAGEMENT.md` and deployment evidence after verification.

Deployed only `functions:cerms-staff:completeSale` and `functions:cerms-staff:updateRental` on November 13, 2026 under standing authorization; both verified ACTIVE. Evidence: `docs/RENTAL-MANAGEMENT-DEPLOYMENT.json`. All rules remain at `firebase/releases/checkout-2026-10-11.rules`; both databases' settings/indexes, legacy/private bucket settings and every other function were verified unchanged (Eventarc filter ordering normalized without dropping values). Validation passed 173 client checks, 16 server checkout tests, 311 unchanged rules checks, build and intercepted single/group checkout flows covering edits/toggles on both pages and canceled/completed renewal. No live test data/accounts/emails/print jobs were created.

## Account dark mode — November 13, 2026

The user requested a top-right moon toggle and persistence through account profiles. This specifically authorizes deliberate signed-in users to save only their own optional `users/{uid}.themePreference` (`light`/`dark`) in named `cerms`, superseding the six-field profile limitation only for this field. The dedicated `saveThemePreference` callable derives the UID from Auth and updates only that existing profile field. It does not grant general desktop profile writes, create profiles, alter access/rank/permissions/version or mutate Auth. Missing preferences default to light without backfill or sign-in writes. Existing users' preferences are never written as tests.

The optional theme field is validated by `validUser` so the existing UID-only system switch continues working while direct theme/profile updates remain denied. The requested service/rules deployment falls under standing authorization with legacy compatibility verification. See `docs/THEME.md`; exact release is `firebase/releases/theme-2026-11-13.rules`, with deployment evidence recorded after verification in `docs/THEME-DEPLOYMENT.json`. Preserve legacy/default/Storage rules, both databases' settings/indexes, buckets and all existing functions. Tests use only synthetic/intercepted profiles and the isolated rules emulator.

Deployed only `functions:cerms-staff:saveThemePreference` and named-cerms theme rules on November 13, 2026 under standing authorization. Service verified ACTIVE and exact deployed source matches `firebase/releases/theme-2026-11-13.rules`; this is the current rules baseline. Evidence: `docs/THEME-DEPLOYMENT.json`. All 174 client checks, three synthetic theme-service tests, 315 isolated rules checks, build and intercepted desktop persistence/failure-rollback checks passed. Default/Storage rules, both databases' settings/indexes, legacy/private bucket settings and every pre-existing function (including rental/POS services) were verified unchanged. No live profiles, Auth accounts, business records, images, emails or print jobs were modified as tests.

## Desktop distribution and updates — November 13, 2026

The user requested Windows `.exe` and Mac `.dmg` distribution with GitHub version tracking/updates, chose a NEW `matthewstriks/CERMS-5` repository, and explicitly deferred signing. Preserve the existing legacy CERMS repository/remote. Installers must target CERMS 5's existing app ID/user-data directory, include only public Firebase client defaults, and keep every Firebase protection; packaging/release work does not authorize backend deployments or live test writes.

Prepared `electron-updater` with trusted-window-only IPC, packaged release opt-in, background downloads, normal-quit installation, explicit restart confirmation, retryable errors and no downgrades. Unsigned Mac builds must advertise manual updates and remain updater-disabled; Windows updates can be enabled without adding a code-signature bypass. Mac signing/notarization and auto-update opt-in are optional and activate only when the complete configured credentials are supplied. No certificates/tokens may be embedded in source/binaries. No forced restart during business operations.

`.github/workflows/desktop-release.yml` builds native Windows and universal Mac artifacts on version tags/manual requests, validates hashes and complete artifacts, then publishes tagged versions only after all assets exist. Prereleases stay separate from stable subscribers. Never overwrite published version assets. Source export omits Git history/remotes, ignored credentials/dependencies/build output and signing files. No GitHub repository/release was created or published in this session: available connector lacks repository creation and local GitHub CLI credentials are absent. Local installer/source paths and setup instructions are in `docs/DESKTOP-RELEASES.md`.

## Firebase Windows alpha distribution — November 14, 2026

The user confirmed the client uses Windows and selected Firebase Storage as the alpha download host, with a one-time installer followed by automatic updates. This supersedes GitHub distribution for Windows. Use only the dedicated `cerms-7af24-cerms5-releases` bucket in the existing project; public release downloads and authenticated developer-triggered artifact publication are authorized. Never change the legacy or product-image buckets, shared Storage rules, databases, Auth accounts or functions for release publishing. No credentials belong in desktop artifacts. Mac remains unsigned/manual-update and its updater stays disabled.

Windows packaging embeds the fixed generic HTTPS feed from `config/desktop-releases.json`, with separate alpha/stable announcements. Alpha installs check after 15 seconds and every five minutes; stable keeps four-hour checks. Preserve background downloads, normal-quit installation, explicit restart confirmation and no downgrades. `npm run release:alpha` increments the alpha, validates/builds and publishes; `release:win` retries the current version and `release:upload` retries a built upload. Never overwrite version assets; verify immutable artifacts before announcing via generation-checked, uncached channel metadata. GitHub CI is now build-only. Tests use synthetic loopback feeds/inert bytes only, never execute an installer or publish fake test versions. See `docs/DESKTOP-RELEASES.md` and `docs/DESKTOP-FIREBASE-DEPLOYMENT.json` for compatibility evidence.

Published the real Firebase-enabled Windows `5.0.0-alpha.1` installer, blockmap, immutable version manifest and uncached alpha announcement on November 14, 2026. Public file hashes and HTTP range downloads were verified. The new bucket has uniform access, object versioning and public object-viewer rights only; publisher credentials remain local. Before/after inspection verified all existing rules releases, both databases' settings/indexes, all functions and legacy/image bucket configuration/IAM unchanged. Passed 186 client checks, eight release/publisher checks, production build/Windows packaging, synthetic Electron update UI and loopback Windows-feed download/corruption/downgrade/stable-isolation checks. No installer was executed, fake version published, or live business/Auth data modified. Physical Windows installation and N-to-N+1 execution remain to be verified on Windows.

## Printable register closeout — November 14, 2026

The user requested a receipt-style closeout report to accompany the drawer. The desktop now opens a saved-register report preview after confirmed closure and offers reprints from Closed registers. Include cashier/closer and saved times, denomination counts, POS tender/tax totals, expected/counted cash and over/short. Reuse the existing receipt printer/width preferences and trusted print IPC; print only on deliberate user action. Report loading and printing use existing business-scoped reads only and must not mutate closed registers, receipts, ledgers, profiles or legacy data. Report/printer failures leave the register closed and allow retry without repeating closure. No backend/rules changes or release publication are required or performed for this feature. Validation: 190 client checks, build/typecheck, intercepted register closeout/reprint/error recovery at 80/58 mm and sale receipt/POS regression passed. No physical print or live business write was used as a test. See `docs/REGISTERS.md`.

## Dev System daily email report — November 14, 2026

The user requested the legacy morning report in CERMS 5, limited to Dev System, with a styled email and attached Excel workbook. They explicitly confirmed `matthew@rocmtssolutions.com` and 7:00 AM `America/Chicago`, and subsequently requested one real test email. Only `system/dev` business data in named `cerms` may be reported by this new service. Preserve the legacy `generateDailyRegisterReport`, its schedules, recipients, `(default)/mail` email extension and existing businesses unchanged. Never add other businesses to the reporting allowlist without a request.

`report-functions` is a separate `cerms-reports` codebase. `sendDevDailyReport` uses the fixed Dev path, previous Central calendar day, HTML/text email and an in-memory XLSX attachment; no public report Storage uploads. Server-owned delivery audit writes only to `system/dev/dailyReports/{date}` (or `test-{date}` for explicitly requested forced previews) are authorized for these requested deliveries; they do not permit sales/register/member/profile mutations or desktop report-audit writes. Concurrent/completed retries are suppressed; uncertain SMTP acceptance must be reviewed and never automatically resent. Automated tests stay synthetic, with no real email sends; the one real Dev test message is authorized separately by the user's explicit request.

The separate `cerms5-reports` identity has Firestore IAM conditioned on database `cerms` and access only to new `CERMS5_REPORT_SMTP` for credentials. No legacy secret/password rotation, original email configuration change, legacy/other-business report deployment or shared bucket/rules change is authorized. Standing deployment permission applies only to the requested compatible report service and schedule. Deploy with `firebase.reports.json --only functions:cerms-reports:sendDevDailyReport`; never deploy all functions. Read-only compatibility evidence is in `docs/DAILY-REPORT-DEPLOYMENT.json`; implementation/limits in `docs/DAILY-REPORT.md`. Nine synthetic report tests and SMTP authentication verification without sending email passed. The new function is ACTIVE, the schedule ENABLED and endpoint private; all pre-existing functions/schedules/rules/databases/indexes/bucket settings and legacy SMTP secret policy were verified unchanged, with only the additive report identity's database-scoped project IAM grant.

One explicitly requested real Dev test email was SMTP-accepted on November 14, 2026, containing that day's one existing Dev order and one register closeout; no test sales/registers/members/accounts were created or modified. Its audit is `system/dev/dailyReports/2026-11-14`. Cloud Scheduler forced runs carry the next scheduled timestamp, so subsequent handling separates them into `test-{date}` audits and test Message-IDs/subjects. The first confirmed forced preview remains intact and is retained as prior-test audit history when the November 15 normal job sends the full November 14 report; do not delete/reset its audit or send another test automatically. The tested fix (11 synthetic report checks total) was deployed only to `sendDevDailyReport`, with legacy compatibility reverified. No desktop update is needed for reporting.

## Paid membership renewal — November 14, 2026

The user requested membership products that either create a new membership or give time to an existing customer, starting anew or extending remaining time. This authorizes checkout-owned renewal for saved-business `processSales` staff/owner, superseding the prior renewal exclusion only for these paid orders. New-member creation stays owner-only Dev. Existing-member renewal changes only `membership_type` and `id_expiration`; same-order rental fulfillment retains its existing checked-in exception. Preserve identity/number/creation metadata, original member productId, notes, waiver and all unrelated fields. No general desktop member/profile writes or arbitrary expiration editing are enabled.

`membershipAssignments` carries stable per-unit IDs, product/recipient and `restart`/`extend`. The server derives time from permitted catalog duration at successful checkout, with restart based on server time and extension based on max(existing expiration, server time). Repeated units for one existing member require the same product/mode and apply their combined duration once. Receipt/member/inventory/register/rental writes remain atomic and retries idempotent. No live test renewals or sales; use only synthetic/intercepted tests. Regenerate `functions/checkout-domain.mjs` before deployment. Standing authorization applies only to `completeSale`; no rules, indexes, reporting service or legacy changes. See `docs/MEMBERSHIP-RENEWAL.md` and deployment evidence.

Deployed only `functions:cerms-staff:completeSale`, verified ACTIVE on November 14, 2026. Evidence: `docs/MEMBERSHIP-RENEWAL-DEPLOYMENT.json`. All rules releases, both database settings/indexes, legacy/image/release bucket settings/IAM, existing schedules and every other function (including daily reports) were verified unchanged. Focused verification passed 21 checkout/server checks, 11 POS/renewal client checks, TypeScript, and one intercepted renewal flow covering cancellation, draft restoration, extension/restart and uncertain-response retry. No live members/sales/accounts or desktop alpha releases were written for testing. The desktop source is ready for its next release; this deployment alone does not publish new Windows installer assets.

## Membership renewal picker follow-up — November 14, 2026

Expired memberships automatically use checkout time as the renewal base. Active memberships offer restart or extension with both calculated expiration previews, including matching units already in the cart. The user also requested an automatic membership-plan popup when Create order is clicked for an expired member. The desktop opens the existing picker after catalog loading, fixes the recipient to that member and preserves cancellation without adding a product or modifying the membership. Only successful atomic checkout changes membership time. Active-member orders and Check in eligibility remain unchanged. This follow-up changes desktop presentation/local draft state only; no additional Firebase writes, rules or deployment. TypeScript, one desktop build and the focused intercepted renewal flow passed, including active/expired entry, cancellation and assignment. See `docs/MEMBERSHIP-RENEWAL.md`.

## Short receipt references — November 14, 2026

The user requested easier-to-type order/register IDs and explicitly selected `O-XXXX-XXXX` and `R-XXXX-XXXX`. The desktop now derives stable eight-symbol display/search aliases for UUID records, consistently across sale/closeout printing, POS, register counts/lists and sales history. Search ignores case/spaces/hyphens and retains full UUID support; it searches loaded records with existing pagination. Keep every original UUID, retry request, document path and business link intact. This authorizes presentation/search changes only, with no data migration, backfill, new Firebase writes/rules or backend deployment. Preserve the mapping in `src/domain/display-reference.ts` across releases so printed references stay valid. Aliases are not authoritative unique keys; always retain all matching rows and never use an alias as a write target. See `docs/DISPLAY-REFERENCES.md`. Focused reference/receipt tests (16) and TypeScript passed; no full build or live writes were used. Ship the desktop change in the next alpha.

## Confirmed rental checkout — November 15, 2026

The user requested rental checkout from Overview and Admissions & rentals, with confirmation that the rental is completed and all required items have been returned. This supersedes the previous checkout exclusion for this deliberate flow. The fixed owner and saved-business `processSales` staff may use server-owned `checkOutRental` only in named `cerms`. Require both explicit confirmations, current revision and expiry; preserve history and record verified actor/server time. Close only the selected activity; retain admission while other same-business visits remain active, and release the claim/member `checkedIn` state on final checkout atomically. No refunds, inventory returns, sales/register changes, direct activity/profile writes, legacy mutations or live test checkouts are authorized. Standing scoped deployment authorization applies to the new callable; rules/indexes and existing services remain unchanged. See `docs/RENTAL-CHECKOUT.md` and deployment evidence after verification.

Deployed only `functions:cerms-staff:checkOutRental` on November 15, 2026 under standing authorization; verified ACTIVE. Evidence: `docs/RENTAL-CHECKOUT-DEPLOYMENT.json`. All rules remain at `firebase/releases/theme-2026-11-13.rules`; all existing functions, both databases' settings/indexes and legacy/private bucket settings were verified unchanged. Validation passed 198 client checks, 20 server checkout checks, 315 unchanged rules checks, build, and intercepted single/group member flows exercising both completion confirmations and cancellation on both pages. No live test rentals, members, orders, accounts, emails or print jobs were created or changed.

## Staff member notes, required reading and DNA reasons — November 15, 2026

The user requested a member notes section with each staff entry attributed by saved staff name and time, admin permission to remove notes, an order popup with Confirm read when the member's Read notes flag is checked, and required highlighted DNA reasons. This authorizes the scoped `memberNotes` callable for business staff to add notes and owner/assigned `removeMemberNotes` admins to remove them in named `cerms`; the new optional admin permission defaults off for existing non-owner staff. Only `editMembers` staff may deliberately change DNA, atomically with an attributed reason/clearance note. Direct generic DNA changes are blocked. Preserve existing notes without migration/backfill, server-derived actor/time, idempotent saves/removals, and per-member notes revision checks at checkout. New-membership initial notes also use verified creator attribution. Notes and DNA flags must not mutate access profiles, Auth, admission claims, receipts, registers or legacy data. Standing deployment authorization applies only to the member-notes callable, completeSale acknowledgement/initial-note handling, backward-compatible staff-account permission extension and exact named-cerms rules. No live notes/DNA/order/account writes for testing. See docs/MEMBER-NOTES.md and deployment evidence after verification.

Deployed only `functions:cerms-staff:memberNotes`, `functions:cerms-staff:completeSale`, `functions:cerms-staff:createStaffAccount` and the exact named-cerms rules on November 15, 2026 under standing authorization. All three functions verified ACTIVE. Current rules baseline: `firebase/releases/member-notes-2026-11-15.rules`. Evidence: `docs/MEMBER-NOTES-DEPLOYMENT.json`. Both databases' configurations/indexes, legacy/default and Storage rules, both existing bucket settings and every other function (including rental checkout, images, theme and reports) were verified unchanged. Validation passed 200 client checks, 37 scoped server checks, 328 synthetic rules checks, build, the intercepted notes/group-order flows and membership regression. No production test notes, DNA changes, sales, member/account mutations, emails or print jobs were performed.

## Private staff messaging — November 15, 2026

The user requested selecting/searching other staff members, sending messages, read receipts, timestamps and chat history. This authorizes private direct/group messaging only within the staff member's saved business in named `cerms`. The prepared `staffMessaging` callable exposes a minimal name/UID directory and owns conversation creation, immutable message delivery and the caller's own monotonic read watermark. Verify all recipient profiles at creation/new delivery; derive names, UIDs, timestamps and sequence numbers on the server. Nonparticipants, including the fixed owner, cannot read private conversations. Direct chat/message writes and the Firestore Write stream stay blocked. Use new `system/{business}/staffChats/{id}/messages/{requestId}` paths; do not read/copy legacy root chats/messages, mutate staff profiles/permissions/Auth, or touch business/Storage records. Read receipts require a fresh, visible, focused conversation at its latest messages; sending is not a read action. Preserve idempotent retries, complete paginated history/directory search and access revocation. Standing scoped deployment authorization covers only the new callable, named-cerms participant-read rules and the new staffChats list index, preserving all existing indexes, legacy/shared services and settings. All tests must remain synthetic/intercepted or isolated `demo-` emulator transactions; never send real staff messages or receipts for testing. See docs/STAFF-MESSAGING.md and deployment evidence after verification.

Deployed only `functions:cerms-staff:staffMessaging`, the exact named-cerms rules archived in `firebase/releases/messaging-2026-11-15.rules`, and the new staffChats conversation-list index on November 15, 2026 under standing authorization. The function is ACTIVE and the new index is READY. This is the current rules baseline; existing cerms indexes are preserved. Evidence: `docs/MESSAGING-DEPLOYMENT.json`. Legacy/default and Storage rules, both database settings, legacy indexes, both prior cerms indexes, both existing bucket settings and every other function were verified unchanged. Validation passed 207 client checks, eight server messaging checks, 362 synthetic rules checks, concurrent send/read transactions with the real SDK in demo-cerms-rules, the isolated admissions regression, build and the intercepted Electron messaging flow (including drafts, history/search, lost-response retry, per-participant receipts, hidden-window protection and viewport resizing). Light/dark layouts were visually reviewed. No live test messages, read receipts, profile/account changes or other production test writes were performed.

## Editable desktop changelog — November 15, 2026

The user requested an editable changelog that publishes with each new version and an optional What's new view when updates are available. `CHANGELOG.md` is the developer-authored source. Release commands validate/record Unreleased notes under the target version before packaging; retries use that version's recorded notes and preserve the next draft. Include identical notes in electron-builder release metadata and the packaged cermsRelease snapshot. The Firebase publisher verifies the snapshot against the built feed and preserves immutable version manifests/assets, generation-checked channel publication, hashes and the dedicated release-bucket boundary. Notes are plain text with safe heading/list/code presentation; never execute feed HTML, open arbitrary URLs or grant new renderer updater privileges. Preserve background downloads, normal-quit installation, explicit restart confirmation and unsigned Mac restrictions. No production publication or version increment was requested/performed for this implementation; actual release commands remain deliberate developer actions. All tests use synthetic IPC, inert temporary packages/in-memory storage and loopback feeds only. See docs/DESKTOP-RELEASES.md. Older installed clients require this UI in an installed build before they can display notes for later updates.

Implemented and verified November 15, 2026: 210 client checks, 13 synthetic changelog/release/publisher checks, desktop build, release-input validation, synthetic Electron What's new/install tests and the loopback Windows-feed metadata/download regression passed. The notes dialog was visually reviewed. `CHANGELOG.md` remains an editable Unreleased draft and the package version remains `5.0.0-alpha.3`; no installer was executed, real release published, cloud setting changed or Firebase business/Auth data written for this work.

## Optional expired-member renewal at check-in — November 16, 2026

The user requested permitting check-in for expired members with a renewal prompt that the cashier may skip. This supersedes the earlier active-membership-only admission restriction only for members with a recorded valid expiration. Members Check in and POS recipient selection offer renewal with Continue without renewal. Skipping never alters membership time/status; only a successful paid membership assignment renews. Preserve DNA denial, same-business/processSales/register requirements, required member-note review, duplicate admission prevention, server-owned atomic fulfillment and identical retries. No direct member/activity writes, general profile changes, migrations or production test transactions are authorized. Standing deployment approval applies only to completeSale for this change, with rules/indexes, legacy and shared services unchanged. See docs/MEMBERSHIP-RENEWAL.md and docs/EXPIRED-CHECKIN-DEPLOYMENT.json after verification.

Deployed only `functions:cerms-staff:completeSale` on November 16, 2026 under standing approval; verified ACTIVE. Evidence: `docs/EXPIRED-CHECKIN-DEPLOYMENT.json`. Rules remain at `firebase/releases/messaging-2026-11-15.rules`; both databases' configuration/indexes, every other function/schedule, all rules releases and existing bucket settings/IAM were verified unchanged. Validation passed 211 client checks, 21 server checkout checks, desktop build and intercepted expired-check-in/paid-renewal flows. No production test orders, admissions, member/account mutations, messages, emails or print jobs were performed.

## Reports & analytics — November 16, 2026

The user requested a useful Reports & analytics page for the businesses. The desktop implementation uses existing saved-business read permissions in named `cerms` only: paginated receipt/closeout date queries and business-scoped member/rental reads. Preserve read-only reports, per-source completeness/error handling, the 20,000-record cap without partial totals, local calendar/time-zone labels, current-versus-historical distinctions, integer-cent reconciliation and safe CSV exports. No new staff/profile rights, Firebase writes/rules/indexes/functions, migrations, scheduled mail delivery or account mutations are authorized by this implementation. Existing Dev daily-email service/schedule remains separate and unchanged. Tests are synthetic/intercepted; never create production report transactions or send report emails as tests. See docs/REPORTS-ANALYTICS.md; `npm run test:analytics` verifies the focused flow.

Reports verification passed November 16, 2026: 226 client checks including 15 focused report checks, TypeScript/build/formatting, and intercepted Electron coverage of all views, full CSV download beyond 50 receipts, safe export cells, source failures, empty ranges, receipt detail and light/dark/narrow layouts. No backend deployment, production data changes or real print jobs were performed.

## Rental row shortcuts — November 16, 2026

The user requested legacy-like direct rental actions on Overview and Admissions & rentals. Rows now expose View, Edit and Check out, with Renew when expired; edits/checkout/renewal reuse the existing server-owned flows and saved-business `processSales` gate. Preserve live-data gating, rental/revision checks, both explicit checkout confirmations, paid-order renewal and read-only access for other staff/non-rental records. This is a desktop presentation change only: no new permissions, Firebase service/rules/index changes or production test writes. Build, formatting and intercepted single/group checkout flows passed on both pages, including focused edit, expired-only renewal, stale-data disabling and canceled/confirmed checkout. Legacy sources were inspected read-only; see docs/RENTAL-MANAGEMENT.md.

## Account notification sounds — November 16, 2026

The user requested audible incoming-message/app-popup alerts and enabled/volume/Test controls saved for the user. This authorizes deliberate authenticated users to save only their own optional `users/{uid}.notificationSoundPreference` map (`enabled` boolean, `volume` integer 0–100) in named `cerms`, superseding the earlier profile-field restriction only for this setting. `saveNotificationSoundPreference` derives UID from Auth and updates only an existing matching profile. Defaults are in-memory enabled/100%; no sign-in writes, backfill, new profile creation, access/rank/version/theme/permission changes, Auth changes or direct desktop profile writes are authorized. Test plays a local preview without saving; automated tests mock/mute audio and never mutate existing users' settings or send real messages.

Message sounds preserve privacy and visible/focused read receipts, suppress history/outgoing/replay, and use paginated live conversation reads within the deployed 50-document query limit. Notification audio is shared across screens, with ordinary loading/progress kept silent. Standing deployment authorization applies only to the new callable and optional-field validation in named-cerms rules; preserve all legacy/default data/settings/rules/indexes, every existing function/schedule and shared Auth/Storage. See docs/NOTIFICATION-SOUNDS.md and docs/NOTIFICATION-SOUNDS-DEPLOYMENT.json after compatibility verification.

Deployed only `functions:cerms-staff:saveNotificationSoundPreference` and the exact optional-field named-cerms rules on November 16, 2026 under standing approval; verified ACTIVE. Current rules baseline is `firebase/releases/notification-sounds-2026-11-16.rules`. Evidence: `docs/NOTIFICATION-SOUNDS-DEPLOYMENT.json`. The exact prepared release differs from the prior messaging baseline only by optional sound-map validation. All other rules releases, both databases' configurations/indexes, every pre-existing function/schedule and all existing bucket settings/IAM were verified unchanged. No real staff messages, existing user preference updates, accounts, emails or print jobs were used for testing.

Sound verification passed 232 client checks, two synthetic service tests, 370 exact local rules checks, desktop build/formatting and intercepted audio-settings/private-messaging flows. Settings layouts were reviewed in light/dark modes. Audio was mocked or muted; no physical-speaker output or existing-user preference writes were used for automated tests.

The user subsequently requested 100% default sound volume. Preserve that default for missing preferences and retain existing saved choices; do not rewrite profiles or backfill settings.

## Bug reports, cash drops and product waivers — November 17, 2026

The user explicitly requested deploying all unfinished updates identified in `docs/FIREBASE-SETUP-AUDIT.json` so they work, including the missing implementation/setup and desktop delivery. This authorizes deliberate saved-business staff bug-report submissions with private attachments and support email; own-register cash drops for owner/`processSales` staff; and the optional independent `waiveProducts` permission for zero-price eligible product lines (never payout products). Existing non-owner staff default to no waiver permission; no existing profiles, permissions or Auth accounts may be backfilled or changed as tests. Sales, receipts, inventory and fulfillment remain server-owned and atomic. Cash drops preserve opening counts, register ownership and immutable audit history, reduce expected cash and survive identical retries. No live test transactions, reports, attachments, messages, account changes, emails or print jobs.

Bug reports use only named `cerms` server-owned `system/{business}/bugReports/{uid}-{requestId}` and `bugReportLimits/{uid}` paths, new immutable files in isolated private bucket `cerms-7af24-cerms5-bug-reports`, dedicated `cerms5-support` identity and separate `CERMS5_SUPPORT_SMTP` secret initialized from the existing CERMS 5 report transport. Never use `(default)/mail`, change the legacy Trigger Email extension/credentials, or redirect artifacts to the legacy bucket. Reporter UID/email derive from Auth, saved business is rechecked, concurrent/identical delivery is deduplicated, and uncertain SMTP delivery requires review rather than automatic resend. The desktop has no direct support-document or Storage writes.

Deployment evidence is `docs/UPDATES-DEPLOYMENT.json`; current named-cerms rules baseline is `firebase/releases/updates-2026-11-17.rules`. Scope: `cashDrop`, `submitBugReport`, `completeSale`, `createStaffAccount`, `sendDevDailyReport`, the optional waiver permission validator, and additive private support setup. Preserve every other function/schedule, all existing indexes/database settings, default/Storage rules, old buckets and existing SMTP secret policies. Desktop release evidence is recorded after publication; no real installer is executed as a test.

All five scoped functions are ACTIVE and the exact November 17 rules are verified live. Private support setup and SMTP authentication without sending email passed; legacy/shared resource compatibility was reverified after publication. Windows `5.0.0-alpha.6` is published to the existing CERMS 5 update feed with immutable hash-verified assets and range downloads. Validation: 233 client checks (two emulator-only skips), 77 synthetic server/report checks, 373 rules checks, real-SDK concurrency, 13 release/publisher checks, desktop build, and intercepted setup/group/standard POS flows. No live test data, emails, accounts, attachments or print jobs were created, and no installer was executed. Final evidence including the installer URL is `docs/UPDATES-DEPLOYMENT.json`.

## Customer receipt email — November 17, 2026

The user requested Print, Email, Email + print and None after an order, with an explicit email confirmation displaying the customer's saved email and permitting a recipient override before sending. This authorizes deliberate owner/saved-business `processSales` receipt emails through `sendSaleReceipt`, superseding the earlier exclusion of email receipts only for this flow. Use the primary linked member's same-business email to offer email delivery; do not infer recipients from other group members or free-text customer names. Overrides apply only to the selected receipt; never update member/profile emails or Auth. None/cancellation must send and print nothing; Email + print must not resend email when only printing is retried.

Delivery is separate from checkout, using server-rendered immutable receipt data and a server-only per-order audit at `system/{business}/sales/{saleId}/receiptDelivery/email` in named `cerms`. Authorize staff on each lookup/send/retry, preserve one email delivery per order, and suppress automatic resend on uncertain SMTP acceptance. No checkout, inventory, register, membership, sale snapshot, customer/profile or account writes are authorized by receipt delivery. Use the existing isolated `cerms5-support` identity and `CERMS5_SUPPORT_SMTP`, never the legacy email extension or `(default)/mail`; no new Storage objects or buckets are needed. Standing authorization covers only the new callable and compatible desktop delivery. All automated mail/print tests remain mocked/intercepted or isolated-demo only; no real customer/test receipt emails.

See `docs/POINT-OF-SALE.md` for behavior and `docs/RECEIPT-EMAIL-DEPLOYMENT.json` for verification. Rules remain exactly `firebase/releases/updates-2026-11-17.rules`; all existing functions, indexes, database settings, schedules, bucket settings/IAM and existing SMTP secret policies must remain unchanged. Regenerate `functions/receipt-domain.mjs` with `npm run build:receipt-domain` before deploying a receipt-formatter change.

The new receipt-email callable is deployed and ACTIVE, and Windows `5.0.0-alpha.7` is published. Exact rules remain unchanged. Verification passed 235 client checks (two emulator-only skips), 82 server/report checks, 382 policy checks, real-SDK concurrent receipt sends, 13 release/publisher checks, build/typecheck/formatting, intercepted receipt/group/register flows and light/dark visual review. All four receipt choices, address override/cancel, lost-response deduplication, missing-email protection and email-success/print-failure recovery were covered without real emails, production test writes, installer execution or physical print jobs. Evidence: `docs/RECEIPT-EMAIL-DEPLOYMENT.json`.

## Login support, formatted mail and original-file downloads — November 17, 2026

The user requested functional login-page Support using the report window, improved bug-report email formatting and correct image/file downloads. This explicitly authorizes a separate unauthenticated `submitLoginSupport` callable for pre-login requests, sending only to the fixed support address with an explicitly unverified user-provided reply email. It does not authorize anonymous Firebase Auth accounts, business/profile access or modifications. Use only server-owned named-`cerms` `supportRequests` and hashed `supportRequestLimits`, plus new immutable files under `login-support/{requestId}/` in the existing isolated private support bucket. Enforce strict payload/size validation, fixed recipient, per-email/IP-hint and global rate limits, and idempotent/uncertain-delivery protection. Existing authenticated `submitBugReport` must retain its Auth-derived reporter and saved-business checks.

Downloads preserve original bytes, filenames/extensions and MIME types via metadata and signed response headers. Do not rewrite old support objects or legacy/shared Storage. Both emails use escaped formatted HTML and plain text. Scoped deployment covers only `submitLoginSupport` and `submitBugReport` with the existing support identity/secret; no rules, indexes, IAM, bucket/secret settings, Auth or other function changes. No live test reports, files or emails. The user explicitly requested focused feature tests and minimal builds: run only directly affected checks and reuse the single desktop build for packaging; broader checks need a concrete dependency or deployment requirement.

Both support functions are deployed and ACTIVE, with all other functions, rules/indexes, database settings, schedules, bucket/IAM and secret policies verified unchanged. Windows `5.0.0-alpha.8` is published. Focused validation only: nine support-service checks, two endpoint/file-type checks, one intercepted login-support flow and email visual review; one desktop build reused for packaging. No real test emails, support records, uploads, accounts or print jobs were created. Evidence: `docs/LOGIN-SUPPORT-DEPLOYMENT.json`.

## Installation/update notification after sign-in — November 17, 2026

The user explicitly requested an automatic email to `matthew@rocmtssolutions.com` after the first successful login following an installation/update, separately for every device installation. This authorizes the new `reportInstallation` callable and its server-owned `installationUpdates` records in named `cerms`, plus a persistent local random installation ID and acknowledgement file. It supersedes the no-automatic-sign-in-write restriction only for these installation audits; never change `users/{uid}.version`, other profile fields, permissions or Auth. Send once per installation/version, using the first verified user to sign in. Derive user identity and saved business from Auth/current profile; main-process code supplies the running installed version, hostname, OS release and architecture. Do not send for failed logins, merely downloaded updates, ordinary later logins on the same version or development builds. Unknown prior versions stay unknown. No hardware serials, MACs, passwords or tokens are persisted in the local installation record.

Keep login independent of mail availability, preserve the installation ID across ordinary updates, and deduplicate across retries/users with a transaction and deterministic per-installation/version audit ID. Never automatically resend uncertain SMTP acceptance. Use only the existing isolated `cerms5-support` identity and `CERMS5_SUPPORT_SMTP` transport, sending to the fixed owner email; do not use the legacy mail extension or project-wide Auth triggers. Standing deployment approval covers only the new callable and compatible desktop update. Preserve all existing services, rules/indexes, database settings, schedules, buckets, IAM/secret policies and legacy functionality. Tests stay focused and synthetic/intercepted; never send a real installation email or perform production test logins/writes as a test. See `docs/DESKTOP-RELEASES.md` and `docs/INSTALLATION-DEPLOYMENT.json`.

`reportInstallation` is deployed and ACTIVE, with all existing functions, rules/indexes, database settings, schedules, bucket/IAM and secret policies verified unchanged. Windows `5.0.0-alpha.9` is published. Focused checks passed: three installation-state/client checks, three server checks and one intercepted successful/failed-login flow proving mail failures do not block the workspace. One desktop build was reused for packaging; no unrelated suites or real test emails/logins/writes were performed. Evidence: `docs/INSTALLATION-DEPLOYMENT.json`. The first tracked version on each installation sends a baseline confirmation; older clients must update to this feature before they can report.

## GitHub issue reports — November 17, 2026

The user requested bug reports to create GitHub issues and include the issue link in the support email. After disclosure that the repository is public, they explicitly selected `matthewstriks/CERMS`. Public issues contain the sanitized subject/description, priority, app environment and attachment count; reporter contact details, staff/business identifiers, diagnostics and signed private attachment links remain in the support email. Keep the destination fixed to repository ID 715211699. This covers new deliberate staff/login submissions only, with no historical backfill or live test issues/emails/uploads.

Implementation is prepared but NOT deployed: the user confirmed there is no runtime GitHub credential yet. The connected chat GitHub app does not provide a Firebase runtime credential. `scripts/setup-github-issues.mjs` accepts a fine-grained token locally through a hidden prompt or private absolute file, stores only the new `CERMS5_GITHUB_ISSUES_TOKEN` secret and grants the existing support service account access to that secret. Token scope must be only CERMS, Issues read/write; never request the token in chat, embed it in source/desktop, or reuse legacy credentials. Its optional `--deploy` updates only `submitBugReport` and `submitLoginSupport` after a compatibility baseline and verifies all other resources unchanged. Existing live support remains email-only until configuration/deployment succeeds. Standing compatible Firebase deployment authorization applies; no desktop release/version bump is authorized.

## Combined Windows/Mac alpha command — November 17, 2026

The user requested `release:alpha` to also provide a downloadable Mac version with automatic updates. This authorizes preparing the combined release workflow and Mac files/feed in the existing isolated release bucket, not executing a release now; preserve the explicit no-packaging-until-requested preference. `release:alpha` now runs `scripts/release-desktop.mjs --next-alpha` on macOS, bumps once, builds once and packages Windows x64 plus universal Mac DMG/ZIP. `release:desktop` retries the current version, `release:upload` retries both already-built platforms, and `release:win`/`release:upload:win` retain Windows-only options. No broad test suite is run as part of the release command.

Mac files use only the existing `cerms-7af24-cerms5-releases/macos/` prefix, with fixed generic feed in `config/desktop-releases.json`. Both platforms' immutable artifacts must be publicly hash-verified before channel announcements. Windows and Mac channel writes cannot be atomic; exact-artifact retries finish interrupted publication. Version assets remain immutable. This supersedes the earlier Mac GitHub-feed limitation, without authorizing any legacy resource, bucket policy, database, Auth or backend changes.

The user confirmed Apple signing is NOT set up. No valid signing identities were present in the local keychain. Completely absent signing credentials permit explicit manual-update Mac downloads; these never publish a mutable Mac update feed or enable the updater. Complete `CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID` select signed/notarized Mac mode automatically in the combined command; partial setup stops before versioning. The publisher verifies the Developer ID signature/notarization before signed announcements. First signed installation is manual; subsequent signed builds use `macos/alpha-mac.yml` (or stable `latest-mac.yml`). Never bypass signature checks or put signing secrets in source/binaries/chat. Actual signed Mac N-to-N+1 updating remains blocked on Apple setup. Focused release/publisher tests passed with synthetic artifacts only; no release, version increment or upload was performed for this change.

## Mac signing retry fix — November 17, 2026

The user configured signing credentials in their own terminal and ran the combined alpha command, incrementing to `5.0.0-alpha.10`. Their pasted output showed packaging failed before the publisher ran: electron-builder 26.15.3 supplied the `.p12` import password to `security set-key-partition-list` instead of the temporary keychain password. Upgraded the exact build dependency to 26.16.1 with its upstream fix. The combined release plan now removes Mac `CSC_*` and `APPLE_*` credentials from Windows builds, preserving explicit `WIN_CSC_*` signing inputs, and removes Windows signing inputs from Mac builds. Five focused release checks passed; no retry packaging, notarization, upload or additional version increment was performed. The user should resume `.10` in their credential-bearing terminal with `npm run release:desktop`. The supplied log exposed the certificate export password; never copy that value into code/docs or repeat it. Recommend re-exporting the certificate with a new export password and re-entering the hidden prompt before retrying. Apple notarization remains unverified until that real retry succeeds.

## Local AI support — November 17, 2026

The user authorized implementing optional local AI support with no model API charges. The desktop support window now guides deliberate official Ollama installation (browser download page; user installs/opens it), downloads fixed local `qwen2.5:1.5b` through Ollama with progress/cancel/retry, and answers questions using curated help bundled with the installed version. No model weights/runtime installers belong in Git, CERMS installers or Firebase Storage. Models persist in Ollama's normal cache across CERMS updates. No hosted/paid inference fallback, API keys, cloud model aliases, arbitrary model/endpoint selectors or automatic model pulls on sign-in/update are authorized.

Only trusted support-window main-frame IPC can call the fixed loopback Ollama endpoints. Preserve sandbox/CSP/Firebase guards; never send business records, tokens, staff identity, screenshots, files or diagnostic logs to the model. Typed questions, bounded conversation and bundled articles are the only prompt inputs. AI remains advisory with no tools/business writes. Chat stays in memory and clears on window close/new conversation. The ordinary ticket form stays usable without AI; optional private text transcript attachment defaults off, has a preview and counts against existing attachment limits. It must never be concatenated into public GitHub issue descriptions. No backend/rules/Storage changes/deployments or release/version increment are needed or authorized by implementing this feature. Tests use synthetic/mocked Ollama and ticket responses, with no real model downloads, emails, production writes or app packaging. See docs/LOCAL-AI-SUPPORT.md for first-use details and verification.

## Automatic AI conversation evaluation email — November 17, 2026

The user explicitly requested that full AI conversations be emailed to `matthew@rocmtssolutions.com` when finished via a new button, support-window close or app quit. This specifically supersedes the earlier memory-only/optional-only sharing boundary. Display the automatic private email behavior in the support UI. Preserve optional ticket attachments as a separate choice; evaluation emails must not create GitHub issues or tickets.

The main process journals redacted conversation turns and pending emails in the private CERMS 5 per-user `ai-support-email-outbox.json`, atomically with restricted file permissions. This local persistence is necessary to complete the requested close/offline behavior; no Auth tokens/passwords or unrelated profiles are written. Stable IDs and server fingerprints suppress duplicate close/retry delivery. Normal quit allows a bounded send attempt; offline/force-quit drafts retry on next launch. Ambiguous SMTP acceptance retains a review record and is not automatically resent. Empty chats send nothing. The Finish & email button and New conversation seal/reset the current chat, and native window close/application quit use the same mechanism.

The dedicated `emailAiSupportConversation` callable is authorized by this request and standing compatible Firebase deployment approval. It uses only the existing CERMS 5 support service identity/SMTP secret, fixed recipient, public-login-compatible validation/rate limits, and server-only metadata audits/counters in named `cerms` (`aiSupportConversationEmails`, `aiSupportConversationEmailLimits`). Full chat is emailed, not stored in Firestore. No rules/index/Auth/Storage settings, legacy function or shared SMTP configuration changes are authorized. Deploy only that callable with `firebase.ai-conversation.json`, comparing legacy/shared metadata before/after. Tests remain synthetic/mocked with an isolated desktop profile and no real test emails or production document writes. Do not package a release or increment the version for this feature. See docs/LOCAL-AI-SUPPORT.md and deployment evidence after verification.

Deployed only `functions:cerms-staff:emailAiSupportConversation` under standing authorization on November 17, 2026 (November 18 UTC). Verified ACTIVE with the existing support identity. Evidence: `docs/AI-CONVERSATION-DEPLOYMENT.json`. All existing functions, rules, indexes, both database configurations, buckets/IAM, existing secret policies and schedules were verified unchanged. Focused client/server checks and the isolated-profile native window/app lifecycle flow passed with mocked delivery; no real test emails, model downloads or production document writes were created. No desktop release or version increment was performed. Desktop evaluation emails become available after a deliberate release containing these changes.

## Low inventory email notifications — November 17, 2026

The user requested low-inventory email alerts with configurable multiple recipients. Owner-only Settings configuration is business-scoped, off by default, with up to 20 canonical validated recipient addresses; each person receives a separate email. Use existing product `invWarning`, tracked numeric stock and active/non-payout eligibility. Alert at/below the threshold (including zero), suppress repeated sales while still low, and rearm after recovery or deliberate disable/re-enable. Enabling checks current lows in the background; no business is opted in by deployment. Preserve all checkout/catalog stock behavior and do not create live test stock/config or test emails.

This authorizes server-owned notification configuration/state/delivery audits beneath `system/{business}/inventoryEmailSettings`, `inventoryEmailState` and `inventoryAlerts` in named `cerms`, accessed only through the fixed-owner callable/triggers. Direct desktop Firestore access remains default-denied. No employee permission, Auth/profile, rules/index, legacy/default or Storage changes are authorized. Deploy only `inventoryEmailSettings`, `inventoryProductWritten` and `inventoryEmailSettingsWritten` using `firebase.inventory-email.json`. Both triggers explicitly target named `cerms`; use existing support SMTP/identity and duplicate-safe per-recipient delivery claims. Uncertain SMTP results are retained for review, not resent automatically. The necessary Eventarc event-receiver grant is limited to the existing support identity; only the exact required Google-managed Eventarc service-agent binding may also be added. Preserve every other existing IAM binding and compare legacy/shared metadata before/after.

Standing compatible Firebase deployment authorization applies to these requested services. No `completeSale`, catalog service, existing function, schedule, legacy data or shared bucket deployment is needed. Desktop release preferences still apply: no packaging, publication or version increment until explicitly requested. Synthetic server/client checks and an isolated-profile recipient UI flow cover only this feature; see docs/INVENTORY-EMAILS.md and deployment evidence after verification.

The Firebase CLI's first event-trigger deployment automatically added project-wide Run Invoker for the default compute identity and Token Creator for the Pub/Sub service agent. Metadata comparison identified both additions. Their removal was proven to restore the original project-policy hash (apart from the explicitly scoped Eventarc receiver/service-agent exceptions). They were replaced with Run Invoker on only the two new inventory Cloud Run services for the support identity, and Pub/Sub Token Creator on only the support service account. All pre-existing permissions and support self-signing rights were preserved. Future deployments should run the scoped IAM repair/verification modes in scripts/inventory-email-deployment.mjs after the exact three-function deploy, never broaden IAM or change legacy services to bypass a verification failure.

Deployed only the three inventory email functions on November 17, 2026 (November 18 UTC), all verified ACTIVE. Both Eventarc document filters and service accounts are fixed to the intended named-cerms scopes. Evidence: docs/INVENTORY-EMAIL-DEPLOYMENT.json. Final metadata verification confirmed all existing functions, rules/indexes, both database configurations, schedules, shared/isolated bucket policies and existing secret policies unchanged. Project IAM matches the original baseline except the permitted scoped Eventarc identity grants; Pub/Sub token creation and destination invocation are scoped to the support account/new services. Four synthetic server checks, two client boundary/recipient checks, typecheck, one build and the isolated recipient settings UI passed. No real stock edits, recipient saves, account changes or test emails were performed. No desktop packaging, publication or version increment was performed; configuration controls ship with the next requested release.

## AI support copy preference — November 17, 2026

The user requested short, simple AI support text from download through use. Keep setup to Install Ollama → Download AI, one short instruction per state, and brief Ask AI / New chat / Finish chat / Create ticket actions. Avoid technical/model/license paragraphs in the main flow and redundant explanatory/reassurance text. Keep the automatic evaluation-email disclosure visible but concise; group source articles behind one expandable Help articles row per answer and put public-ticket disclosure with the ticket form. The shorter labels preserve existing setup, private evaluation-email triggers, optional ticket attachments and direct support access. No release/version increment is authorized by copy changes.


## Staff profile editing/removal — November 17, 2026

The user explicitly selected **CERMS 5 profiles and access only** when asked whether staff editing/removal should affect shared legacy logins. This authorizes deliberate server-owned edits to existing named-cerms profiles’ `displayName` and profile `email`, and removal of that profile plus its current-business permissions. Preserve all other profile fields and existing missing values unless deliberately edited. Never change/delete/disable Firebase Auth users, login emails/passwords, default-database profiles or history for these actions.

New independent optional `editStaffProfiles` and `removeStaffAccounts` permissions default off; the fixed owner retains full access and remains the sole permission grantor/account creator. Delegated admins operate only in their saved business, cannot edit the owner, and cannot remove the owner or themselves. Removal requires the target’s register to be closed. Profile updates/removal use optimistic versions, transactional audits and identical-request retries through `manageStaffAccounts`; direct desktop profile writes remain denied. Existing receipts, register history and other references remain intact. Standing deployment authorization applies to this named-cerms rules change and the two CERMS 5 staff callables only. No production test account changes or writes. See `docs/STAFF-MANAGEMENT.md` and deployment evidence.


Deployed `functions:cerms-staff:manageStaffAccounts`, the compatible `createStaffAccount` extension, and exact named-cerms rules `firebase/releases/staff-management-2026-11-17.rules` under standing authorization on November 17, 2026. Both callables are verified ACTIVE. Evidence: `docs/STAFF-MANAGEMENT-DEPLOYMENT.json`. Required 387 synthetic rules checks, focused service/client checks and isolated owner/delegated-admin desktop flows passed. All other functions, legacy/default/Storage rules, both databases’ settings/indexes, bucket/IAM/secret policies and schedules were verified unchanged. No production test writes/account changes/emails and no desktop release packaging. This is the current deployed rules baseline.


## Installer appearance — November 17, 2026

The user requested cooler Windows/Mac installers. Prepared matching CERMS forest-green NSIS sidebar/header artwork, concise welcome/finish copy and a Retina Finder DMG drag-to-Applications layout under `resources/installer/`. Retain the assisted installer, update welcome-skip, standard finish launch, uninstall data retention, and existing signing/updater/feed behavior. SVG sources and artwork regeneration script are local; committed assets require no extra release build step. Configuration/image-format checks and NSIS preprocessing only; no app build, packaging, signing, release, version increment, upload or Firebase deployment was performed. Actual native installer appearance remains a next-requested-release verification. See `resources/installer/README.md` and `preview.html`.


## Personal account settings — November 17, 2026

The user explicitly requested self-service display-name, email/password changes and email verification. This supersedes the earlier no-existing-Auth-changes limitation only for deliberate signed-in users changing their own shared login email/password. The interface must disclose that shared credentials also affect legacy CERMS. Admin staff management remains CERMS 5 profiles/access only and cannot change other people’s Auth logins. No live credentials or real emails/accounts may be used as tests.

Display-name changes update only the existing cerms profile’s `displayName` through the self-only `accountSettings` callable. Deliberate Refresh verification may sync only a verified signed-token login email into that own profile’s `email`; force token refresh first. No login/loading backfills, profile creation, changes to access/rank/version/preferences or general desktop profile writes. Preserve fixed UID owner protection. New email changes require current-password reauthentication and Firebase verify-before-update; password changes require current password and matching 12–128 character new passwords. Only narrow SDK verification/password requests are allowed; signup, account deletion and direct unverified email changes stay blocked. Default Firestore documents/rules/indexes and Auth provider/template configuration stay unchanged. See `docs/ACCOUNT-SETTINGS.md` and deployment evidence after verification. No release packaging/version increment is authorized.


Deployed only `functions:cerms-staff:accountSettings` on November 17, 2026 under standing authorization; verified ACTIVE. Evidence: `docs/ACCOUNT-SETTINGS-DEPLOYMENT.json`. Four focused synthetic server/client checks and the isolated account-settings Electron flow passed, including the real main-process request guard for password changes. All existing functions, rules/indexes (baseline remains `firebase/releases/staff-management-2026-11-17.rules`), both databases’ settings, bucket/IAM/secret policies and schedules were verified unchanged. No live account mutations, test emails, production test writes or release packaging occurred. Requested self-service shared-Auth changes happen only when a user deliberately submits the forms in a future installed release.


## POS returns/refunds — November 17, 2026

The user requested permission-controlled returns/refunds reflected in daily and register reports, and explicitly requested the option to cancel refunded memberships/rentals. This supersedes the earlier refund/void exclusion only for original-receipt-linked returns implemented here. New optional `processRefunds` defaults off for non-owner staff, remains independent of selling, and permits deliberate return-owned stock/service effects. Keep shared Auth/profile/legacy permissions unchanged; only the owner grants the flag.

`refundSale` is server-owned and named-cerms-only. Use original receipt unit prices and cumulatively rounded tax; cap original quantities and remaining tender by method; require reason, explicit payment/item-return confirmation, current saved business/permission and the issuing cashier’s own open register. CERMS only records external refunds; do not introduce payment processing. Preserve original receipts and closed original shifts. Save immutable negative receipts, return revision/state, register method/cash/refund totals and any deliberate restock/service cancellation atomically. Identical UUID retries must never double any effect, including after an uncertain response/register closure. Keep pending requests durable per user/business.

Retail restocking is optional and limited to existing tracked products. Membership undo/rental cancellation is optional and requires the entire remaining product line; it covers all linked recipients for that product. New membership cancellation expires access while retaining the member; renewal undo restores a saved prior expiry. Require matching current purchase marker/expiry, reject later renewals or missing trustworthy history, and never backfill older snapshots. New checkout stores reversible expiry/previous-type snapshots plus `membershipOrderId`. Rental cancellation ends linked visits only, preserves other admissions, and releases the last claim/check-in when appropriate; later renewals prevent older-receipt cancellation. Preserve member identities/numbers, notes, visits and fulfillment history. No automatic deletion or cancellation on financial-only refunds.

Refunds count on their recording date/current register. Update dashboard/CSV, closeout print, daily Dev email/workbook and net product/payment/tax totals; keep refunds separate from sales/purchase counts and keep the existing daily schedule/recipients/Dev scope. Standing compatible Firebase deployment approval covers only `refundSale`, `completeSale`, `createStaffAccount`, `sendDevDailyReport` and the named-cerms permission validator. All tests must remain synthetic/intercepted or demo-emulator-only, with no live refund, stock/member/rental changes, emails or print jobs. No desktop release/version bump is authorized. See `docs/RETURNS-REFUNDS.md` and deployment evidence after verification.


Deployed only `refundSale`, `completeSale`, `createStaffAccount` and `sendDevDailyReport` plus exact named-cerms rules `firebase/releases/refunds-2026-11-17.rules` on November 17, 2026 under standing authorization. All four functions are ACTIVE. Evidence: `docs/REFUNDS-DEPLOYMENT.json`. Required 391 synthetic policy checks, focused refund/checkout/permission checks, affected report checks, isolated concurrency and intercepted partial-refund/retry/receipt flow passed. All unrelated functions, legacy/default/Storage rules, both databases’ settings/indexes, bucket/IAM/secret policies and schedules were verified unchanged. No live test refunds, stock/member/visit/account changes, payment processing, emails or print jobs. No release packaging/version increment. This is the current deployed rules baseline.


## POS discount codes — November 17, 2026

The user requested comprehensive POS discount codes and management, with permission to create/manage them. New optional `manageDiscountCodes` defaults off for non-owner staff; the fixed owner retains full access. This grants same-business catalog read access only for eligibility selection, not product writes, selling, refunds or user-permission changes. Existing `processSales` permits applying a known code. Preserve all existing grants/defaults and UID owner protection.

Server-owned records are `system/{business}/discountCodes/{CODE}` and its `memberUses/{memberId}` subcollection, only in named cerms. Direct desktop code/use reads/writes remain denied; the `discountCodes` callable handles bounded manager listing, configuration/versioned saves, archiving and cashier quoting. Codes support percentage/fixed savings, product/category/type eligibility, start/end, eligible minimum spend, savings caps and global/per-primary-member order-use limits. One code per order; exclude payouts and waived lines. Archiving/restoring preserves code identity/counts; never reset/backfill uses or alter historical receipts.

Checkout verifies the saved rule/version/current amount, catalog, time window, saved business/permission and usage counters inside the same transaction as sale/stock/register/fulfillment. Code counters update only on success, with identical sale retries and concurrent limits enforced. Allocate integer-cent savings proportionally with exact remainder handling; tax applies after discount. Per-member limits require an existing linked same-business member, not a pending draft or all group recipients. Preserve original unit prices and code/discount snapshots on immutable receipts. Returns refund paid discounted values and reverse only their allocated savings; refunds do not restore use counts. Register, print/email receipts, CSV and daily Dev reports must show savings without subtracting them twice. Preserve schedule/recipients/Dev reporting scope.

Standing compatible Firebase deployment approval covers only `discountCodes`, `completeSale`, `refundSale`, the CERMS 5 staff permission extension, `sendSaleReceipt`, `sendDevDailyReport` and named-cerms rules. No legacy/default/Storage/Auth/IAM/index changes or production test promotions/orders/emails/print jobs. The target was verified as existing Standard edition before development. Keep synthetic/intercepted or isolated demo-emulator tests, no release packaging/version bump. See `docs/DISCOUNT-CODES.md` and deployment evidence after verification.


Deployed only `discountCodes`, `completeSale`, `refundSale`, `createStaffAccount`, `sendSaleReceipt` and `sendDevDailyReport` plus exact named-cerms rules `firebase/releases/discounts-2026-11-17.rules` on November 17, 2026 under standing authorization. All six are ACTIVE. Evidence: `docs/DISCOUNTS-DEPLOYMENT.json`. Required 397 synthetic rules checks, focused pricing/service/checkout/refund/receipt/report checks, isolated concurrent-use enforcement and intercepted management/apply/discounted-checkout/lost-response retry passed. All unrelated functions, legacy/default/Storage rules, both databases’ settings/indexes, bucket/IAM/secret policies and schedules were verified unchanged. No production test codes/orders/stock/member/account changes, emails or print jobs; no release packaging or version increment. This is the current deployed rules baseline.


## Member profile files — November 17, 2026

The user requested uploading/viewing member files, including pictures and PDFs. This authorizes deliberate original-file uploads through the `memberFiles` callable, metadata only under `system/{business}/memberFiles/{memberId}/files/{fileId}` in named cerms, and new immutable objects only in isolated private `cerms-7af24-cerms5-member-files`. Use the existing owner/`editMembers` gate for uploads; same-business member readers may list/view/download. Validate saved profile UID/business and the current member on every request, reauthorize before finalization/link issuance and deny foreign/deleted members. No staff/profile/Auth changes, legacy attachment copying, original-array changes, waiver-status changes or general desktop Storage/Firestore writes.

Preserve original bytes and useful filenames; supported images/PDFs may open only in the external browser through short-lived signed read URLs, with explicit Download available. All other formats download as attachments and never render as privileged application HTML. Limit this mediated original-file flow to 20 MB per file (separate from the product-image source-size policy); upload sequentially. Stable request IDs/content hashes and create-only generation preconditions protect retries/no overwrites. Pending upload metadata is hidden until complete. Keep existing attachment/waiver viewing intact. No deletion is authorized by this feature.

Standing compatible deployment authorization covers creating/configuring only the new private bucket (uniform access/public-access prevention), granting existing support identity creator/viewer on that bucket, and deploying only `memberFiles`. Reuse existing signing permission; never broaden project IAM, change legacy/shared buckets/rules, Auth, indexes or existing functions. All tests remain synthetic/intercepted; no production test files or real member/profile writes. See `docs/MEMBER-FILES.md` and deployment evidence after verification. No release packaging/version increment is authorized.


Deployed only `functions:cerms-staff:memberFiles` under standing authorization; verified ACTIVE. Created the isolated private member-file bucket with uniform access/public-access prevention and support-identity creator/viewer bindings only on that bucket. Evidence: `docs/MEMBER-FILES-DEPLOYMENT.json`. Existing signing policy, project IAM, all pre-existing buckets/functions, rules/indexes (baseline remains `firebase/releases/discounts-2026-11-17.rules`), both databases’ settings, secret policies and schedules were verified unchanged. Three synthetic server checks, two guard/client checks, typecheck/build and the isolated original PNG/PDF upload/list/view/download/retry flow passed. No production test files/member/account changes, emails or browser/print jobs; no release packaging/version increment.


## Distinct error notifications — November 18, 2026

The user requested a separate sound for errors. Retain the existing rising standard/message chime and use a descending error tone for visible role-alert feedback or explicit `error` notification events/markers. Give errors priority within mixed observer batches and allow them to interrupt a just-played normal chime, while coalescing repeated errors and following ordinary sounds. Preserve mute/zero volume, account/business transitions, blocked-audio dropping and the 750-ms burst interval. Both sounds use the existing saved preference; explicit Test error sound previews draft volume even while muted and never saves it. Update error notices are marked for the error tone. Local-only client change: no Firebase/profile/rules/storage deployment, new audio privileges or downloads. Use focused fake-audio tests; no real messages, profile changes or speaker playback. No release packaging/version increment. See docs/NOTIFICATION-SOUNDS.md.

## Duplicate-member creation check — November 18, 2026

The user requested database-backed similarity checks using first/middle/last names, DOB and ID state/number, a popup with possible existing members, and continuation using the selected existing member. This adds only same-business named-cerms reads before manual/scanned creation proceeds to an order; preserve current designated-owner/Dev-only creation, existing staff gates, read-only request guards and checkout-owned atomic fulfillment. Read all business members in document-ID pages so older records without search fields or creation dates are included. Never query/copy the legacy default database, backfill normalization, persist a duplicate-search cache or enable general desktop member writes.

Show full comparison details and match reasons; existing-member selection retains the chosen product and normal renewal-time choice, plus the current POS cart/primary recipient. Returning to the form keeps its fields. Continuing a possible match as new requires deliberate different-person confirmation; failed reads/session changes must block proceeding. This is an advisory similarity check; preserve server identity reservations and never change existing members merely by selecting one. Four focused synthetic checks, typecheck, one desktop build and an intercepted disposable-profile creation/POS flow passed. No Firebase deployment/rules/index/Auth/Storage changes, production test writes, emails/print jobs, release packaging or version increment. See docs/MEMBER-DUPLICATES.md.

## Help coverage and process documentation — November 18, 2026

The user explicitly requested documentation for every feature and process, with in-depth instructions usable by local AI support. Keep each future requested feature/process change accompanied by updated or new customer-facing guides in `docs/help/` and the coverage index `docs/HELP-ARTICLES.md`. Verify actual UI labels, prerequisites/permissions, confirmations, saved results, recovery and limitations against current code; do not describe a roadmap/module preview as a working feature. Split complex tasks into focused guides. Preserve existing IDs for citations and update the focused coverage/retrieval checks. Engineering/deployment notes stay outside this curated folder.

The initial review replaced 16 short summaries with 67 guides spanning all implemented feature areas identified in the source review, including current discounts, refunds, account/staff changes, member files/duplicate matching, messaging, reports, service indicators and menus. It corrects unavailable-feature claims and the old implication that rental checkout collects late fees. Only `docs/help/*.md` is bundled into `support-knowledge.ts`; no remote, business, credentials or internal-operations ingestion. Retrieve at most three complete guides within 6,000 characters, favor the current question over earlier topics, bound history separately, retain unknown-topic fallback and preserve source text/step line breaks in the support window. The model remains local/fixed with no paid fallback, autonomous actions or retraining.

Nine focused support/knowledge checks passed, including representative support questions and all permission labels; typecheck, one desktop build and the disposable-profile `scripts/support-knowledge-smoke.mjs` passed with all model/network/email effects mocked. No real model download/inference, business/account access, emails, Firebase deployment, package/release/version bump. Future article-only edits normally need focused knowledge checks, not unrelated tests/builds or packaging. Real model answer quality remains dependent on staff hardware/model behavior.

## CERMS Assistant separation and model removal — November 18, 2026

The user requested a dedicated CERMS Assistant Help icon/window beside Report a bug, chat bubbles with an in-conversation thinking indicator, the new name throughout setup/download, a quality-assurance monitoring notice without a private recipient address, original-user identification in finished-chat reports, and removal of the assistant download from Settings. Assistant and bug-report windows are independent: neither submitting/closing a report nor opening its form starts/ends a chat. Bug report screenshots/files/diagnostics remain in their existing explicit flow, with no assistant access or automatic transcript attachment. Preserve local-only fixed-model answers and curated docs, with no customer-record retrieval or autonomous mutations.

This explicitly authorizes deliberate native-confirmed deletion of only local Ollama model `qwen2.5:1.5b` through fixed loopback `DELETE /api/delete`, from the trusted main Settings window. Confirm absence before success, deny removal during another operation, retain cancel/failure behavior and allow explicit re-download. Leave Ollama, all other models, app/member files and queued review reports intact. Warn in confirmation that other apps using that same model will need it again. No shell/arbitrary paths/model selectors, background deletion or real download/deletion tests. Only assistant-window IPC may ask/setup/cancel/finish; main Settings gets status without transcript text and may request confirmed removal. Other windows remain denied.

Finished-chat payloads optionally include the chat-start staff UID/name/login-email/business snapshot, or explicit signed-out state. The main process derives context from the signed-in workspace and journals it separately from model prompts, without tokens/passwords. Freeze the original identity across offline retry/recovery; finish old chats on account/business change. The email labels identity as client-reported rather than independently authenticated. Older queued payloads remain accepted and show identity Not recorded, with unchanged fingerprints/rate limits/deduplication. Never infer historical users or modify Firebase Auth/profiles for this feature. The private fixed recipient remains server-owned; the visible notice is only quality-assurance monitoring.

Deployed only `functions:cerms-staff:emailAiSupportConversation` under standing authorization and verified ACTIVE. Evidence: `docs/ASSISTANT-DEPLOYMENT.json`. All other functions, rules/indexes (current named-cerms rules remain `firebase/releases/discounts-2026-11-17.rules`), both databases' settings, bucket/IAM/secret policies and schedules were verified unchanged. Focused client/outbox/server checks, typecheck, one desktop build and the intercepted disposable-profile assistant flow passed, including identity, signed-out reports, independent bug submission, branded setup and model removal/cancel/reinstall. Chat/thinking layouts were visually reviewed. Help coverage is now 68 guides, including model removal. No production test records/accounts/emails, real model downloads/deletions, release packaging, publication or version increment. See docs/LOCAL-AI-SUPPORT.md and docs/HELP-ARTICLES.md.
