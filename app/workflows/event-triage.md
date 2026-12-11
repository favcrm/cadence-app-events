---
title: "Event triage brief: {{date}}"
goal: "One plain-text daily event capacity and hold triage brief from pasted notes"
label: Daily event triage brief
inputs:
  date: { ask: "Event date (YYYY-MM-DD)", example: "2026-12-20" }
  notes: { ask: "Pasted registration holds or check-in notes", example: "2 online 15m holds expiring, 14 guests waiting check-in" }
  writer: { ask: "Registered writer in the owner PM group" }
---

One text-only triage brief for a person to review. No step reads or
mutates live events, registrations, or attendance logs.

## Draft event triage brief: {{date}}
agent: {{writer}}
size: S
action: local.text.produce

Draft one plain-text event triage brief using only the quoted notes:
DATE: {{date}}
NOTES: {{notes}}

Follow `skills/event-triage/SKILL.md`: summarize remaining session capacity,
distinguish manual payment holds from 15-minute online holds, and highlight
next operational checks in concise bullets. Do not claim any event or check-in
was modified.

Return only the brief as one text/plain artifact through the authenticated
local run result envelope in the kickoff. At most 1,500 Unicode characters.
No fetching URLs, files or records, and no external provider calls.

### Acceptance
- [ ] one bounded plain-text triage brief
- [ ] exact date and queue notes preserved
- [ ] no unverified live event mutation claim
