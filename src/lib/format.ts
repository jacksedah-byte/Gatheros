import {
  format,
  formatDistanceToNowStrict,
  isToday,
  isTomorrow,
} from "date-fns";

export const KES = (value: number | null | undefined, compact = false) => {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  if (compact) {
    if (Math.abs(value) >= 1_000_000)
      return `KES ${(value / 1_000_000).toFixed(1)}M`;
    if (Math.abs(value) >= 1_000) return `KES ${(value / 1_000).toFixed(0)}k`;
  }
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(value);
};

export const num = (value: number | null | undefined) =>
  value === null || value === undefined
    ? "—"
    : new Intl.NumberFormat("en-KE").format(value);

export const pct = (value: number | null | undefined) =>
  value === null || value === undefined ? "—" : `${Math.round(value)}%`;

export function date(
  value: number | string | null | undefined,
  pattern = "d MMM yyyy",
) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return format(d, pattern);
}

export function dateTime(value: number | string | null | undefined) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return format(d, "d MMM yyyy · HH:mm");
}

export function dueLabel(value?: number | null) {
  if (!value) return "No date";
  const d = new Date(value);
  if (isToday(d)) return "Today";
  if (isTomorrow(d)) return "Tomorrow";
  return format(d, "d MMM");
}

export function fromNow(value?: number | null) {
  if (!value) return "—";
  return formatDistanceToNowStrict(new Date(value), { addSuffix: true });
}

export function toInputDate(value?: number | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return format(d, "yyyy-MM-dd");
}

export function isOverdue(value?: number | null) {
  return Boolean(value && value < Date.now());
}

export const TONES = [
  "neutral",
  "positive",
  "warning",
  "danger",
  "info",
  "blue",
  "green",
] as const;
export type Tone = (typeof TONES)[number];

const STATUS_TONES: Record<string, Tone> = {
  active: "positive",
  on_track: "positive",
  complete: "positive",
  completed: "positive",
  done: "positive",
  paid: "positive",
  approved: "positive",
  confirmed: "positive",
  delivered: "positive",
  closed: "neutral",
  signed: "positive",
  executed: "positive",
  fulfilled: "positive",
  published: "positive",
  live: "danger",
  planning: "info",
  scheduled: "info",
  in_progress: "info",
  review: "warning",
  submitted: "warning",
  pending: "warning",
  pending_approval: "warning",
  internal_review: "warning",
  in_review: "warning",
  draft: "neutral",
  on_hold: "warning",
  at_risk: "warning",
  delayed: "danger",
  over_budget: "danger",
  blocked: "danger",
  overdue: "danger",
  cancelled: "neutral",
  lost: "danger",
  rejected: "danger",
  failed: "danger",
  critical: "danger",
  high: "danger",
  medium: "warning",
  low: "info",
  prospect: "neutral",
  approach: "neutral",
  negotiation: "warning",
  agreed: "info",
  invited: "warning",
  not_required: "neutral",
  partially_paid: "warning",
  issued: "info",
  expiring: "warning",
  expired: "danger",
  archived: "neutral",
  restricted: "danger",
  confidential: "warning",
  standard: "neutral",
  cash: "info",
  in_kind: "blue",
  open: "warning",
  mitigated: "info",
  upcoming: "info",
  ready: "positive",
  verified: "positive",
  resolved: "positive",
  ignored: "neutral",
  created: "info",
  queued: "warning",
  sending: "info",
  not_configured: "warning",
  attention: "warning",
};

export function toneFor(value?: string | null): Tone {
  if (!value) return "neutral";
  return STATUS_TONES[value] ?? STATUS_TONES[value.toLowerCase()] ?? "neutral";
}

export function titleCase(value?: string | null) {
  if (!value) return "—";
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function slugify(value?: string | null) {
  if (!value) return "";
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function initials(name?: string | null) {
  if (!name) return "—";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const escape = (value: unknown) => {
    const str = value === null || value === undefined ? "" : String(value);
    return `"${str.replace(/"/g, '""')}"`;
  };
  const csv = [
    headers.join(","),
    ...rows.map((row) => headers.map((h) => escape(row[h])).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
