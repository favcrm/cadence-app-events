---
app: events
title: Events
version: '0.2.1'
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
  screenshots:
    - file: assets/screenshot-events.svg
      caption: Events overview with live quotas, holds, and draft creation
    - file: assets/screenshot-checkin.svg
      caption: Door check-in queue with attendance and payment hold badges
  changes:
    - version: '0.2.1'
      notes:
        - Fix duplicate initial mount fetch and make draft creation close immediately
        - Add daily event triage workflow and marketplace preview screenshots
    - version: '0.2.0'
      notes:
        - Enable events:write OAuth scope for creating draft events and attendee check-ins
        - Add one-click owner authorization button in the read-only banner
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
      about: 活動管理為您的工作區提供已發布與草稿活動、場次名額、人工與線上結帳保留、不可變金額快照與現場快速報到的統一操作介面 — Powered by FavCRM。透過公開 OAuth 2.1 MCP 連結 FavCRM 後，Cadence 即時顯示活動排程與報名名單，票務、帳單與客戶紀錄仍保留於 FavCRM，隨時可於任一端撤銷授權。
      can:
        - 瀏覽活動狀態、舉辦形式、場次名額與行銷排除名單就緒度
        - 區分無逾期的人工付款保留與 15 分鐘線上結帳保留狀態
        - 檢視已完成結算且鎖定數量的不可變報名金額快照
        - 具備 events:write 權限時可直接建立活動草稿並進行現場報到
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
