import { Button, ErrorNotice, Loading, Notice } from "@cadence/screen-ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { scopeError, useCanvasReadOnly, useScope } from "../../bridge/scope";
import { clientFor } from "../../bridge/services";
import {
  createEventsMcpAdapter,
  hasEventsWriteScope,
  type ConnectionTarget,
} from "../../domain/favcrm-mcp-adapter";
import type {
  ConnectionResolution,
  EventRecord,
  EventRegistrationItem,
} from "../../domain/types";
import {
  EventDetailDrawer,
  NewEventDrawer,
  RegistrationDetailDrawer,
} from "./EventDrawers";
import { EventsLocaleProvider, useLocale } from "./locale";
import { ConnectionBanner } from "./uiParts";
import {
  CheckInView,
  EventsListView,
  RegistrationsView,
  SessionsView,
} from "./Views";
import "./events.css";

const HOST_PUSH_TIMEOUT_MS = 15000;

function initialLocale(): "en" | "zh-TW" {
  return typeof navigator !== "undefined" && /^zh\b/i.test(navigator.language ?? "")
    ? "zh-TW"
    : "en";
}

export default function EventsScreen() {
  const snapshot = useScope();
  const locale = useRef<"en" | "zh-TW">(initialLocale());
  if (snapshot) locale.current = snapshot.presentationLocale;
  return (
    <EventsLocaleProvider locale={locale.current}>
      <Mounted />
    </EventsLocaleProvider>
  );
}

function Mounted() {
  const { t } = useLocale();
  const snapshot = useScope();
  const canvas = useCanvasReadOnly();
  const [unreachable, setUnreachable] = useState(false);

  useEffect(() => {
    if (snapshot) return;
    const timer = setTimeout(() => setUnreachable(true), HOST_PUSH_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [snapshot]);

  const adapter = useMemo(
    () => (snapshot ? createEventsMcpAdapter(clientFor(snapshot.scope)) : null),
    [snapshot?.scope.installId, snapshot?.scope.digest],
  );

  const [connState, setConnState] = useState<ConnectionResolution | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [connectBusy, setConnectBusy] = useState(false);
  const [checkInBusyId, setCheckInBusyId] = useState<string | null>(null);

  const [events, setEvents] = useState<EventRecord[]>([]);
  const [selectedEventId, setSelectedEventId] = useState("");
  const selectedEventIdRef = useRef("");
  const [registrations, setRegistrations] = useState<EventRegistrationItem[]>([]);
  const [detailEvent, setDetailEvent] = useState<EventRecord | null>(null);
  const [detailRegistration, setDetailRegistration] = useState<EventRegistrationItem | null>(null);
  const [newEventOpen, setNewEventOpen] = useState(false);

  const loadRegistrations = useCallback(
    async (connection: ConnectionTarget, eventId: string) => {
      if (!adapter || !eventId) return;
      const res = await adapter.listEventRegistrations(connection, eventId);
      setRegistrations(res.items);
    },
    [adapter],
  );

  const refreshAll = useCallback(
    async (options?: { awaitRegistrations?: boolean }) => {
      if (!adapter) return;
      setBusy(true);
      setLoadErr(null);
      try {
        const resolution = await adapter.listConnections();
        setConnState(resolution);
        if (resolution.state !== "active" || !resolution.connection) return;
        const list = await adapter.listEvents(resolution.connection);
        setEvents(list.items);
        const currentSelectedId = selectedEventIdRef.current;
        const nextEventId =
          list.items.some((e) => e.id === currentSelectedId)
            ? currentSelectedId
            : (list.items[0]?.id ?? "");
        selectedEventIdRef.current = nextEventId;
        setSelectedEventId(nextEventId);
        if (nextEventId) {
          if (options?.awaitRegistrations === false) {
            void loadRegistrations(resolution.connection, nextEventId).catch((err) => {
              setLoadErr(err instanceof Error ? err.message : "Failed to load registrations.");
            });
          } else {
            await loadRegistrations(resolution.connection, nextEventId);
          }
        } else {
          setRegistrations([]);
        }
      } catch (err) {
        setLoadErr(err instanceof Error ? err.message : "Failed to load events.");
      } finally {
        setBusy(false);
      }
    },
    [adapter, loadRegistrations],
  );

  useEffect(() => {
    if (adapter) void refreshAll();
  }, [adapter, refreshAll]);

  const handleSelectEventId = async (eventId: string) => {
    selectedEventIdRef.current = eventId;
    setSelectedEventId(eventId);
    if (connState?.connection && eventId) {
      try {
        await loadRegistrations(connState.connection, eventId);
      } catch (err) {
        setLoadErr(err instanceof Error ? err.message : "Failed to load registrations.");
      }
    }
  };

  const handleConnect = async (reconnectId?: string | null) => {
    if (!adapter || !snapshot) return;
    setConnectBusy(true);
    setLoadErr(null);
    try {
      await adapter.startConnect(snapshot.route.section, reconnectId);
      await refreshAll();
    } catch (err) {
      setLoadErr(err instanceof Error ? err.message : "Failed to start OAuth connection.");
    } finally {
      setConnectBusy(false);
    }
  };

  const handleCheckIn = async (
    reg: EventRegistrationItem,
    status: "present" | "absent",
  ) => {
    if (!adapter || !connState?.connection) return;
    setCheckInBusyId(reg.id);
    setLoadErr(null);
    try {
      const res = await adapter.checkInAttendee(connState.connection, {
        eventId: reg.eventId,
        sessionId: reg.sessionId,
        registrationId: reg.id,
        status,
      });
      setRegistrations((prev) =>
        prev.map((item) =>
          item.id === reg.id ? { ...item, attendanceStatus: res.attendanceStatus } : item,
        ),
      );
    } catch (err) {
      setLoadErr(err instanceof Error ? err.message : "Check-in update failed.");
    } finally {
      setCheckInBusyId(null);
    }
  };

  const lostError = scopeError();
  if (lostError) return <ErrorNotice>{lostError}</ErrorNotice>;
  if (!snapshot) {
    return unreachable ? (
      <ErrorNotice>Workspace host connection timed out.</ErrorNotice>
    ) : (
      <Loading>{t("app.loading")}</Loading>
    );
  }

  const canConnect = !canvas && snapshot.actions.includes("mcp.connect");
  const canHostWrite = !canvas && snapshot.actions.includes("mcp.write");
  const activeConn = connState?.state === "active" ? connState.connection : null;
  const canWriteEvents = canHostWrite && hasEventsWriteScope(activeConn);
  const section = snapshot.route.section;

  return (
    <div className="app-outlet ev-root">
      <div className="ev-row-between">
        <div className="ev-header-meta">
          <h2 className="ev-title">{t(`nav.${section}`)}</h2>
          <span className="ev-subtitle">{t("app.subtitle")}</span>
        </div>
        <div className="ev-actions">
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => void refreshAll()}>
            {t("app.refresh")}
          </Button>
        </div>
      </div>

      {loadErr && <ErrorNotice>{loadErr}</ErrorNotice>}

      {!connState || connState.state !== "active" || !activeConn ? (
        connState ? (
          <ConnectionBanner
            resolution={connState}
            canConnect={canConnect}
            busy={connectBusy || busy}
            error={loadErr}
            onConnect={handleConnect}
            onRetry={() => void refreshAll()}
          />
        ) : (
          <Loading>{t("app.loading")}</Loading>
        )
      ) : (
        <>
          {!hasEventsWriteScope(activeConn) && (
            <Notice
              state="read-only"
              onRetry={canConnect && !connectBusy ? () => void handleConnect(activeConn.id) : undefined}
              retryLabel={t("app.enableEventWrites")}
            >
              {t("app.readOnlyScopeBanner")}
            </Notice>
          )}
          {section === "events" && (
            <EventsListView
              events={events}
              canWrite={canWriteEvents}
              onSelectEvent={(ev) => setDetailEvent(ev)}
              onOpenNew={() => setNewEventOpen(true)}
            />
          )}
          {section === "sessions" && <SessionsView events={events} />}
          {section === "registrations" && (
            <RegistrationsView
              events={events}
              selectedEventId={selectedEventId}
              registrations={registrations}
              onSelectEventId={(id) => void handleSelectEventId(id)}
              onSelectRegistration={(reg) => setDetailRegistration(reg)}
            />
          )}
          {section === "checkin" && (
            <CheckInView
              events={events}
              selectedEventId={selectedEventId}
              registrations={registrations}
              canWrite={canWriteEvents}
              busyId={checkInBusyId}
              onSelectEventId={(id) => void handleSelectEventId(id)}
              onCheckIn={handleCheckIn}
            />
          )}

          {detailEvent && adapter && (
            <EventDetailDrawer
              adapter={adapter}
              connection={activeConn}
              event={detailEvent}
              onClose={() => setDetailEvent(null)}
            />
          )}
          {detailRegistration && (
            <RegistrationDetailDrawer
              reg={detailRegistration}
              onClose={() => setDetailRegistration(null)}
            />
          )}
          {newEventOpen && adapter && (
            <NewEventDrawer
              adapter={adapter}
              connection={activeConn}
              onClose={() => setNewEventOpen(false)}
              onCreated={() => refreshAll({ awaitRegistrations: false })}
            />
          )}
        </>
      )}
    </div>
  );
}
