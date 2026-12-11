import { describe, expect, test } from "bun:test";
import {
  classifyRegistrationHold,
  createEventsMcpAdapter,
  FAVCRM_EVENT_SCOPES,
  FAVCRM_PUBLIC_MCP_ENDPOINT,
  filterCheckInQueue,
  formatMoneyMinor,
  hasEventsWriteScope,
  isQuantityLocked,
  resolveFavCrmConnection,
} from "../../src/domain/favcrm-mcp-adapter.ts";
import {
  createSyntheticEventsAdapter,
  SYNTHETIC_CONNECTION_FULL,
  SYNTHETIC_CONNECTION_READ_ONLY,
} from "../../src/domain/fixtures.ts";

describe("FavCRM MCP events adapter and domain guardrails", () => {
  test("classifyRegistrationHold distinguishes manual holds (no expiry) from 15m online checkout holds", () => {
    const now = Date.parse("2026-12-10T10:10:00Z");

    const manual = classifyRegistrationHold(
      {
        status: "pending",
        paymentKind: "manual_payment",
        holdExpiresAt: null,
        createdAt: "2026-12-10T01:00:00Z",
      },
      now,
    );
    expect(manual).toEqual({
      kind: "manual_no_expiry",
      expiresAt: null,
      remainingMinutes: null,
      autoCancels: false,
    });

    const onlineActive = classifyRegistrationHold(
      {
        status: "pending",
        paymentKind: "online_checkout",
        holdExpiresAt: null,
        createdAt: "2026-12-10T10:00:00Z",
      },
      now,
    );
    expect(onlineActive.kind).toBe("online_active_hold");
    expect(onlineActive.remainingMinutes).toBe(5);
    expect(onlineActive.autoCancels).toBe(true);

    const onlineExpired = classifyRegistrationHold(
      {
        status: "pending",
        paymentKind: "online_checkout",
        holdExpiresAt: null,
        createdAt: "2026-12-10T09:50:00Z",
      },
      now,
    );
    expect(onlineExpired.kind).toBe("online_expired_hold");
    expect(onlineExpired.remainingMinutes).toBe(0);
    expect(onlineExpired.autoCancels).toBe(true);
  });

  test("isQuantityLocked enforces immutable snapshots on settled payments and invoices", () => {
    expect(
      isQuantityLocked({ status: "paid", invoiceSettled: true, paidMinor: 68000 }),
    ).toEqual({ locked: true, reason: "paid_or_settled" });
    expect(
      isQuantityLocked({ status: "confirmed", invoiceSettled: true, paidMinor: 0 }),
    ).toEqual({ locked: true, reason: "paid_or_settled" });
    expect(
      isQuantityLocked({ status: "pending", invoiceSettled: false, paidMinor: 0 }),
    ).toEqual({ locked: false, reason: "editable" });
    expect(
      isQuantityLocked({ status: "cancelled", invoiceSettled: false, paidMinor: 0 }),
    ).toEqual({ locked: true, reason: "cancelled" });
  });

  test("hasEventsWriteScope gates writes cleanly when only events:read is granted", () => {
    expect(hasEventsWriteScope(SYNTHETIC_CONNECTION_READ_ONLY)).toBe(false);
    expect(hasEventsWriteScope(SYNTHETIC_CONNECTION_FULL)).toBe(true);
    expect(
      hasEventsWriteScope({ ...SYNTHETIC_CONNECTION_FULL, status: "auth_expired" }),
    ).toBe(false);
  });

  test("formatMoneyMinor and filterCheckInQueue behave deterministically", () => {
    expect(formatMoneyMinor(68000, "HKD")).toBe("HK$680.00");
    expect(formatMoneyMinor(2500, "USD")).toBe("$25.00");

    const rows = [
      {
        id: "r1",
        eventId: "e1",
        eventTitle: "Summit",
        sessionId: "s1",
        sessionLabel: "AM",
        guestName: "Carmen Lau",
        email: "carmen@example.com",
        phone: "+852 9123 4401",
        accountId: "a1",
        accountName: "Carmen Lau",
        quantity: 1,
        status: "paid",
        paymentKind: "online_checkout",
        unitPriceMinor: 68000,
        totalPriceMinor: 68000,
        paidMinor: 68000,
        currency: "HKD",
        invoiceSettled: true,
        paidAt: null,
        holdExpiresAt: null,
        createdAt: "2026-12-10T00:00:00Z",
        attendanceStatus: "present",
        checkedInAt: null,
      },
      {
        id: "r2",
        eventId: "e1",
        eventTitle: "Summit",
        sessionId: "s1",
        sessionLabel: "AM",
        guestName: "Derek Poon",
        email: "derek@example.com",
        phone: "+852 9876 2210",
        accountId: "a2",
        accountName: "Derek Poon",
        quantity: 1,
        status: "pending",
        paymentKind: "manual_payment",
        unitPriceMinor: 68000,
        totalPriceMinor: 68000,
        paidMinor: 0,
        currency: "HKD",
        invoiceSettled: false,
        paidAt: null,
        holdExpiresAt: null,
        createdAt: "2026-12-10T00:00:00Z",
        attendanceStatus: "pending",
        checkedInAt: null,
      },
    ];
    expect(filterCheckInQueue(rows, "9876", "all").map((r) => r.id)).toEqual(["r2"]);
    expect(filterCheckInQueue(rows, "", "present").map((r) => r.id)).toEqual(["r1"]);
  });

  test("resolveFavCrmConnection requires events:read scope before treating active connection as connected", () => {
    expect(resolveFavCrmConnection([]).state).toBe("unconnected");
    expect(
      resolveFavCrmConnection([
        {
          ...SYNTHETIC_CONNECTION_READ_ONLY,
          oauth_scopes: ["bookings:read", "bookings:write"],
        },
      ]).state,
    ).toBe("scope_missing");
    expect(resolveFavCrmConnection([SYNTHETIC_CONNECTION_READ_ONLY]).state).toBe("active");
    expect(
      resolveFavCrmConnection([{ ...SYNTHETIC_CONNECTION_READ_ONLY, needs_review: true }]).state,
    ).toBe("needs_review");
  });

  test("sends mcp.connections.list, mcp.connect, execute_tool mcp.call, and request_action mcp.write with idempotency keys", async () => {
    const calls = [];
    const synth = createSyntheticEventsAdapter({ readOnlyScope: false });
    const adapter = createEventsMcpAdapter(async (verb, args) => {
      calls.push({ verb, args });
      if (verb === "mcp.connections.list") return { connections: [SYNTHETIC_CONNECTION_FULL] };
      if (verb === "mcp.connect") return { started: false, connected: true };
      return { ok: true, result: synth.callTool(args.tool_name, args.arguments) };
    });

    const conn = await adapter.listConnections();
    expect(conn.state).toBe("active");
    expect([...FAVCRM_EVENT_SCOPES]).toEqual(["events:read", "events:write"]);

    await adapter.startConnect("events", SYNTHETIC_CONNECTION_FULL.id);
    const connectCall = calls.find((c) => c.verb === "mcp.connect");
    expect(connectCall?.args).toEqual({
      endpoint_url: FAVCRM_PUBLIC_MCP_ENDPOINT,
      name: "FavCRM",
      required_scopes: [...FAVCRM_EVENT_SCOPES],
      section: "events",
    });

    const list = await adapter.listEvents(SYNTHETIC_CONNECTION_FULL);
    expect(list.items.length).toBeGreaterThan(0);
    const readCall = calls.find((c) => c.verb === "mcp.call");
    expect(readCall?.args?.tool_name).toBe("execute_tool");
    expect(readCall?.args?.expected_revision).toBe(SYNTHETIC_CONNECTION_FULL.revision);
    expect(readCall?.args?.arguments?.toolName).toBe("list_events");

    const created = await adapter.createEvent(SYNTHETIC_CONNECTION_FULL, {
      name: "Winter Member Briefing",
      ticketPrice: 120,
    });
    expect(created.title).toBe("Winter Member Briefing");

    const writeCall = calls.find((c) => c.verb === "mcp.write");
    expect(writeCall).toBeTruthy();
    expect(writeCall?.args?.tool_name).toBe("request_action");
    expect(writeCall?.args?.arguments?.toolName).toBe("create_event");
    expect(writeCall?.args?.idempotency_key).toMatch(/^ev-create-/);
  });
});
