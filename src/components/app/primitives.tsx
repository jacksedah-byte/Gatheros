import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import { Watermark } from "@/components/public/Watermark";
import {
  date,
  dateTime,
  downloadCsv,
  KES,
  num,
  titleCase,
  toneFor,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  MessageSquare,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";

type Row = Record<string, any>;

export function PageHeader({
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div data-tour="page-header" className="animate-page-in flex flex-col gap-5 border-b border-border/80 pb-6 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-[30px] leading-[1.08] font-semibold tracking-[-0.03em] text-foreground md:text-[38px]">
          {title}
        </h1>
        {description && (
          <p className="mt-2.5 max-w-3xl text-[14px] leading-6 text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div data-tour="page-actions" className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}

export function Panel({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
  id,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={cn(
        "panel-shadow animate-page-in overflow-hidden rounded-2xl border border-border/80 bg-card text-card-foreground",
        className,
      )}
    >
      {(title || actions) && (
        <div className="flex flex-col gap-2 border-b border-border/70 bg-gradient-to-r from-secondary/35 via-card to-card px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {title && (
              <h2 className="font-display text-[14px] font-semibold tracking-[-0.01em]">
                {title}
              </h2>
            )}
            {description && (
              <p className="mt-1 text-[12.5px] leading-5 text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          {actions && (
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          )}
        </div>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function MetricTile({
  label,
  value,
  detail,
  tone = "neutral",
  icon,
  className,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  tone?: "neutral" | "positive" | "warning" | "danger" | "accent";
  icon?: ReactNode;
  className?: string;
}) {
  const toneClass = {
    neutral: "text-foreground",
    positive: "text-emerald-700 dark:text-emerald-400",
    warning: "text-amber-700 dark:text-amber-500",
    danger: "text-red-700 dark:text-red-400",
    accent: "text-[#155F8D] dark:text-[#8CCFF2]",
  }[tone];
  const iconClass = {
    neutral: "border-border/80 bg-secondary/70 text-foreground/70",
    positive:
      "border-emerald-600/15 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    warning:
      "border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-400",
    danger: "border-red-500/15 bg-red-500/10 text-red-700 dark:text-red-400",
    accent:
      "border-[#155F8D]/15 bg-[#155F8D]/10 text-[#155F8D] dark:text-[#8CCFF2]",
  }[tone];
  const lineClass = {
    neutral: "from-primary/45 via-primary/15 to-transparent",
    positive: "from-emerald-500/70 via-emerald-500/20 to-transparent",
    warning: "from-amber-500/70 via-amber-500/20 to-transparent",
    danger: "from-red-500/65 via-red-500/15 to-transparent",
    accent: "from-[#155F8D]/70 via-[#5BB9E8]/30 to-transparent",
  }[tone];
  return (
    <div
      className={cn(
        "card-lift group relative overflow-hidden rounded-2xl border border-border/80 bg-card p-5 panel-shadow",
        className,
      )}
    >
      <span
        className={cn(
          "absolute inset-x-0 top-0 h-px bg-gradient-to-r",
          lineClass,
        )}
      />
      <div className="flex items-start justify-between gap-3">
        <p className="label-eyebrow text-[11.5px] text-muted-foreground">
          {label}
        </p>
        {icon && (
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-xl border transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105",
              iconClass,
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <p
        className={cn(
          "font-display mt-3 text-[28px] leading-none font-semibold tabular-nums tracking-[-0.045em]",
          toneClass,
        )}
      >
        {value}
      </p>
      {detail && (
        <p className="mt-2 text-[11.5px] leading-5 text-muted-foreground">
          {detail}
        </p>
      )}
    </div>
  );
}

export function StatusPill({
  value,
  label,
  className,
}: {
  value?: string | null;
  label?: string;
  className?: string;
}) {
  const tone = toneFor(value);
  const styles: Record<string, string> = {
    neutral: "border-foreground/10 bg-foreground/[0.045] text-foreground/70",
    positive:
      "border-emerald-700/20 bg-emerald-700/[0.07] text-emerald-800 dark:text-emerald-400",
    warning:
      "border-amber-700/25 bg-amber-500/10 text-amber-900 dark:text-amber-400",
    danger:
      "border-red-700/20 bg-red-500/[0.07] text-red-800 dark:text-red-400",
    info: "border-sky-700/20 bg-sky-500/[0.07] text-sky-900 dark:text-sky-300",
    blue: "border-[#1F5F8B]/20 bg-[#1F5F8B]/[0.07] text-[#174B6E] dark:text-[#A8CDEA]",
    green:
      "border-[#2F7D5F]/25 bg-[#2F7D5F]/10 text-[#1F5F46] dark:text-[#A8D8C4]",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold whitespace-nowrap",
        styles[tone],
        className,
      )}
    >
      <span
        className={cn("size-1.5 rounded-full", {
          "bg-foreground/40": tone === "neutral",
          "bg-emerald-600": tone === "positive",
          "bg-amber-500": tone === "warning",
          "bg-red-600": tone === "danger",
          "bg-sky-600": tone === "info",
          "bg-[#1F5F8B]": tone === "blue",
          "bg-[#2F7D5F]": tone === "green",
        })}
      />
      {label ?? titleCase(value)}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-border bg-gradient-to-b from-card to-secondary/25 px-6 py-14 text-center">
      <Watermark placement="empty_states" />
      <div className="relative z-10 mb-4 flex size-11 items-center justify-center rounded-2xl border border-border/70 bg-card shadow-sm">
        <span className="size-2 rounded-full bg-primary/50" />
      </div>
      <p className="relative z-10 font-display text-sm font-semibold">{title}</p>
      <p className="relative z-10 mt-1 max-w-md text-xs leading-5 text-muted-foreground">
        {description}
      </p>
      {action && <div className="relative z-10 mt-4">{action}</div>}
    </div>
  );
}

export function Meter({
  value,
  max,
  tone,
  label,
}: {
  value: number;
  max: number;
  tone?: "default" | "warning" | "danger";
  label?: string;
}) {
  const width = max <= 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  return (
    <div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary/80">
        <div
          className={cn("h-full rounded-full transition-[width] duration-700", {
            "bg-gradient-to-r from-[#0F7A5A] to-[#2AA2C7]":
              !tone || tone === "default",
            "bg-gradient-to-r from-amber-500 to-orange-400": tone === "warning",
            "bg-gradient-to-r from-red-600 to-rose-400": tone === "danger",
          })}
          style={{ width: `${width}%` }}
        />
      </div>
      {label && (
        <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
          <span>{label}</span>
          <span className="tabular-nums">{width}%</span>
        </div>
      )}
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <Search className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 rounded-lg bg-card/70 pl-9 text-xs"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          aria-label="Clear search"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export type Column = {
  key: string;
  header: string;
  render?: (row: Row) => ReactNode;
  className?: string;
  align?: "left" | "right" | "center";
  hideOnMobile?: boolean;
};

export function DataTable({
  rows,
  columns,
  searchKeys,
  onRowClick,
  emptyTitle = "No records yet",
  emptyDescription = "Create the first record to begin tracking this area.",
  toolbar,
  savedViewKey,
  csvName,
  pageSize = 15,
  bulkActions,
}: {
  rows: Row[];
  columns: Column[];
  searchKeys?: string[];
  onRowClick?: (row: Row) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  toolbar?: ReactNode;
  savedViewKey?: string;
  csvName?: string;
  pageSize?: number;
  bulkActions?: (rows: Row[]) => ReactNode;
}) {
  const storageKey = savedViewKey ? `gatheros:view:${savedViewKey}` : null;
  const readSavedView = () => {
    if (!storageKey)
      return {} as {
        query?: string;
        sort?: { key: string; dir: "asc" | "desc" };
      };
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? "{}") as {
        query?: string;
        sort?: { key: string; dir: "asc" | "desc" };
      };
    } catch {
      return {};
    }
  };
  const [query, setQuery] = useState(() => readSavedView().query ?? "");
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(
    () => readSavedView().sort ?? null,
  );
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Row[]>([]);

  useEffect(() => {
    if (!storageKey) return;
    localStorage.setItem(storageKey, JSON.stringify({ query, sort }));
  }, [query, sort, storageKey]);

  const filtered = useMemo(() => {
    const keys = searchKeys ?? columns.map((c) => c.key);
    let output = rows;
    if (query.trim()) {
      const q = query.toLowerCase();
      output = output.filter((row) =>
        keys.some((key) =>
          String(row[key] ?? "")
            .toLowerCase()
            .includes(q),
        ),
      );
    }
    if (sort) {
      output = [...output].sort((a, b) => {
        const av = a[sort.key];
        const bv = b[sort.key];
        if (typeof av === "number" && typeof bv === "number") {
          return sort.dir === "asc" ? av - bv : bv - av;
        }
        return sort.dir === "asc"
          ? String(av ?? "").localeCompare(String(bv ?? ""))
          : String(bv ?? "").localeCompare(String(av ?? ""));
      });
    }
    return output;
  }, [rows, query, sort, searchKeys, columns]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = filtered.slice(
    safePage * pageSize,
    safePage * pageSize + pageSize,
  );
  const allSelected =
    pageRows.length > 0 &&
    pageRows.every((row) => selected.some((s) => s._id === row._id));
  const sortIcon = (key: string) => {
    if (sort?.key !== key) return <ArrowUpDown className="size-3 opacity-40" />;
    return sort.dir === "asc" ? (
      <ArrowUp className="size-3" />
    ) : (
      <ArrowDown className="size-3" />
    );
  };

  return (
    <div>
      <div className="flex flex-col gap-2 border-b border-border/70 bg-gradient-to-b from-card to-secondary/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-2">
          <SearchInput
            value={query}
            onChange={(v) => {
              setQuery(v);
              setPage(0);
            }}
            placeholder="Search this view…"
            className="w-full sm:max-w-xs"
          />
          <span className="hidden text-[11px] whitespace-nowrap text-muted-foreground sm:inline">
            {filtered.length} record{filtered.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {toolbar}
          {csvName && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => {
                downloadCsv(csvName, filtered);
                toast.success("CSV exported");
              }}
            >
              <Download className="size-3.5" /> Export
            </Button>
          )}
        </div>
      </div>

      {selected.length > 0 && bulkActions && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#1F5F8B]/30 bg-[#1F5F8B]/8 px-3 py-2 text-xs">
          <span className="font-medium">{selected.length} selected</span>
          {bulkActions(selected)}
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={() => setSelected([])}
          >
            Clear
          </Button>
        </div>
      )}

      {pageRows.length === 0 ? (
        <div className="p-4">
          <EmptyState title={emptyTitle} description={emptyDescription} />
        </div>
      ) : (
        <Table>
          <TableHeader className="bg-secondary/30">
            <TableRow className="hover:bg-transparent">
              {bulkActions && (
                <TableHead className="w-9 pl-4">
                  <Checkbox
                    checked={allSelected}
                    onCheckedChange={(checked) => {
                      setSelected(
                        checked ? [...new Set([...selected, ...pageRows])] : [],
                      );
                    }}
                    aria-label="Select page"
                  />
                </TableHead>
              )}
              {columns.map((col) => (
                <TableHead
                  key={col.key}
                  className={cn(
                    "label-eyebrow h-9 cursor-pointer px-3 text-[11.5px] whitespace-nowrap select-none",
                    col.align === "right" && "text-right",
                    col.align === "center" && "text-center",
                    col.hideOnMobile && "hidden md:table-cell",
                    col.className,
                  )}
                  onClick={() =>
                    setSort((prev) =>
                      prev?.key === col.key
                        ? prev.dir === "asc"
                          ? { key: col.key, dir: "desc" }
                          : null
                        : { key: col.key, dir: "asc" },
                    )
                  }
                >
                  <span className="inline-flex items-center gap-1">
                    {col.header}
                    {sortIcon(col.key)}
                  </span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.map((row) => {
              const checked = selected.some((s) => s._id === row._id);
              return (
                <TableRow
                  key={row._id}
                  className={cn(
                    "group h-12 transition-colors hover:bg-primary/[0.035]",
                    onRowClick && "cursor-pointer",
                  )}
                  onClick={() => onRowClick?.(row)}
                >
                  {bulkActions && (
                    <TableCell
                      className="w-8 pl-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(value) => {
                          setSelected((prev) =>
                            value
                              ? [...prev, row]
                              : prev.filter((s) => s._id !== row._id),
                          );
                        }}
                        aria-label={`Select ${row.name ?? row.title ?? "record"}`}
                      />
                    </TableCell>
                  )}
                  {columns.map((col) => (
                    <TableCell
                      key={col.key}
                      className={cn(
                        "max-w-[280px] truncate px-3 text-[13px]",
                        col.align === "right" && "text-right tabular-nums",
                        col.align === "center" && "text-center",
                        col.hideOnMobile && "hidden md:table-cell",
                        col.className,
                      )}
                    >
                      {col.render ? col.render(row) : (row[col.key] ?? "—")}
                    </TableCell>
                  ))}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      {filtered.length > pageSize && (
        <div className="flex items-center justify-between border-t border-border/70 bg-secondary/10 px-4 py-2.5 text-[11px] text-muted-foreground">
          <span>
            Showing {safePage * pageSize + 1}–
            {Math.min((safePage + 1) * pageSize, filtered.length)} of{" "}
            {filtered.length}
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={safePage === 0}
              onClick={() => setPage(safePage - 1)}
            >
              <ChevronLeft className="size-3.5" />
            </Button>
            <span className="px-1 tabular-nums">
              {safePage + 1} / {pageCount}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={safePage >= pageCount - 1}
              onClick={() => setPage(safePage + 1)}
            >
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export type FormField = {
  key: string;
  label: string;
  type?:
    | "text"
    | "email"
    | "number"
    | "date"
    | "datetime-local"
    | "textarea"
    | "select"
    | "checkbox"
    | "tags";
  options?: { value: string; label: string }[];
  required?: boolean;
  placeholder?: string;
  help?: string;
  full?: boolean;
  step?: string;
  defaultValue?: string | number | boolean;
};

function toInputValues(fields: FormField[], values: Row) {
  const out: Row = {};
  for (const field of fields) {
    const raw = values[field.key] ?? field.defaultValue;
    if (field.type === "date") {
      out[field.key] = raw
        ? new Date(Number(raw)).toISOString().slice(0, 10)
        : "";
    } else if (field.type === "datetime-local") {
      if (!raw) {
        out[field.key] = "";
      } else {
        const d = new Date(Number(raw));
        const pad = (n: number) => String(n).padStart(2, "0");
        out[field.key] =
          `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      }
    } else if (field.type === "tags") {
      out[field.key] = Array.isArray(raw) ? raw.join(", ") : (raw ?? "");
    } else if (field.type === "checkbox") {
      out[field.key] = Boolean(raw);
    } else {
      out[field.key] = raw ?? "";
    }
  }
  return out;
}

function toSubmitValues(fields: FormField[], values: Row) {
  const out: Row = {};
  for (const field of fields) {
    const raw = values[field.key];
    if (raw === "" || raw === undefined) continue;
    if (field.type === "date")
      out[field.key] = new Date(`${raw}T12:00:00`).getTime();
    else if (field.type === "datetime-local")
      out[field.key] = new Date(String(raw)).getTime();
    else if (field.type === "number") out[field.key] = Number(raw);
    else if (field.type === "checkbox") out[field.key] = Boolean(raw);
    else if (field.type === "tags")
      out[field.key] = String(raw)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    else out[field.key] = raw;
  }
  return out;
}

export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  fields,
  initialValues = {},
  onSubmit,
  submitLabel = "Save record",
  children,
  wide,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  fields: FormField[];
  initialValues?: Row;
  onSubmit: (values: Row) => Promise<void>;
  submitLabel?: string;
  children?: ReactNode;
  wide?: boolean;
}) {
  const [values, setValues] = useState<Row>(() =>
    toInputValues(fields, initialValues),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValues(toInputValues(fields, initialValues));
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, JSON.stringify(initialValues)]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const missing = fields.filter((f) => {
      if (!f.required) return false;
      const value = values[f.key];
      return value === undefined || value === null || value === "";
    });
    if (missing.length) {
      setError(
        `Complete required fields: ${missing.map((f) => f.label).join(", ")}.`,
      );
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(toSubmitValues(fields, values));
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save this record.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "max-h-[90vh] overflow-y-auto",
          wide ? "sm:max-w-3xl" : "sm:max-w-xl",
        )}
      >
        <DialogHeader>
          <DialogTitle className="font-display text-lg">{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((field) => (
              <div
                key={field.key}
                className={cn(
                  "space-y-1.5",
                  (field.full || field.type === "textarea") && "sm:col-span-2",
                )}
              >
                <Label htmlFor={`${title}-${field.key}`} className="text-xs">
                  {field.label}
                  {field.required && (
                    <span className="ml-0.5 text-destructive">*</span>
                  )}
                </Label>
                {field.type === "textarea" ? (
                  <Textarea
                    id={`${title}-${field.key}`}
                    value={values[field.key] ?? ""}
                    onChange={(e) =>
                      setValues((v) => ({ ...v, [field.key]: e.target.value }))
                    }
                    placeholder={field.placeholder}
                    rows={4}
                    className="text-sm"
                  />
                ) : field.type === "select" ? (
                  <select
                    id={`${title}-${field.key}`}
                    value={values[field.key] ?? ""}
                    onChange={(e) =>
                      setValues((v) => ({ ...v, [field.key]: e.target.value }))
                    }
                    className="h-10 w-full rounded-lg border border-input bg-card/70 px-3 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                  >
                    <option value="">Select…</option>
                    {field.options?.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : field.type === "checkbox" ? (
                  <label className="flex h-10 items-center gap-2 rounded-lg border border-input bg-card/70 px-3 text-sm">
                    <Checkbox
                      checked={Boolean(values[field.key])}
                      onCheckedChange={(checked) =>
                        setValues((v) => ({
                          ...v,
                          [field.key]: Boolean(checked),
                        }))
                      }
                    />
                    <span className="text-xs text-muted-foreground">
                      {field.placeholder ?? "Enabled"}
                    </span>
                  </label>
                ) : (
                  <Input
                    id={`${title}-${field.key}`}
                    type={field.type ?? "text"}
                    step={field.step}
                    value={values[field.key] ?? ""}
                    onChange={(e) =>
                      setValues((v) => ({ ...v, [field.key]: e.target.value }))
                    }
                    placeholder={field.placeholder}
                    className="h-10 text-sm"
                  />
                )}
                {field.help && (
                  <p className="text-[11px] leading-4 text-muted-foreground">
                    {field.help}
                  </p>
                )}
              </div>
            ))}
          </div>
          {children}
          {error && (
            <p className="rounded border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DocumentLink({ documentId }: { documentId: string }) {
  const url = useQuery(api.admin.documentUrl, {
    documentId: documentId as never,
  });
  if (!url) {
    return (
      <span className="text-[11px] text-muted-foreground">
        No file attached
      </span>
    );
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11.5px] font-medium hover:bg-accent"
    >
      <Download className="size-3" /> Open
    </a>
  );
}

export function ActivityFeed({
  recordType,
  recordId,
  compact,
}: {
  recordType: string;
  recordId: string;
  compact?: boolean;
}) {
  const data = useQuery(
    api.records.activity,
    recordType && recordId ? { recordType, recordId } : "skip",
  );
  const addComment = useMutation(api.records.addComment);
  const permissions = useQuery(api.records.entityAccess, {
    entity: recordType,
  });
  const canComment = Boolean(permissions?.write);
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);

  return (
    <div className="space-y-4">
      {canComment && (
        <form
          className="flex items-start gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!body.trim()) return;
            setSaving(true);
            try {
              await addComment({ recordType, recordId, body: body.trim() });
              setBody("");
              toast.success("Comment added");
            } catch (err) {
              toast.error(
                err instanceof Error ? err.message : "Could not add comment",
              );
            } finally {
              setSaving(false);
            }
          }}
        >
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Add a note for the record history…"
            rows={2}
            className="text-xs"
          />
          <Button
            type="submit"
            size="sm"
            disabled={saving || !body.trim()}
            className="gap-1.5"
          >
            <MessageSquare className="size-3.5" /> Add
          </Button>
        </form>
      )}
      {!data ? (
        <p className="text-xs text-muted-foreground">Loading activity…</p>
      ) : (
        <ol className="space-y-3">
          {[...data.comments].map((comment) => (
            <li
              key={comment._id}
              className="border-l-2 border-[#1F5F8B]/40 pl-3"
            >
              <p className="text-xs font-medium">
                {comment.authorName ?? "Team member"} · comment
              </p>
              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                {comment.body}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {dateTime(comment.createdAt)}
              </p>
            </li>
          ))}
          {data.activities.map((activity) => (
            <li key={activity._id} className="border-l-2 border-border pl-3">
              <p className="text-xs leading-5">
                <span className="font-medium">
                  {activity.actorName ?? "System"}
                </span>{" "}
                <span className="text-muted-foreground">
                  {activity.summary}
                </span>
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                {dateTime(activity.createdAt)} ·{" "}
                {activity.type.replace(/_/g, " ")}
              </p>
            </li>
          ))}
          {data.activities.length === 0 && data.comments.length === 0 && (
            <li className="text-xs text-muted-foreground">
              No recorded activity yet.
            </li>
          )}
        </ol>
      )}
      {!compact && (
        <p className="text-[11.5px] leading-5 text-muted-foreground">
          Activity entries are append-only. Audit logs record who changed what
          and are not editable by ordinary users.
        </p>
      )}
    </div>
  );
}

export function RecordHistory({
  entity,
  recordId,
}: {
  entity: string;
  recordId: string;
}) {
  const versions = useQuery(
    api.records.versionHistory,
    entity && recordId ? { entity, id: recordId } : "skip",
  );
  return (
    <div>
      <h3 className="font-display mb-3 text-xs font-semibold tracking-wide uppercase">
        Version history
      </h3>
      {!versions ? (
        <p className="text-xs text-muted-foreground">Loading versions…</p>
      ) : (
        <ol className="space-y-2">
          {versions.slice(0, 8).map((version) => (
            <li
              key={version._id}
              className="rounded-lg border border-border/70 bg-secondary/15 px-3 py-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                <span className="font-medium">
                  Version {version.version} · {titleCase(version.changeType)}
                </span>
                <span className="text-muted-foreground">
                  {dateTime(version.createdAt)}
                </span>
              </div>
              <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                {version.changedByName ?? "System"} · snapshot retained
              </p>
            </li>
          ))}
          {versions.length === 0 && (
            <li className="text-xs text-muted-foreground">
              No versions captured yet.
            </li>
          )}
        </ol>
      )}
    </div>
  );
}

export function DetailSheet({
  open,
  onOpenChange,
  title,
  subtitle,
  entity,
  record,
  fields,
  actions,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  entity: string;
  record: Row | null;
  fields: FormField[];
  actions?: ReactNode;
  children?: ReactNode;
}) {
  if (!record) return null;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto border-l-border/80 bg-card sm:max-w-2xl">
        <SheetHeader className="border-b border-border/70 bg-gradient-to-r from-secondary/35 to-card px-5 py-5">
          <SheetTitle className="font-display text-xl tracking-[-0.02em]">
            {title}
          </SheetTitle>
          <SheetDescription>{subtitle}</SheetDescription>
          {actions && (
            <div className="mt-2 flex flex-wrap gap-2">{actions}</div>
          )}
        </SheetHeader>
        <div className="space-y-6 px-5 pb-8">
          <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {fields.map((field) => {
              const raw = record[field.key];
              const display =
                field.type === "date" ||
                field.key.toLowerCase().endsWith("date")
                  ? date(raw)
                  : field.key === "occurredAt"
                    ? dateTime(raw)
                    : field.type === "checkbox"
                      ? raw
                        ? "Yes"
                        : "No"
                      : field.type === "tags"
                        ? Array.isArray(raw)
                          ? raw.join(", ")
                          : raw
                        : typeof raw === "boolean"
                          ? raw
                            ? "Yes"
                            : "No"
                          : raw === undefined || raw === null || raw === ""
                            ? "—"
                            : raw;
              const isMoney =
                /amount|total|budget|value|cost|price|fee|paid|subtotal/.test(
                  field.key,
                );
              return (
                <div
                  key={field.key}
                  className={cn(field.full && "sm:col-span-2")}
                >
                  <p className="label-eyebrow text-[11.5px] text-muted-foreground">
                    {field.label}
                  </p>
                  <p
                    className={cn(
                      "mt-0.5 text-sm",
                      isMoney && typeof raw === "number" && "tabular-nums",
                    )}
                  >
                    {isMoney && typeof raw === "number" ? KES(raw) : display}
                  </p>
                </div>
              );
            })}
          </div>
          {children && (
            <div className="border-t border-border pt-4">{children}</div>
          )}
          <div className="border-t border-border pt-4">
            <RecordHistory entity={entity} recordId={record._id} />
          </div>
          <div className="border-t border-border pt-4">
            <h3 className="font-display mb-3 text-xs font-semibold tracking-wide uppercase">
              Activity & discussion
            </h3>
            <ActivityFeed recordType={entity} recordId={record._id} />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export type EntityManagerProps = {
  entity: string;
  singular: string;
  plural?: string;
  rows: Row[] | undefined;
  columns: Column[];
  fields: FormField[];
  detailFields?: FormField[];
  createValues?: Row;
  searchKeys?: string[];
  filters?: {
    field: string;
    label: string;
    options: { value: string; label: string }[];
  }[];
  savedViewKey?: string;
  csvName?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  headerActions?: ReactNode;
  hideCreate?: boolean;
  /** Shows the records without create, edit, archive or delete (for records another system owns). */
  readOnly?: boolean;
  allowArchive?: boolean;
  onRowClick?: (row: Row) => void;
  extraToolbar?: ReactNode;
  initialValues?: Row;
  initialCreateOpen?: boolean;
  wideForm?: boolean;
  detailExtra?: (row: Row) => ReactNode;
};

export function EntityManager({
  entity,
  singular,
  plural,
  rows,
  columns,
  fields,
  detailFields,
  createValues = {},
  searchKeys,
  filters = [],
  savedViewKey,
  csvName,
  emptyTitle,
  emptyDescription,
  headerActions,
  hideCreate,
  readOnly,
  allowArchive = true,
  onRowClick,
  extraToolbar,
  initialValues,
  initialCreateOpen,
  wideForm,
  detailExtra,
}: EntityManagerProps) {
  const create = useMutation(api.records.create);
  const update = useMutation(api.records.update);
  const archive = useMutation(api.records.archive);
  const softDelete = useMutation(api.records.softDelete);
  const permissions = useQuery(api.records.entityAccess, { entity });
  const canWrite = !readOnly && Boolean(permissions?.write);
  const [createOpen, setCreateOpen] = useState(Boolean(initialCreateOpen));
  const [selected, setSelected] = useState<Row | null>(null);
  const [editing, setEditing] = useState<Row | null>(null);
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [confirmTrash, setConfirmTrash] = useState(false);
  const [trashReason, setTrashReason] = useState("");

  const filteredRows = useMemo(() => {
    if (!rows) return [];
    return rows.filter((row) =>
      Object.entries(filterValues).every(
        ([key, value]) => !value || String(row[key] ?? "") === value,
      ),
    );
  }, [rows, filterValues]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs text-muted-foreground">
            {rows === undefined
              ? "Loading…"
              : `${filteredRows.length} ${(plural ?? singular).toLowerCase()}`}
            {permissions && !permissions.write && (
              <span className="ml-2 text-[11px] text-muted-foreground">
                · Read only
              </span>
            )}
          </p>
          {filters.map((filter) => (
            <select
              key={filter.field}
              value={filterValues[filter.field] ?? ""}
              onChange={(e) =>
                setFilterValues((v) => ({
                  ...v,
                  [filter.field]: e.target.value,
                }))
              }
              className="h-9 rounded-lg border border-input bg-card/70 px-2.5 text-xs"
              aria-label={filter.label}
            >
              <option value="">{filter.label}: all</option>
              {filter.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {headerActions}
          {!hideCreate && canWrite && (
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-3.5" /> New {singular.toLowerCase()}
            </Button>
          )}
        </div>
      </div>

      <div className="mt-3 overflow-hidden rounded-2xl border border-border/80 bg-card panel-shadow">
        <DataTable
          rows={filteredRows}
          columns={columns}
          searchKeys={searchKeys}
          onRowClick={(row) => {
            if (onRowClick) onRowClick(row);
            setSelected(row);
          }}
          emptyTitle={emptyTitle ?? `No ${singular.toLowerCase()} records`}
          emptyDescription={
            emptyDescription ??
            `Use “New ${singular.toLowerCase()}” to create a record. Every change is attributed in the audit log.`
          }
          savedViewKey={savedViewKey ?? entity}
          csvName={csvName ?? entity}
          toolbar={extraToolbar}
        />
      </div>

      {!hideCreate && canWrite && (
        <FormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          title={`New ${singular.toLowerCase()}`}
          description={`Create a ${singular.toLowerCase()} record. Required fields are validated on the server.`}
          fields={fields}
          initialValues={{ ...createValues, ...initialValues }}
          wide={wideForm}
          submitLabel={`Create ${singular.toLowerCase()}`}
          onSubmit={async (values) => {
            await create({ entity, values });
            toast.success(`${singular} created`);
          }}
        />
      )}

      {editing && canWrite && (
        <FormDialog
          open={Boolean(editing)}
          onOpenChange={(open) => !open && setEditing(null)}
          title={`Edit ${singular.toLowerCase()}`}
          description="Changes are recorded in the record activity and audit trail."
          fields={fields}
          initialValues={editing}
          wide={wideForm}
          submitLabel="Save changes"
          onSubmit={async (values) => {
            await update({ entity, id: editing._id, values });
            setSelected((prev) => (prev ? { ...prev, ...values } : prev));
            toast.success("Changes saved");
          }}
        />
      )}

      <DetailSheet
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
        title={
          selected
            ? String(
                selected.name ??
                  selected.title ??
                  selected.ref ??
                  selected.number ??
                  singular,
              )
            : singular
        }
        subtitle={[selected?.ref, selected?.code, selected?.status]
          .filter(Boolean)
          .join(" · ")}
        entity={entity}
        record={selected}
        fields={detailFields ?? fields}
        children={selected && detailExtra ? detailExtra(selected) : undefined}
        actions={
          selected &&
          canWrite && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditing(selected)}
              >
                Edit record
              </Button>
              {allowArchive && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => setConfirmArchive(true)}
                >
                  Archive
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="text-[11px] text-muted-foreground hover:text-destructive"
                onClick={() => setConfirmTrash(true)}
              >
                Move to recycle bin
              </Button>
            </>
          )
        }
      />

      <Dialog
        open={confirmArchive && canWrite}
        onOpenChange={setConfirmArchive}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Archive this record?</DialogTitle>
            <DialogDescription>
              Financial, legal and governance records are never hard-deleted.
              Archiving retains the record and records the action in the audit
              log.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmArchive(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (!selected) return;
                try {
                  await archive({
                    entity,
                    id: selected._id,
                    reason: "Archived from record view",
                  });
                  toast.success("Record archived");
                  setConfirmArchive(false);
                  setSelected(null);
                } catch (err) {
                  toast.error(
                    err instanceof Error ? err.message : "Could not archive",
                  );
                }
              }}
            >
              Archive record
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmTrash && canWrite} onOpenChange={setConfirmTrash}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Move this record to the recycle bin?</DialogTitle>
            <DialogDescription>
              The full record snapshot is retained. An administrator can restore
              it from Control Centre → Data controls.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label className="text-xs">Reason (optional)</Label>
            <Textarea
              value={trashReason}
              onChange={(event) => setTrashReason(event.target.value)}
              rows={2}
              className="text-xs"
              placeholder="Duplicate, entered in error…"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmTrash(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (!selected) return;
                try {
                  await softDelete({
                    entity,
                    id: selected._id,
                    reason: trashReason || undefined,
                  });
                  toast.success("Record moved to recycle bin");
                  setConfirmTrash(false);
                  setTrashReason("");
                  setSelected(null);
                } catch (err) {
                  toast.error(
                    err instanceof Error
                      ? err.message
                      : "Could not move record to recycle bin",
                  );
                }
              }}
            >
              Move to recycle bin
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function KeyValue({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div>
      <p className="label-eyebrow text-[11.5px] text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 text-sm">{value}</p>
    </div>
  );
}

export function SummaryStrip({
  items,
}: {
  items: {
    label: string;
    value: ReactNode;
    tone?: "default" | "warning" | "danger" | "positive";
  }[];
}) {
  return (
    <div className="panel-shadow animate-page-in grid grid-cols-2 divide-x divide-border/70 overflow-hidden rounded-2xl border border-border/80 bg-card sm:grid-cols-3 lg:grid-cols-5">
      {items.map((item, i) => (
        <div key={`${item.label}-${i}`} className="px-5 py-4">
          <p className="label-eyebrow text-[11.5px] text-muted-foreground">
            {item.label}
          </p>
          <p
            className={cn(
              "font-display mt-1 text-lg font-semibold tabular-nums",
              item.tone === "danger" && "text-red-700 dark:text-red-400",
              item.tone === "warning" && "text-amber-700 dark:text-amber-400",
              item.tone === "positive" &&
                "text-emerald-700 dark:text-emerald-400",
            )}
          >
            {item.value}
          </p>
        </div>
      ))}
    </div>
  );
}

export function MoneyCell({
  value,
  compact,
}: {
  value?: number | null;
  compact?: boolean;
}) {
  return <span>{KES(value, compact)}</span>;
}

export function CountCell({ value }: { value?: number | null }) {
  return <span>{num(value)}</span>;
}
