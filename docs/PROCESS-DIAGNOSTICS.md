# Process diagnostics

CERMS records process starts, completions, failures and cancellations around its
existing desktop service boundaries. It does not add backend writes or change
Firebase permissions, business authorization, retry requests or transaction logic.
The renderer forwards validated metadata over a main-frame-only IPC channel.
The main process owns the support history, so support can read the history even
if the workspace renderer is unresponsive. Existing support API limits and
private email delivery are reused; no Firebase deployment is needed.

## Coverage

- Authentication: credentials, profile/permission loading, sign-out, password reset,
  workspace opening, saved-business switching and profile refresh.
- Members: lists/history, scan decoding/lookup, creation preparation, duplicate
  checks/review, catalog selection, edit/delete, notes/DNA, files and view history.
- Checkout: preserving the pending request, server commit, receipt read, settings,
  receipts/email, refunds and cash drops. Server checkout has its own operation and
  opaque request UUID; identical retries keep that reference. Membership creation,
  renewal and rental admission are confirmed only as part of server checkout.
- Admissions/rentals: live/reconnecting/error/stopped states and existing rental
  update/check-out call boundaries, including renewals through normal checkout.
  Starting a member-linked check-in order is logged separately from checkout-owned
  fulfillment. Membership creation/admission/renewal confirmation markers are
  emitted only after the checkout service confirms the atomic sale.
- Registers: list/current/get/open/close, including existing recovery checks.
- Catalog/images, discounts, staff/permissions, account changes, appearance/sound,
  inventory-email settings, financial/report data sources and messaging actions.
- Navigation between known modules, online/offline changes, handled role-alert
  errors, view-load failures, uncaught errors/rejections, React boundaries,
  workspace console warnings/errors and renderer crashes/load failures.
- Native process actions: printing, files, support, assistant setup/answers/removal
  and update phase changes. Polling/status getters are excluded from lifecycle
  logs to avoid crowding out useful process history.

## Format and privacy

Each record has UTC time, per-process run/operation identifiers, a static process
name and a lifecycle phase. Terminal records include elapsed milliseconds.
Failures include only allowlisted normalized error codes and, when available, a
source/bundle basename and line/column. No raw error message, stack, URL, user
directory, console argument, request/response body, UID, email, customer identity,
form/payment amount, note/message text, filename/content or AI conversation is
serialized. The sole record reference is a validated opaque checkout/preparation
request UUID. Existing report identity context remains separate.

The app-wide journal is `<CERMS 5 userData>/process-diagnostics.json`, isolated from
legacy CERMS. It holds at most 400 events and filters out records older than seven
days on load, report and save. Routine writes are batched over 250 ms; failures
flush immediately, and normal quit flushes remaining events. Writes use a private
temporary file and atomic replacement. Malformed/oversized history is ignored;
storage failures leave logging in memory and a report notice. Seven-day expiry is
enforced when CERMS runs, not by an external background cleanup service. A crash
may lose buffered steps; an unfinished start is never relabeled as completion.

Up to 400 events are packed chronologically into the existing report contract of
at most 100 strings of at most 2,000 characters. Support takes this snapshot once
when opened, preserving existing identical-report retries. No automatic log upload
or public GitHub log attachment is added. The existing deliberate Send action
delivers diagnostics privately. Metadata can cover prior local staff sessions;
no prior staff/customer identifiers or business values are included in events.

`completed` means that the specific named client step resolved. It does not
mean all later steps succeeded; report sources may fail independently, and
`checkout.commit completed` can precede `pos.receipt failed`. Console and visible
errors deliberately omit raw messages; the reporter should still describe the
exact visible error. Arbitrary UI clicks and input values are not recorded.

## Focused verification

Synthetic tests cover overlapping spans, original return/error behavior, safe
serialization, throwing diagnostic sinks, cancellation, opaque retry correlation,
confirmed-sale/receipt-failure separation, settings response validation, bounded
private file persistence, restart recovery, expiry and unavailable storage.
An isolated-profile Electron check verifies failed/successful sign-in, workflow
breadcrumbs, renderer errors, support context/delivery, restricted IPC and restart
recovery with external requests intercepted. No real accounts, transactions,
emails, files or production records are mutated. No desktop release is packaged,
published or versioned.

Run `npm run test:diagnostics` for the synthetic log/workflow checks. After a
desktop build, reuse it with `node scripts/diagnostics-smoke.mjs` for the
intercepted desktop/support/restart flow. Scoped existing register/report,
assistant/update and support-knowledge checks, TypeScript and the desktop build
also passed during implementation. The React review checked hooks, listener
placement, render behavior and accessibility; diagnostics add no input handlers
or per-keystroke capture. No test uses production mutations.
