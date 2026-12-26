# Desktop installers and updates

Windows and Mac alpha downloads are distributed from the isolated Cloud Storage bucket
`cerms-7af24-cerms5-releases` in the Firebase project. GitHub is not required to
publish an alpha. The client installs the Firebase-enabled Windows alpha once,
then receives newer published versions through `electron-updater`. Signed Mac
installations use the separate Mac feed. The current published release is
`5.0.0-alpha.13` for Windows x64 and universal Mac (Intel and Apple Silicon).
Both alpha update feeds advertise .13. The Mac app is signed with the existing
Developer ID team `XHRFRBM2Z2`, notarized, stapled and accepted by Gatekeeper.
Evidence: `docs/DESKTOP-ALPHA13-RELEASE.json`.

Alpha.13 includes the shared-screen employee/management training, history and
rental lookup, 50-result pagination, remote announcement banners and guided
Ollama download redirect fix. Its changelog was archived before the single
shared build and packaging. Private signing files remain local and ignored.
The saved credentials were validated and the targeted `cerms5-notary` profile
was restored; signing uses the P12 and notarization uses that profile.

Previously Windows .12 shipped while Mac stayed on .11 awaiting notarization
credentials. That release history is in `docs/DESKTOP-ALPHA12-RELEASE.json`.
Do not overwrite its immutable Windows files with later local .12 rebuilds.

## Current installers

- [Windows x64 installer](https://storage.googleapis.com/cerms-7af24-cerms5-releases/windows/CERMS-5-5.0.0-alpha.13-win-x64.exe)
- [Universal Mac installer for Apple Silicon and Intel](https://storage.googleapis.com/cerms-7af24-cerms5-releases/macos/CERMS-5-5.0.0-alpha.13-mac-universal.dmg)

These links are pinned to alpha.13. For a later release, use the links printed
by the publisher and check both feeds below. Older GitHub-feed previews need a
one-time install from these Firebase downloads. On Mac, move CERMS to Applications
and launch it from there.

## Publish the current version from this Mac

### 1. Review the changes

The local version is **5.0.0-alpha.14**. Review its section in
[CHANGELOG.md](../CHANGELOG.md) for the notes that appear in **What's new**.
The publisher builds the files on disk, including uncommitted edits. Keep
private signing files out of Git.

### 2. Check the release environment

Use a fresh Terminal on the configured Mac with Node 22.12 or newer. Confirm
that Firebase lists the publishing project `cerms-7af24` and the saved Apple
profile check succeeds. These commands do not publish anything.

```sh
cd ~/Desktop/Projects/CERMS-5.0
git status --short
node -p "require('./package.json').version"
npm run typecheck
firebase projects:list
xcrun notarytool history --keychain-profile cerms5-notary >/dev/null
```

If Firebase authentication expired, use `firebase login --reauth`. If the Apple
profile check fails, resolve it before publishing. See [Mac signing and CI](#mac-signing-and-ci).

### 3. Publish both platforms once

**The next command publishes live installers and advances the alpha feeds.**
Run it only when ready to release. It uses the current package version, loads
the local P12 settings from `private-signing/mac-signing.env` and selects the
saved `cerms5-notary` Keychain profile. It requires signed Mac packaging.

```sh
npm run release:desktop:signed
```

The runner keeps the version and recorded notes and builds the desktop once.
It packages Windows x64 and a signed,
notarized universal Mac DMG and ZIP. The publisher checks the Mac signature and
stapled ticket, verifies the uploaded files against their hashes and advances
the two feeds. It prints the installer links. No Git commit, tag or GitHub push
is required. The bare `npm run release:desktop` command relies on credentials
already in the environment and can produce a manual-only Mac build.
`npm run release:alpha` is for a future version increment. Skip it for alpha.14.

### 4. Verify delivery

Check the first line of the [Windows feed](https://storage.googleapis.com/cerms-7af24-cerms5-releases/windows/alpha.yml)
and [Mac feed](https://storage.googleapis.com/cerms-7af24-cerms5-releases/macos/alpha-mac.yml).
Both should show the new version. Share the EXE and DMG links printed by the
publisher. The ZIP is for the Mac updater. In an installed alpha on each platform,
open **Settings → Software updates**, check for updates and review **What's new**.
Finish any pending transactions before restarting. Confirm the installed version
after reopening.

### If a release stops

- If the build failed before any upload, fix the error and repeat
  `npm run release:desktop:signed` to build the same version.
- If packaging succeeded and an upload or feed update failed, keep the exact files
  in `release/` and run `npm run release:upload`. A partial update can advance one
  feed before the other. Identical uploads are safe. Rebuilt packages may have
  different bytes and cannot replace published files.
- For a Windows-only current-version retry, use `npm run release:win` or
  `npm run release:upload:win` for upload only. Preserve published versions.

## How the changelog works

`npm run release:alpha` validates the draft before incrementing the alpha version, records
its notes under that version in the changelog, leaves a new empty Unreleased
section, runs checks, builds the installer and publishes through the existing
isolated Firebase release bucket. Use `### Added`, `### Changed` or `### Fixed`
for groups; `##` headings are reserved for Unreleased and version numbers.
Headings, paragraphs, bullets, numbered lists and fenced code blocks display in
the app. Notes are public release information and are rendered as inert text;
HTML and external links are not executed or loaded.

`release:desktop` resumes both platforms for the current version (`release:win`
resumes Windows only) using recorded notes; it preserves
any new Unreleased draft. `release:upload` retries an already-built upload and
uses the notes captured in those built artifacts. To publish changed notes,
create a new version. Published installers and version manifests remain
immutable, including their embedded notes. Empty or oversized notes and a
mismatch between the installer snapshot and feed notes stop publication.

`npm run changelog:prepare` records notes for the current package version without
building or publishing. The release workflow and CI call this automatically;
use it manually only after selecting a new package version yourself. Regular
`npm run build`, `npm run check` and `npm run release:check` do not consume or
change the Unreleased draft.

When a newer update is offered, **What's new** is available in the update notice
while downloading and once ready, and in **Settings → Software updates** even
if the notice was dismissed. Opening or closing the notes does not install an
update or change the current form. Missing notes have an explicit fallback;
notes for a different version are never reused. Older installed builds need to
install a build containing this UI once before they can show notes for later
updates. This source change does not itself publish or install a version.

Verification: `npm run check` and `npm run test:updates`. Release tests use
in-memory storage and temporary inert packages; updater tests use synthetic IPC
and a loopback-only Windows feed. No real installer is executed, fake version
published, release bucket modified or Firebase business data written as a test.

## What the client sees

The installed alpha checks 15 seconds after launch and every five minutes while
open. **Help → Check for Updates…** and **Settings → Software updates** check
immediately. A published newer alpha downloads automatically, displays progress,
and becomes ready to install on normal quit. **Install and restart** requires an
explicit native confirmation. No restart is forced during work. An offline or
failed check/download leaves the current app usable and supports retry.

The client does not download another installer manually for subsequent versions.
The app must still quit/restart to run the new version. Firebase sign-in is
memory-only, so staff sign in again after restart.

Stable builds check every four hours and use `latest.yml`; alphas use `alpha.yml`.
Alphas never update the stable feed. A future stable publication also updates the
alpha/beta/rc feeds so testing installs can advance to stable. Beta/rc promotion
from alpha is not automatic. Downgrades are blocked. Concurrent uploads use
Storage generation preconditions, so an older publisher cannot overwrite a feed
changed after it started.

## Release storage and isolation

Only the new release bucket is publicly readable. Installer and blockmap filenames
include the full version and are immutable; a version's metadata is also archived
under `windows/releases/{version}.yml`. Channel announcements use `no-store` caching.
Bucket object versioning preserves channel history. Public read access grants no
upload/edit rights. This bucket must contain release artifacts only, never member
records, credentials, or other private data.

No legacy bucket, product-image bucket, shared Storage rules, database, Auth account,
function or project IAM changes are needed. The desktop uses HTTPS downloads and
does not gain Storage write permissions. The existing Firebase request guard stays
unchanged. `config/desktop-releases.json` contains only public release endpoints.

`node scripts/publish-firebase-release.mjs --setup` creates/configures only the
fixed isolated bucket. It is a one-time setup, not part of each publish. Read-only
before/after compatibility evidence is in `docs/DESKTOP-FIREBASE-DEPLOYMENT.json`.
No fake production release, test sale, business record, image or account is created
for updater tests.

## Mac signing and CI

### Project-local credential setup

The user requested keeping reusable signing files in this project. The root
`private-signing/` directory is ignored by Git. Its local `mac-signing.env`
template is created with owner-only file permissions; the public blank template
is `config/mac-signing.env.example`. Desktop packaging includes only `out`,
package metadata and explicitly listed resources, not this private folder.
Keep a separate encrypted backup: ignored files are not backed up by Git.

The current Mac has two valid Developer ID Application identities in team
`XHRFRBM2Z2` and Xcode's `notarytool`. Fresh setup reuses an existing identity;
it does not revoke certificates, alter the signing team or publish a release.

1. Open Keychain Access → login → My Certificates. Find the existing Developer ID
   Application certificate for CERMS (Matthew Striks or RocMTSSolutions LLC.,
   team `XHRFRBM2Z2`). Expand it to confirm its private key is present. Export
   the certificate with its private key as a password-protected Personal
   Information Exchange (`.p12`) file to
   `private-signing/cerms-developer-id.p12`. Record the export password locally.
   An existing P12 can be copied here instead if its password is known.
2. Sign in to https://account.apple.com with the Apple account belonging to that
   developer team. Under Sign-In and Security → App-Specific Passwords, generate
   a password named CERMS Mac releases. This is the notarization password;
   it is separate from both the P12 export password and normal Apple password.
3. Edit `private-signing/mac-signing.env` locally. Set `CSC_KEY_PASSWORD` to the
   export password, `APPLE_ID` to the developer Apple account email, and
   `APPLE_APP_SPECIFIC_PASSWORD` to the generated password. Keep
   `CSC_LINK="./private-signing/cerms-developer-id.p12"` and
   `APPLE_TEAM_ID="XHRFRBM2Z2"`. Save as plain text. Never use `VITE_` variables
   for signing credentials or paste filled credential files into chat/logs.
4. Use a fresh Terminal at the project root. Node 22 supports loading the file
   with `--env-file=private-signing/mac-signing.env`; ordinary release commands
   do not automatically load this file. Existing exported environment variables
   take precedence, so avoid mixing old CSC_/APPLE_ exports into this setup.
   A configuration-only check (no build, upload or notarization submission) is:

   ```sh
   node --env-file=private-signing/mac-signing.env --input-type=module -e 'import { validateMacSigning } from "./scripts/mac-signing.mjs"; validateMacSigning(process.env); console.log("Signing configuration is complete.");'
   ```

This check only verifies required configuration is present. It does not prove
the P12 password, certificate validity or Apple authentication. Validate those
separately before the next explicitly requested release. Load the saved file
into that release process; no release/versioning/publication is implied by
completing credential setup. The Keychain-profile method below remains an
alternative; the project-local file method does not require that profile.

References: [Apple keychain export](https://support.apple.com/guide/keychain-access/import-and-export-keychain-items-kyca35961/mac),
[app-specific passwords](https://support.apple.com/en-us/102654),
[Apple notarization](https://developer.apple.com/documentation/security/customizing-the-notarization-workflow),
[electron-builder signing inputs](https://www.electron.build/docs/features/code-signing/).

### Reusing the installed certificate securely

The release scripts now also support an explicit installed signing identity through
`CSC_NAME` and a saved notarization profile through `APPLE_KEYCHAIN_PROFILE`.
The original P12 plus Apple ID/password inputs remain supported. Partial or mixed
credential setups stop before versioning; Mac credentials are removed from the
Windows child environment. Release settings are never embedded in the desktop.

To save notarization credentials locally once, run this interactively in Terminal
and enter credentials only into Apple's prompts:

```sh
xcrun notarytool store-credentials cerms5-notary
```

Then use `CSC_NAME` with the intended installed Developer ID identity and
`APPLE_KEYCHAIN_PROFILE=cerms5-notary` for future releases. Do not put passwords in
chat, source, release notes or artifacts. A P12 certificate does not contain the
separate Apple notarization account password. Signed Mac publication still verifies
the actual Developer ID signature and stapled notarization ticket; no manual or
unsigned package may replace the signed update announcement.

The earlier alpha.12 attempt left Mac unpublished while Windows .12 was eventually
published independently. Alpha.13 supersedes that pending Mac attempt and ships
both platforms with verified files before either feed advances. Preserve all
older immutable files. Retry interrupted uploads with the exact staged artifacts
and current version; do not rebuild or increment merely to retry an upload.

### Initial setup history

The initial signed `5.0.0-alpha.10` attempt failed before publication because
electron-builder 26.15.3 used the certificate import password to unlock its
temporary keychain. The build dependency is now pinned to 26.16.1, which passes
the correct keychain password. The release runner also removes Mac `CSC_*` and
`APPLE_*` credentials from the Windows child process, preserving only explicit
`WIN_CSC_LINK` / `WIN_CSC_KEY_PASSWORD` Windows signing inputs. Resume the current
version with `npm run release:desktop` from the terminal containing the credentials;
do not use `release:alpha` to retry a failed build. No retry/build/publication was
performed as part of this fix. Actual signing/notarization still needs the retry.

Mac downloads now embed the fixed generic Firebase feed from
`config/desktop-releases.json`, separate from the Windows feed. Signed alpha
installations read `macos/alpha-mac.yml`; stable installations read
`macos/latest-mac.yml`. The ZIP is required by the Mac updater; the DMG is the
human download. Preserve both artifacts and their blockmaps. Unsigned builds do
not announce updates. The first signed Mac build must be installed manually into
Applications and launched there; subsequent signed releases can auto-update.
Older GitHub-feed previews also need that first Firebase-feed installation.

For a fresh Mac, configure signing before publishing automatic updates:

1. Enroll in the [Apple Developer Program](https://developer.apple.com/programs/).
2. Create a [Developer ID Application certificate](https://developer.apple.com/help/account/certificates/create-developer-id-certificates/)
   and export it with its private key as a password-protected `.p12`. Keep it
   outside Git; the newly requested ignored `private-signing/` folder above is
   supported for local storage.
3. Configure the release terminal through a private environment/secret manager:
   `CSC_LINK` (certificate path), `CSC_KEY_PASSWORD` (export password), `APPLE_ID`,
   `APPLE_APP_SPECIFIC_PASSWORD` (not your normal Apple password), and
   `APPLE_TEAM_ID`. Never paste passwords into chat or commit them. Complete
   credentials automatically select signed mode for `release:alpha` and
   `release:desktop`; a partial configuration fails instead of silently producing
   an unsigned release.
4. Install Apple's command-line tools for signing/notarization (`xcode-select --install`
   if needed). The first signed release must be validated on a real Mac before
   claiming end-to-end update installation works.

Direct electron-builder/CI builds still require `CERMS_MAC_SIGNED_RELEASE=1` and
`CERMS_RELEASE_BUILD=1` to enable the signed updater. Windows certificates can
use `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD`. Keep the same application identity
and signing team across updates. Never add a signature-verification bypass.

The GitHub Actions workflow remains build-only on tags/manual requests. It builds
Windows and universal Mac artifacts with Firebase feeds; it does not publish them.
Local `dist`/`package` commands also never publish, and preview builds do not
enable automatic updates by default.

Focused validation for this change:
`node --test scripts/release.test.mjs scripts/firebase-release.test.mjs`.
The tests use synthetic ASAR packages and in-memory Storage, with mocked signing
verification. No real installer was built, Apple submission made, release uploaded,
version changed or Firebase configuration modified. Actual signed N-to-N+1 Mac
installation remains unverified until Apple credentials and signed builds exist.

## Validation

`npm run test:updates` covers controller behavior, release validation/publishing,
the Electron update UI and a synthetic loopback-only Windows feed. The real updater
downloads inert synthetic bytes, rejects corruption/downgrades and keeps stable
installs separate; it never runs an installer. `npm run check` runs client tests,
type checking and the production build.

A physical Windows installation and actual N-to-N+1 installer execution still
require a Windows machine. Successful synthetic downloads are not claimed as a
physical end-to-end Windows installation test.

The editable changelog integration was verified November 15, 2026 with 210 client
checks, 13 synthetic changelog/release/publisher checks, build, release-input
validation, the Electron notes dialog and the loopback Windows updater. Tests
covered versioned note snapshots, changed-note publication refusal, packaged/feed
mismatches, safe rendering, missing notes and preserved explicit installation.
This implementation leaves the version at `5.0.0-alpha.3` and the new notes in
Unreleased, ready for developer review before the next release command.

## Installation confirmations — November 17, 2026

Installed builds notify `matthew@rocmtssolutions.com` on the first successful CERMS sign-in for each installation/version. A downloaded update does not qualify: the main process reports `app.getVersion()` from the running installed app. The first user to sign in supplies the verified actor identity; later logins, including different users on that same installation/version, do not resend. Each computer/user installation has its own random ID, persisted in `installation-tracking.json` under the CERMS 5 app-data directory. The file survives ordinary upgrades and retained-data reinstalls; clearing the app data creates a new installation identity. No hardware serial, MAC, password or authentication token is stored in that file. Computer name, platform, process architecture and OS release come from the main process. Development runs are disabled.

The first tracked version generates an installation confirmation with no invented previous version. Later changes include the previous tracked version. The client saves the identity before reporting, uses exclusive initial file creation and atomic updates, and deduplicates concurrent requests. Short transient retries reuse the same identity/version; unresolved delivery retries on a later sign-in. A corrupt identity is not silently reset.

The authenticated `reportInstallation` callable derives the user from Auth and the existing named-cerms profile/business. It sends only to the fixed owner address and writes only `installationUpdates/{sha256(installationId:version)}` in named `cerms`. This audit is server-only under the existing default-deny rules. A transaction claims each event once, retains its first actor/device, and suppresses duplicate email across callers and lost responses. Uncertain SMTP acceptance is retained for review rather than automatically resent. These messages confirm a reported installed running version; they are not hardware attestation.

Notification failure never fails sign-in. There are no user/profile version writes, Auth changes, business-record writes, Storage uploads, legacy mail-extension actions or project-wide Auth triggers. The callable uses the existing isolated support mail identity/secret. Deploy only `functions:cerms-staff:reportInstallation` with `firebase.installation.json`; its predeploy command builds the small shared payload validator. Rules, indexes, other functions, schedules, buckets and IAM/secret settings stay unchanged. Evidence: `INSTALLATION-DEPLOYMENT.json`.

Focused checks: `npx vitest run tests/installation-reporting.test.ts`, `node --test functions/installation.test.mjs`, and `node scripts/pos-smoke.mjs --installation-report`. They use memory/synthetic profiles and intercepted mail/network only; no real test notification is sent. Desktop compilation is performed once and reused for packaging.
