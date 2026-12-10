import { Button, ErrorNotice, Notice } from "@cadence/screen-ui";
import { classifyRegistrationHold } from "../../domain/favcrm-mcp-adapter";
import type {
  AttendanceStatus,
  ConnectionResolution,
  EventLifecycleStatus,
  EventRegistrationItem,
} from "../../domain/types";
import { useLocale } from "./locale";

export type PillTone = "neutral" | "ok" | "warn" | "fail" | "info" | "accent";

export function StatusPill({ tone = "neutral", label }: { tone?: PillTone; label: string }) {
  return (
    <span className="s-pill" data-tone={tone}>
      {label}
    </span>
  );
}

export function EventLifecyclePill({ status }: { status: EventLifecycleStatus }) {
  const { t } = useLocale();
  const tone: PillTone =
    status === "PUBLISHED"
      ? "ok"
      : status === "DRAFT"
        ? "warn"
        : status === "COMPLETED"
          ? "info"
          : "neutral";
  return <StatusPill tone={tone} label={t(`eventStatus.${status}`)} />;
}

export function RegistrationHoldPill({
  reg,
}: {
  reg: Pick<EventRegistrationItem, "status" | "paymentKind" | "holdExpiresAt" | "createdAt">;
}) {
  const { t } = useLocale();
  const hold = classifyRegistrationHold(reg);
  if (hold.kind === "manual_no_expiry") {
    return <StatusPill tone="info" label={t("hold.manualNoExpiry")} />;
  }
  if (hold.kind === "online_active_hold") {
    return (
      <StatusPill
        tone="warn"
        label={t("hold.onlineActive", { minutes: hold.remainingMinutes ?? 15 })}
      />
    );
  }
  if (hold.kind === "online_expired_hold") {
    return <StatusPill tone="fail" label={t("hold.onlineExpired")} />;
  }
  if (hold.kind === "settled") {
    return <StatusPill tone="ok" label={t("hold.settled")} />;
  }
  return <StatusPill tone="neutral" label={t("hold.none")} />;
}

export function AttendancePill({ status }: { status: AttendanceStatus }) {
  const { t } = useLocale();
  const tone: PillTone =
    status === "present" ? "ok" : status === "absent" ? "fail" : "neutral";
  return <StatusPill tone={tone} label={t(`attendance.${status}`)} />;
}

export function ConnectionBanner({
  resolution,
  canConnect,
  busy,
  error,
  onConnect,
  onRetry,
}: {
  resolution: ConnectionResolution;
  canConnect: boolean;
  busy: boolean;
  error: string | null;
  onConnect: (reconnectId?: string | null) => void;
  onRetry: () => void;
}) {
  const { t } = useLocale();

  if (resolution.state === "refused") {
    return (
      <div className="s-connect-card" role="region" aria-label={t("conn.refused.title")}>
        <h3>{t("conn.refused.title")}</h3>
        <ErrorNotice>{error ?? resolution.message ?? t("conn.refused.title")}</ErrorNotice>
        <Button variant="secondary" size="sm" disabled={busy} onClick={onRetry}>
          {t("conn.refused.retry")}
        </Button>
      </div>
    );
  }

  if (resolution.state === "needs_review") {
    return (
      <div className="s-connect-card" role="region" aria-label={t("conn.review.title")}>
        <h3>{t("conn.review.title")}</h3>
        <Notice>{t("conn.review.body")}</Notice>
        <Button variant="secondary" size="sm" disabled={busy} onClick={onRetry}>
          {t("app.refresh")}
        </Button>
      </div>
    );
  }

  if (resolution.state === "pending_oauth") {
    return (
      <div className="s-connect-card" role="region" aria-label={t("conn.pending.title")}>
        <h3>{t("conn.pending.title")}</h3>
        <p>{t("conn.pending.body")}</p>
        <Button variant="secondary" size="sm" disabled={busy} onClick={onRetry}>
          {t("app.refresh")}
        </Button>
      </div>
    );
  }

  if (resolution.state === "auth_expired") {
    return (
      <div className="s-connect-card" role="region" aria-label={t("conn.expired.title")}>
        <h3>{t("conn.expired.title")}</h3>
        <p>{t("conn.expired.body")}</p>
        {error && <ErrorNotice>{error}</ErrorNotice>}
        {canConnect ? (
          <Button
            variant="primary"
            size="sm"
            disabled={busy}
            onClick={() => onConnect(resolution.connection?.id)}
          >
            {t("conn.reconnectCta")}
          </Button>
        ) : (
          <p>{t("conn.unconnected.memberBody")}</p>
        )}
      </div>
    );
  }

  if (resolution.state === "scope_missing") {
    return (
      <div className="s-connect-card" role="region" aria-label={t("conn.scopeMissing.title")}>
        <h3>{t("conn.scopeMissing.title")}</h3>
        <p>{canConnect ? t("conn.scopeMissing.body") : t("conn.scopeMissing.memberBody")}</p>
        {error && <ErrorNotice>{error}</ErrorNotice>}
        {canConnect && (
          <Button variant="primary" size="sm" disabled={busy} onClick={() => onConnect(null)}>
            {t("conn.scopeMissing.cta")}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="s-connect-card" role="region" aria-label={t("conn.unconnected.title")}>
      <h3>{t("conn.unconnected.title")}</h3>
      <p>{canConnect ? t("conn.unconnected.body") : t("conn.unconnected.memberBody")}</p>
      {error && <ErrorNotice>{error}</ErrorNotice>}
      {canConnect && (
        <Button variant="primary" size="sm" disabled={busy} onClick={() => onConnect(null)}>
          {t("conn.connectCta")}
        </Button>
      )}
    </div>
  );
}
