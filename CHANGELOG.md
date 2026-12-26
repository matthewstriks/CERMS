# CERMS changelog

Edit the Unreleased section before publishing. Use release headings (`##`) for
versions and `###` headings for groups of changes. The release command records
these notes under the new version automatically.

## Unreleased

<!-- Add changes for the next version here. -->

## 5.0.0-alpha.14

### Added

- Choose desktop notifications for unread staff messages, expiring rentals and
  completed downloads in Settings. Alerts start off and are saved per account
  on each computer. Rental reminders can appear 5, 10, 15 or 30 minutes ahead.
- Track CERMS updates, the Ollama installer and the Assistant model on the
  Windows taskbar or Mac Dock. App updates take priority during overlapping
  downloads.
- Use Lock now in Settings, or require your CERMS password after sleep, screen
  lock or a period of inactivity. Automatic password locking is optional.
- A recovery dialog offers help after a window crashes or stays unresponsive
  for 15 seconds. Reopen the workspace and sign in to the same account and
  business on this computer to restore your saved cart.
- CERMS automatically emails private technical reports to support after crashes,
  prolonged freezes and unexpected exits. Offline reports wait for a connection.
  Reports exclude customer information, payment details, screenshots and logs.

### Improved

- An animated startup screen appears while CERMS prepares recent members and,
  when permitted, products and categories. Frequently used lists open faster.
- Select the green, yellow or red dot beside dark mode to check service status
  without leaving your current screen.
- After wake or screen unlock, CERMS refreshes the connection, business access,
  staff permissions and rental timers before work resumes. If verification
  fails, you can retry or sign out.
- Pending sales and refunds now check for a matching receipt before retrying.
  CERMS opens an existing receipt without resubmitting the transaction. A
  failed check keeps the request pending.

### Fixed

- Opening CERMS again brings the existing window forward and preserves your work.
- Improved Ollama detection on Windows, including virtual machines. If setup
  stalls after installation, use Check connection to retry detection.

## 5.0.0-alpha.13

### Added

- Firebase-backed announcement banners with optional links, owner controls in
  Settings, public/business audiences, scheduling and platform targeting. Manual
  update notices show only below their target installed version, with separate
  Mac/Windows download links and a preview before publication.

- Dedicated History with sales/payment records and searchable past activity,
  including member names, rental products, exact room/number assignments, visit
  dates and status. Searches include older saved records and 50-result pages.

- Previous/Next pagination with up to 50 results per page across member, history,
  catalog, staff, register, report and supporting lists. Member visit/order
  histories page independently; active Admissions & rentals stay visible together.

- Staff training uses the actual live screens, including the full member form,
  POS and checkout, with an isolated prefilled practice database. Employee lessons
  cover daily shift work; manager/owner lessons add product, membership, rental
  and staff creation. The guide checks completed practice outcomes. After full
  completion, Training leaves the top bar and stays in Settings for retakes;
  completion is remembered per user/business on this computer.

### Fixed

- Restored signed and notarized Mac installers and publication to the Mac
  automatic-update feed.

- Fixed CERMS Assistant setup failing with “Redirect was cancelled” when GitHub
  redirects the Ollama installer download to its official delivery server.
  Trusted redirects, checksum verification and interrupted-download resume remain
  enforced on Windows and Mac.

- History no longer displays POS setup/sale tabs or initializes an order draft.

## 5.0.0-alpha.12

### Improved

- One-click CERMS Assistant setup downloads, verifies and opens the official
  Ollama installer, then detects Ollama and downloads the AI model automatically.
  No browser navigation, command typing, account creation or model selection is
  needed. Includes separate progress, pause/continue, retry, installer reopening
  and Set up later, with existing installations and downloaded files reused.
- Assistant answers now use the signed-in user's freshly checked business
  permissions. Guidance distinguishes allowed actions from missing rights,
  preserves owner-only restrictions and includes an expandable Permissions for
  this answer snapshot. Changed, unavailable and signed-out access never reuse
  an older permission grant.
- Bug reports now include timestamped process history covering sign-in, members,
  check-in/rentals, registers, checkout, products, staff, settings and reports.
  Logs distinguish completed steps, failures and canceled work, retain recent
  history across restarts and omit credentials, customer form contents and
  payment values.

### Fixed

- Prevented older assistant setup responses from replacing newer progress or
  paused state during fast downloads and retries.

## 5.0.0-alpha.11

### Added

- CERMS Assistant, a separate help window opened from the Help icon beside
  Report a bug or from the login page. Includes chat bubbles, an animated
  thinking indicator, readable help articles and guided Ollama setup with
  download progress, pause and retry. Answers run locally and can work offline
  after setup, with no paid AI subscription or per-question charges.
- Assistant quality-assurance reports containing the full conversation and
  original staff name, login email, user ID and business, with signed-out chats
  identified separately. Finish chat, New chat, window close, application quit
  and account/business changes finish the conversation; offline reports queue
  for retry. The visible notice explains quality monitoring without displaying
  a private recipient address.
- Settings controls to check, remove and re-download the local CERMS Assistant
  model. Removal requires confirmation and leaves Ollama and other models
  installed. Bug reports remain available independently of assistant setup.
- Possible duplicate-member checks before creating a membership, using first,
  middle and last names, DOB and ID state/number, including older records.
  Review matching member details, use the existing member while retaining the
  selected membership/order, return to edit, or confirm a different person.
- Member-profile file uploads with original image/PDF viewing and document
  downloads, uploader details and retry handling. Supports multiple files up to
  20 MB each, with Edit member records permission required for uploads. Existing
  attachments remain visible.
- Permission-controlled POS discount-code management. Percentage and dollar
  discounts support eligible products, categories and item types, date windows,
  minimum spend, savings caps and total/per-member usage limits. Receipts,
  refunds, register totals and daily reports retain paid discounts and savings.
- Permission-controlled partial/full returns and refunds linked to original
  receipts, with optional retail restocking and membership/rental cancellation.
  Refunds use original paid prices/tax, update the issuing register and reports,
  and include safe retries and over-refund protection.
- Personal account settings for display name, verified login-email changes,
  password changes and verification emails. Email/password changes require the
  current password and apply to the shared CERMS login.
- Permission-controlled staff profile editing and access removal in Users &
  permissions. Edit CERMS 5 names/profile emails or remove staff access while
  preserving shared logins and legacy CERMS. Owner access remains protected.
- Low inventory emails configured by the owner in Settings, with up to 20
  recipients receiving separate messages. Alerts use each product's Inventory
  warning threshold and check existing low stock when enabled. Remaining low
  does not repeat alerts; replenishing above the threshold rearms the next alert.

### Improved

- Expanded assistant documentation from 16 short summaries to 68 task-based
  guides covering current features, permissions, procedures, confirmations and
  recovery steps. Corrected outdated feature limits and improved matching and
  readability while keeping the initial chat/setup screen concise.
- Distinct error notification tone, with a separate Test error sound button and
  priority over ordinary chimes. Uses the existing mute and volume settings.
- Branded Windows setup with custom welcome artwork and a cleaner Mac installer
  with Retina artwork and a clear drag-to-Applications layout.

## 5.0.0-alpha.10

### Added

- Alpha publishing now prepares Windows and universal Mac downloads together,
  with a Firebase Mac update feed ready for Apple-signed releases. Unsigned Mac
  builds use manual updates until signing/notarization is configured.
- Bug reports and login support can create public CERMS GitHub issues, with an
  issue link in the support email. Private contact details, diagnostics and
  attachment links remain in the email. Activation requires the scoped GitHub
  credential described in `docs/BUG-REPORTS.md`.

## 5.0.0-alpha.9

### Added

- Automatic installation/update confirmation to matthew@rocmtssolutions.com after
  the first successful sign-in on each installation/version, including the user,
  computer name, operating system and persistent installation ID. Repeated logins
  do not send duplicate emails, and development builds remain silent.

## 5.0.0-alpha.8

### Improved

- Login-page Support now opens the report window without requiring sign-in,
  with a reply email, screenshots, attachments and diagnostics.
- Support emails now have a readable layout, priority badges and clear download links.
- Attached image/file downloads retain their original filename, extension and file type.

## 5.0.0-alpha.7

### Added

- Receipt delivery choices after an order: Print, Email, Email + print, or None.
- Customer email confirmation prefilled from the linked member's saved email,
  editable for that receipt before confirming the send. Customer records stay
  unchanged, and email/printing failures do not repeat checkout or email delivery.

## 5.0.0-alpha.6

### Added

- Bug reporting from the desktop with a separate popup, priority and
  description fields, CERMS 5 screenshots, file attachments, renderer
  diagnostics, secure support links, and email follow-up through Firebase.
- Cash drops for staff with POS access, including idempotent server processing,
  register-ledger history, and cash-drop deductions in closeout reconciliation.
- Permission-controlled product waivers that set selected order lines to $0 and
  identify waived units and value in Dev daily reports.

## 5.0.0-alpha.5

### Added

- Incoming-message and app-notification sounds, with account-saved enabled/volume
  controls and a Test sound option in Settings. Sounds default to 100% volume.

- Reports & analytics with date comparisons, sales/payment/product/cashier reports,
  membership expiration follow-up, rental demand, register reconciliation, receipt
  drill-downs, and Excel-compatible CSV exports.

- A live unread-message count badge on the Messages navigation tab.
- An in-place register-opening prompt when starting a member or POS order without
  an active register, preserving the order draft.

### Changed

- Direct View, Edit, and Check out buttons on rental rows, plus Renew for expired
  rentals, on Overview and Admissions & rentals.

- Expired members can check in after an optional renewal prompt; cashiers can
  continue without renewing.

## 5.0.0-alpha.4

### Added

- Private staff messaging with direct and group conversations, staff search,
  searchable history, timestamps, unread indicators, and read receipts.
- Member notes labeled with the staff member's name and time, admin-controlled
  removal, and required note review for members marked Read notes.
- Required reasons when marking a member Do not admit, saved as highlighted notes.
- Rental checkout from Overview and Admissions & rentals, with confirmation that
  the rental is complete and all required items have been returned.
- A What's new option on available updates so staff can review release notes.
