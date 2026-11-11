import {
  EntityManager,
  Meter,
  MetricTile,
  PageHeader,
  StatusPill,
  SummaryStrip,
  type FormField,
} from "@/components/app/primitives";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import { date, num, titleCase } from "@/lib/format";
import { opt } from "@/lib/options";
import { useQuery } from "convex/react";
import { BarChart3, ClipboardList, Target, Users } from "lucide-react";

export default function MNE() {
  const indicators = useQuery(api.records.list, { entity: "indicators" });
  const evaluations = useQuery(api.records.list, { entity: "evaluations" });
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
    "Portfolio";

  const indicatorFields: FormField[] = [
    { key: "name", label: "Indicator", required: true, full: true },
    {
      key: "projectId",
      label: "Project / scope",
      type: "select",
      options: projectOptions,
    },
    {
      key: "level",
      label: "Results level",
      type: "select",
      required: true,
      options: opt(["output", "outcome", "impact"]),
      defaultValue: "outcome",
    },
    {
      key: "unit",
      label: "Unit of measure",
      required: true,
      placeholder: "e.g. %, people, KES",
    },
    {
      key: "baseline",
      label: "Baseline",
      type: "number",
      required: true,
      defaultValue: 0,
    },
    { key: "target", label: "Target", type: "number", required: true },
    {
      key: "current",
      label: "Current",
      type: "number",
      required: true,
      defaultValue: 0,
    },
    {
      key: "dataSource",
      label: "Data source",
      required: true,
      help: "Name the system, survey or report the figure comes from.",
    },
    { key: "frequency", label: "Collection frequency" },
    {
      key: "ownerId",
      label: "Indicator owner",
      type: "select",
      options: ownerOptions,
    },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  const evaluationFields: FormField[] = [
    { key: "title", label: "Evaluation title", required: true, full: true },
    {
      key: "type",
      label: "Type",
      type: "select",
      required: true,
      options: opt([
        "participant",
        "client",
        "sponsor",
        "partner",
        "internal",
        "impact",
      ]),
      defaultValue: "participant",
    },
    {
      key: "projectId",
      label: "Project",
      type: "select",
      options: projectOptions,
    },
    { key: "eventId", label: "Event", type: "select", options: eventOptions },
    { key: "dueDate", label: "Due date", type: "date", required: true },
    { key: "responses", label: "Responses", type: "number", defaultValue: 0 },
    {
      key: "averageScore",
      label: "Average score (0–5)",
      type: "number",
      step: "0.1",
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt(["draft", "open", "closed", "published"]),
      defaultValue: "draft",
    },
    { key: "notes", label: "Findings and notes", type: "textarea" },
  ];

  const withSource = (indicators ?? []).filter((i) => Boolean(i.dataSource));
  const avgScore = (() => {
    const scored = (evaluations ?? []).filter((e) => e.averageScore);
    return scored.length
      ? (
          scored.reduce((s, e) => s + Number(e.averageScore), 0) / scored.length
        ).toFixed(1)
      : "—";
  })();
  const progress = (indicator: any) => {
    const baseline = Number(indicator.baseline ?? 0);
    const target = Number(indicator.target ?? 0);
    const current = Number(indicator.current ?? 0);
    if (target === baseline) return current >= target ? 100 : 0;
    return Math.max(
      0,
      Math.min(120, ((current - baseline) / (target - baseline)) * 100),
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 18 · Monitoring, Evaluation & Impact"
        title="Indicators, evaluation and learning"
        description="Indicators, baselines and evaluations with a named source for every figure. Outputs are not treated as evidence of impact."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Indicators"
          value={num(indicators?.length)}
          detail={`${num((indicators ?? []).filter((i) => i.level === "impact").length)} impact · ${num((indicators ?? []).filter((i) => i.level === "outcome").length)} outcome`}
          icon={<Target className="size-4" />}
        />
        <MetricTile
          label="With recorded source"
          value={num(withSource.length)}
          detail={`${num((indicators ?? []).length - withSource.length)} indicator(s) missing a source`}
          tone={
            withSource.length === (indicators ?? []).length
              ? "positive"
              : "warning"
          }
          icon={<BarChart3 className="size-4" />}
        />
        <MetricTile
          label="Evaluations"
          value={num(evaluations?.length)}
          detail={`${num((evaluations ?? []).filter((e) => e.status === "closed" || e.status === "published").length)} closed or published`}
          icon={<ClipboardList className="size-4" />}
        />
        <MetricTile
          label="Evaluation responses"
          value={num(
            (evaluations ?? []).reduce(
              (s, e) => s + Number(e.responses ?? 0),
              0,
            ),
          )}
          detail={`Average score ${avgScore} / 5 across scored evaluations`}
          icon={<Users className="size-4" />}
        />
      </div>

      <Tabs defaultValue="indicators">
        <TabsList className="h-8">
          <TabsTrigger value="indicators" className="text-xs">
            Indicator framework
          </TabsTrigger>
          <TabsTrigger value="evaluations" className="text-xs">
            Evaluations
          </TabsTrigger>
        </TabsList>

        <TabsContent value="indicators" className="mt-3 space-y-3">
          <EntityManager
            entity="indicators"
            singular="Indicator"
            plural="Indicators"
            rows={indicators}
            fields={indicatorFields}
            filters={[
              {
                field: "level",
                label: "Results level",
                options: opt(["output", "outcome", "impact"]),
              },
            ]}
            columns={[
              {
                key: "name",
                header: "Indicator",
                render: (row) => (
                  <span className="font-medium">{row.name as string}</span>
                ),
              },
              {
                key: "level",
                header: "Level",
                render: (row) => <StatusPill value={row.level as string} />,
              },
              {
                key: "projectId",
                header: "Scope",
                hideOnMobile: true,
                render: (row) => projectName(row.projectId),
              },
              {
                key: "target",
                header: "Target",
                align: "right",
                render: (row) =>
                  `${num(row.target as number)} ${row.unit as string}`,
              },
              {
                key: "current",
                header: "Current",
                align: "right",
                render: (row) =>
                  `${num(row.current as number)} ${row.unit as string}`,
              },
              {
                key: "dataSource",
                header: "Source",
                render: (row) =>
                  row.dataSource ? (
                    <span className="text-[11.5px] text-emerald-700 dark:text-emerald-400">
                      Recorded
                    </span>
                  ) : (
                    <span className="text-[11.5px] text-amber-700 dark:text-amber-400">
                      Missing
                    </span>
                  ),
              },
            ]}
            detailExtra={(row) => (
              <div className="space-y-2 text-[11px]">
                <div>
                  <p className="label-eyebrow mb-1 text-muted-foreground">
                    Progress against target
                  </p>
                  <Meter value={progress(row)} max={100} />
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Baseline {num(row.baseline as number)} → current{" "}
                    {num(row.current as number)} → target{" "}
                    {num(row.target as number)} {row.unit as string}
                  </p>
                </div>
                <p>
                  <span className="text-muted-foreground">Results level:</span>{" "}
                  {titleCase(row.level as string)}
                </p>
                <p>
                  <span className="text-muted-foreground">Source:</span>{" "}
                  {(row.dataSource as string) ??
                    "No source recorded — verify before reporting"}
                </p>
                <p>
                  <span className="text-muted-foreground">Frequency:</span>{" "}
                  {(row.frequency as string) ?? "Not set"}
                </p>
                {row.notes && (
                  <p className="leading-5">{row.notes as string}</p>
                )}
                <p className="text-[11px] leading-4 text-muted-foreground">
                  Progress is calculated against the recorded baseline and
                  target. Non-additive units are not consolidated into a single
                  portfolio score.
                </p>
              </div>
            )}
          />

          <div className="grid gap-2 md:grid-cols-2">
            {(indicators ?? []).slice(0, 6).map((indicator) => (
              <div
                key={indicator._id as string}
                className="border border-border bg-card p-3"
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <p className="truncate text-[11px] font-medium">
                    {indicator.name as string}
                  </p>
                  <StatusPill value={indicator.level as string} />
                </div>
                <Meter value={progress(indicator)} max={100} />
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {num(indicator.current as number)} of{" "}
                  {num(indicator.target as number)} {indicator.unit as string} ·{" "}
                  {Math.round(progress(indicator))}% of target path
                </p>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="evaluations" className="mt-3">
          <EntityManager
            entity="evaluations"
            singular="Evaluation"
            plural="Evaluations"
            rows={evaluations}
            fields={evaluationFields}
            filters={[
              {
                field: "status",
                label: "Status",
                options: opt(["draft", "open", "closed", "published"]),
              },
            ]}
            columns={[
              {
                key: "title",
                header: "Evaluation",
                render: (row) => (
                  <span className="font-medium">{row.title as string}</span>
                ),
              },
              {
                key: "type",
                header: "Type",
                render: (row) => titleCase(row.type as string),
              },
              {
                key: "dueDate",
                header: "Due",
                hideOnMobile: true,
                render: (row) => date(row.dueDate as number),
              },
              { key: "responses", header: "Responses", align: "right" },
              {
                key: "averageScore",
                header: "Score",
                align: "right",
                render: (row) =>
                  row.averageScore ? `${row.averageScore} / 5` : "—",
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
            ]}
            detailExtra={(row) => (
              <div className="space-y-2 text-[11px]">
                <p>
                  <span className="text-muted-foreground">Scope:</span>{" "}
                  {row.projectId
                    ? projectName(row.projectId)
                    : "Portfolio-level"}
                </p>
                <p>
                  <span className="text-muted-foreground">Responses:</span>{" "}
                  {num(row.responses as number)}
                </p>
                <p>
                  <span className="text-muted-foreground">Average score:</span>{" "}
                  {row.averageScore ? `${row.averageScore} / 5` : "Not scored"}
                </p>
                <div>
                  <p className="label-eyebrow text-muted-foreground">
                    Findings and notes
                  </p>
                  <p className="mt-0.5 leading-5">
                    {(row.notes as string) ?? "No findings recorded yet."}
                  </p>
                </div>
              </div>
            )}
          />
        </TabsContent>
      </Tabs>

      <SummaryStrip
        items={[
          {
            label: "Output indicators",
            value: num(
              (indicators ?? []).filter((i) => i.level === "output").length,
            ),
          },
          {
            label: "Outcome indicators",
            value: num(
              (indicators ?? []).filter((i) => i.level === "outcome").length,
            ),
          },
          {
            label: "Impact indicators",
            value: num(
              (indicators ?? []).filter((i) => i.level === "impact").length,
            ),
          },
          {
            label: "Evaluations open",
            value: num(
              (evaluations ?? []).filter((e) => e.status === "open").length,
            ),
          },
          {
            label: "Published evaluations",
            value: num(
              (evaluations ?? []).filter((e) => e.status === "published")
                .length,
            ),
          },
        ]}
      />
    </div>
  );
}
