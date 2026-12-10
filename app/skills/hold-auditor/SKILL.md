---
name: hold-auditor
description: Distinguish manual payment holds (no expiry) from 15-minute online checkout holds and verify immutable price snapshots.
---

# Hold Auditor

Use this skill when auditing pending event registrations, unpaid balances, or ticket quantity questions.

## Rules

1. **Manual payment holds have no expiry:** Never advise auto-cancelling or showing an expiration countdown for manual/offline bank-transfer or cash holds.
2. **Online checkout holds expire after 15 minutes:** Surface remaining minutes (`active_hold`) or elapsed expiry (`expired_hold`) strictly for online checkout holds.
3. **Respect immutable price snapshots:** Once a payment or invoice has settled (`paymentStatus === "paid"` or `invoiceSettled === true` or `paidMinor > 0`), ticket quantity edits are locked so the historical price snapshot stays intact.
