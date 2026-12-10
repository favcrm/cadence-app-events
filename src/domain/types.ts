export type McpConnectionStatus =
  | "unconnected"
  | "pending_oauth"
  | "active"
  | "scope_missing"
  | "auth_expired"
  | "needs_review"
  | "refused";

export interface McpToolInfo {
  name: string;
  mode: "off" | "approval" | "read";
  drifted: boolean;
  read_only: boolean;
}

export interface McpConnectionSummary {
  id: string;
  name: string;
  endpoint_url: string;
  status: "pending_oauth" | "active" | "auth_expired" | "needs_review" | "revoked";
  auth_kind: string;
  visibility: "shared" | "personal";
  oauth_issuer: string | null;
  oauth_scopes: string[];
  revision: number;
  needs_review: boolean;
  instructions_drifted: boolean;
  last_check_outcome: string | null;
  tools: McpToolInfo[];
}

export interface ConnectionResolution {
  state: McpConnectionStatus;
  connection: McpConnectionSummary | null;
  message?: string;
}

export type EventLifecycleStatus = "DRAFT" | "PUBLISHED" | "CANCELLED" | "COMPLETED";
export type EventVisibility = "public" | "members_only";
export type EventDeliveryMode = "in_person" | "online" | "hybrid";

export interface EventSessionItem {
  id: string;
  eventId: string;
  eventTitle: string;
  startTime: string;
  endTime: string | null;
  allDay: boolean;
  quota: number;
  confirmedCount: number;
  pendingHoldCount: number;
  checkedInCount: number;
  staffId: string | null;
  accessUrl: string | null;
}

export interface EventRecord {
  id: string;
  title: string;
  description: string | null;
  status: EventLifecycleStatus;
  startDate: string | null;
  endDate: string | null;
  location: string | null;
  venueAddress: string | null;
  deliveryMode: EventDeliveryMode;
  visibility: EventVisibility;
  ticketPriceMinor: number;
  currency: string;
  totalQuota: number;
  activeRegistrations: number;
  paidRegistrations: number;
  pendingHolds: number;
  sessions: EventSessionItem[];
}

export type RegistrationStatus = "pending" | "confirmed" | "paid" | "cancelled";
export type PaymentMethodKind = "manual_payment" | "online_checkout" | "free" | "complimentary";
export type AttendanceStatus = "pending" | "present" | "absent";

export interface EventRegistrationItem {
  id: string;
  eventId: string;
  eventTitle: string;
  sessionId: string;
  sessionLabel: string;
  guestName: string;
  email: string | null;
  phone: string | null;
  accountId: string | null;
  accountName: string | null;
  quantity: number;
  status: RegistrationStatus;
  paymentKind: PaymentMethodKind;
  unitPriceMinor: number;
  totalPriceMinor: number;
  paidMinor: number;
  currency: string;
  invoiceSettled: boolean;
  paidAt: string | null;
  holdExpiresAt: string | null;
  createdAt: string;
  attendanceStatus: AttendanceStatus;
  checkedInAt: string | null;
}

export type HoldClassificationKind =
  | "manual_no_expiry"
  | "online_active_hold"
  | "online_expired_hold"
  | "settled"
  | "none";

export interface RegistrationHoldClassification {
  kind: HoldClassificationKind;
  expiresAt: string | null;
  remainingMinutes: number | null;
  autoCancels: boolean;
}

export interface QuantityLockState {
  locked: boolean;
  reason: "paid_or_settled" | "cancelled" | "editable";
}

export interface CampaignExclusionSummary {
  eventId: string;
  ready: boolean;
  accountIdCount: number;
  activeRegistrationCount: number;
  unmatchedRegistrationCount: number;
  accountIds: string[];
}

export interface EventListResult {
  items: EventRecord[];
  total: number;
}

export interface RegistrationListResult {
  eventId: string;
  eventTitle: string;
  items: EventRegistrationItem[];
  total: number;
}

export interface CreateEventInput {
  name: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  location?: string;
  venueAddress?: string;
  ticketPrice?: number;
  visibility?: EventVisibility;
  deliveryMode?: EventDeliveryMode;
}

export interface CheckInInput {
  eventId: string;
  sessionId: string;
  registrationId: string;
  status: "present" | "absent";
  reason?: string;
}
