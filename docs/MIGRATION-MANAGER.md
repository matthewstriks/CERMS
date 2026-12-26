# CERMS Migration Manager

**Planning note · December 26, 2026 · No implementation or migration authorized**

The first proposed migration is **The Z SA** (`TheZSATX`). The goal is to let
staff work in CERMS 5 and look up prior visits and purchases without replaying
old transactions. Leave Club Pittsburgh, Dev and all other businesses untouched.
Design for reuse one business at a time. Any later business needs its own review
and authorization.

## What the operator would see

1. **Select business.** Show the exact source, destination and business ID on
   every screen. Initially allow only The Z SA. Reject mismatched IDs, mixed
   business records and unscoped queries. Never change the operator's saved access.
2. **Preview.** Default to a dry run. Show a snapshot time, totals by collection,
   proposed conversions, unchanged records, conflicts, exclusions and estimated
   cost. Preview must produce zero remote writes or side effects.
3. **Resolve exceptions.** Group problems by cause. Show affected counts and
   before/after values only to an authorized reviewer. Allow a reviewer to keep
   separate records, correct a proposed mapping or defer a record with a reason.
   Never silently merge, discard, renumber or invent missing facts.
4. **Rehearse.** Run the same mapping and verification against isolated synthetic
   fixtures. Include partial failures, retries, duplicate numbers, changed or
   deleted source records, foreign references and a failed cutover. Measure time.
5. **Stage and verify.** Only after separate approval for the exact destination
   and operations, copy into an isolated area inaccessible to live users.
   Show counts, progress, exceptions, retry status and the last verified batch.
   Allow pause and resume without duplicating records.
6. **Switch and reconcile.** Present a go/no-go checklist, the final differences
   since staging, rollback readiness and a completion report. Require deliberate
   authorization before enabling the new business workflows.

## Proposed data mapping

The legacy source is `cerms-7af24/(default)`, always read-only. The target is
the named `cerms` database in the same project. Keep privileged migration work in
a separate trusted tool. The desktop stays restricted to `cerms` and must never
receive Admin credentials or gain a fallback connection to the legacy database.
Auth and Storage are shared project resources.

The figures below come from the December 26 read-only review. Refresh them for a
future run. The proposed archive paths are relative to `system/TheZSATX/` and
require dedicated business-scoped read permissions and direct client write denial.

| Legacy source | Observed | Proposed handling |
| --- | ---: | --- |
| Members | 11,820 | Preserve `members/{id}`, access, original numbers, names, notes, DNA, tags, waiver flags and file references. Build search fields and reviewed business-scoped number and identity reservations. |
| Categories and products | 19 and 288 | Create business categories before products. Keep IDs, convert prices to integer cents, validate durations and stock, and preserve inactive status. |
| Discounts | 29 | Review the five potentially usable codes. Preserve applicable usage limits and prior uses. Keep expired codes out of active checkout. |
| Staff and settings | 10 legacy profiles | Reconcile existing UIDs and configure explicit permissions, receipt details, tax settings, waiver handling and report recipients separately. Never bulk-copy profiles, passwords, tokens or the legacy system document. |
| Orders | 103,919 | Store in `legacyOrders/{id}`. Preserve original totals, tenders, change, returns, repeated product IDs and available receipt evidence. |
| Activity | 89,266 | Store completed visits in `legacyActivity/{id}`. Preserve recorded times, member links, rental names and assignments. Reconcile open visits separately. |
| Registers and drops | 2,474 and 15 | Preserve in `legacyRegisters/{id}` and `legacyDrops/{id}` with original balances and links. Keep them outside current drawer totals. |

Leave legacy mail queues, chats, announcements, logs, testing records and
integration secrets behind. Never replay messages, reports, receipt delivery,
inventory changes, check-ins, refunds or account creation during import.

## Decisions to resolve before launch

- **Member expiration.** Of 7,147 unusable expirations, 7,118 were `NaN` on
  One Day Membership records. Keep unknown dates explicit. Decide how staff
  verify eligibility and renew these accounts. A plan name alone cannot prove
  a purchase date or expiration. Preserve all Do Not Admit restrictions.
- **Duplicate review.** Five repeated membership numbers affect ten records.
  Sixteen potential identity matches affect 33 records. Resolve reservations
  before enabling new enrollment. Preserve original document IDs for history.
- **Product durations.** One Day Membership has an invalid duration. College
  Thursday shows 24 hours but stores one hour. The Gen Z locker to Tuesday
  happy-hour room upgrade has no usable duration. Confirm intended behavior
  before activating them. Corrected catalog values apply to future purchases.
- **Stock and images.** Verify the 18 active rentals and four active retail
  products at zero stock. CERMS 5 blocks these sales. Distinguish actual zero
  from untracked inventory. Validate the 256 image references separately.
  Any approved image transfer must preserve original Storage objects and use
  the CERMS 5 image format and destination.
- **Business readiness.** Nine staff IDs already matched the selected business
  in CERMS 5. The owner was scoped elsewhere. Verify current access without
  switching accounts. The Z SA had only a business name configured in CERMS 5.
  Production enrollment and the new daily email report were Dev-only at review.
  Resolve both explicitly before relying on them at The Z SA.

## Historical lookup and reporting

Integrate a clearly labeled **Legacy** source into History and member details.
The existing member reader queries root `orders` and `activity`, while Sales &
payments reads business `sales`. The proposed archive needs new readers.
Provide 50-row pages, indexed date and member searches, order ID lookup, and
exact rental and assignment filters. Keep unavailable names and times explicit.
Design separate historical summaries so the 20,000-record reporting limit and
full activity scans do not prevent complete results.

- **Orders.** The audit found 86,050 linked members' orders, 17,579 quick sales
  (`customerID = -1`), 61 with zero customer ID and 229 unresolved links.
  Preserve these distinctions. Flag 2,279 orders referring to unavailable
  products, 377 empty product lists and two subtotal/tax discrepancies. Counts
  may overlap. Never reconstruct old prices from today's catalog. Separate cash
  received from change on 24,466 orders. Treat legacy receipt HTML as untrusted
  and present only safely extracted content. Disable live refund, restock and
  service cancellation actions on historical records.
- **Visits.** 89,057 links resolved and 209 did not. Legacy
  `lockerRoomStatus[3]` holds a staff UID. The current history reader can
  interpret that position as a product ID. Use a source-specific decoder.
- **Drawers.** Legacy `starting` changed throughout the shift. Preserve its
  original meaning. There were 75 registers with recorded drops and 15 separate
  drop documents. Do not create missing drops or double-count amounts.

## Recovery and cutover

Use a versioned run manifest with business ID, source snapshot time, mapping
version, reviewed decisions, source document versions and destination checks.
Keep sensitive mappings private. Export only aggregate counts and safe error
codes to diagnostics. Use deterministic destination IDs, conditional writes and
verified batch checkpoints. A retry skips identical results and stops on
unexpected destination changes. Never overwrite live work.

1. **Before the window**, verify source recovery options, destination backups
   and a tested recovery procedure. Stage the bulk history while legacy staff
   continue operating. Keep staged records invisible to live reads and triggers.
2. **At the window**, finish or explicitly reconcile open visits, pending orders
   and drawers. The snapshot had one open register and no active visits. Check
   again. Coordinate a stop to all The Z SA legacy writers, including background
   jobs, without disrupting any other business. Avoid simultaneous writers.
3. **Catch up**, comparing a fresh scoped inventory against the manifest.
   Include changes, deletions and records that left scope. Creation dates alone
   miss edits. Flag differences for review instead of blindly deleting records.
4. **Verify**, accounting for each source record exactly once as imported,
   deferred or excluded. Check links, duplicates, DNA, stock, permissions,
   daily totals, tenders, change, returns and register balances. Block launch on
   unexplained discrepancies, foreign access or failed recovery checks.
5. **Switch**, opening fresh CERMS 5 drawers only after approval. Record the
   cutoff and confirm which system owns future sales and daily reporting.
6. **Recover if necessary.** Before new live writes, keep the legacy workflow
   available and isolate the failed import. After any CERMS 5 live writes,
   pause both workflows and reconcile new transactions before switching back.
   Never restore over fresh sales or automatically write back to legacy.

## Planning estimates

The original estimate assumed about 208,000 source documents and up to 24,000
additional reservation documents. Allow 40–80 engineering hours, 1–3 hours for
transfer and verification, and a two-hour maintenance window targeting 30–60
minutes of downtime after staging. Budget roughly $1–$5 in migration cloud usage
with a $10 allowance, excluding engineering and AI costs. These are estimates.
Recheck [Firestore pricing](https://firebase.google.com/docs/firestore/billing-example),
image sizes, indexes, staging, backup costs and measured rehearsal throughput.

**First future milestone** — Build a synthetic preview that produces the mapping,
counts, conflicts and reconciliation report with no production connection.

See the [legacy system map](LEGACY-SYSTEM-MAP.md), [member creation audit](MEMBER-CREATION.md),
[catalog](PRODUCTS.md), [activity history](ACTIVITY-HISTORY.md),
[reports](REPORTS-ANALYTICS.md) and [staff permissions](STAFF-PERMISSIONS.md).
