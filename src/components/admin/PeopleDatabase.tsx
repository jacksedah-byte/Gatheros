import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SearchInput } from "@/components/app/primitives";
import { date, dateTime, initials, titleCase } from "@/lib/format";
import { ROLES } from "@/lib/options";
import { cn } from "@/lib/utils";
import {
  CalendarDays,
  Camera,
  ClipboardCheck,
  Building2,
  Mail,
  MailPlus,
  Phone,
  SearchX,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";

export type Person = {
  _id: string;
  name: string;
  preferredName: string | null;
  email: string | null;
  imageUrl: string | null;
  role: string;
  title: string | null;
  phone: string | null;
  departmentName: string | null;
  departmentRole: string | null;
  departmentTitle: string | null;
  accessScope: string | null;
  disabled: string | null;
  lastSeenAt: number | null;
  startDate: number | null;
  leaveDate: number | null;
  managerName: string | null;
  isAnonymous: boolean;
};

const ROLE_STYLE: Record<string, string> = {
  super_admin:
    "border-[#155F8D]/25 bg-[#155F8D]/10 text-[#12496B] dark:text-[#A8CDEA]",
  executive:
    "border-violet-600/20 bg-violet-500/10 text-violet-800 dark:text-violet-300",
  ops_manager:
    "border-emerald-600/20 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
  finance_manager:
    "border-teal-600/20 bg-teal-500/10 text-teal-800 dark:text-teal-300",
  pending:
    "border-amber-600/25 bg-amber-500/10 text-amber-900 dark:text-amber-300",
};

function roleStyle(role: string) {
  return (
    ROLE_STYLE[role] ??
    "border-border bg-secondary/60 text-foreground/75"
  );
}

function roleLabel(role: string) {
  return ROLES.find((r) => r.value === role)?.label ?? titleCase(role);
}

/** A soft, distinct colour for each person's initials placeholder. */
function avatarGradient(name: string) {
  const palettes = [
    "from-[#155F8D] to-[#2AA2C7]",
    "from-[#0F7A5A] to-[#3FB489]",
    "from-[#8A5A2B] to-[#C59452]",
    "from-[#5B3E7A] to-[#9B7BC4]",
    "from-[#8A3B3B] to-[#C97B6B]",
    "from-[#1F5F8B] to-[#5BB9E8]",
  ];
  let sum = 0;
  for (let i = 0; i < name.length; i += 1) sum += name.charCodeAt(i);
  return palettes[sum % palettes.length];
}

function Avatar({
  person,
  size = "md",
}: {
  person: Person;
  size?: "md" | "lg";
}) {
  const box = size === "lg" ? "size-20 text-xl" : "size-12 text-sm";
  if (person.imageUrl) {
    return (
      <img
        src={person.imageUrl}
        alt={`${person.name} profile photo`}
        className={cn(
          box,
          "shrink-0 rounded-2xl object-cover ring-1 ring-black/5",
        )}
        loading="lazy"
      />
    );
  }
  return (
    <span
      className={cn(
        box,
        "flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br font-semibold text-white shadow-sm",
        avatarGradient(person.name),
      )}
      aria-hidden="true"
    >
      {initials(person.name)}
    </span>
  );
}

function Stat({
  label,
  value,
  icon,
  tone = "neutral",
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  tone?: "neutral" | "accent" | "warning" | "positive";
}) {
  const toneClass = {
    neutral: "text-foreground",
    accent: "text-[#155F8D] dark:text-[#8CCFF2]",
    warning: "text-amber-700 dark:text-amber-400",
    positive: "text-emerald-700 dark:text-emerald-400",
  }[tone];
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/80 bg-card px-4 py-3 panel-shadow">
      <span className="flex size-9 items-center justify-center rounded-xl border border-border/70 bg-secondary/60 text-foreground/60">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="font-display text-lg leading-none font-semibold tabular-nums">
          <span className={toneClass}>{value}</span>
        </p>
        <p className="mt-1 truncate text-[11px] text-muted-foreground">
          {label}
        </p>
      </div>
    </div>
  );
}

export function PeopleDatabase({
  people,
  onInvite,
  onRoleChange,
  onEditPlacement,
  onOpenChecklist,
}: {
  people: Person[] | undefined;
  onInvite: () => void;
  onRoleChange: (person: Person, role: string) => Promise<void>;
  onEditPlacement: (person: Person) => void;
  onOpenChecklist: (person: Person) => void;
}) {
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [department, setDepartment] = useState("");
  const [onlyMissingPhoto, setOnlyMissingPhoto] = useState(false);
  const [sort, setSort] = useState<"name" | "recent" | "role">("name");
  const [selected, setSelected] = useState<Person | null>(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => people ?? [], [people]);

  const departments = useMemo(() => {
    const names = rows
      .map((person) => person.departmentName)
      .filter((name): name is string => Boolean(name));
    return [...new Set(names)].sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    let output = rows.filter((person) => {
      if (role && person.role !== role) return false;
      if (department && person.departmentName !== department) return false;
      if (onlyMissingPhoto && person.imageUrl) return false;
      if (!needle) return true;
      return [person.name, person.preferredName, person.email, person.title, person.departmentName]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle));
    });
    output = [...output].sort((a, b) => {
      if (sort === "recent") {
        return (b.lastSeenAt ?? 0) - (a.lastSeenAt ?? 0);
      }
      if (sort === "role") {
        return roleLabel(a.role).localeCompare(roleLabel(b.role)) ||
          a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
    return output;
  }, [rows, query, role, department, onlyMissingPhoto, sort]);

  const administrators = rows.filter((person) => person.role === "super_admin").length;
  const awaiting = rows.filter((person) => person.role === "pending").length;
  const withPhoto = rows.filter((person) => person.imageUrl).length;

  const changeRole = async (person: Person, nextRole: string) => {
    setBusy(true);
    try {
      await onRoleChange(person, nextRole);
      setSelected((current) =>
        current && current._id === person._id
          ? { ...current, role: nextRole }
          : current,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="People in the workspace"
          value={String(rows.length)}
          icon={<Users className="size-4" />}
        />
        <Stat
          label="Super administrators"
          value={String(administrators)}
          icon={<ShieldCheck className="size-4" />}
          tone="accent"
        />
        <Stat
          label="Awaiting access"
          value={String(awaiting)}
          icon={<UserRound className="size-4" />}
          tone={awaiting ? "warning" : "positive"}
        />
        <Stat
          label={`Photos added · ${rows.length - withPhoto} still blank`}
          value={`${withPhoto}/${rows.length}`}
          icon={<Camera className="size-4" />}
          tone="positive"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-border/80 bg-card panel-shadow">
        <div className="flex flex-col gap-3 border-b border-border/70 bg-gradient-to-r from-secondary/35 via-card to-card px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-[14px] font-semibold tracking-[-0.01em]">
              People database
            </h2>
            <p className="mt-1 text-[12px] leading-5 text-muted-foreground">
              Every account with its photo, role and department. Only super
              administrators see this view.
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 text-[11.5px]"
            onClick={onInvite}
          >
            <MailPlus className="size-3.5" /> Invite someone
          </Button>
        </div>

        <div className="flex flex-col gap-2 border-b border-border/70 px-4 py-3 lg:flex-row lg:items-center">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search by name, email, role or department…"
            className="w-full lg:max-w-sm"
          />
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={role}
              onChange={(event) => setRole(event.target.value)}
              className="h-9 rounded-lg border border-input bg-card/70 px-2.5 text-[11.5px]"
              aria-label="Filter by role"
            >
              <option value="">All roles</option>
              {ROLES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <select
              value={department}
              onChange={(event) => setDepartment(event.target.value)}
              className="h-9 rounded-lg border border-input bg-card/70 px-2.5 text-[11.5px]"
              aria-label="Filter by department"
            >
              <option value="">All departments</option>
              {departments.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(event) =>
                setSort(event.target.value as "name" | "recent" | "role")
              }
              className="h-9 rounded-lg border border-input bg-card/70 px-2.5 text-[11.5px]"
              aria-label="Sort people"
            >
              <option value="name">Sort: name</option>
              <option value="recent">Sort: recently active</option>
              <option value="role">Sort: role</option>
            </select>
            <button
              type="button"
              onClick={() => setOnlyMissingPhoto((value) => !value)}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] font-medium transition-colors",
                onlyMissingPhoto
                  ? "border-amber-600/30 bg-amber-500/10 text-amber-900 dark:text-amber-300"
                  : "border-input bg-card/70 text-muted-foreground hover:bg-secondary/60",
              )}
              aria-pressed={onlyMissingPhoto}
            >
              <Camera className="size-3.5" /> No photo
            </button>
          </div>
          <span className="text-[11px] text-muted-foreground lg:ml-auto lg:pl-3">
            {filtered.length} of {rows.length}
          </span>
        </div>

        {people === undefined ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((key) => (
              <div
                key={key}
                className="h-44 animate-pulse rounded-2xl border border-border/70 bg-secondary/30"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <span className="mb-3 flex size-11 items-center justify-center rounded-2xl border border-border/70 bg-card">
              <SearchX className="size-4 text-muted-foreground" />
            </span>
            <p className="font-display text-sm font-semibold">No people match</p>
            <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
              Change the search or the filters. Accounts appear here after the
              first sign-in.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((person) => (
              <button
                key={person._id}
                type="button"
                onClick={() => setSelected(person)}
                className="group relative overflow-hidden rounded-2xl border border-border/80 bg-card text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-border hover:shadow-lg hover:shadow-black/[0.06] focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
              >
                <span
                  className={cn(
                    "block h-16 bg-gradient-to-br",
                    avatarGradient(person.name),
                    "opacity-[0.13]",
                  )}
                />
                <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-[#155F8D]/50 via-[#5BB9E8]/25 to-transparent" />
                <div className="relative -mt-9 px-4 pb-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-2xl bg-card p-1 ring-1 ring-border/70">
                      <Avatar person={person} />
                    </span>
                    {person.role === "super_admin" && (
                      <span
                        className="mt-10 flex size-6 items-center justify-center rounded-full border border-[#155F8D]/20 bg-[#155F8D]/10 text-[#155F8D] dark:text-[#A8CDEA]"
                        title="Super administrator"
                      >
                        <ShieldCheck className="size-3.5" />
                      </span>
                    )}
                  </div>
                  <p className="mt-2 truncate font-display text-[14px] font-semibold tracking-[-0.01em]">
                    {person.preferredName || person.name}
                  </p>
                  <p className="truncate text-[11.5px] text-muted-foreground">
                    {person.title || person.departmentTitle || "No title recorded"}
                  </p>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold",
                        roleStyle(person.role),
                      )}
                    >
                      {roleLabel(person.role)}
                    </span>
                    {person.departmentName && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/50 px-2 py-0.5 text-[10.5px] text-muted-foreground">
                        <Building2 className="size-2.5" />
                        {person.departmentName}
                      </span>
                    )}
                    {person.disabled && (
                      <span className="inline-flex items-center rounded-full border border-red-600/20 bg-red-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-red-800 dark:text-red-300">
                        Closed
                      </span>
                    )}
                  </div>

                  <p className="mt-2.5 flex items-center gap-1.5 truncate text-[11.5px] text-muted-foreground">
                    <Mail className="size-3 shrink-0" />
                    {person.email ?? "No email"}
                  </p>
                  <p className="mt-1 text-[10.5px] text-muted-foreground">
                    {person.lastSeenAt
                      ? `Last seen ${dateTime(person.lastSeenAt)}`
                      : "Not signed in yet"}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-lg">
                  {selected.preferredName || selected.name}
                </DialogTitle>
                <DialogDescription>
                  Account details, role and photo. Changes are recorded in the
                  audit trail.
                </DialogDescription>
              </DialogHeader>

              <div className="flex items-center gap-4 rounded-2xl border border-border/80 bg-gradient-to-r from-secondary/40 to-card p-4">
                <Avatar person={selected} size="lg" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{selected.name}</p>
                  <p className="truncate text-[11.5px] text-muted-foreground">
                    {selected.title || selected.departmentTitle || "No title recorded"}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {selected.departmentName ?? "No department"}
                  </p>
                  {!selected.imageUrl && (
                    <p className="mt-1.5 text-[10.5px] text-amber-700 dark:text-amber-400">
                      No photo yet. The person adds it from their own profile.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="label-eyebrow text-[11.5px] text-muted-foreground">
                    Role
                  </p>
                  <select
                    value={selected.role}
                    disabled={busy}
                    onChange={(event) => changeRole(selected, event.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-input bg-card/70 px-2.5 text-xs"
                    aria-label={`Role for ${selected.name}`}
                  >
                    {ROLES.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <p className="label-eyebrow text-[11.5px] text-muted-foreground">
                    Access scope
                  </p>
                  <p className="mt-1 text-xs">
                    {selected.accessScope
                      ? titleCase(selected.accessScope)
                      : selected.role === "super_admin"
                        ? "All records"
                        : "Not set"}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="label-eyebrow text-[11.5px] text-muted-foreground">
                    Email
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs break-all">
                    <Mail className="size-3 shrink-0 text-muted-foreground" />
                    {selected.email ?? "No email"}
                  </p>
                </div>
                <div>
                  <p className="label-eyebrow text-[11.5px] text-muted-foreground">
                    Phone
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs">
                    <Phone className="size-3 shrink-0 text-muted-foreground" />
                    {selected.phone ?? "Not recorded"}
                  </p>
                </div>
                <div>
                  <p className="label-eyebrow text-[11.5px] text-muted-foreground">
                    Department role
                  </p>
                  <p className="mt-1 text-xs">
                    {selected.departmentRole
                      ? titleCase(selected.departmentRole)
                      : "Not recorded"}
                  </p>
                </div>
                <div>
                  <p className="label-eyebrow text-[11.5px] text-muted-foreground">
                    Line manager
                  </p>
                  <p className="mt-1 text-xs">
                    {selected.managerName ?? "Not recorded"}
                  </p>
                </div>
                <div>
                  <p className="label-eyebrow text-[11.5px] text-muted-foreground">
                    Last seen
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs">
                    <CalendarDays className="size-3 shrink-0 text-muted-foreground" />
                    {selected.lastSeenAt
                      ? dateTime(selected.lastSeenAt)
                      : "Not signed in yet"}
                  </p>
                </div>
                <div>
                  <p className="label-eyebrow text-[11.5px] text-muted-foreground">
                    Started
                  </p>
                  <p className="mt-1 text-xs">
                    {selected.startDate ? date(selected.startDate) : "Not recorded"}
                  </p>
                </div>
                <div>
                  <p className="label-eyebrow text-[11.5px] text-muted-foreground">
                    Leave date
                  </p>
                  <p className="mt-1 text-xs">
                    {selected.leaveDate ? date(selected.leaveDate) : "Not recorded"}
                  </p>
                </div>
                {selected.disabled && (
                  <div className="sm:col-span-2 rounded-lg border border-red-600/20 bg-red-500/5 px-3 py-2 text-[11.5px] text-red-800 dark:text-red-300">
                    This account is closed: {selected.disabled}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2 border-t border-border/70 pt-3">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1.5 text-[11.5px]"
                  onClick={() => {
                    onEditPlacement(selected);
                    setSelected(null);
                  }}
                >
                  <UserRound className="size-3.5" /> Manager & dates
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1.5 text-[11.5px]"
                  onClick={() => {
                    onOpenChecklist(selected);
                    setSelected(null);
                  }}
                >
                  <ClipboardCheck className="size-3.5" /> Onboarding checklist
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto h-8 text-[11.5px] text-muted-foreground"
                  onClick={() => setSelected(null)}
                >
                  Close
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
