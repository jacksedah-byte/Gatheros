import { Button } from "@/components/ui/button";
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
import { SearchInput } from "@/components/app/primitives";
import type { Person } from "@/components/admin/PeopleDatabase";
import { api } from "@/convex/_generated/api";
import { initials, titleCase } from "@/lib/format";
import { ROLES } from "@/lib/options";
import { cn } from "@/lib/utils";
import { useMutation } from "convex/react";
import {
  Building2,
  Cpu,
  Layers,
  Loader2,
  Mail,
  Plus,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

export type DepartmentSystem = {
  _id: string;
  name: string;
  code: string;
  description?: string | null;
  category?: string | null;
  status: string;
  criticality: string;
  ownerId?: string | null;
  linkedModule?: string | null;
};

export type Department = {
  _id: string;
  name: string;
  code: string;
  systems: DepartmentSystem[];
  members: Array<{ _id: string; departmentRole?: string | null }>;
};

const SEATS = [
  { value: "head", label: "Head" },
  { value: "lead", label: "Lead" },
  { value: "member", label: "Member" },
];

const CRITICALITY_STYLE: Record<string, string> = {
  critical: "border-red-600/25 bg-red-500/10 text-red-800 dark:text-red-300",
  high: "border-amber-600/25 bg-amber-500/10 text-amber-900 dark:text-amber-300",
  medium: "border-border bg-secondary/60 text-foreground/75",
  low: "border-border bg-secondary/40 text-muted-foreground",
};

const errorText = (error: unknown) =>
  error instanceof Error
    ? error.message.replace(/^.*Uncaught Error: /, "").split("\n")[0]
    : "That action did not go through.";

function roleLabel(value: string | null | undefined) {
  if (!value) return "Awaiting access";
  return ROLES.find((role) => role.value === value)?.label ?? titleCase(value);
}

/**
 * Organization register: every person and every system we run, with the place
 * each one holds. Roles are set here, so an administrator does not have to
 * visit three screens to build the team.
 */
export function OrgRegister({
  people,
  departments,
  onRoleChange,
}: {
  people: Person[] | undefined;
  departments: Department[] | undefined;
  onRoleChange: (person: Person, role: string) => Promise<void>;
}) {
  const assignSeat = useMutation(api.departments.assignDepartmentUser);
  const createSystem = useMutation(api.departments.createSystem);

  const [view, setView] = useState<"people" | "systems" | "roles">("people");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [systemOpen, setSystemOpen] = useState(false);
  const [systemBusy, setSystemBusy] = useState(false);
  const [systemForm, setSystemForm] = useState({
    departmentId: "",
    name: "",
    code: "",
    category: "",
    criticality: "medium",
    description: "",
  });

  const rows = useMemo(() => people ?? [], [people]);
  const departmentRows = useMemo(() => departments ?? [], [departments]);
  const systems = useMemo(
    () =>
      departmentRows.flatMap((department) =>
        department.systems.map((system) => ({
          ...system,
          departmentName: department.name,
          departmentId: department._id,
          ownerName:
            rows.find((person) => person._id === system.ownerId)?.name ?? null,
        })),
      ),
    [departmentRows, rows],
  );

  const needle = query.trim().toLowerCase();
  const visiblePeople = rows.filter((person) =>
    !needle
      ? true
      : [person.name, person.preferredName, person.email, person.departmentName, roleLabel(person.role)]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(needle)),
  );
  const visibleSystems = systems.filter((system) =>
    !needle
      ? true
      : [system.name, system.code, system.category, system.departmentName]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(needle)),
  );

  const changeRole = async (person: Person, role: string) => {
    setBusyId(person._id);
    try {
      await onRoleChange(person, role);
    } finally {
      setBusyId(null);
    }
  };

  const changeSeat = async (
    person: Person,
    departmentId: string,
    seat: string,
  ) => {
    if (!departmentId) {
      toast.error("Choose a department for this person first.");
      return;
    }
    setBusyId(person._id);
    try {
      await assignSeat({
        departmentId: departmentId as never,
        userId: person._id as never,
        role: seat,
      });
      toast.success(`${person.name} is now ${seat} of that department`);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusyId(null);
    }
  };

  const addSystem = async () => {
    if (!systemForm.departmentId) {
      toast.error("Choose the department that runs this system.");
      return;
    }
    setSystemBusy(true);
    try {
      await createSystem({
        departmentId: systemForm.departmentId as never,
        name: systemForm.name,
        code: systemForm.code,
        category: systemForm.category || undefined,
        criticality: systemForm.criticality,
        description: systemForm.description || undefined,
      });
      toast.success(`${systemForm.name} added to the register`);
      setSystemOpen(false);
      setSystemForm({
        departmentId: "",
        name: "",
        code: "",
        category: "",
        criticality: "medium",
        description: "",
      });
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSystemBusy(false);
    }
  };

  const segments = [
    { id: "people" as const, label: `People · ${rows.length}`, icon: UserRound },
    { id: "systems" as const, label: `Systems · ${systems.length}`, icon: Cpu },
    { id: "roles" as const, label: "Roles", icon: ShieldCheck },
  ];

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl border border-border/80 bg-card panel-shadow">
        <div className="flex flex-col gap-3 border-b border-border/70 bg-gradient-to-r from-secondary/35 via-card to-card px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-[14px] font-semibold tracking-[-0.01em]">
              Organization register
            </h2>
            <p className="mt-1 max-w-2xl text-[12px] leading-5 text-muted-foreground">
              Every person and every system that is part of the company, with the role each one
              holds. Change a role here and the person sees it the next time they open the
              workspace.
            </p>
          </div>
          {view === "systems" && (
            <Button
              size="sm"
              className="h-8 gap-1.5 text-[11.5px]"
              onClick={() => setSystemOpen(true)}
            >
              <Plus className="size-3.5" /> Add a system
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-2 border-b border-border/70 px-4 py-3 lg:flex-row lg:items-center">
          <div className="flex flex-wrap gap-1.5">
            {segments.map((segment) => (
              <button
                key={segment.id}
                type="button"
                onClick={() => setView(segment.id)}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors",
                  view === segment.id
                    ? "border-[#155F8D]/30 bg-[#155F8D]/10 text-[#12496B] dark:text-[#A8CDEA]"
                    : "border-border bg-card text-muted-foreground hover:bg-secondary/50",
                )}
              >
                <segment.icon className="size-3" /> {segment.label}
              </button>
            ))}
          </div>
          {view !== "roles" && (
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder={view === "people" ? "Search people…" : "Search systems…"}
              className="w-full lg:ml-auto lg:max-w-xs"
            />
          )}
        </div>

        {view === "people" && (
          <ul className="divide-y divide-border/70">
            {visiblePeople.length === 0 && (
              <li className="px-4 py-10 text-center text-[11.5px] text-muted-foreground">
                No person matches that search.
              </li>
            )}
            {visiblePeople.map((person) => {
              const department = departmentRows.find(
                (row) => row.name === person.departmentName,
              );
              const seat =
                department?.members.find((member) => member._id === person._id)
                  ?.departmentRole ?? "member";
              return (
                <li
                  key={person._id}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {person.imageUrl ? (
                      <img
                        src={person.imageUrl}
                        alt={`${person.name} profile photo`}
                        className="size-9 shrink-0 rounded-xl object-cover ring-1 ring-black/5"
                        loading="lazy"
                      />
                    ) : (
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#155F8D] to-[#2AA2C7] text-[11px] font-semibold text-white">
                        {initials(person.name)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold">
                        {person.name}
                        {person.disabled && (
                          <span className="ml-1.5 text-[10px] font-medium text-amber-700">
                            closed
                          </span>
                        )}
                      </p>
                      <p className="flex items-center gap-1 truncate text-[10.5px] text-muted-foreground">
                        <Mail className="size-2.5" /> {person.email ?? "No email"}
                        {person.departmentName ? ` · ${person.departmentName}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={person.role}
                      disabled={busyId === person._id}
                      onChange={(event) => void changeRole(person, event.target.value)}
                      className="h-8 rounded-lg border border-input bg-card px-2 text-[11.5px]"
                      aria-label={`Workspace role for ${person.name}`}
                    >
                      {ROLES.map((role) => (
                        <option key={role.value} value={role.value}>
                          {role.label}
                        </option>
                      ))}
                    </select>
                    {department && (
                      <select
                        value={seat}
                        disabled={busyId === person._id}
                        onChange={(event) =>
                          void changeSeat(person, department._id, event.target.value)
                        }
                        className="h-8 rounded-lg border border-input bg-card px-2 text-[11.5px]"
                        aria-label={`Department seat for ${person.name}`}
                      >
                        {SEATS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label} · {department.code}
                          </option>
                        ))}
                      </select>
                    )}
                    {busyId === person._id && (
                      <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {view === "systems" && (
          <ul className="divide-y divide-border/70">
            {visibleSystems.length === 0 && (
              <li className="px-4 py-10 text-center text-[11.5px] text-muted-foreground">
                No system recorded yet. Press “Add a system” to start the register.
              </li>
            )}
            {visibleSystems.map((system) => (
              <li key={system._id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 truncate text-[12.5px] font-semibold">
                    {system.name}
                    <span className="font-mono text-[10px] font-medium text-muted-foreground">
                      {system.code}
                    </span>
                  </p>
                  <p className="truncate text-[10.5px] text-muted-foreground">
                    <Building2 className="mr-1 inline size-2.5" />
                    {system.departmentName}
                    {system.category ? ` · ${system.category}` : ""}
                    {system.ownerName ? ` · owned by ${system.ownerName}` : " · no owner"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold",
                      CRITICALITY_STYLE[system.criticality] ??
                        CRITICALITY_STYLE.medium,
                    )}
                  >
                    {titleCase(system.criticality)}
                  </span>
                  <span className="inline-flex items-center rounded-md border border-border bg-secondary/50 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                    {titleCase(system.status)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}

        {view === "roles" && (
          <div className="grid gap-2 px-4 py-3 sm:grid-cols-2 lg:grid-cols-3">
            {ROLES.map((role) => {
              const count = rows.filter((person) => person.role === role.value).length;
              return (
                <div
                  key={role.value}
                  className="flex items-center justify-between rounded-xl border border-border/80 bg-secondary/20 px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[11.5px] font-semibold">{role.label}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {count === 0 ? "Nobody yet" : `${count} ${count === 1 ? "person" : "people"}`}
                    </p>
                  </div>
                  <span className="font-display text-sm font-semibold tabular-nums text-muted-foreground">
                    {count}
                  </span>
                </div>
              );
            })}
            <p className="sm:col-span-2 lg:col-span-3 text-[10.5px] leading-4 text-muted-foreground">
              The workspace role decides which sections a person can open. The department seat
              (head, lead or member) decides who owns the department's work. Change a workspace
              role on the People segment. Every role in this list is enforced on the server.
            </p>
          </div>
        )}
      </section>

      <section className="grid gap-2 sm:grid-cols-3">
        {departmentRows.slice(0, 6).map((department) => (
          <div
            key={department._id}
            className="rounded-2xl border border-border/80 bg-card px-4 py-3 panel-shadow"
          >
            <p className="flex items-center gap-1.5 text-[11.5px] font-semibold">
              <Layers className="size-3 text-muted-foreground" /> {department.name}
            </p>
            <p className="mt-1 text-[10.5px] text-muted-foreground">
              {department.members.length} people · {department.systems.length} systems
            </p>
          </div>
        ))}
      </section>

      <Dialog open={systemOpen} onOpenChange={setSystemOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add a system</DialogTitle>
            <DialogDescription>
              Add a system the company runs, with the department that owns it.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Department</Label>
              <select
                value={systemForm.departmentId}
                onChange={(event) =>
                  setSystemForm({ ...systemForm, departmentId: event.target.value })
                }
                className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
              >
                <option value="">Choose a department</option>
                {departmentRows.map((department) => (
                  <option key={department._id} value={department._id}>
                    {department.code} · {department.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">System name</Label>
                <Input
                  value={systemForm.name}
                  onChange={(event) =>
                    setSystemForm({ ...systemForm, name: event.target.value })
                  }
                  className="h-9 text-sm"
                  placeholder="Budget tracker"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Code</Label>
                <Input
                  value={systemForm.code}
                  onChange={(event) =>
                    setSystemForm({ ...systemForm, code: event.target.value })
                  }
                  className="h-9 text-sm font-mono"
                  placeholder="FIN-BUD"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Category</Label>
                <Input
                  value={systemForm.category}
                  onChange={(event) =>
                    setSystemForm({ ...systemForm, category: event.target.value })
                  }
                  className="h-9 text-sm"
                  placeholder="Finance"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Criticality</Label>
                <select
                  value={systemForm.criticality}
                  onChange={(event) =>
                    setSystemForm({ ...systemForm, criticality: event.target.value })
                  }
                  className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                >
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">What it does (optional)</Label>
              <Input
                value={systemForm.description}
                onChange={(event) =>
                  setSystemForm({ ...systemForm, description: event.target.value })
                }
                className="h-9 text-sm"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSystemOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={systemBusy || !systemForm.name.trim() || !systemForm.code.trim()}
              onClick={() => void addSystem()}
            >
              {systemBusy ? "Adding…" : "Add system"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
