---
name: event-triage
description: Audit event status, session quotas, and campaign exclusion readiness cleanly.
---

# Event Triage

Use this skill when reviewing upcoming events, remaining capacity across sessions, or whether an event's active registration exclusion list is ready for campaign targeting.

## Rules

1. **Read capacity honestly:** Compare session quota against confirmed and pending holds per session rather than assuming aggregate event totals equal single-session openings.
2. **Check campaign exclusion readiness explicitly:** `get_event_campaign_exclusions` returns `ready: boolean` and `unmatchedRegistrationCount`. Only pass `accountIds` to campaign exclusions when `ready` is `true` and zero unmatched guests block resolution.
3. **Preserve scope clarity:** `list_events`, `list_event_registrations`, and `get_event_campaign_exclusions` require `events:read`; creating events requires `events:write`. Never claim write capability when only `events:read` is granted.
