# Guided CERMS Assistant setup

The assistant now has one deliberate **Start setup** action. It checks existing
runtime/models, starts an installed Ollama GUI from known platform paths, or
downloads and opens the official installer. Windows users finish its normal
installation prompts; Mac users drag Ollama to Applications and open it. CERMS
polls the fixed local endpoint for up to ten minutes, then automatically downloads
the fixed local model and enables chat only after the existing verification passes.
No terminal, browser navigation, account or model selection is needed. Setup is
available from signed-in and login-page assistant windows.

### Ollama opens but setup keeps waiting

The GUI and the local model service can start separately. Windows checks
`127.0.0.1:11434` first and tries `[::1]:11434` only after a connection failure
on the read-only model list request. A valid empty list permits the fixed model
download. A timeout, HTTP error, unreadable list or cloud alias produces
specific guidance and does not establish that a new installation is needed.
The assistant window's **Check connection** wakes the current poll. Checks
stay serialized and cannot start another installer or parallel model download.
After 15 seconds or a failed manual check, the screen suggests restarting
Ollama on the same computer. In Windows VMs, quit Ollama from the guest's
system tray and reopen it from the guest's Start menu. On older builds,
Pause setup followed by Continue setup requests a fresh check.

The screen shows three steps, stage-specific instructions, separate download
progress/byte totals, Start chatting, Pause/Continue/Retry setup and Set up later.
Open installer again reuses a previously downloaded installer; an already-installed
app instead gets Open Ollama. Existing runtime/models are reused. A waiting timeout
does not claim installation succeeded. Closing the assistant, changing account/
business or quitting cancels CERMS setup and model work. Already-open native
installers remain under the user's control; CERMS does not terminate or uninstall
them. No setup/download/launch happens merely by opening the assistant or Settings.

## Download and execution boundary

The main process reads the fixed official release API
`https://api.github.com/repos/ollama/ollama/releases/latest`. It accepts only the
platform asset `OllamaSetup.exe` or `Ollama.dmg` with a versioned download URL in
`github.com/ollama/ollama/releases/download/`, a bounded declared size and a SHA-256
digest. Metadata is bounded; redirects are explicitly limited to that asset or
HTTPS GitHub release-asset delivery. Credentials are omitted. A response with
missing checksums, unexpected size/range, untrusted redirect or mismatched hash
cannot be opened. Download metadata/stream operations have deadlines and respect
cancellation. The renderer cannot choose a URL, executable, path, model or flags.

Files are stored only in CERMS 5's private `assistant-installer` app-data folder,
under checksum-derived names. A selected manifest pins the release for reliable
retry, including after a restart. Completed cache files are rehashed before reuse;
partial files use validated HTTP Range resumes, with safe restart if Range is
ignored. Only a complete checksum-verified file is renamed for opening. Invalid
partial files are discarded; interruption preserves usable bytes. Cache installers
remain available for retry; removing the assistant model does not delete them.

Normal downloaded-app security is preserved: Windows files receive an Internet
Zone.Identifier and Mac disk images receive quarantine metadata. Mac's only
internal command is fixed `/usr/bin/xattr -w com.apple.quarantine`, without a
shell; no quarantine removal, silent install flags, scripts, privilege elevation,
or operating-system security bypass is used. Native opening uses `shell.openPath`.
The user completes installation themselves. Known installed GUI locations are
`/Applications/Ollama.app`, `~/Applications/Ollama.app`, and Windows
`%LOCALAPPDATA%/Programs/Ollama/ollama app.exe`. Nonstandard locations may require
opening Ollama from the user's normal application menu.

This is separate from Firebase, permissions, customer records and cloud inference.
Existing read-only request guards, permission-aware answers, fixed-model remote-
alias rejection and evaluation-email behavior remain. No Firebase deployment is
needed; no runtime/model is bundled in the desktop package. Process diagnostics
record the setup lifecycle without recording download URLs, signed redirect
queries, filesystem paths or private payloads.

## Installer redirect fix — November 18, 2026

A Windows report showed `assistant.setup.downloading-installer` followed by
`assistant.guidedSetup failed`, with “Redirect was cancelled”. Its second sign-in
had completed successfully; no installer/model setup had completed. The cause was
the main process passing Electron `net.fetch` to the downloader: Chromium cancels
manual redirects instead of exposing a 302 response for the existing allowlist
loop. Mocked Fetch responses in the previous test never exercised that behavior.

`src/main/installer-request.ts` now bridges Electron `net.request` into the
downloader's response interface. It returns redirect status/Location without
following; the downloader validates each next destination before issuing another
GET. Preserve GET-only, omitted credentials, Chromium/system-proxy support,
four-request redirect bound, per-request deadlines, byte-count/range checks,
SHA-256, resume/cache and ordinary OS marking/opening. Response conversion uses
Node Readable → Web streams with bounded backpressure, not whole-file buffering.
Cancellation aborts the native request throughout headers/body; response completion
and abort/error drive cleanup because the request's writable `close` can arrive
before its response in the installed Electron. Rejected response bodies are
canceled before reporting failure. No renderer URL choice, automatic-follow
fallback, security relaxation or unrelated Firebase change is added.

`npm run test:installer-redirects` uses real Electron with loopback-only synthetic
installer bytes. It first reproduces the exact previous error, then checks both
platforms' redirects, Range propagation/resume, verified cache reuse, hostile and
looping redirects, checksum corruption, cancellation and omitted credentials.
`node scripts/assistant-smoke.mjs --setup-only` exercises the built setup UI and
native-request wiring with all installer/native/model/Firebase/email effects
mocked; it stops after setup. Nine focused installer/setup checks, curated help,
typecheck/build and these scoped flows verify this fix. No real installer/model
download, native launch, production write, Firebase deployment or desktop release
is used as a test. Source changes wait for the next deliberately requested release.

For an older installed build, manually install/open Ollama from its official
download website using **Download manually**, then Retry setup. CERMS detects
Ollama and continues its fixed-model setup without Terminal/Command Prompt. The
remote-announcement service cannot change code in already installed clients.

## Verification

Synthetic tests cover both platforms' sequencing, installed-runtime/model reuse,
pause/cancel and late completion, timeout/failure/retry, official URL/checksum
validation, completed cache reuse, range resume/restart, corrupt/oversized/truncated
payloads, hostile redirects and OS download marking. Native launches/commands are
mocked. The isolated-profile assistant smoke test simulates an installer service
failure/retry, deferred setup, installer reopening, pause/cache reuse, automatic
Ollama detection/model download and existing permission-aware support/removal flows.
All installer/model bytes and cloud/email/native effects are synthetic/intercepted.
No real installation or model download is used to test this feature. Physical
Windows/Mac installer prompts remain for validation on client hardware.

Official sources checked during implementation:

- [Ollama manual installer links](https://github.com/ollama/ollama/blob/main/README.md)
- [Windows installation](https://docs.ollama.com/windows)
- [Mac installation](https://docs.ollama.com/macos)
- [Electron native file opening](https://www.electronjs.org/docs/latest/api/shell#shellopenpathpath)

No desktop packaging, publication or version increment is authorized by this change.

Implementation verification passed 28 scoped synthetic installer/setup/support/
permission/outbox checks and three help-coverage checks, TypeScript and the desktop
build. The intercepted `assistant-smoke.mjs --permissions` flow passed download
failure/retry, Set up later, reopening, pause/resume from verified cache, automatic
model setup, permission changes and model removal/reinstallation. Setup/installer
screens were visually reviewed. Transport revisions prevent an older IPC response
from overwriting newer paused/progress state. Setup stage transitions are included
in the existing private process diagnostics. Reuse the build for smoke checks;
`npm run test:assistant-setup` runs only its focused synthetic tests. No real
installer/model/native launch, production mutation, email or release occurred.
