---
id: activity-history
keywords: history activity past visits rental hourly product assigned room number assignment who had previous occupant search ended dates names receipts
---

# Finding past rental occupants by product and assignment

## Before you start

Sign in and check the business in the sidebar. History contains Sales & payments and Activity & rentals. New sale, Discount codes and Tax & receipts belong in Point of sale, not History. Activity lookup reads saved CERMS 5 records for your selected business; it does not copy records from another business or an older database.

## Steps

1. Open History → Activity & rentals. The table shows the member, rental product, Assigned room/number, time in/out and visit status.
2. Enter the exact Rental product name or saved product ID. Names ignore capitalization and extra spaces. A product ID can locate records whose saved product names differ after a rename.
3. Enter Assigned room/number. For example, use Hourly rental and 50, then select Search activity. Assignment 50 also matches #50, but does not match 150, L-50 or Room 50. Enter those fuller assignments literally when that is how they were saved.
4. Optionally add Member name, number or ID, choose Ended visits or Active / ending visits, or set From/To dates. Dates include both selected calendar days and filter the visit start time. Blank dates include records without saved dates.
5. Wait while CERMS searches saved activity in batches. This searches older records beyond the initially loaded page. Use Cancel activity search to stop, then Retry activity search to try again. No partial search is presented as a completed empty result.
6. Use Next/Previous for pages of up to 50 matching records. Continue through Next to see all matches. Records use saved activity-ID order, which is not necessarily date order. Refresh activity history or Reset activity search starts a fresh lookup.
7. Switch to Sales & payments for saved receipts and the existing receipt/payment search. That search still applies to loaded receipts; its Next control extends coverage.

## Missing names or details

CERMS uses a saved visit name when present, otherwise the current same-business member profile or a saved same-business receipt. Current member details are labeled. Deleted/unavailable profiles without saved names remain visible by member ID. A member-name filter flags unresolved names; clear it and search by rental/assignment to include those visits.

Inactive products can still appear in history because rental names/IDs come from the saved visit. Missing checkout times stay Not recorded. History shows the assignment saved on the activity record; unsaved earlier assignment changes cannot be reconstructed. Searching does not edit a visit, change a member or complete a rental.
