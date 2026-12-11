import { Button, Detail, DrawerShell, ErrorNotice, Field, Notice, Select } from "@cadence/screen-ui";
import { useEffect, useState, type FormEvent } from "react";
import { useUnsavedEdits } from "../../bridge/leave";
import {
  formatMoneyMinor,
  isQuantityLocked,
  type ConnectionTarget,
  type createEventsMcpAdapter,
} from "../../domain/favcrm-mcp-adapter";
import type {
  CampaignExclusionSummary,
  EventDeliveryMode,
  EventRecord,
  EventRegistrationItem,
  EventVisibility,
} from "../../domain/types";
import { useLocale } from "./locale";
import { AttendancePill, EventLifecyclePill, RegistrationHoldPill } from "./uiParts";

type EventsAdapter = ReturnType<typeof createEventsMcpAdapter>;

export function EventDetailDrawer({
  adapter,
  connection,
  event,
  onClose,
}: {
  adapter: EventsAdapter;
  connection: ConnectionTarget;
  event: EventRecord;
  onClose: () => void;
}) {
  const { t } = useLocale();
  const [exclusions, setExclusions] = useState<CampaignExclusionSummary | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const connId = typeof connection === "string" ? connection : connection.id;
  const connRev = typeof connection === "string" ? undefined : connection.revision;

  useEffect(() => {
    let live = true;
    setExclusions(null);
    setErr(null);
    adapter
      .getCampaignExclusions(
        connRev !== undefined ? { id: connId, revision: connRev } : connId,
        event.id,
      )
      .then((res) => {
        if (live) setExclusions(res);
      })
      .catch((e: unknown) => {
        if (live) setErr(e instanceof Error ? e.message : "Failed to load exclusions.");
      });
    return () => {
      live = false;
    };
  }, [adapter, connId, connRev, event.id]);

  return (
    <DrawerShell
      kind="event"
      label={event.title}
      title={event.title}
      subtitle={event.location ?? "—"}
      pills={<EventLifecyclePill status={event.status} />}
      onClose={onClose}
      secondary={
        <Button variant="secondary" size="sm" onClick={onClose}>
          {t("app.close")}
        </Button>
      }
      tabs={[
        {
          id: "summary",
          label: t("nav.events"),
          panel: (
            <div className="s-form-stack">
              <Detail
                label={event.title}
                items={[
                  {
                    key: "delivery",
                    term: t("events.colDelivery"),
                    value: t(`delivery.${event.deliveryMode}`),
                  },
                  {
                    key: "visibility",
                    term: t("create.visibilityLabel"),
                    value: t(`visibility.${event.visibility}`),
                  },
                  {
                    key: "price",
                    term: t("events.colPrice"),
                    value: formatMoneyMinor(event.ticketPriceMinor, event.currency),
                  },
                  {
                    key: "capacity",
                    term: t("events.colCapacity"),
                    value: `${event.activeRegistrations} / ${event.totalQuota}`,
                  },
                  {
                    key: "holds",
                    term: t("kpi.pendingHolds"),
                    value: String(event.pendingHolds),
                  },
                  ...(event.venueAddress
                    ? [{ key: "venue", term: t("create.locationLabel"), value: event.venueAddress }]
                    : []),
                ]}
              />
              <div className="s-snapshot-card">
                <h4 className="s-snapshot-title">{t("exclusions.title")}</h4>
                {err && <ErrorNotice>{err}</ErrorNotice>}
                {exclusions ? (
                  exclusions.ready ? (
                    <Notice>{t("exclusions.ready", { count: exclusions.accountIdCount })}</Notice>
                  ) : (
                    <Notice>
                      {t("exclusions.notReady", {
                        unmatched: exclusions.unmatchedRegistrationCount,
                      })}
                    </Notice>
                  )
                ) : (
                  <p className="s-note-muted">{t("app.loading")}</p>
                )}
              </div>
            </div>
          ),
        },
      ]}
    />
  );
}

export function RegistrationDetailDrawer({
  reg,
  onClose,
}: {
  reg: EventRegistrationItem;
  onClose: () => void;
}) {
  const { t } = useLocale();
  const lockState = isQuantityLocked(reg);

  return (
    <DrawerShell
      kind="registration"
      label={reg.guestName}
      title={reg.guestName}
      subtitle={reg.eventTitle || reg.eventId}
      pills={
        <>
          <RegistrationHoldPill reg={reg} />
          <AttendancePill status={reg.attendanceStatus} />
        </>
      }
      onClose={onClose}
      secondary={
        <Button variant="secondary" size="sm" onClick={onClose}>
          {t("app.close")}
        </Button>
      }
      tabs={[
        {
          id: "snapshot",
          label: t("nav.registrations"),
          panel: (
            <div className="s-form-stack">
              <Detail
                label={reg.guestName}
                items={[
                  { key: "guest", term: t("registrations.colGuest"), value: reg.guestName },
                  { key: "email", term: "Email", value: reg.email ?? "—" },
                  { key: "phone", term: "Phone", value: reg.phone ?? "—" },
                  { key: "session", term: t("registrations.colSession"), value: reg.sessionLabel },
                  {
                    key: "status",
                    term: t("registrations.colStatus"),
                    value: t(`regStatus.${reg.status}`),
                  },
                ]}
              />
              <div className="s-snapshot-card">
                <h4 className="s-snapshot-title">{t("snapshot.title")}</h4>
                <Detail
                  label={t("snapshot.title")}
                  items={[
                    {
                      key: "unit",
                      term: t("snapshot.unitPrice"),
                      value: formatMoneyMinor(reg.unitPriceMinor, reg.currency),
                    },
                    { key: "qty", term: t("snapshot.quantity"), value: String(reg.quantity) },
                    {
                      key: "total",
                      term: t("snapshot.totalPrice"),
                      value: formatMoneyMinor(reg.totalPriceMinor, reg.currency),
                    },
                    {
                      key: "paid",
                      term: t("snapshot.paidAmount"),
                      value: formatMoneyMinor(reg.paidMinor, reg.currency),
                    },
                  ]}
                />
                <Notice>
                  {lockState.reason === "paid_or_settled"
                    ? t("snapshot.lockedPaid")
                    : lockState.reason === "cancelled"
                      ? t("snapshot.lockedCancelled")
                      : t("snapshot.editable")}
                </Notice>
              </div>
            </div>
          ),
        },
      ]}
    />
  );
}

export function NewEventDrawer({
  adapter,
  connection,
  onClose,
  onCreated,
}: {
  adapter: EventsAdapter;
  connection: ConnectionTarget;
  onClose: () => void;
  onCreated: () => Promise<void>;
}) {
  const { t } = useLocale();
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [startDate, setStartDate] = useState("");
  const [ticketPrice, setTicketPrice] = useState("0");
  const [deliveryMode, setDeliveryMode] = useState<EventDeliveryMode>("in_person");
  const [visibility, setVisibility] = useState<EventVisibility>("public");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [nameErr, setNameErr] = useState<string | null>(null);
  const [priceErr, setPriceErr] = useState<string | null>(null);
  const [submitErr, setSubmitErr] = useState<string | null>(null);

  useUnsavedEdits(
    {
      name: "",
      location: "",
      startDate: "",
      ticketPrice: "0",
      deliveryMode: "in_person",
      visibility: "public",
      description: "",
    },
    { name, location, startDate, ticketPrice, deliveryMode, visibility, description },
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setNameErr(null);
    setPriceErr(null);
    setSubmitErr(null);

    if (!name.trim()) {
      setNameErr(t("create.errName"));
      return;
    }
    const parsedPrice = Number(ticketPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setPriceErr(t("create.errPrice"));
      return;
    }
    setBusy(true);
    try {
      await adapter.createEvent(connection, {
        name: name.trim(),
        location: location.trim() || undefined,
        startDate: startDate.trim() || undefined,
        ticketPrice: parsedPrice,
        deliveryMode,
        visibility,
        description: description.trim() || undefined,
      });
      await onCreated();
      onClose();
    } catch (err) {
      setSubmitErr(err instanceof Error ? err.message : "Failed to create event.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <DrawerShell
      kind="event-create"
      label={t("create.title")}
      title={t("create.title")}
      onClose={onClose}
      tabs={[
        {
          id: "create",
          label: t("create.title"),
          panel: (
            <form
              id="ev-create-form"
              className="s-form-stack"
              noValidate
              onSubmit={(e) => void handleSubmit(e)}
            >
              {submitErr && <ErrorNotice bare>{submitErr}</ErrorNotice>}
              <Field label={t("create.nameLabel")} required error={nameErr ?? undefined}>
                {(c) => (
                  <input
                    {...c}
                    className="field"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                )}
              </Field>
              <div className="s-form-inline">
                <Field label={t("create.locationLabel")}>
                  {(c) => (
                    <input
                      {...c}
                      className="field"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                    />
                  )}
                </Field>
                <Field label={t("create.priceLabel")} error={priceErr ?? undefined}>
                  {(c) => (
                    <input
                      {...c}
                      className="field num"
                      type="number"
                      min="0"
                      step="1"
                      value={ticketPrice}
                      onChange={(e) => setTicketPrice(e.target.value)}
                    />
                  )}
                </Field>
              </div>
              <Field label={t("create.startDateLabel")}>
                {(c) => (
                  <input
                    {...c}
                    className="field"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    placeholder="2026-12-20T10:00:00Z"
                  />
                )}
              </Field>
              <div className="s-form-inline">
                <Field label={t("create.deliveryLabel")}>
                  {(c) => (
                    <Select
                      id={c.id}
                      value={deliveryMode}
                      onChange={(v) => setDeliveryMode(v as EventDeliveryMode)}
                      options={[
                        { value: "in_person", label: t("delivery.in_person") },
                        { value: "online", label: t("delivery.online") },
                        { value: "hybrid", label: t("delivery.hybrid") },
                      ]}
                    />
                  )}
                </Field>
                <Field label={t("create.visibilityLabel")}>
                  {(c) => (
                    <Select
                      id={c.id}
                      value={visibility}
                      onChange={(v) => setVisibility(v as EventVisibility)}
                      options={[
                        { value: "public", label: t("visibility.public") },
                        { value: "members_only", label: t("visibility.members_only") },
                      ]}
                    />
                  )}
                </Field>
              </div>
              <Field label={t("create.descriptionLabel")}>
                {(c) => (
                  <textarea
                    {...c}
                    className="field"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                )}
              </Field>
              <div className="ev-actions">
                <Button type="submit" variant="primary" disabled={busy}>
                  {t("create.submit")}
                </Button>
                <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>
                  {t("app.cancel")}
                </Button>
              </div>
            </form>
          ),
        },
      ]}
    />
  );
}
