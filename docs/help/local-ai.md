---
id: local-ai
keywords: Ollama AI model local download setup install Windows stuck detection check connection offline cost free subscription runtime pause retry redirect cancelled missing running permission allowed access rights support
---

# Setting up CERMS Assistant

## Before you start

CERMS Assistant uses Ollama and a fixed local model of about 1 GB. Allow several GB free. Downloads need internet. Local answers require no subscription, account or API key.

## Steps

1. Select the CERMS Assistant help icon beside Report a bug, or CERMS Assistant on the login page. Bug reports open separately.
2. Select Start setup. CERMS reuses existing downloads and verifies the official installer if needed.
3. On Windows, click Install and finish the prompts. On Mac, drag Ollama to Applications and open it.
4. CERMS detects Ollama and downloads the AI model automatically. Watch each download here or on the Windows taskbar or Mac Dock. When ready, select Start chatting.
5. Keep Ollama running. Expand Help articles to check answers. Use Pause setup and Continue setup to resume, or Set up later to close the assistant.

## Answers use your current permissions

Before each question, CERMS checks your saved business and staff permissions.
Answers should explain allowed actions, name missing rights and direct you to
the owner or an authorized colleague. Changes apply on your next question.
Expand **Permissions for this answer** beneath a reply to inspect its checked
rights. Each answer retains its own permission snapshot.

Independent permissions remain separate. New customer memberships still require
the owner in Dev System. The assistant cannot grant access or perform actions;
normal record, business, register and server checks still apply. Signed-out
questions receive general guidance. If a check fails or you are offline, the reply
must say access could not be confirmed, without reusing previous rights. Only
capability flags and owner/Dev status reach the local model, not login credentials,
profile contents or customer records.

## If Ollama opens but setup is stuck

Select Check connection. If CERMS still cannot reach Ollama, quit it from the Windows system tray and reopen it from Start. In a virtual machine, do this inside the same Windows VM as CERMS. On Mac, quit and reopen Ollama from Applications. Check again. Older CERMS versions can use Pause setup, then Continue setup. After a timeout, choose Retry setup.

## If setup fails

Check internet and free space, then choose Retry setup. Open installer again reuses the installer. Open Ollama launches the installed app. Retries reuse cached data. Closing CERMS pauses setup. Local answers can work offline. Permission checks and report delivery need internet. There is no cloud-model fallback.

For “Redirect was cancelled” in an older version, update CERMS or use Download manually on the official Ollama website. Install and open Ollama, then choose Retry setup. No command prompt is needed.
