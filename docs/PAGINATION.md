# Result list pagination

Requested November 18, 2026: display at most 50 results per list page throughout
CERMS, preserving the continuous Admissions & rentals/Overview visit display.

`src/domain/pagination.ts` owns the 50-result maximum and safe page/range
calculation. `components/ListPagination.tsx` supplies shared Previous/Next controls,
filter/scope resets, bounded rendering and serialized next-batch navigation.
Loaded records remain cached for Previous and existing loaded-record filters.
Next fetches only when the current loaded matches have no further page; it does
not automatically scan an entire remote collection for a filter. Errors remain
in each owning list and do not discard prior results. A count suffix `+` identifies
potentially unloaded records; a full final server batch may need a final Next to
confirm exhaustion for services whose existing API uses `more`.

Coverage: Members (including demo), independent visit/order member histories,
sales/payment history, products/categories, registers, staff, discount codes,
POS catalog and favorites, existing-member selection, duplicate candidates,
member notes/files/activity log, report tables, conversation lists/messages/search,
staff recipient selection, and corresponding training lists. Native select
controls retain their scrolling options and selections; carts/receipts retain
complete transaction lines. Active-visit components/services are not changed.

Members now query 50 records rather than 25. Member/history cursors retain actual
Firestore document snapshots and query fingerprints; history tokens additionally
bind member ID and section. A one-document lookahead after a full page identifies
the last page without requesting 51 rows or losing a result. Queries remain named
`cerms`, club scoped and read only. Member histories retain legacy equality
filters and record-ID ordering, without new indexes. Catalog batches are reduced
from 100 to 50; internal full-catalog/report retrieval remains complete where
required for searching, checkout validation, totals and CSV exports.

Required note review and duplicate review cannot complete before the final page.
Message read acknowledgements additionally require the newest page, preserving
the visible/focused/at-bottom requirements. Previous/Latest restores the latest
page; sending a message returns there. These changes do not grant permissions,
change existing note acknowledgements, business data, rules or backend services.

Verify with `npm run test:pagination`, focused existing report/service checks, one
necessary build, then `node scripts/pagination-smoke.mjs` against disposable,
intercepted synthetic data. No live test writes, emails, printing, Firebase
deployment, release packaging, publication or version increment are needed.

Verified November 18, 2026: 25 focused pagination/member-cursor/help/report checks
passed, as did typecheck/build. The disposable-profile Electron checks exercised
105-result lists for members, products, categories, staff, receipts, registers,
discount codes, conversations, messages, notes/files and training. They verified
50/50/5 traversal, Previous, filter resets, independent visit/order history,
favorites and staff-directory pages, message search, and blocking new-message
read acknowledgements while on an older page followed by resumption on the newest
visible/focused page. Queries stayed at or below 50; remote effects were
intercepted, with no production writes/emails/printing. The same build was reused.
`--messages-only` reruns only the message/read-protection/training portion.

Dedicated History activity search now scans all saved business activity in
50-document batches and pages matching visits, rather than filtering only loaded
activity. Its UI/reader checks run with `--history-only`; sales-history search
retains its existing loaded-receipt semantics. See docs/ACTIVITY-HISTORY.md.
