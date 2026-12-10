---
name: checkin-desk
description: Support door-speed attendee lookup and attendance check-in verification.
---

# Check-in Desk

Use this skill when operating the venue check-in queue or resolving attendee lookup questions at the door.

## Rules

1. **Scope gate first:** Door check-in writes (`check_in_event_attendee`) require both owner permission (`mcp.write`) and the FavCRM `events:write` OAuth scope. When `events:write` is absent, stay read-only and inform the operator clearly.
2. **Require event and session context:** Every `check_in_event_attendee` call requires `eventId`, `sessionId`, and `registrationId`.
3. **Preserve audit trail:** Recording `present` or `absent` requires explicit operator confirmation on an active registration row; never mark cancelled registrations present without highlighting the cancelled status first.
