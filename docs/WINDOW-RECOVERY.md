# Window recovery and automatic incident email

The main process observes every BrowserWindow. A renderer gone event other than clean exit triggers the native recovery dialog immediately. A trusted workspace React error boundary also signals failure. After 15 continuous seconds of Electron reporting an unresponsive window, CERMS queues one report and offers Keep waiting. The dialog repeats after 30 seconds of continued unresponsiveness without sending another report. Responsiveness, suspension, a crash or window closure invalidates outstanding freeze prompts. A crash following a prolonged freeze is a separate incident.

Reopening the workspace creates a fresh sign-in window and clears the old in-memory session. A local marker carries the recovery intent through quitting. Closing a failed secondary window leaves the live workspace in place. The training partition stays isolated and the main process defers delivery while training is open.

After sign-in, recovery checks saved state for that UID and business with current permissions. It opens Point of sale for a saved order, or History for a pending refund. The existing draft validator handles cart data. A damaged pending request is preserved for support. Draft changes that never reached local storage, unsaved forms and unsubmitted tender input may be lost.

## Transaction checks

On opening a pending sale, and again before a manual retry, read the server receipt at the original request ID. For returns, use Resume pending refund and the same read before retry. Match the business, register, cashier, receipt ID, original sale for a refund, transaction type and the server fingerprint of the original serialized request. A matching result opens the receipt without another submission. Failed or conflicting reads keep the request pending. A missing receipt allows an explicit same-ID retry. The existing server transactions still enforce idempotency, including a late concurrent commit. Cash drops keep their existing server-side check of the original drop ID, actor and request fingerprint inside the transaction. CERMS cannot determine an external payment terminal's outcome.

## Delivery

The desktop writes one private, validated event per incident under desktop-incidents in its profile. The running marker identifies an unclean exit at next launch. Its time is detection time. A hard stop, power loss or forced quit can also cause this signal. Recovery and reporting need a functioning main process, or a subsequent launch for unexpected exits. Durable offline delivery requires writable local storage.

The main process uses an isolated session with no renderer to send to desktopIncident. It retries unconfirmed reports while running and on restart. The callable works before sign-in and accepts only fixed technical fields. It uses the existing support identity and SMTP secret, with one server-defined recipient, matthew@rocmtssolutions.com. No automatic public issue, diagnostics upload, screenshots, customer records, account identifiers, raw error strings or payment details. The server retains delivery metadata, a fingerprint and throttling counters only in the named cerms database under desktopIncidents and desktopIncidentLimits. The limits are 30 attempts per IP and 300 globally per hour. Deferred reports remain queued.

A sent acknowledgement deduplicates retries. A five-minute lease and stable Message-ID reduce duplicate email if transport confirmation is lost. A mail server accepting a message before acknowledgement fails can still result in a duplicate. Inbox delivery cannot be guaranteed.

## Verification

- npm test -- tests/window-recovery.test.ts tests/support-knowledge.test.ts
- node --test functions/desktop-incident.test.mjs functions/ai-conversation-email.test.mjs
- node scripts/pos-smoke.mjs --recovery uses an isolated profile, intercepted networking, native dialog choices and synthetic POS records. Only disposable renderers are terminated.
- [Firebase compatibility evidence](INCIDENT-DEPLOYMENT.json) records the isolated desktopIncident deployment. No production test emails or business writes.
