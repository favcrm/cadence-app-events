import type {
  CampaignExclusionSummary,
  EventRecord,
  EventRegistrationItem,
  McpConnectionSummary,
} from "./types";
import { FAVCRM_PUBLIC_MCP_ENDPOINT } from "./favcrm-mcp-adapter";

export const SYNTHETIC_CONNECTION_READ_ONLY: McpConnectionSummary = {
  id: "conn_favcrm_events",
  name: "FavCRM Events Connector",
  endpoint_url: FAVCRM_PUBLIC_MCP_ENDPOINT,
  status: "active",
  auth_kind: "oauth2",
  visibility: "shared",
  oauth_issuer: "https://api.favcrm.io",
  oauth_scopes: ["events:read", "crm:read"],
  revision: 4,
  needs_review: false,
  instructions_drifted: false,
  last_check_outcome: "ok",
  tools: [
    { name: "execute_tool", mode: "read", drifted: false, read_only: true },
    { name: "request_action", mode: "approval", drifted: false, read_only: false },
  ],
};

export const SYNTHETIC_CONNECTION_FULL: McpConnectionSummary = {
  ...SYNTHETIC_CONNECTION_READ_ONLY,
  oauth_scopes: ["events:read", "events:write", "crm:read"],
};

export function createSyntheticEventsAdapter(options: { readOnlyScope?: boolean } = {}) {
  const now = Date.now();
  const events: EventRecord[] = [
    {
      id: "evt_founder_summit",
      title: "Autumn Product & Operations Summit",
      description: "Full-day operator workshop covering workflow design and live Q&A.",
      status: "PUBLISHED",
      startDate: new Date(now + 2 * 86_400_000).toISOString(),
      endDate: new Date(now + 2 * 86_400_000 + 8 * 3_600_000).toISOString(),
      location: "Central Harbour Studio",
      venueAddress: "18 Connaught Road Central, Hong Kong",
      deliveryMode: "hybrid",
      visibility: "public",
      ticketPriceMinor: 68000,
      currency: "HKD",
      totalQuota: 120,
      activeRegistrations: 84,
      paidRegistrations: 69,
      pendingHolds: 15,
      sessions: [
        {
          id: "sess_am_keynote",
          eventId: "evt_founder_summit",
          eventTitle: "Autumn Product & Operations Summit",
          startTime: new Date(now + 2 * 86_400_000).toISOString(),
          endTime: new Date(now + 2 * 86_400_000 + 3 * 3_600_000).toISOString(),
          allDay: false,
          quota: 80,
          confirmedCount: 62,
          pendingHoldCount: 10,
          checkedInCount: 18,
          staffId: "staff_alex",
          accessUrl: "https://meet.example.invalid/summit-am",
        },
        {
          id: "sess_pm_clinic",
          eventId: "evt_founder_summit",
          eventTitle: "Autumn Product & Operations Summit",
          startTime: new Date(now + 2 * 86_400_000 + 4 * 3_600_000).toISOString(),
          endTime: new Date(now + 2 * 86_400_000 + 7 * 3_600_000).toISOString(),
          allDay: false,
          quota: 40,
          confirmedCount: 22,
          pendingHoldCount: 5,
          checkedInCount: 0,
          staffId: "staff_suki",
          accessUrl: null,
        },
      ],
    },
    {
      id: "evt_member_salon",
      title: "Private VIP Design Critique",
      description: "Intimate round-table review limited to current workspace members.",
      status: "PUBLISHED",
      startDate: new Date(now + 6 * 86_400_000).toISOString(),
      endDate: new Date(now + 6 * 86_400_000 + 2 * 3_600_000).toISOString(),
      location: "Kowloon Bay Loft",
      venueAddress: "21 Wang Chiu Road, Kowloon Bay",
      deliveryMode: "in_person",
      visibility: "members_only",
      ticketPriceMinor: 35000,
      currency: "HKD",
      totalQuota: 24,
      activeRegistrations: 19,
      paidRegistrations: 16,
      pendingHolds: 3,
      sessions: [
        {
          id: "sess_salon_evening",
          eventId: "evt_member_salon",
          eventTitle: "Private VIP Design Critique",
          startTime: new Date(now + 6 * 86_400_000).toISOString(),
          endTime: new Date(now + 6 * 86_400_000 + 2 * 3_600_000).toISOString(),
          allDay: false,
          quota: 24,
          confirmedCount: 16,
          pendingHoldCount: 3,
          checkedInCount: 0,
          staffId: null,
          accessUrl: null,
        },
      ],
    },
    {
      id: "evt_online_briefing",
      title: "Q1 Release Briefing Webinar",
      description: "Online walkthrough (draft schedule awaiting speaker sign-off).",
      status: "DRAFT",
      startDate: new Date(now + 14 * 86_400_000).toISOString(),
      endDate: null,
      location: "Online Stream",
      venueAddress: null,
      deliveryMode: "online",
      visibility: "public",
      ticketPriceMinor: 0,
      currency: "HKD",
      totalQuota: 300,
      activeRegistrations: 0,
      paidRegistrations: 0,
      pendingHolds: 0,
      sessions: [],
    },
  ];

  const registrations: EventRegistrationItem[] = [
    {
      id: "reg_101",
      eventId: "evt_founder_summit",
      eventTitle: "Autumn Product & Operations Summit",
      sessionId: "sess_am_keynote",
      sessionLabel: "AM Keynote",
      guestName: "Carmen Lau",
      email: "carmen.lau@example.com",
      phone: "+852 9123 4401",
      accountId: "acc_carmen",
      accountName: "Carmen Lau",
      quantity: 2,
      status: "paid",
      paymentKind: "online_checkout",
      unitPriceMinor: 68000,
      totalPriceMinor: 136000,
      paidMinor: 136000,
      currency: "HKD",
      invoiceSettled: true,
      paidAt: new Date(now - 3 * 86_400_000).toISOString(),
      holdExpiresAt: null,
      createdAt: new Date(now - 3 * 86_400_000).toISOString(),
      attendanceStatus: "present",
      checkedInAt: new Date(now - 25 * 60_000).toISOString(),
    },
    {
      id: "reg_102",
      eventId: "evt_founder_summit",
      eventTitle: "Autumn Product & Operations Summit",
      sessionId: "sess_am_keynote",
      sessionLabel: "AM Keynote",
      guestName: "Derek Poon",
      email: "derek.poon@example.com",
      phone: "+852 9876 2210",
      accountId: "acc_derek",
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
      createdAt: new Date(now - 5 * 3_600_000).toISOString(),
      attendanceStatus: "pending",
      checkedInAt: null,
    },
    {
      id: "reg_103",
      eventId: "evt_founder_summit",
      eventTitle: "Autumn Product & Operations Summit",
      sessionId: "sess_pm_clinic",
      sessionLabel: "PM Ops Clinic",
      guestName: "Natalie Ho",
      email: "natalie.ho@example.com",
      phone: "+852 9411 8820",
      accountId: null,
      accountName: null,
      quantity: 1,
      status: "pending",
      paymentKind: "online_checkout",
      unitPriceMinor: 68000,
      totalPriceMinor: 68000,
      paidMinor: 0,
      currency: "HKD",
      invoiceSettled: false,
      paidAt: null,
      holdExpiresAt: new Date(now + 11 * 60_000).toISOString(),
      createdAt: new Date(now - 4 * 60_000).toISOString(),
      attendanceStatus: "pending",
      checkedInAt: null,
    },
    {
      id: "reg_104",
      eventId: "evt_founder_summit",
      eventTitle: "Autumn Product & Operations Summit",
      sessionId: "sess_pm_clinic",
      sessionLabel: "PM Ops Clinic",
      guestName: "Victor Tse",
      email: "victor.tse@example.com",
      phone: "+852 9001 3319",
      accountId: "acc_victor",
      accountName: "Victor Tse",
      quantity: 1,
      status: "pending",
      paymentKind: "online_checkout",
      unitPriceMinor: 68000,
      totalPriceMinor: 68000,
      paidMinor: 0,
      currency: "HKD",
      invoiceSettled: false,
      paidAt: null,
      holdExpiresAt: new Date(now - 3 * 60_000).toISOString(),
      createdAt: new Date(now - 18 * 60_000).toISOString(),
      attendanceStatus: "pending",
      checkedInAt: null,
    },
  ];

  const writeAllowed = !options.readOnlyScope;

  function callTool(rawTool: string, rawArgs: Record<string, unknown> = {}) {
    let tool = rawTool;
    let args = rawArgs;
    if ((rawTool === "execute_tool" || rawTool === "request_action") && typeof rawArgs.toolName === "string") {
      tool = rawArgs.toolName;
      args =
        rawArgs.arguments && typeof rawArgs.arguments === "object" && !Array.isArray(rawArgs.arguments)
          ? (rawArgs.arguments as Record<string, unknown>)
          : {};
    }
    if (tool === "list_events") {
      const status = typeof args.status === "string" ? args.status : "";
      const search = typeof args.search === "string" ? args.search.toLowerCase() : "";
      const items = events.filter(
        (ev) =>
          (!status || ev.status === status) &&
          (!search ||
            ev.title.toLowerCase().includes(search) ||
            (ev.location ?? "").toLowerCase().includes(search)),
      );
      return { structured_content: { items, total: items.length } };
    }

    if (tool === "list_event_registrations") {
      const eventId = String(args.eventId ?? "evt_founder_summit");
      const ev = events.find((item) => item.id === eventId) ?? events[0];
      const statuses = Array.isArray(args.statuses) ? args.statuses.map(String) : [];
      const items = registrations.filter(
        (reg) =>
          reg.eventId === eventId && (statuses.length === 0 || statuses.includes(reg.status)),
      );
      return {
        structured_content: {
          event: { id: ev.id, title: ev.title, status: ev.status },
          items,
          total: items.length,
        },
      };
    }

    if (tool === "get_event_campaign_exclusions") {
      const eventId = String(args.eventId ?? "evt_founder_summit");
      const active = registrations.filter(
        (r) => r.eventId === eventId && r.status !== "cancelled",
      );
      const accountIds = [
        ...new Set(active.map((r) => r.accountId).filter((id): id is string => Boolean(id))),
      ];
      const unmatched = active.filter((r) => !r.accountId).length;
      const summary: CampaignExclusionSummary = {
        eventId,
        ready: unmatched === 0,
        accountIdCount: accountIds.length,
        activeRegistrationCount: active.length,
        unmatchedRegistrationCount: unmatched,
        accountIds,
      };
      return { structured_content: summary };
    }

    if (tool === "create_event") {
      if (!writeAllowed) {
        return {
          is_error: true,
          content: [{ type: "text", text: "Missing events:write scope on this connection." }],
        };
      }
      const title = String(args.name ?? "Untitled Event");
      const created: EventRecord = {
        id: `evt_custom_${events.length + 1}`,
        title,
        description: typeof args.description === "string" ? args.description : null,
        status: "DRAFT",
        startDate: typeof args.startDate === "string" ? args.startDate : null,
        endDate: typeof args.endDate === "string" ? args.endDate : null,
        location: typeof args.location === "string" ? args.location : null,
        venueAddress: typeof args.venueAddress === "string" ? args.venueAddress : null,
        deliveryMode: (args.deliveryMode as EventRecord["deliveryMode"]) ?? "in_person",
        visibility: (args.visibility as EventRecord["visibility"]) ?? "public",
        ticketPriceMinor:
          typeof args.ticketPrice === "number" ? Math.round(args.ticketPrice * 100) : 0,
        currency: "HKD",
        totalQuota: 50,
        activeRegistrations: 0,
        paidRegistrations: 0,
        pendingHolds: 0,
        sessions: [],
      };
      events.unshift(created);
      return { structured_content: { event: created } };
    }

    if (tool === "check_in_event_attendee") {
      if (!writeAllowed) {
        return {
          is_error: true,
          content: [{ type: "text", text: "Missing events:write scope on this connection." }],
        };
      }
      const reg = registrations.find(
        (r) =>
          r.id === args.registrationId &&
          r.eventId === args.eventId &&
          r.sessionId === args.sessionId,
      );
      if (!reg) {
        return {
          is_error: true,
          content: [{ type: "text", text: "Registration not found for session." }],
        };
      }
      reg.attendanceStatus = args.status === "absent" ? "absent" : "present";
      reg.checkedInAt = new Date().toISOString();
      return { structured_content: { ok: true, status: reg.attendanceStatus } };
    }

    return {
      is_error: true,
      content: [{ type: "text", text: `Unknown tool: ${tool}` }],
    };
  }

  return { callTool };
}
