---
id: support-tickets
keywords: support bug report ticket submit send priority subject description login github issue email link help
---

# Submitting a support ticket or bug report

## Before you start

Support works on the login page and while signed in. You can submit directly without Ollama or an AI conversation. Sending requires internet. Support emails go to the configured fixed support recipient for follow-up.

## Steps

1. Open Support / Report a bug.
2. Describe the subject, priority, screen/action, steps that triggered it, expected behavior, actual behavior and exact error. Include the app version and whether the operation is uncertain/saved if known.
3. When signed out, enter a reply email carefully; it is a user-supplied, unverified contact. Signed-in reports use the staff context shown.
4. Add appropriate screenshots/files and review diagnostics. Keep passwords, tokens, full payment details and private customer data out of the description.
5. Review the report details and attached files. CERMS Assistant is a separate help window; closing or finishing its chat does not submit a bug report, and reporting a bug does not start or end an assistant chat.
6. Deliberately Send. Wait for confirmation; keep the same request for a retry after an uncertain result.

## Process history included with the report

Expand **Included diagnostic information** to review the recent process history.
It includes timestamps, operation references, started/completed/failed/canceled
steps, elapsed time and available error codes. Coverage includes sign-in, member
creation preparation and duplicate checks, checkout, rentals, registers, products,
staff, settings, reports, printing, updates and application errors. A checkout
confirmation and a later receipt-loading failure are recorded separately.

CERMS keeps up to 400 recent events locally for up to seven days, including across
restarts. A crash or power loss may leave a started step without its final outcome.
Logs do not prove an uncertain server operation failed; use normal order recovery
before starting another transaction.

The report takes a snapshot when the support window opens. If you reproduce
another problem afterward, close and reopen the support window before composing
the report to include the newer events. Keep an uncertain submission unchanged
for retry. Logs omit passwords, tokens, form contents, payment values, message/note
text and files. They go privately with the report. Review attached screenshots and
files for private information. If local saving fails, in-memory history may be
lost on restart. Field edits and keystrokes are not recorded.

## GitHub availability

The public CERMS issue integration is prepared but requires the owner's runtime credential setup/activation. When enabled, report description/app details can become public and the support email includes the issue link. Contact details, diagnostics and private attachment links stay in email. Do not promise an issue exists just because a ticket was sent. Existing email-only support remains useful until integration is activated.
