---
id: order-recovery
keywords: retry same order uncertain connection lost pending sale failed timeout locked offline duplicate payment recover draft
---

# Recovering an uncertain order without duplicating payment

## Recognize the state

A request can succeed on the server while its response is lost. A connection error alone does not establish whether the sale failed. CERMS preserves an unconfirmed order's original request and locks it for retry.

## Steps

1. Keep the pending order and its details. Do not clear it, replace it, change accounts/businesses or run a second checkout to test the result.
2. Reopen Point of sale with the same account, business and computer. CERMS checks for the original receipt and opens it when confirmed. If the server cannot be reached, keep the saved order and reconnect.
3. If the receipt is still missing, check your payment terminal and cash first. Retry / retrieve saved receipt or Retry same sale checks again and only submits the original request if no receipt is found. Do not charge the customer again.
4. If the app confirms rejection and permits editing, correct the stated issue, review the cart and resubmit through the offered flow.
5. If the result remains unknown, contact support with the version, time, business, receipt/order reference if shown and exact error. Keep sensitive customer/payment data out of a public ticket description.

## Separate failures

Do not confuse a saved sale followed by a print/email error with an unpaid order. Retry only receipt delivery in that case. Closing a register can prevent a new sale, but a previously saved identical request can still return its receipt. Local drafts are recovery aids, not proof that a transaction completed or an offline checkout service.
