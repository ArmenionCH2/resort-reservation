export type Role = "customer" | "admin";

export type ReservationStatus =
  | "pending"
  | "confirmed"
  | "checked_in"
  | "completed"
  | "cancelled";

export const RESERVATION_STATUSES: ReservationStatus[] = [
  "pending",
  "confirmed",
  "checked_in",
  "completed",
  "cancelled",
];

/** Statuses that still hold room inventory. */
export const ACTIVE_RESERVATION_STATUSES: ReservationStatus[] = [
  "pending",
  "confirmed",
  "checked_in",
];

/** Allowed status changes per current status. Empty means final. */
export const STATUS_FLOW: Record<ReservationStatus, ReservationStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["checked_in", "cancelled"],
  checked_in: ["completed"],
  completed: [],
  cancelled: [],
};

export const STATUS_META: Record<
  ReservationStatus,
  { label: string; className: string }
> = {
  pending: {
    label: "Pending",
    className: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  confirmed: {
    label: "Confirmed",
    className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  checked_in: {
    label: "Checked in",
    className: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  },
  completed: {
    label: "Completed",
    className: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  },
};

export const currency = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const monthFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
});

/** Format a `YYYY-MM-DD` string without a timezone shift. */
export function formatDate(value: string) {
  const parsed = parseISODate(value);
  return parsed ? dateFormatter.format(parsed) : value;
}

export function formatStay(checkIn: string, checkOut: string) {
  return `${formatDate(checkIn)} - ${formatDate(checkOut)}`;
}

export function formatMonth(monthKey: string) {
  const parsed = parseISODate(`${monthKey}-01`);
  return parsed ? monthFormatter.format(parsed) : monthKey;
}

export function parseISODate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function nightsBetween(checkIn: string, checkOut: string) {
  const start = parseISODate(checkIn);
  const end = parseISODate(checkOut);
  if (!start || !end) return 0;

  const ms =
    Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) -
    Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());

  return Math.max(Math.round(ms / 86_400_000), 0);
}

export function todayISO() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function getStatusMeta(status: string) {
  return (
    STATUS_META[status as ReservationStatus] ?? {
      label: status,
      className: "bg-secondary text-secondary-foreground",
    }
  );
}
