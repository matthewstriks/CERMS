# Dedicated History and historical rental lookup

The History route now mounts `features/History.tsx` rather than the full
PointOfSale component in history mode. Its only sections are Sales & payments
(the existing receipt/refund component, default) and Activity & rentals. History
does not initialize the POS catalog/register/settings, restore/save a cart, or
offer New sale, Discount codes or Tax & receipts. POS retains its own workflows.

`firebase-activity-history.ts` reads only saved same-business `activity` records
in the existing named `cerms` database. It does not use the legacy default
database or alter live Admissions & rentals. Read authorization is the existing
business profile/Firestore rules, with current Auth UID and saved business
verified before every batch and before returning results. Tokens are scoped to a
normalized query; session changes clear cursor/identity caches.

Older records store the assignment, rental name and product ID inside
`lockerRoomStatus`. Modern records additionally have top-level productId/orderId.
Array positions cannot be queried as document fields. The reader therefore scans
business activity in document-ID order in batches of at most 50, matches the exact
normalized rental name/ID and assignment, and follows saved snapshots until it
has 50 matches plus a lookahead match or exhausts the source. Unprocessed batch
rows and the lookahead match are retained in opaque cursors; no match is lost
across boundaries. Search is not restricted to the initially displayed batch or
arbitrarily truncated. The UI caches prior match pages for Previous.

Optional member, active/ended and inclusive local-calendar start-date filters
apply to the same full scan. Assignment normalization ignores a leading #,
capitalization and repeated whitespace, without conflating 50 and 150/L-50/Room 50.
Missing start dates remain in an unbounded-date search. The ID ordering includes
old entries without timestamps and needs no new index or backend deployment.

Names prefer saved visit data, then a current same-business member profile, then
a matching member snapshot in the visit's same-business saved sale. Lookup
failures/deleted profiles are not cached as permanent negatives. Unknown names
remain listed for rental searches; member-filter gaps are counted and clearly
reported rather than treated as a verified complete negative. Names, dates and
past assignment revisions are never invented. Cross-business profile/receipt
data never supplies a displayed name. Profile-derived names are labeled current.

Progress counts, cancellation/retry, errors and 50-row Previous/Next controls are
included. Cancellation races pending SDK reads so the UI stops immediately;
underlying read-only network work may finish, but cannot commit a cursor, update
the UI or launch another batch after cancellation. Cursor state advances only
on success, making retry safe. The existing metadata-only process journal records
`history.activity.search` start/completion/failure without search terms or records.

Training's History also has sales/activity sections and exact rental/assignment
filters against its isolated local database. Practice visits now retain optional
entry/end timestamps for that view, without changing existing session data or
contacting Firebase.

Validation uses synthetic domain/SDK checks and the disposable intercepted
Electron flow `node scripts/pagination-smoke.mjs --history-only`. Existing receipt
search, draft preservation, no POS controls/initialization, 105 older matches,
50/50/5 traversal, deleted/foreign identities, exact matching, cancellation/retry
and training lookup are covered. No production test records, emails, printing,
database/rules/index deployments or desktop release/version increment are needed.

Verified November 18, 2026: seven focused history/domain/SDK checks, eight
training-domain checks and three help/coverage checks passed, as did typecheck/
build. The intercepted disposable-profile History flow passed with 105 matching
older visits, 50/50/5 paging, exact product/assignment isolation, saved/current/
unavailable/foreign-name handling, immediate cancel/retry, explicit unresolved
member searches, receipt access, no POS initialization/draft changes and a local
training checkout/history lookup. No production data or services were modified.
Help retrieval was checked to keep active rental editing distinct from historical
lookup. Engineering-only verification notes do not enter the bundled AI guides.
