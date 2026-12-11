import type { HostCall } from "../bridge/services";
import type {
  AttendanceStatus,
  CampaignExclusionSummary,
  CheckInInput,
  ConnectionResolution,
  CreateEventInput,
  EventDeliveryMode,
  EventLifecycleStatus,
  EventListResult,
  EventRecord,
  EventRegistrationItem,
  EventSessionItem,
  EventVisibility,
  McpConnectionSummary,
  PaymentMethodKind,
  QuantityLockState,
  RegistrationHoldClassification,
  RegistrationListResult,
  RegistrationStatus,
} from "./types";

export const FAVCRM_PUBLIC_MCP_ENDPOINT = "https://api.favcrm.io/mcp/oauth";
export const FAVCRM_CONNECTION_NAME = "FavCRM";
export const FAVCRM_EVENT_SCOPES = ["events:read", "events:write"] as const;
export const ONLINE_HOLD_WINDOW_MS = 15 * 60 * 1000;

let keySeq = 0;
export function nextIdempotencyKey(prefix = "ev"): string {
  keySeq += 1;
  const g = typeof globalThis !== "undefined" ? globalThis : undefined;
  const uuid =
    g && typeof g.crypto?.randomUUID === "function"
      ? g.crypto.randomUUID()
      : `${Date.now().toString(36)}-${keySeq}`;
  return `${prefix}-${uuid}`;
}

export function formatMoneyMinor(minor: number, currency = "HKD"): string {
  const safeMinor = Number.isFinite(minor) ? minor : 0;
  const major = (safeMinor / 100).toFixed(2);
  const code = (currency || "HKD").toUpperCase();
  if (code === "HKD") return `HK$${major}`;
  if (code === "USD") return `$${major}`;
  return `${code} ${major}`;
}

export function hasEventsReadScope(connection: McpConnectionSummary | null): boolean {
  if (!connection || connection.status !== "active") return false;
  return Array.isArray(connection.oauth_scopes) && connection.oauth_scopes.includes("events:read");
}

export function hasEventsWriteScope(connection: McpConnectionSummary | null): boolean {
  if (!connection || connection.status !== "active") return false;
  return Array.isArray(connection.oauth_scopes) && connection.oauth_scopes.includes("events:write");
}

/**
 * Explicitly distinguish manual payment holds (no automatic expiry) from
 * 15-minute online checkout holds, plus settled or inactive rows.
 */
export function classifyRegistrationHold(
  reg: Pick<EventRegistrationItem, "status" | "paymentKind" | "holdExpiresAt" | "createdAt">,
  nowMs = Date.now(),
): RegistrationHoldClassification {
  if (reg.status === "paid" || reg.status === "confirmed") {
    return { kind: "settled", expiresAt: null, remainingMinutes: null, autoCancels: false };
  }
  if (reg.status === "cancelled") {
    return { kind: "none", expiresAt: null, remainingMinutes: null, autoCancels: false };
  }
  if (reg.paymentKind === "manual_payment") {
    return {
      kind: "manual_no_expiry",
      expiresAt: null,
      remainingMinutes: null,
      autoCancels: false,
    };
  }
  if (reg.paymentKind === "online_checkout") {
    const createdMs = Date.parse(reg.createdAt);
    const derivedExpiryMs = reg.holdExpiresAt
      ? Date.parse(reg.holdExpiresAt)
      : Number.isFinite(createdMs)
        ? createdMs + ONLINE_HOLD_WINDOW_MS
        : NaN;
    if (Number.isFinite(derivedExpiryMs)) {
      const remainingMs = derivedExpiryMs - nowMs;
      const expiresAtIso = new Date(derivedExpiryMs).toISOString();
      if (remainingMs > 0) {
        return {
          kind: "online_active_hold",
          expiresAt: expiresAtIso,
          remainingMinutes: Math.max(1, Math.ceil(remainingMs / 60_000)),
          autoCancels: true,
        };
      }
      return {
        kind: "online_expired_hold",
        expiresAt: expiresAtIso,
        remainingMinutes: 0,
        autoCancels: true,
      };
    }
    return {
      kind: "online_active_hold",
      expiresAt: reg.holdExpiresAt,
      remainingMinutes: 15,
      autoCancels: true,
    };
  }
  return { kind: "none", expiresAt: null, remainingMinutes: null, autoCancels: false };
}

/**
 * Ticket quantity cannot be edited once a payment or invoice has settled so
 * the captured registration price snapshot stays immutable.
 */
export function isQuantityLocked(
  reg: Pick<EventRegistrationItem, "status" | "invoiceSettled" | "paidMinor">,
): QuantityLockState {
  if (reg.status === "cancelled") {
    return { locked: true, reason: "cancelled" };
  }
  if (reg.status === "paid" || reg.invoiceSettled || reg.paidMinor > 0) {
    return { locked: true, reason: "paid_or_settled" };
  }
  return { locked: false, reason: "editable" };
}

export function filterCheckInQueue(
  registrations: readonly EventRegistrationItem[],
  query: string,
  statusFilter: "all" | AttendanceStatus = "all",
): EventRegistrationItem[] {
  const q = query.trim().toLowerCase();
  return registrations.filter((reg) => {
    if (statusFilter !== "all" && reg.attendanceStatus !== statusFilter) {
      return false;
    }
    if (!q) return true;
    return (
      reg.guestName.toLowerCase().includes(q) ||
      (reg.email ?? "").toLowerCase().includes(q) ||
      (reg.phone ?? "").toLowerCase().includes(q) ||
      reg.id.toLowerCase().includes(q)
    );
  });
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v !== null && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

function asString(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

function asNullableString(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 ? v : null;
}

function asNumber(v: unknown, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function toMinorUnits(rawMinor: unknown, rawMajor?: unknown): number {
  if (typeof rawMinor === "number" && Number.isFinite(rawMinor)) return Math.round(rawMinor);
  if (typeof rawMajor === "number" && Number.isFinite(rawMajor)) return Math.round(rawMajor * 100);
  if (typeof rawMajor === "string" && rawMajor.trim() !== "") {
    const n = Number(rawMajor);
    if (Number.isFinite(n)) return Math.round(n * 100);
  }
  return 0;
}

export function unwrapMcpToolResult(response: unknown): Record<string, unknown> {
  const root = asRecord(response);
  const result = asRecord(root?.result) ?? root;
  if (!result) throw new Error("Empty MCP response");
  if (result.is_error === true || root?.is_error === true) {
    const content = Array.isArray(result.content) ? result.content : [];
    const text = content
      .map((item) => asRecord(item)?.text)
      .filter((t): t is string => typeof t === "string")
      .join(" ");
    throw new Error(text || "External provider returned an error");
  }
  const structured = asRecord(result.structured_content);
  if (structured) return structured;
  const content = Array.isArray(result.content) ? result.content : [];
  for (const item of content) {
    const entry = asRecord(item);
    if (entry && typeof entry.text === "string") {
      try {
        const parsed = JSON.parse(entry.text) as unknown;
        const obj = asRecord(parsed);
        if (obj) return obj;
      } catch {
        // ignore non-JSON blocks
      }
    }
  }
  return result;
}

function normalizeLifecycleStatus(raw: unknown): EventLifecycleStatus {
  const v = asString(raw).toUpperCase();
  if (v === "DRAFT" || v === "PUBLISHED" || v === "CANCELLED" || v === "COMPLETED") {
    return v;
  }
  return "DRAFT";
}

function normalizeDeliveryMode(raw: unknown): EventDeliveryMode {
  const v = asString(raw).toLowerCase();
  if (v === "online" || v === "hybrid") return v;
  return "in_person";
}

function normalizeVisibility(raw: unknown): EventVisibility {
  return asString(raw).toLowerCase() === "members_only" ? "members_only" : "public";
}

function normalizeRegistrationStatus(raw: unknown): RegistrationStatus {
  const v = asString(raw).toLowerCase();
  if (v === "confirmed" || v === "paid" || v === "cancelled") return v;
  return "pending";
}

function normalizePaymentKind(raw: unknown, unitPriceMinor: number): PaymentMethodKind {
  const v = asString(raw).toLowerCase();
  if (v === "manual_payment" || v === "manual" || v === "offline" || v === "bank_transfer") {
    return "manual_payment";
  }
  if (v === "online_checkout" || v === "stripe" || v === "card" || v === "online") {
    return "online_checkout";
  }
  if (v === "complimentary" || unitPriceMinor === 0) return "free";
  return "online_checkout";
}

function normalizeAttendance(raw: unknown): AttendanceStatus {
  const v = asString(raw).toLowerCase();
  if (v === "present" || v === "absent") return v;
  return "pending";
}

function mapSession(raw: unknown, eventId: string, eventTitle: string): EventSessionItem | null {
  const r = asRecord(raw);
  if (!r || typeof r.id !== "string") return null;
  return {
    id: r.id,
    eventId,
    eventTitle,
    startTime: asString(r.startTime ?? r.start_time, ""),
    endTime: asNullableString(r.endTime ?? r.end_time),
    allDay: r.allDay === true || r.all_day === true,
    quota: asNumber(r.quota, 0),
    confirmedCount: asNumber(r.confirmedCount ?? r.confirmed_count, 0),
    pendingHoldCount: asNumber(r.pendingHoldCount ?? r.pending_hold_count, 0),
    checkedInCount: asNumber(r.checkedInCount ?? r.checked_in_count, 0),
    staffId: asNullableString(r.staffId ?? r.staff_id),
    accessUrl: asNullableString(r.accessUrl ?? r.access_url),
  };
}

function mapEvent(raw: unknown): EventRecord | null {
  const r = asRecord(raw);
  if (!r || typeof r.id !== "string") return null;
  const title = asString(r.title ?? r.name, "Untitled event");
  const rawSessions = Array.isArray(r.dates)
    ? r.dates
    : Array.isArray(r.sessions)
      ? r.sessions
      : [];
  const sessions = rawSessions
    .map((item) => mapSession(item, r.id as string, title))
    .filter((s): s is EventSessionItem => s !== null);
  const totalQuota =
    asNumber(r.totalQuota ?? r.total_quota, 0) ||
    sessions.reduce((sum, s) => sum + s.quota, 0);

  return {
    id: r.id,
    title,
    description: asNullableString(r.description ?? r.introduction),
    status: normalizeLifecycleStatus(r.status),
    startDate: asNullableString(r.startDate ?? r.start_date),
    endDate: asNullableString(r.endDate ?? r.end_date),
    location: asNullableString(r.location ?? r.venue),
    venueAddress: asNullableString(r.venueAddress ?? r.venue_address),
    deliveryMode: normalizeDeliveryMode(r.deliveryMode ?? r.delivery_mode ?? r.format),
    visibility: normalizeVisibility(r.visibility),
    ticketPriceMinor: toMinorUnits(
      r.ticketPriceMinor ?? r.ticket_price_minor,
      r.ticketPrice ?? r.price,
    ),
    currency: asString(r.currency, "HKD"),
    totalQuota,
    activeRegistrations: asNumber(r.activeRegistrations ?? r.active_registrations, 0),
    paidRegistrations: asNumber(r.paidRegistrations ?? r.paid_registrations, 0),
    pendingHolds: asNumber(r.pendingHolds ?? r.pending_holds, 0),
    sessions,
  };
}

function mapRegistration(
  raw: unknown,
  fallbackEventId = "",
  fallbackEventTitle = "",
): EventRegistrationItem | null {
  const r = asRecord(raw);
  if (!r || typeof r.id !== "string") return null;
  const quantity = Math.max(1, asNumber(r.quantity, 1));
  const unitPriceMinor = toMinorUnits(
    r.unitPriceMinor ?? r.unit_price_minor ?? r.priceSnapshotMinor,
    r.unitPrice ?? r.ticketPrice ?? r.price,
  );
  const totalPriceMinor =
    toMinorUnits(
      r.totalPriceMinor ?? r.total_price_minor ?? r.amountMinor,
      r.totalPrice ?? r.totalAmount,
    ) || unitPriceMinor * quantity;
  const status = normalizeRegistrationStatus(r.status);
  const paidMinor = toMinorUnits(
    r.paidMinor ?? r.paid_minor,
    r.paidAmount ?? (status === "paid" ? totalPriceMinor / 100 : 0),
  );

  return {
    id: r.id,
    eventId: asString(r.eventId ?? r.event_id, fallbackEventId),
    eventTitle: asString(r.eventTitle ?? r.event_title, fallbackEventTitle),
    sessionId: asString(r.sessionId ?? r.session_id, "sess-default"),
    sessionLabel: asString(r.sessionLabel ?? r.session_label ?? r.sessionStartTime, "Main session"),
    guestName: asString(r.guestName ?? r.guest_name, "Guest"),
    email: asNullableString(r.email),
    phone: asNullableString(r.phone),
    accountId: asNullableString(r.accountId ?? r.account_id),
    accountName: asNullableString(r.accountName ?? r.account_name),
    quantity,
    status,
    paymentKind: normalizePaymentKind(
      r.paymentKind ?? r.payment_kind ?? r.paymentMethod ?? r.payment_method,
      unitPriceMinor,
    ),
    unitPriceMinor,
    totalPriceMinor,
    paidMinor,
    currency: asString(r.currency, "HKD"),
    invoiceSettled: r.invoiceSettled === true || r.invoice_settled === true || status === "paid",
    paidAt: asNullableString(r.paidAt ?? r.paid_at),
    holdExpiresAt: asNullableString(r.holdExpiresAt ?? r.hold_expires_at),
    createdAt: asString(r.createdAt ?? r.created_at, new Date(0).toISOString()),
    attendanceStatus: normalizeAttendance(r.attendanceStatus ?? r.attendance_status),
    checkedInAt: asNullableString(r.checkedInAt ?? r.checked_in_at),
  };
}

export function resolveFavCrmConnection(connections: McpConnectionSummary[]): ConnectionResolution {
  if (!connections.length) {
    return { state: "unconnected", connection: null };
  }
  const active = connections.find((c) => c.status === "active");
  if (active) {
    if (active.needs_review || active.instructions_drifted) {
      return { state: "needs_review", connection: active };
    }
    if (!hasEventsReadScope(active)) {
      return { state: "scope_missing", connection: active };
    }
    return { state: "active", connection: active };
  }
  const review = connections.find((c) => c.status === "needs_review");
  if (review) return { state: "needs_review", connection: review };
  const expired = connections.find((c) => c.status === "auth_expired");
  if (expired) return { state: "auth_expired", connection: expired };
  const pending = connections.find((c) => c.status === "pending_oauth");
  if (pending) return { state: "pending_oauth", connection: pending };
  return { state: "unconnected", connection: connections[0] ?? null };
}

export type ConnectionTarget = string | Pick<McpConnectionSummary, "id" | "revision">;

function connectionTarget(conn: ConnectionTarget): { id: string; revision?: number } {
  return typeof conn === "string" ? { id: conn } : { id: conn.id, revision: conn.revision };
}

export function createEventsMcpAdapter(call: HostCall) {
  const runRead = async (
    conn: ConnectionTarget,
    toolName: string,
    args: Record<string, unknown> = {},
  ): Promise<Record<string, unknown>> => {
    const target = connectionTarget(conn);
    const raw = await call("mcp.call", {
      connection_id: target.id,
      tool_name: "execute_tool",
      arguments: { toolName, arguments: args },
      ...(target.revision !== undefined ? { expected_revision: target.revision } : {}),
    });
    const unwrapped = unwrapMcpToolResult(raw);
    return asRecord(unwrapped.data) ?? unwrapped;
  };

  const runWrite = async (
    conn: ConnectionTarget,
    toolName: string,
    args: Record<string, unknown>,
    idempotencyPrefix: string,
  ): Promise<Record<string, unknown>> => {
    const target = connectionTarget(conn);
    const idempotencyKey = nextIdempotencyKey(idempotencyPrefix);
    const raw = await call(
      "mcp.write",
      {
        connection_id: target.id,
        tool_name: "request_action",
        arguments: { toolName, arguments: args, idempotencyKey },
        ...(target.revision !== undefined ? { expected_revision: target.revision } : {}),
        idempotency_key: idempotencyKey,
      },
      { keepAliveOnForbidden: true },
    );
    const unwrapped = unwrapMcpToolResult(raw);
    return asRecord(unwrapped.data) ?? unwrapped;
  };

  return {
    async listConnections(): Promise<ConnectionResolution> {
      try {
        const res = asRecord(
          await call(
            "mcp.connections.list",
            { endpoint_url: FAVCRM_PUBLIC_MCP_ENDPOINT },
            { keepAliveOnForbidden: true },
          ),
        );
        const rows = Array.isArray(res?.connections)
          ? (res.connections as McpConnectionSummary[])
          : [];
        return resolveFavCrmConnection(rows);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not check external connections.";
        return { state: "refused", connection: null, message: msg };
      }
    },

    async startConnect(section: "events" | "sessions" | "registrations" | "checkin", _connectionId?: string | null) {
      return await call(
        "mcp.connect",
        {
          endpoint_url: FAVCRM_PUBLIC_MCP_ENDPOINT,
          name: FAVCRM_CONNECTION_NAME,
          required_scopes: [...FAVCRM_EVENT_SCOPES],
          section,
        },
        { keepAliveOnForbidden: true },
      );
    },

    async listEvents(
      conn: ConnectionTarget,
      params: { status?: EventLifecycleStatus; search?: string; limit?: number; offset?: number } = {},
    ): Promise<EventListResult> {
      const data = await runRead(conn, "list_events", {
        ...(params.status ? { status: params.status } : {}),
        ...(params.search?.trim() ? { search: params.search.trim() } : {}),
        limit: params.limit ?? 20,
        offset: params.offset ?? 0,
      });
      const rawItems = Array.isArray(data.items) ? data.items : [];
      const items = rawItems.map(mapEvent).filter((e): e is EventRecord => e !== null);
      return { items, total: asNumber(data.total, items.length) };
    },

    async listEventRegistrations(
      conn: ConnectionTarget,
      eventId: string,
      params: { statuses?: RegistrationStatus[]; limit?: number; offset?: number } = {},
    ): Promise<RegistrationListResult> {
      const data = await runRead(conn, "list_event_registrations", {
        eventId,
        ...(params.statuses?.length ? { statuses: params.statuses } : {}),
        limit: params.limit ?? 50,
        offset: params.offset ?? 0,
      });
      const eventObj = asRecord(data.event);
      const eventTitle = asString(eventObj?.title, "");
      const rawItems = Array.isArray(data.items) ? data.items : [];
      const items = rawItems
        .map((item) => mapRegistration(item, eventId, eventTitle))
        .filter((r): r is EventRegistrationItem => r !== null);
      return {
        eventId,
        eventTitle,
        items,
        total: asNumber(data.total, items.length),
      };
    },

    async getCampaignExclusions(
      conn: ConnectionTarget,
      eventId: string,
    ): Promise<CampaignExclusionSummary> {
      const data = await runRead(conn, "get_event_campaign_exclusions", { eventId });
      return {
        eventId,
        ready: data.ready === true,
        accountIdCount: asNumber(data.accountIdCount, 0),
        activeRegistrationCount: asNumber(data.activeRegistrationCount, 0),
        unmatchedRegistrationCount: asNumber(data.unmatchedRegistrationCount, 0),
        accountIds: Array.isArray(data.accountIds)
          ? data.accountIds.filter((id): id is string => typeof id === "string")
          : [],
      };
    },

    async createEvent(
      conn: ConnectionTarget,
      input: CreateEventInput,
    ): Promise<EventRecord> {
      const data = await runWrite(
        conn,
        "create_event",
        {
          name: input.name.trim(),
          ...(input.description?.trim() ? { description: input.description.trim() } : {}),
          ...(input.startDate ? { startDate: input.startDate } : {}),
          ...(input.endDate ? { endDate: input.endDate } : {}),
          ...(input.location?.trim() ? { location: input.location.trim() } : {}),
          ...(input.venueAddress?.trim() ? { venueAddress: input.venueAddress.trim() } : {}),
          ...(input.ticketPrice !== undefined ? { ticketPrice: input.ticketPrice } : {}),
          ...(input.visibility ? { visibility: input.visibility } : {}),
          ...(input.deliveryMode ? { deliveryMode: input.deliveryMode } : {}),
        },
        "ev-create",
      );
      const mapped = mapEvent(data.event ?? data);
      if (!mapped) throw new Error("Provider did not return the created event record.");
      return mapped;
    },

    async checkInAttendee(
      conn: ConnectionTarget,
      input: CheckInInput,
    ): Promise<{ ok: boolean; attendanceStatus: AttendanceStatus }> {
      const data = await runWrite(
        conn,
        "check_in_event_attendee",
        {
          eventId: input.eventId,
          sessionId: input.sessionId,
          registrationId: input.registrationId,
          status: input.status,
          ...(input.reason?.trim() ? { reason: input.reason.trim() } : {}),
        },
        "ev-checkin",
      );
      return {
        ok: data.ok !== false,
        attendanceStatus: normalizeAttendance(data.status ?? input.status),
      };
    },
  };
}
