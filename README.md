# Events — Powered by FavCRM

A generic event management, registration hold monitoring, and door check-in app for Cadence workspaces (`app-screens/v2`), backed by FavCRM's public OAuth 2.1 + Streamable HTTP MCP endpoint (`https://api.favcrm.io/mcp/oauth`).

## Architecture & Trust Boundary

- **External OAuth custody:** Cadence's host connector manages OAuth 2.1 PKCE tokens and tool schema pinning via `mcp.connections.list`, `mcp.connect`, `mcp.call`, and `mcp.write`. Neither the browser iframe nor this package handles bearer tokens or internal secrets.
- **Generic UX & domain guardrails:**
  - Screen views (`Events`, `Sessions`, `Registrations`, `Check-in`) stay provider-agnostic while [app.md](app/app.md) discloses **Powered by FavCRM** at install time.
  - Explicitly distinguishes **manual payment holds** (no expiry) from **15-minute online checkout holds**.
  - Enforces **immutable price snapshot** display and locks ticket quantity edits once a payment or invoice has settled.
  - Honest `events:write` gate: surfaces read-only operational data under `events:read` and gates `create_event` / `check_in_event_attendee` cleanly when `events:write` is not yet granted.

## Development

```bash
bun install
bun run typecheck
bun run build
bun run verify
bun test
```

### Local Detached Preview

```bash
bun run dev
# or through Cadence CLI:
cadence app dev --package .
```

### Deterministic Packaging

```bash
bun run package -- --json
```

### Detached Live-Sandbox Watch Sync

```bash
cadence app dev --package . --org demo-company
# or single-pass dry-run:
cadence app dev --package . --org demo-company --once --dry-run
```
