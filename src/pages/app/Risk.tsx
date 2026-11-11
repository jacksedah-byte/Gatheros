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
import { date, dateTime, num, titleCase } from "@/lib/format";
import { opt } from "@/lib/options";
import { cn } from "@/lib/utils";
import { useQuery } from "convex/react";
import {
  AlertTriangle,
  ClipboardCheck,
  Grid3X3,
  ShieldCheck,
} from "lucide-react";

export default function Risk() {
  const risks = useQuery(api.records.list, { entity: "risks" });
  const incidents = useQuery(api.records.list, { entity: "incidents" });
  const compliance = useQuery(api.records.list, { entity: "complianceItems" });
  const projects = useQuery(api.records.list, { entity: "projects" });
  const events = useQuery(api.records.list, { entity: "events" });
  const directory = useQuery(api.admin.directory);

  const projectOptions = (projects ?? []).map((p) => ({
    value: p._id as string,
    label: `${p.code} · ${p.name}`,
  }));
  const eventOptions = (events ?? []).map((e) => ({
    value: e._id as string,
    label: e.title as string,
  }));
  const ownerOptions = (directory ?? []).map((u) => ({
    value: u._id as string,
    label: u.name,
  }));
  const projectName = (id: unknown) =>
    projectOptions.find((p) => p.value === String(id ?? ""))?.label ??
    "Organisation-wide";

  const riskFields: FormField[] = [
    {
      key: "ref",
      label: "Risk reference",
      required: true,
      placeholder: "RSK-009",
    },
    { key: "title", label: "Risk title", required: true, full: true },
    { key: "description", label: "Description", type: "textarea", full: true },
    {
      key: "category",
      label: "Category",
      type: "select",
      required: true,
      options: opt([
        "Commercial",
        "Programme",
        "Operational",
        "Safety",
        "Legal / IP",
        "Financial",
        "Reputational",
        "Procurement",
      ]),
    },
    {
      key: "projectId",
      label: "Project",
      type: "select",
      options: projectOptions,
    },
    { key: "eventId", label: "Event", type: "select", options: eventOptions },
    {
      key: "likelihood",
      label: "Likelihood (1–5)",
      type: "number",
      required: true,
      defaultValue: 3,
    },
    {
      key: "impact",
      label: "Impact (1–5)",
      type: "number",
      required: true,
      defaultValue: 3,
    },
    {
      key: "ownerId",
      label: "Risk owner",
      type: "select",
      options: ownerOptions,
    },
    {
      key: "mitigation",
      label: "Mitigation plan",
      type: "textarea",
      full: true,
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt(["open", "monitoring", "mitigated", "closed"]),
      defaultValue: "open",
    },
    { key: "dueDate", label: "Next review", type: "date" },
  ];

  const incidentFields: FormField[] = [
    {
      key: "type",
      label: "Incident type",
      type: "select",
      required: true,
      options: opt([
        "Minor medical",
        "Medical emergency",
        "Security",
        "Technical failure",
        "Safety",
        "Crowd management",
        "Vendor",
        "Data",
        "Behavioural",
        "Other",
      ]),
      defaultValue: "Other",
    },
    {
      key: "severity",
      label: "Severity",
      type: "select",
      required: true,
      options: opt(["low", "medium", "high", "critical"]),
    },
    {
      key: "occurredAt",
      label: "Occurred at",
      type: "datetime-local",
      required: true,
    },
    { key: "location", label: "Location" },
    { key: "eventId", label: "Event", type: "select", options: eventOptions },
    {
      key: "projectId",
      label: "Project",
      type: "select",
      options: projectOptions,
    },
    {
      key: "personsInvolved",
      label: "People involved",
      help: "Record names only where operationally necessary. Sensitive incident records are restricted by role.",
    },
    {
      key: "description",
      label: "Description",
      type: "textarea",
      required: true,
      full: true,
    },
    { key: "immediateResponse", label: "Immediate response", type: "textarea" },
    { key: "evidence", label: "Evidence held", type: "textarea" },
    { key: "correctiveActions", label: "Corrective actions", type: "textarea" },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt(["open", "investigating", "resolved", "closed"]),
      defaultValue: "open",
    },
  ];

  const complianceFields: FormField[] = [
    { key: "title", label: "Compliance item", required: true, full: true },
    {
      key: "category",
      label: "Category",
      type: "select",
      required: true,
      options: opt([
        "Company statutory",
        "Licensing",
        "Insurance",
        "Tax",
        "Data protection",
        "Health and safety",
        "Industry",
      ]),
    },
    { key: "ownerId", label: "Owner", type: "select", options: ownerOptions },
    { key: "dueDate", label: "Due date", type: "date", required: true },
    {
      key: "recurrent",
      label: "Recurring obligation",
      type: "checkbox",
      defaultValue: true,
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt([
        "upcoming",
        "due",
        "overdue",
        "compliant",
        "not_applicable",
      ]),
      defaultValue: "upcoming",
    },
    { key: "notes", label: "Evidence / notes", type: "textarea" },
  ];

  const today = Date.now();
  const openRisks = (risks ?? []).filter(
    (r) => !["closed", "mitigated"].includes(String(r.status)),
  );
  const highRisks = openRisks.filter((r) => Number(r.score ?? 0) >= 12);
  const overdueCompliance = (compliance ?? []).filter(
    (c) =>
      c.status === "overdue" ||
      (c.dueDate &&
        Number(c.dueDate) < today &&
        !["compliant", "not_applicable"].includes(String(c.status))),
  );
  const openIncidents = (incidents ?? []).filter(
    (i) => !["resolved", "closed"].includes(String(i.status)),
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 17 · Risk, Compliance & Safety"
        title="Risk, compliance and incidents"
        description="Risk register, incident records and compliance dates. Likelihood and impact scores are calculated on the server."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Open risks"
          value={num(openRisks.length)}
          detail={`${num(highRisks.length)} high or critical risk${highRisks.length === 1 ? "" : "s"}`}
          tone={highRisks.length ? "danger" : "positive"}
          icon={<AlertTriangle className="size-4" />}
        />
        <MetricTile
          label="Open incidents"
          value={num(openIncidents.length)}
          detail="Require investigation or close-out"
          tone={openIncidents.length ? "warning" : "positive"}
        />
        <MetricTile
          label="Compliance overdue"
          value={num(overdueCompliance.length)}
          detail={`${num(compliance?.length)} compliance items tracked`}
          tone={overdueCompliance.length ? "danger" : "positive"}
          icon={<ClipboardCheck className="size-4" />}
        />
        <MetricTile
          label="Fully mitigated"
          value={num(
            (risks ?? []).filter((r) => r.status === "mitigated").length,
          )}
          detail="Retained for audit and future planning"
          tone="positive"
          icon={<ShieldCheck className="size-4" />}
        />
      </div>

      <Tabs defaultValue="risks">
        <TabsList className="h-8 flex-wrap">
          <TabsTrigger value="risks" className="text-xs">
            Risk register
          </TabsTrigger>
          <TabsTrigger value="matrix" className="text-xs">
            Risk matrix
          </TabsTrigger>
          <TabsTrigger value="incidents" className="text-xs">
            Incidents
          </TabsTrigger>
          <TabsTrigger value="compliance" className="text-xs">
            Compliance
          </TabsTrigger>
        </TabsList>

        <TabsContent value="risks" className="mt-3">
          <EntityManager
            entity="risks"
            singular="Risk"
            plural="Risks"
            rows={risks}
            fields={riskFields}
            filters={[
              {
                field: "status",
                label: "Status",
                options: opt(["open", "monitoring", "mitigated", "closed"]),
              },
              {
                field: "category",
                label: "Category",
                options: opt([
                  "Commercial",
                  "Programme",
                  "Operational",
                  "Safety",
                  "Legal / IP",
                  "Financial",
                  "Reputational",
                  "Procurement",
                ]),
              },
            ]}
            columns={[
              {
                key: "ref",
                header: "Ref",
                className: "w-20",
                render: (row) => (
                  <span className="font-mono text-[11.5px]">
                    {row.ref as string}
                  </span>
                ),
              },
              {
                key: "title",
                header: "Risk",
                render: (row) => (
                  <span className="font-medium">{row.title as string}</span>
                ),
              },
              { key: "category", header: "Category", hideOnMobile: true },
              {
                key: "projectId",
                header: "Scope",
                hideOnMobile: true,
                render: (row) => projectName(row.projectId),
              },
              {
                key: "score",
                header: "Score",
                align: "right",
                render: (row) =>
                  `${row.score ?? Number(row.likelihood) * Number(row.impact)} / 25`,
              },
              {
                key: "level",
                header: "Rating",
                render: (row) => (
                  <StatusPill
                    value={
                      (row.level as string) ??
                      (Number(row.score) >= 15
                        ? "critical"
                        : Number(row.score) >= 9
                          ? "high"
                          : "medium")
                    }
                  />
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
            ]}
            detailExtra={(row) => (
              <div className="space-y-2 text-[11px]">
                <div>
                  <p className="label-eyebrow text-muted-foreground">
                    Description
                  </p>
                  <p className="mt-0.5 leading-5">
                    {(row.description as string) ?? "No description recorded."}
                  </p>
                </div>
                <div>
                  <p className="label-eyebrow text-muted-foreground">
                    Mitigation
                  </p>
                  <p className="mt-0.5 leading-5">
                    {(row.mitigation as string) ??
                      "No mitigation plan recorded."}
                  </p>
                </div>
                <div className="flex gap-2 text-[11.5px]">
                  <span className="border border-border px-2 py-1">
                    Likelihood {row.likelihood as number}
                  </span>
                  <span className="border border-border px-2 py-1">
                    Impact {row.impact as number}
                  </span>
                  <span className="border border-border px-2 py-1">
                    Review {date(row.dueDate as number)}
                  </span>
                </div>
              </div>
            )}
          />
        </TabsContent>

        <TabsContent value="matrix" className="mt-3">
          <Panel
            title="Likelihood × impact heat map"
            description="Scores are the product of likelihood and impact (1–25) and are computed by the server when a risk is created or edited."
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-separate border-spacing-1 text-center">
                <thead>
                  <tr>
                    <th className="w-20 text-[11px] uppercase text-muted-foreground">
                      Impact →
                    </th>
                    {[1, 2, 3, 4, 5].map((impact) => (
                      <th
                        key={impact}
                        className="text-[11px] font-medium text-muted-foreground"
                      >
                        Impact {impact}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[5, 4, 3, 2, 1].map((likelihood) => (
                    <tr key={likelihood}>
                      <td className="text-[11px] font-medium text-muted-foreground">
                        Likelihood {likelihood}
                      </td>
                      {[1, 2, 3, 4, 5].map((impact) => {
                        const score = likelihood * impact;
                        const cellRisks = openRisks.filter(
                          (r) =>
                            Number(r.likelihood) === likelihood &&
                            Number(r.impact) === impact,
                        );
                        return (
                          <td
                            key={impact}
                            className={cn(
                              "h-16 align-top p-1",
                              score >= 15
                                ? "bg-[#b45309]/15"
                                : score >= 9
                                  ? "bg-[#2F7D5F]/20"
                                  : score >= 5
                                    ? "bg-[#1F5F8B]/8"
                                    : "bg-muted/40",
                            )}
                          >
                            <div className="flex h-full flex-col">
                              <span className="text-left text-[11px] text-muted-foreground">
                                {score}
                              </span>
                              {cellRisks.slice(0, 3).map((risk) => (
                                <span
                                  key={risk._id as string}
                                  className="mt-0.5 truncate rounded border border-border/60 bg-card px-1 text-left text-[11.5px]"
                                  title={risk.title as string}
                                >
                                  {risk.ref as string} · {risk.title as string}
                                </span>
                              ))}
                              {cellRisks.length > 3 && (
                                <span className="text-left text-[11.5px] text-muted-foreground">
                                  +{cellRisks.length - 3} more
                                </span>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="incidents" className="mt-3">
          <EntityManager
            entity="incidents"
            singular="Incident"
            plural="Incidents"
            rows={incidents}
            fields={incidentFields}
            filters={[
              {
                field: "severity",
                label: "Severity",
                options: opt(["low", "medium", "high", "critical"]),
              },
              {
                field: "status",
                label: "Status",
                options: opt(["open", "investigating", "resolved", "closed"]),
              },
            ]}
            columns={[
              {
                key: "type",
                header: "Incident",
                render: (row) => (
                  <div>
                    <p className="font-medium">{row.type as string}</p>
                    <p className="max-w-[340px] truncate text-[11.5px] text-muted-foreground">
                      {row.description as string}
                    </p>
                  </div>
                ),
              },
              {
                key: "eventId",
                header: "Event",
                hideOnMobile: true,
                render: (row) =>
                  eventOptions.find(
                    (e) => e.value === String(row.eventId ?? ""),
                  )?.label ?? "—",
              },
              {
                key: "occurredAt",
                header: "Occurred",
                hideOnMobile: true,
                render: (row) => dateTime(row.occurredAt as number),
              },
              {
                key: "severity",
                header: "Severity",
                render: (row) => <StatusPill value={row.severity as string} />,
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
            ]}
            detailExtra={(row) => (
              <div className="space-y-2 text-[11px]">
                <div>
                  <p className="label-eyebrow text-muted-foreground">
                    Description
                  </p>
                  <p className="mt-0.5 leading-5">
                    {(row.description as string) ?? "—"}
                  </p>
                </div>
                <div>
                  <p className="label-eyebrow text-muted-foreground">
                    People involved
                  </p>
                  <p className="mt-0.5 leading-5">
                    {(row.personsInvolved as string) ?? "Not recorded"}
                  </p>
                </div>
                <div>
                  <p className="label-eyebrow text-muted-foreground">
                    Immediate response
                  </p>
                  <p className="mt-0.5 leading-5">
                    {(row.immediateResponse as string) ?? "Not recorded"}
                  </p>
                </div>
                <div>
                  <p className="label-eyebrow text-muted-foreground">
                    Evidence
                  </p>
                  <p className="mt-0.5 leading-5">
                    {(row.evidence as string) ?? "Not recorded"}
                  </p>
                </div>
                <div>
                  <p className="label-eyebrow text-muted-foreground">
                    Corrective actions
                  </p>
                  <p className="mt-0.5 leading-5">
                    {(row.correctiveActions as string) ?? "Not recorded"}
                  </p>
                </div>
              </div>
            )}
          />
        </TabsContent>

        <TabsContent value="compliance" className="mt-3 space-y-3">
          <EntityManager
            entity="complianceItems"
            singular="Compliance item"
            plural="Compliance"
            rows={compliance}
            fields={complianceFields}
            filters={[
              {
                field: "status",
                label: "Status",
                options: opt([
                  "upcoming",
                  "due",
                  "overdue",
                  "compliant",
                  "not_applicable",
                ]),
              },
            ]}
            columns={[
              {
                key: "title",
                header: "Requirement",
                render: (row) => (
                  <span className="font-medium">{row.title as string}</span>
                ),
              },
              {
                key: "category",
                header: "Category",
                render: (row) => titleCase(row.category as string),
              },
              {
                key: "dueDate",
                header: "Due",
                hideOnMobile: true,
                render: (row) => date(row.dueDate as number),
              },
              {
                key: "recurrent",
                header: "Recurring",
                hideOnMobile: true,
                render: (row) => (row.recurrent ? "Yes" : "One-off"),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
            ]}
          />
          <Panel title="Compliance calendar">
            <div className="divide-y divide-border">
              {(compliance ?? [])
                .slice()
                .sort((a, b) => Number(a.dueDate ?? 0) - Number(b.dueDate ?? 0))
                .map((item) => (
                  <div
                    key={item._id as string}
                    className="flex items-center gap-2 py-1.5 text-[11.5px]"
                  >
                    <span className="w-16 text-muted-foreground">
                      {date(item.dueDate as number, "d MMM")}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {item.title as string}
                    </span>
                    <StatusPill value={item.status as string} />
                  </div>
                ))}
              {(compliance ?? []).length === 0 && (
                <p className="py-4 text-center text-[11.5px] text-muted-foreground">
                  No compliance obligations recorded.
                </p>
              )}
            </div>
          </Panel>
        </TabsContent>
      </Tabs>

      <SummaryStrip
        items={[
          {
            label: "High risks open",
            value: num(highRisks.length),
            tone: highRisks.length ? "warning" : "default",
          },
          {
            label: "Incidents this quarter",
            value: num(
              (incidents ?? []).filter(
                (i) => Number(i.occurredAt) > today - 1000 * 60 * 60 * 24 * 90,
              ).length,
            ),
          },
          {
            label: "Critical incidents",
            value: num(
              (incidents ?? []).filter((i) => i.severity === "critical").length,
            ),
          },
          {
            label: "Compliance due soon",
            value: num(
              (compliance ?? []).filter(
                (c) =>
                  c.dueDate &&
                  Number(c.dueDate) >= today &&
                  Number(c.dueDate) < today + 1000 * 60 * 60 * 24 * 30,
              ).length,
            ),
          },
          {
            label: "Closed risks",
            value: num(
              (risks ?? []).filter((r) => r.status === "closed").length,
            ),
          },
        ]}
      />

      <p className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
        <Grid3X3 className="size-3" /> Compliance is tracked, not interpreted.
        Statutory and tax thresholds are not hard-coded — verify obligations
        with a qualified adviser.
      </p>
    </div>
  );
}
