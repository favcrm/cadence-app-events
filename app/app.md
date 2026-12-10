---
app: events
title: Events
version: '0.1.0'
summary: Manage events, session quotas, registration holds, and door check-ins through your connected FavCRM account.
needs:
  connections: []
  requires:
    contracts: {app-screens: [1], screen-records: [1], screen-startup: [1]}
listing:
  tagline: Manage events, registrations, and door check-ins — Powered by FavCRM
  category: operations
  tags: [events, tickets, registrations, checkin, favcrm]
  icon: assets/events.svg
  publisher:
    name: FavCRM
  about: Events gives your workspace an operational console for published and draft events, session capacity, manual versus online checkout holds, immutable registration price snapshots, campaign exclusion readiness, and fast door check-ins — Powered by FavCRM. When a workspace owner connects FavCRM over public OAuth 2.1 MCP, Cadence displays live event schedules and registration records while keeping tickets, invoices, and customer records in FavCRM. Revoking access disconnects immediately; no credentials are stored inside this app.
  can:
    - Browse events, delivery modes, session quotas, and campaign exclusion readiness
    - Monitor manual payment holds (no expiry) separately from 15-minute online checkout holds
    - Inspect immutable registration price snapshots with locked quantities after settled payments
    - Run door-speed attendee check-ins when events write permissions are granted
  screenshots: []
  setup: []
  data:
    stores:
      - Events, sessions, registration holds, and attendance logs stay in your connected FavCRM account
      - OAuth tokens are held by the Cadence host connector; this app stores no local credentials or databases
    personal: true
  i18n:
    zh-TW:
      title: 活動管理
      tagline: 集中管理活動場次、報名保留與現場報到 — Powered by FavCRM
      summary: 透過已連結的 FavCRM 帳戶，統一管理活動發布、場次名額、付款保留狀態與現場快速報到。
---

# Events — Powered by FavCRM

A generic event operations and door check-in console for Cadence workspaces,
backed by FavCRM's public OAuth 2.1 + Streamable HTTP MCP endpoint
(`https://api.favcrm.io/mcp/oauth`).

## Domain & Trust Guardrails

- **Manual vs online checkout holds:** Manual payment holds remain active
  without an automatic countdown (`no expiry`), whereas online checkout holds
  track the 15-minute reservation window (`active_hold` / `expired_hold`).
- **Immutable price snapshots:** Once a payment or invoice has settled, the
  captured unit and total price snapshot stays fixed and quantity changes are
  locked.
- **Scope transparency:** Listing events, registrations, and campaign
  exclusions requires `events:read`. Creating events and checking in attendees
  requires `events:write` on the connected FavCRM OAuth grant; when absent, write
  actions stay disabled with a clear prerequisite banner.
