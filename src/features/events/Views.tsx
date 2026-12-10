import { Button, DataTable, EmptyState, Select } from "@cadence/screen-ui";
import { useState } from "react";
import { filterCheckInQueue, formatMoneyMinor } from "../../domain/favcrm-mcp-adapter";
import type {
  AttendanceStatus,
  EventLifecycleStatus,
  EventRecord,
  EventRegistrationItem,
  EventSessionItem,
} from "../../domain/types";
import { useLocale } from "./locale";
import { AttendancePill, EventLifecyclePill, RegistrationHoldPill } from "./uiParts";

export function EventsListView({
  events,
  canWrite,
  onSelectEvent,
  onOpenNew,
}: {
  events: EventRecord[];
  canWrite: boolean;
  onSelectEvent: (ev: EventRecord) => void;
  onOpenNew: () => void;
}) {
  const { t } = useLocale();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | EventLifecycleStatus>("all");

  const filtered = events.filter((ev) => {
    if (statusFilter !== "all" && ev.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      ev.title.toLowerCase().includes(q) || (ev.location ?? "").toLowerCase().includes(q)
    );
  });

  const publishedCount = events.filter((e) => e.status === "PUBLISHED").length;
  const totalQuota = events.reduce((sum, e) => sum + e.totalQuota, 0);
  const totalRegs = events.reduce((sum, e) => sum + e.activeRegistrations, 0);
  const totalHolds = events.reduce((sum, e) => sum + e.pendingHolds, 0);

  return (
    <div className="s-list-region">
      <div className="s-kpi-strip">
        <div className="s-kpi-cell">
          <span className="s-kpi-label">{t("kpi.published")}</span>
          <span className="s-kpi-value num">{publishedCount}</span>
        </div>
        <div className="s-kpi-cell">
          <span className="s-kpi-label">{t("kpi.quota")}</span>
          <span className="s-kpi-value num">{totalQuota}</span>
        </div>
        <div className="s-kpi-cell">
          <span className="s-kpi-label">{t("kpi.activeRegs")}</span>
          <span className="s-kpi-value num">{totalRegs}</span>
        </div>
        <div className="s-kpi-cell">
          <span className="s-kpi-label">{t("kpi.pendingHolds")}</span>
          <span className="s-kpi-value num">{totalHolds}</span>
        </div>
      </div>

      <div className="s-toolbar">
        <div className="s-toolbar-search">
          <input
            className="field"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("events.searchPlaceholder")}
            aria-label={t("events.searchPlaceholder")}
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(v) => setStatusFilter(v as "all" | EventLifecycleStatus)}
          options={[
            { value: "all", label: t("events.allStatuses") },
            { value: "PUBLISHED", label: t("eventStatus.PUBLISHED") },
            { value: "DRAFT", label: t("eventStatus.DRAFT") },
            { value: "COMPLETED", label: t("eventStatus.COMPLETED") },
            { value: "CANCELLED", label: t("eventStatus.CANCELLED") },
          ]}
        />
        {canWrite && (
          <Button variant="primary" size="sm" onClick={onOpenNew}>
            {t("events.newCta")}
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t("events.empty")} />
      ) : (
        <DataTable<EventRecord>
          label={t("nav.events")}
          rows={filtered}
          rowKey={(row) => row.id}
          columns={[
            {
              key: "title",
              header: t("events.colTitle"),
              cell: (row) => (
                <button className="s-row-link" type="button" onClick={() => onSelectEvent(row)}>
                  {row.title}
                </button>
              ),
            },
            {
              key: "status",
              header: t("events.colStatus"),
              cell: (row) => <EventLifecyclePill status={row.status} />,
            },
            {
              key: "mode",
              header: t("events.colDelivery"),
              cell: (row) => t(`delivery.${row.deliveryMode}`),
            },
            {
              key: "price",
              header: t("events.colPrice"),
              cellClassName: "num",
              cell: (row) => formatMoneyMinor(row.ticketPriceMinor, row.currency),
            },
            {
              key: "capacity",
              header: t("events.colCapacity"),
              cellClassName: "num",
              cell: (row) => `${row.activeRegistrations} / ${row.totalQuota}`,
            },
            {
              key: "start",
              header: t("events.colWhen"),
              cellClassName: "num",
              cell: (row) => (row.startDate ? row.startDate.slice(0, 10) : "—"),
            },
          ]}
        />
      )}
    </div>
  );
}

export function SessionsView({ events }: { events: EventRecord[] }) {
  const { t } = useLocale();
  const sessions: EventSessionItem[] = events.flatMap((ev) => ev.sessions);
  if (sessions.length === 0) {
    return <EmptyState title={t("sessions.empty")} />;
  }
  return (
    <DataTable<EventSessionItem>
      label={t("nav.sessions")}
      rows={sessions}
      rowKey={(row) => row.id}
      columns={[
        {
          key: "when",
          header: t("sessions.colSession"),
          cellClassName: "num",
          cell: (row) =>
            row.allDay ? t("sessions.allDay") : row.startTime.slice(0, 16).replace("T", " "),
        },
        {
          key: "event",
          header: t("sessions.colEvent"),
          cell: (row) => row.eventTitle,
        },
        {
          key: "quota",
          header: t("sessions.colQuota"),
          cellClassName: "num",
          cell: (row) => `${row.confirmedCount} / ${row.quota}`,
        },
        {
          key: "holds",
          header: t("sessions.colHolds"),
          cellClassName: "num",
          cell: (row) => String(row.pendingHoldCount),
        },
        {
          key: "checkins",
          header: t("sessions.colCheckins"),
          cellClassName: "num",
          cell: (row) => String(row.checkedInCount),
        },
      ]}
    />
  );
}

export function RegistrationsView({
  events,
  selectedEventId,
  registrations,
  onSelectEventId,
  onSelectRegistration,
}: {
  events: EventRecord[];
  selectedEventId: string;
  registrations: EventRegistrationItem[];
  onSelectEventId: (eventId: string) => void;
  onSelectRegistration: (reg: EventRegistrationItem) => void;
}) {
  const { t } = useLocale();
  const [holdFilter, setHoldFilter] = useState<"all" | "pending" | "paid">("all");

  const rows = registrations.filter((reg) => {
    if (holdFilter === "pending") return reg.status === "pending";
    if (holdFilter === "paid") return reg.status === "paid" || reg.status === "confirmed";
    return true;
  });

  return (
    <div className="s-list-region">
      <div className="s-toolbar">
        {events.length > 0 && (
          <Select
            value={selectedEventId}
            onChange={onSelectEventId}
            options={events.map((e) => ({ value: e.id, label: e.title }))}
          />
        )}
        <div className="s-chips">
          {(["all", "pending", "paid"] as const).map((chip) => (
            <button
              key={chip}
              type="button"
              className="s-chip"
              aria-pressed={holdFilter === chip}
              onClick={() => setHoldFilter(chip)}
            >
              {chip === "all"
                ? t("registrations.holdFilterAll")
                : chip === "pending"
                  ? t("registrations.holdFilterPending")
                  : t("registrations.holdFilterPaid")}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState title={t("registrations.empty")} />
      ) : (
        <DataTable<EventRegistrationItem>
          label={t("nav.registrations")}
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            {
              key: "guest",
              header: t("registrations.colGuest"),
              cell: (row) => (
                <button
                  className="s-row-link"
                  type="button"
                  onClick={() => onSelectRegistration(row)}
                >
                  {row.guestName}
                </button>
              ),
            },
            {
              key: "session",
              header: t("registrations.colSession"),
              cell: (row) => row.sessionLabel,
            },
            {
              key: "status",
              header: t("registrations.colStatus"),
              cell: (row) => t(`regStatus.${row.status}`),
            },
            {
              key: "hold",
              header: t("registrations.colHold"),
              cell: (row) => <RegistrationHoldPill reg={row} />,
            },
            {
              key: "total",
              header: t("registrations.colTotal"),
              cellClassName: "num",
              cell: (row) => `${formatMoneyMinor(row.totalPriceMinor, row.currency)} × ${row.quantity}`,
            },
          ]}
        />
      )}
    </div>
  );
}

export function CheckInView({
  events,
  selectedEventId,
  registrations,
  canWrite,
  busyId,
  onSelectEventId,
  onCheckIn,
}: {
  events: EventRecord[];
  selectedEventId: string;
  registrations: EventRegistrationItem[];
  canWrite: boolean;
  busyId: string | null;
  onSelectEventId: (eventId: string) => void;
  onCheckIn: (reg: EventRegistrationItem, status: "present" | "absent") => Promise<void>;
}) {
  const { t } = useLocale();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | AttendanceStatus>("all");

  const rows = filterCheckInQueue(
    registrations.filter((r) => r.status !== "cancelled"),
    query,
    statusFilter,
  );

  return (
    <div className="s-list-region">
      <div className="s-toolbar">
        {events.length > 0 && (
          <Select
            value={selectedEventId}
            onChange={onSelectEventId}
            options={events.map((e) => ({ value: e.id, label: e.title }))}
          />
        )}
        <div className="s-toolbar-search">
          <input
            className="field"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("checkin.searchPlaceholder")}
            aria-label={t("checkin.searchPlaceholder")}
          />
        </div>
        <div className="s-chips">
          {(["all", "pending", "present", "absent"] as const).map((chip) => (
            <button
              key={chip}
              type="button"
              className="s-chip"
              aria-pressed={statusFilter === chip}
              onClick={() => setStatusFilter(chip)}
            >
              {t(
                chip === "all"
                  ? "checkin.filterAll"
                  : chip === "pending"
                    ? "checkin.filterPending"
                    : chip === "present"
                      ? "checkin.filterPresent"
                      : "checkin.filterAbsent",
              )}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState title={t("registrations.empty")} />
      ) : (
        <DataTable<EventRegistrationItem>
          label={t("nav.checkin")}
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            {
              key: "guest",
              header: t("registrations.colGuest"),
              cell: (row) => `${row.guestName}${row.phone ? ` · ${row.phone}` : ""}`,
            },
            {
              key: "session",
              header: t("registrations.colSession"),
              cell: (row) => row.sessionLabel,
            },
            {
              key: "attendance",
              header: t("nav.checkin"),
              cell: (row) => <AttendancePill status={row.attendanceStatus} />,
            },
            {
              key: "actions",
              header: "",
              cell: (row) => (
                <div className="ev-checkin-actions">
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={!canWrite || busyId === row.id || row.attendanceStatus === "present"}
                    title={!canWrite ? t("checkin.writeDisabledHint") : undefined}
                    onClick={() => void onCheckIn(row, "present")}
                  >
                    {t("checkin.markPresent")}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!canWrite || busyId === row.id || row.attendanceStatus === "absent"}
                    title={!canWrite ? t("checkin.writeDisabledHint") : undefined}
                    onClick={() => void onCheckIn(row, "absent")}
                  >
                    {t("checkin.markAbsent")}
                  </Button>
                </div>
              ),
            },
          ]}
        />
      )}
    </div>
  );
}
