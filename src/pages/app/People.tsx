import {
  EntityManager,
  MetricTile,
  PageHeader,
  Panel,
  StatusPill,
  SummaryStrip,
  type FormField,
} from "@/components/app/primitives";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import { KES, num } from "@/lib/format";
import { PERSON_TYPES, opt } from "@/lib/options";
import { useQuery } from "convex/react";
import { Briefcase, Clock, UserCheck, Users } from "lucide-react";

export default function People() {
  const people = useQuery(api.records.list, { entity: "people" });
  const timesheets = useQuery(api.records.list, { entity: "timesheets" });
  const projects = useQuery(api.records.list, { entity: "projects" });
  const directory = useQuery(api.admin.directory);

  const peopleOptions = (people ?? []).map((p) => ({
    value: p._id as string,
    label: p.name as string,
  }));
  const projectOptions = (projects ?? []).map((p) => ({
    value: p._id as string,
    label: `${p.code} · ${p.name}`,
  }));
  const personName = (id: unknown) =>
    peopleOptions.find((p) => p.value === String(id ?? ""))?.label ?? "—";
  const projectName = (id: unknown) =>
    projectOptions.find((p) => p.value === String(id ?? ""))?.label ??
    "Unassigned";

  const fields: FormField[] = [
    { key: "name", label: "Full name", required: true },
    { key: "email", label: "Email", type: "email" },
    { key: "phone", label: "Phone" },
    {
      key: "type",
      label: "Engagement type",
      type: "select",
      required: true,
      options: PERSON_TYPES,
      defaultValue: "employee",
    },
    { key: "roleTitle", label: "Role title" },
    {
      key: "department",
      label: "Department",
      type: "select",
      options: opt([
        "Executive",
        "Operations",
        "Production",
        "Finance",
        "Commercial",
        "Marketing",
        "Programme",
        "Governance",
        "People",
      ]),
    },
    { key: "startDate", label: "Start date", type: "date" },
    { key: "endDate", label: "End date", type: "date" },
    { key: "rate", label: "Rate / fee", type: "number" },
    {
      key: "availability",
      label: "Availability",
      type: "select",
      options: opt([
        "available",
        "partially_available",
        "unavailable",
        "on_leave",
      ]),
    },
    { key: "skills", label: "Skills", type: "tags" },
    {
      key: "managerId",
      label: "Manager",
      type: "select",
      options: (directory ?? []).map((u) => ({
        value: u._id as string,
        label: u.name,
      })),
    },
    {
      key: "emergencyContact",
      label: "Emergency contact",
      help: "Restricted personal data — record a reference rather than unnecessary details.",
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt(["applicant", "onboarding", "active", "inactive", "on_leave", "ended"]),
      defaultValue: "active",
    },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  const timesheetFields: FormField[] = [
    {
      key: "personId",
      label: "Person",
      type: "select",
      required: true,
      options: peopleOptions,
    },
    {
      key: "projectId",
      label: "Project",
      type: "select",
      options: projectOptions,
    },
    {
      key: "weekStarting",
      label: "Week starting",
      type: "date",
      required: true,
    },
    { key: "hours", label: "Hours", type: "number", required: true },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt(["draft", "submitted", "approved", "rejected"]),
      defaultValue: "draft",
    },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 14 · People & Workforce"
        title="People and workforce"
        description="Employees, contractors and event crew, with assignment, timesheets and restricted personal details."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="People on record"
          value={num(people?.length)}
          detail={`${num((people ?? []).filter((p) => p.type === "employee").length)} employees · ${num((people ?? []).filter((p) => p.type === "freelancer").length)} freelancers`}
          icon={<Users className="size-4" />}
        />
        <MetricTile
          label="Available"
          value={num(
            (people ?? []).filter((p) => p.availability === "Available").length,
          )}
          detail="Recorded as available for allocation"
          tone="positive"
          icon={<UserCheck className="size-4" />}
        />
        <MetricTile
          label="Hours submitted"
          value={num(
            (timesheets ?? []).reduce((s, t) => s + Number(t.hours ?? 0), 0),
          )}
          detail={`${timesheets?.length ?? 0} timesheets recorded`}
          icon={<Clock className="size-4" />}
        />
        <MetricTile
          label="Freelance commitments"
          value={KES(
            (people ?? [])
              .filter((p) => p.type !== "employee")
              .reduce((s, p) => s + Number(p.rate ?? 0), 0),
            true,
          )}
          detail="Recorded day / engagement rates"
          icon={<Briefcase className="size-4" />}
        />
      </div>

      <Tabs defaultValue="people">
        <TabsList className="h-8">
          <TabsTrigger value="people" className="text-xs">
            Personnel
          </TabsTrigger>
          <TabsTrigger value="timesheets" className="text-xs">
            Timesheets
          </TabsTrigger>
        </TabsList>

        <TabsContent value="people" className="mt-3">
          <EntityManager
            entity="people"
            singular="Person"
            plural="People"
            rows={people}
            fields={fields}
            filters={[{ field: "type", label: "Type", options: PERSON_TYPES }]}
            columns={[
              {
                key: "name",
                header: "Name",
                render: (row) => (
                  <span className="font-medium">{row.name as string}</span>
                ),
              },
              { key: "roleTitle", header: "Role" },
              {
                key: "type",
                header: "Engagement",
                render: (row) => <StatusPill value={row.type as string} />,
              },
              { key: "department", header: "Department", hideOnMobile: true },
              {
                key: "availability",
                header: "Availability",
                hideOnMobile: true,
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
            ]}
            detailExtra={(row) => {
              const entries = (timesheets ?? []).filter(
                (t) => t.personId === row._id,
              );
              return (
                <div>
                  <p className="label-eyebrow mb-2 text-muted-foreground">
                    Timesheet history
                  </p>
                  <div className="mb-2 flex gap-2 text-[11.5px]">
                    <span className="border border-border px-2 py-1">
                      {entries.length} entries
                    </span>
                    <span className="border border-border px-2 py-1">
                      {entries.reduce((s, t) => s + Number(t.hours), 0)} hours
                    </span>
                  </div>
                  {entries.map((entry) => (
                    <div
                      key={entry._id as string}
                      className="flex items-center gap-2 border-b border-border py-1 text-[11.5px] last:border-0"
                    >
                      <span>{projectName(entry.projectId)}</span>
                      <span className="ml-auto">{entry.hours as number}h</span>
                      <StatusPill value={entry.status as string} />
                    </div>
                  ))}
                  {entries.length === 0 && (
                    <p className="text-[11.5px] text-muted-foreground">
                      No timesheets recorded.
                    </p>
                  )}
                  <p className="mt-2 text-[11px] leading-4 text-muted-foreground">
                    Personal data access is restricted by role. Use the
                    HR/administration role for sensitive records and never place
                    identity documents in general project notes.
                  </p>
                </div>
              );
            }}
          />
        </TabsContent>

        <TabsContent value="timesheets" className="mt-3">
          <EntityManager
            entity="timesheets"
            singular="Timesheet"
            plural="Timesheets"
            rows={timesheets}
            fields={timesheetFields}
            columns={[
              {
                key: "personId",
                header: "Person",
                render: (row) => personName(row.personId),
              },
              {
                key: "projectId",
                header: "Project",
                render: (row) => projectName(row.projectId),
              },
              { key: "hours", header: "Hours", align: "right" },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
            ]}
          />
          <Panel className="mt-3" title="Workforce allocation">
            <p className="text-[11px] leading-5 text-muted-foreground">
              Project and event assignments are recorded on the project/event
              record. Availability and rate data here support planning; they do
              not automatically create a payment obligation. Approved timesheets
              feed the finance review process.
            </p>
          </Panel>
        </TabsContent>
      </Tabs>

      <SummaryStrip
        items={[
          {
            label: "Employees",
            value: num(
              (people ?? []).filter((p) => p.type === "employee").length,
            ),
          },
          {
            label: "Freelancers",
            value: num(
              (people ?? []).filter((p) => p.type === "freelancer").length,
            ),
          },
          {
            label: "Contractors",
            value: num(
              (people ?? []).filter((p) => p.type === "contractor").length,
            ),
          },
          {
            label: "Timesheets approved",
            value: num(
              (timesheets ?? []).filter((t) => t.status === "approved").length,
            ),
          },
          {
            label: "Unavailable",
            value: num(
              (people ?? []).filter(
                (p) => p.availability && p.availability !== "Available",
              ).length,
            ),
          },
        ]}
      />
    </div>
  );
}
