import {
  MetricTile,
  PageHeader,
  Panel,
  StatusPill,
  SummaryStrip,
} from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import { date, dateTime, KES, num, pct, titleCase } from "@/lib/format";
import { escapeHtml, printHtml } from "@/lib/print";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  Gauge,
  GitBranch,
  Printer,
  Save,
  ShieldAlert,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

type Baseline = {
  revenueTarget: number;
  deliveryCost: number;
  projectedMargin: number;
  weightedPipeline: number;
  outstandingReceivables: number;
  committedPayables: number;
  activeProjects: number;
  delayedProjects: number;
};

type Assumptions = {
  revenueChangePct: number;
  costChangePct: number;
  delayWeeks: number;
  hiringCount: number;
};

function model(baseline: Baseline, assumptions: Assumptions) {
  const revenue =
    baseline.revenueTarget * (1 + assumptions.revenueChangePct / 100);
  const cost =
    baseline.deliveryCost * (1 + assumptions.costChangePct / 100) +
    assumptions.hiringCount * 1_200_000 +
    assumptions.delayWeeks * 45_000;
  const margin = revenue - cost;
  const marginPct = revenue > 0 ? (margin / revenue) * 100 : 0;
  const coverage =
    cost > 0 ? (revenue + baseline.weightedPipeline * 0.35) / cost : 0;
  return {
    revenue,
    cost,
    margin,
    marginPct,
    coverage,
    assumptionCost:
      assumptions.hiringCount * 1_200_000 + assumptions.delayWeeks * 45_000,
  };
}

const severityRank = (severity: string) =>
  severity === "critical"
    ? 4
    : severity === "high"
      ? 3
      : severity === "medium"
        ? 2
        : 1;

export default function Intelligence() {
  const data = useQuery(api.intelligence.overview);
  const saveScenario = useMutation(api.intelligence.saveScenario);
  const deleteScenario = useMutation(api.intelligence.deleteScenario);
  const [tab, setTab] = useState("forecast");
  const [signalFilter, setSignalFilter] = useState("all");
  const [assumptions, setAssumptions] = useState<Assumptions>({
    revenueChangePct: 0,
    costChangePct: 0,
    delayWeeks: 0,
    hiringCount: 0,
  });
  const [scenarioName, setScenarioName] = useState("");
  const [scenarioDescription, setScenarioDescription] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  if (!data) {
    return (
      <p className="text-xs text-muted-foreground">Reading the forward view…</p>
    );
  }

  const finance = data.permissions.finance;
  const baseline = data.baseline as Baseline | null;
  const current = baseline ? model(baseline, assumptions) : null;
  const base = baseline
    ? model(baseline, {
        revenueChangePct: 0,
        costChangePct: 0,
        delayWeeks: 0,
        hiringCount: 0,
      })
    : null;
  const marginDelta = current && base ? current.margin - base.margin : 0;
  const forecastWeeks = data.forecast.weeks;
  const maxFlow = Math.max(
    ...forecastWeeks.flatMap((week) => [week.inflow, week.outflow]),
    1,
  );
  const maxCumulative = Math.max(
    ...forecastWeeks.map((week) => Math.abs(week.cumulative)),
    1,
  );
  const filteredSignals = data.signals.filter(
    (signal) => signalFilter === "all" || signal.severity === signalFilter,
  );

  const printBoardPack = () => {
    let body = `<div class="notice">Generated ${escapeHtml(dateTime(data.generatedAt))} from live GatherOS records. This is a management decision pack, not a statutory financial statement. Forecast values are directional and must be verified before external use.</div>`;
    if (baseline && current) {
      body += `<h2>Portfolio position</h2><div class="grid">
        <div><div class="label">Revenue target</div>${escapeHtml(KES(baseline.revenueTarget))}</div>
        <div><div class="label">Delivery cost</div>${escapeHtml(KES(baseline.deliveryCost))}</div>
        <div><div class="label">Scenario margin</div>${escapeHtml(KES(current.margin))} (${escapeHtml(pct(current.marginPct))})</div>
        <div><div class="label">Weighted pipeline</div>${escapeHtml(KES(baseline.weightedPipeline))}</div>
        <div><div class="label">Outstanding receivables</div>${escapeHtml(KES(baseline.outstandingReceivables))}</div>
        <div><div class="label">Committed payables</div>${escapeHtml(KES(baseline.committedPayables))}</div>
        <div><div class="label">Active projects</div>${baseline.activeProjects}</div>
        <div><div class="label">Projects off track</div>${baseline.delayedProjects}</div>
      </div><h2>Scenario tested</h2><table><thead><tr><th>Assumption</th><th class="right">Value</th></tr></thead><tbody>
        <tr><td>Revenue change</td><td class="right">${escapeHtml(pct(assumptions.revenueChangePct))}</td></tr>
        <tr><td>Cost change</td><td class="right">${escapeHtml(pct(assumptions.costChangePct))}</td></tr>
        <tr><td>Delivery delay</td><td class="right">${assumptions.delayWeeks} weeks</td></tr>
        <tr><td>Additional hires</td><td class="right">${assumptions.hiringCount}</td></tr>
        <tr><td>Scenario revenue</td><td class="right">${escapeHtml(KES(current.revenue))}</td></tr>
        <tr><td>Scenario cost</td><td class="right">${escapeHtml(KES(current.cost))}</td></tr>
        <tr><td>Scenario margin</td><td class="right">${escapeHtml(KES(current.margin))}</td></tr>
      </tbody></table>`;
    }
    if (finance && forecastWeeks.length) {
      body += `<h2>13-week cash movement</h2><table><thead><tr><th>Week</th><th class="right">Inflow</th><th class="right">Outflow</th><th class="right">Net</th><th class="right">Cumulative</th></tr></thead><tbody>
        ${forecastWeeks.map((week) => `<tr><td>${escapeHtml(week.label)}</td><td class="right">${escapeHtml(KES(week.inflow))}</td><td class="right">${escapeHtml(KES(week.outflow))}</td><td class="right">${escapeHtml(KES(week.net))}</td><td class="right">${escapeHtml(KES(week.cumulative))}</td></tr>`).join("")}
      </tbody></table><p class="small muted">${escapeHtml(data.forecast.note)}</p>`;
    }
    body += `<h2>Decision signals</h2><table><thead><tr><th>Severity</th><th>Category</th><th>Signal</th><th>Detail</th><th>Due</th></tr></thead><tbody>
      ${data.signals
        .slice(0, 20)
        .map(
          (signal) =>
            `<tr><td>${escapeHtml(titleCase(signal.severity))}</td><td>${escapeHtml(signal.category)}</td><td>${escapeHtml(signal.title)}</td><td>${escapeHtml(signal.detail)}</td><td>${escapeHtml(signal.dueDate ? date(signal.dueDate) : "—")}</td></tr>`,
        )
        .join("")}
    </tbody></table>`;
    if (printHtml("Board decision pack", body))
      toast.success("Board pack opened for printing");
    else toast.error("Allow pop-ups to print the board pack.");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Phase three · decision intelligence"
        title="Forward view"
        description="A deterministic forward view of cash, portfolio scenarios and the signals that need a decision. Every figure comes from the records your role can open."
        actions={
          <>
            <StatusPill value="restricted" label="Record-grounded" />
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={printBoardPack}
            >
              <Printer className="size-3.5" /> Board pack
            </Button>
          </>
        }
      />

      <div className="panel-shadow relative overflow-hidden rounded-2xl border border-[#155F8D]/20 bg-[linear-gradient(115deg,#071B15_0%,#0D3B2E_46%,#154C6C_100%)] p-5 text-white">
        <div className="pointer-events-none absolute -top-28 right-10 size-72 rounded-full bg-[#8CCFF2]/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/4 size-64 rounded-full bg-[#8CE6C3]/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[10.5px] font-semibold tracking-[0.16em] text-[#8CCFF2] uppercase">
              The decision layer
            </p>
            <h2 className="font-display mt-2 max-w-2xl text-2xl leading-tight font-semibold tracking-[-0.035em] sm:text-3xl">
              See the next thirteen weeks before they arrive.
            </h2>
            <p className="mt-2 max-w-2xl text-[12px] leading-5 text-white/60">
              Cash movement, margin scenarios and delivery risks in one forward
              view. Test assumptions, save the version the team wants to pursue,
              and print a board-ready pack.
            </p>
            <p className="mt-3 text-[10px] text-white/35">
              Generated {dateTime(data.generatedAt)} · updates as records change
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              {
                label: "Critical",
                value: data.counts.critical,
                tone: "text-[#F5B7B0]",
              },
              {
                label: "High",
                value: data.counts.high,
                tone: "text-[#F5D7A1]",
              },
              {
                label: "Signals",
                value: data.counts.signals,
                tone: "text-[#B8F1D9]",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-white/10 bg-white/[0.045] px-3 py-2.5"
              >
                <p
                  className={cn(
                    "font-display text-xl font-semibold tabular-nums",
                    item.tone,
                  )}
                >
                  {item.value}
                </p>
                <p className="text-[9px] uppercase tracking-[0.1em] text-white/40">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Forecast inflow"
          value={
            finance ? KES(data.forecast.totals.inflow, true) : "Restricted"
          }
          detail={
            finance
              ? "Open invoice balances by due date"
              : "Finance access required"
          }
          tone={data.forecast.totals.inflow > 0 ? "positive" : "neutral"}
          icon={<TrendingUp className="size-4" />}
        />
        <MetricTile
          label="Forecast outflow"
          value={
            finance ? KES(data.forecast.totals.outflow, true) : "Restricted"
          }
          detail={
            finance
              ? "Open orders and submitted expenses"
              : "Finance access required"
          }
          tone={data.forecast.totals.outflow > 0 ? "warning" : "neutral"}
          icon={<TrendingDown className="size-4" />}
        />
        <MetricTile
          label="Net movement"
          value={finance ? KES(data.forecast.totals.net, true) : "Restricted"}
          detail={
            finance
              ? "Thirteen-week directional movement"
              : "Finance access required"
          }
          tone={(data.forecast.totals.net ?? 0) >= 0 ? "positive" : "danger"}
          icon={<Banknote className="size-4" />}
        />
        <MetricTile
          label="Decision signals"
          value={num(data.counts.signals)}
          detail={`${data.counts.critical} critical · ${data.counts.high} high`}
          tone={
            data.counts.critical > 0
              ? "danger"
              : data.counts.high > 0
                ? "warning"
                : "positive"
          }
          icon={<Gauge className="size-4" />}
        />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-auto w-full justify-start overflow-x-auto rounded-xl border border-border/70 bg-card p-1">
          <TabsTrigger
            value="forecast"
            className="h-9 gap-1.5 rounded-lg px-3 text-[11.5px]"
          >
            <BarChart3 className="size-3.5" /> Cash forecast
          </TabsTrigger>
          <TabsTrigger
            value="scenarios"
            className="h-9 gap-1.5 rounded-lg px-3 text-[11.5px]"
          >
            <GitBranch className="size-3.5" /> Scenario planner
          </TabsTrigger>
          <TabsTrigger
            value="signals"
            className="h-9 gap-1.5 rounded-lg px-3 text-[11.5px]"
          >
            <ShieldAlert className="size-3.5" /> Decision signals
          </TabsTrigger>
          <TabsTrigger
            value="pack"
            className="h-9 gap-1.5 rounded-lg px-3 text-[11.5px]"
          >
            <Printer className="size-3.5" /> Board pack
          </TabsTrigger>
        </TabsList>

        <TabsContent value="forecast" className="mt-4 space-y-4">
          {!finance ? (
            <Panel>
              <div className="flex flex-col items-center py-10 text-center">
                <span className="flex size-11 items-center justify-center rounded-full border border-border bg-secondary/40 text-muted-foreground">
                  <Banknote className="size-5" />
                </span>
                <p className="font-display mt-3 text-base font-semibold">
                  Financial forecast restricted
                </p>
                <p className="mt-1 max-w-md text-[11.5px] leading-5 text-muted-foreground">
                  Your role can use delivery and governance intelligence.
                  Cash-movement values require finance read access.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() => setTab("signals")}
                >
                  View decision signals
                </Button>
              </div>
            </Panel>
          ) : (
            <>
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
                <Panel
                  title="Thirteen-week cash movement"
                  description="Inflows from open invoices; outflows from open purchase orders and submitted expenses."
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-3 text-[10px] text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <span className="size-2 rounded-sm bg-[#0B6B4F]" />{" "}
                        Inflow
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="size-2 rounded-sm bg-[#155F8D]" />{" "}
                        Outflow
                      </span>
                    </div>
                    <div className="space-y-2">
                      {forecastWeeks.map((week) => (
                        <div
                          key={week.start}
                          className="grid grid-cols-[70px_1fr_88px] items-center gap-2"
                        >
                          <span className="text-[10.5px] font-medium">
                            {week.label}
                          </span>
                          <div className="flex h-6 items-center gap-0.5 overflow-hidden rounded bg-secondary/30 px-0.5">
                            <span
                              className="h-3 rounded-sm bg-[#0B6B4F]"
                              style={{
                                width: `${Math.max(1, (week.inflow / maxFlow) * 52)}%`,
                              }}
                              title={`Inflow ${KES(week.inflow)}`}
                            />
                            <span
                              className="h-3 rounded-sm bg-[#155F8D]"
                              style={{
                                width: `${Math.max(1, (week.outflow / maxFlow) * 52)}%`,
                              }}
                              title={`Outflow ${KES(week.outflow)}`}
                            />
                          </div>
                          <span
                            className={cn(
                              "text-right text-[10.5px] tabular-nums",
                              week.net >= 0
                                ? "text-emerald-700 dark:text-emerald-400"
                                : "text-red-700 dark:text-red-400",
                            )}
                          >
                            {week.net >= 0 ? "+" : ""}
                            {KES(week.net, true)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="border-t border-border pt-3">
                      <div className="flex items-center justify-between text-[10.5px] text-muted-foreground">
                        <span>Cumulative net movement</span>
                        <span className="font-medium text-foreground">
                          {KES(data.forecast.totals.net, true)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-secondary">
                        {forecastWeeks.map((week) => (
                          <span
                            key={week.start}
                            className={cn(
                              "h-full flex-1 border-r border-background/30 last:border-0",
                              week.net >= 0 ? "bg-[#0B6B4F]" : "bg-[#C47F5C]",
                            )}
                            style={{
                              opacity: Math.max(
                                0.2,
                                Math.abs(week.cumulative) / maxCumulative,
                              ),
                            }}
                            title={`${week.label}: ${KES(week.cumulative)}`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </Panel>

                <Panel
                  title="Cash position"
                  description="The working-capital items behind the forecast."
                >
                  <div className="space-y-2">
                    {[
                      {
                        label: "Open receivables",
                        value: KES(data.forecast.totals.receivables, true),
                        detail: "Unpaid invoice balances",
                        icon: ArrowDownRight,
                      },
                      {
                        label: "Committed payables",
                        value: KES(data.forecast.totals.payables, true),
                        detail: "Open purchase orders",
                        icon: ArrowUpRight,
                      },
                      {
                        label: "Net working capital",
                        value: KES(
                          data.forecast.totals.receivables -
                            data.forecast.totals.payables,
                          true,
                        ),
                        detail: "Receivables less committed payables",
                        icon: Banknote,
                      },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="flex items-start gap-2.5 rounded-xl border border-border px-3 py-2.5"
                      >
                        <span className="mt-0.5 flex size-7 items-center justify-center rounded-lg bg-secondary/50 text-[#155F8D] dark:text-[#8CCFF2]">
                          <item.icon className="size-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] text-muted-foreground">
                            {item.label}
                          </p>
                          <p className="font-display mt-0.5 text-base font-semibold tabular-nums">
                            {item.value}
                          </p>
                          <p className="text-[9.5px] text-muted-foreground">
                            {item.detail}
                          </p>
                        </div>
                      </div>
                    ))}
                    <p className="pt-1 text-[10px] leading-4 text-muted-foreground">
                      {data.forecast.note}
                    </p>
                  </div>
                </Panel>
              </div>

              <Panel
                title="Weekly detail"
                description="The exact amounts behind each bar, including cumulative movement."
                bodyClassName="p-0"
              >
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-border bg-secondary/25 text-[9.5px] uppercase tracking-[0.08em] text-muted-foreground">
                        <th className="px-3 py-2 font-semibold">Week</th>
                        <th className="px-3 py-2 font-semibold">Period</th>
                        <th className="px-3 py-2 text-right font-semibold">
                          Inflow
                        </th>
                        <th className="px-3 py-2 text-right font-semibold">
                          Outflow
                        </th>
                        <th className="px-3 py-2 text-right font-semibold">
                          Net
                        </th>
                        <th className="px-3 py-2 text-right font-semibold">
                          Cumulative
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {forecastWeeks.map((week) => (
                        <tr key={week.start} className="hover:bg-secondary/20">
                          <td className="px-3 py-2 font-medium">
                            {week.label}
                          </td>
                          <td className="px-3 py-2 text-muted-foreground">
                            {date(week.start)} – {date(week.end)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {KES(week.inflow, true)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {KES(week.outflow, true)}
                          </td>
                          <td
                            className={cn(
                              "px-3 py-2 text-right tabular-nums",
                              week.net >= 0
                                ? "text-emerald-700 dark:text-emerald-400"
                                : "text-red-700 dark:text-red-400",
                            )}
                          >
                            {KES(week.net, true)}
                          </td>
                          <td
                            className={cn(
                              "px-3 py-2 text-right font-medium tabular-nums",
                              week.cumulative >= 0
                                ? "text-foreground"
                                : "text-red-700 dark:text-red-400",
                            )}
                          >
                            {KES(week.cumulative, true)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </>
          )}
        </TabsContent>

        <TabsContent value="scenarios" className="mt-4 space-y-4">
          {!baseline || !current || !base ? (
            <Panel>
              <div className="flex flex-col items-center py-10 text-center">
                <span className="flex size-11 items-center justify-center rounded-full border border-border bg-secondary/40 text-muted-foreground">
                  <GitBranch className="size-5" />
                </span>
                <p className="font-display mt-3 text-base font-semibold">
                  Scenario planning needs finance access
                </p>
                <p className="mt-1 max-w-md text-[11.5px] leading-5 text-muted-foreground">
                  Portfolio targets, delivery costs and pipeline weighting are
                  financial values. Ask a finance manager to run this scenario.
                </p>
              </div>
            </Panel>
          ) : (
            <>
              <div className="grid gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
                <Panel
                  title="Test an assumption"
                  description="Move the dials to see the portfolio effect. Nothing is committed until you save a scenario."
                >
                  <div className="space-y-5">
                    {[
                      {
                        key: "revenueChangePct" as const,
                        label: "Revenue change",
                        value: assumptions.revenueChangePct,
                        min: -50,
                        max: 100,
                        step: 5,
                        suffix: "%",
                      },
                      {
                        key: "costChangePct" as const,
                        label: "Delivery cost change",
                        value: assumptions.costChangePct,
                        min: -30,
                        max: 100,
                        step: 5,
                        suffix: "%",
                      },
                      {
                        key: "delayWeeks" as const,
                        label: "Delivery delay",
                        value: assumptions.delayWeeks,
                        min: 0,
                        max: 16,
                        step: 1,
                        suffix: "w",
                      },
                      {
                        key: "hiringCount" as const,
                        label: "Additional hires",
                        value: assumptions.hiringCount,
                        min: 0,
                        max: 12,
                        step: 1,
                        suffix: "",
                      },
                    ].map((control) => (
                      <div key={control.key}>
                        <div className="flex items-center justify-between">
                          <Label className="text-[11px]">{control.label}</Label>
                          <span className="rounded-md border border-border bg-secondary/40 px-1.5 py-0.5 font-mono text-[10.5px] font-medium">
                            {control.value}
                            {control.suffix}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={control.min}
                          max={control.max}
                          step={control.step}
                          value={control.value}
                          onChange={(event) =>
                            setAssumptions((currentAssumptions) => ({
                              ...currentAssumptions,
                              [control.key]: Number(event.target.value),
                            }))
                          }
                          className="mt-2 h-1.5 w-full cursor-pointer accent-[#0B6B4F]"
                        />
                        <div className="mt-0.5 flex justify-between text-[9px] text-muted-foreground">
                          <span>
                            {control.min}
                            {control.suffix}
                          </span>
                          <span>
                            {control.max}
                            {control.suffix}
                          </span>
                        </div>
                      </div>
                    ))}
                    <div className="rounded-xl border border-border bg-secondary/25 px-3 py-2.5 text-[10px] leading-4 text-muted-foreground">
                      Model assumptions: one additional hire carries KES 1.2M
                      annual cost; each delivery week adds KES 45,000 of standby
                      cost. Weighted pipeline contributes at 35% toward cost
                      coverage.
                    </div>
                  </div>
                </Panel>

                <div className="space-y-4">
                  <Panel
                    title="Scenario result"
                    description="Compared with the current portfolio plan."
                  >
                    <div className="grid gap-2 sm:grid-cols-3">
                      {[
                        {
                          label: "Scenario revenue",
                          value: KES(current.revenue, true),
                          detail: `Base ${KES(base.revenue, true)}`,
                        },
                        {
                          label: "Scenario cost",
                          value: KES(current.cost, true),
                          detail: `Base ${KES(base.cost, true)}`,
                        },
                        {
                          label: "Scenario margin",
                          value: KES(current.margin, true),
                          detail: `${marginDelta >= 0 ? "+" : ""}${KES(marginDelta, true)} vs plan`,
                          danger: current.margin < 0,
                        },
                      ].map((card) => (
                        <div
                          key={card.label}
                          className={cn(
                            "rounded-xl border px-3 py-2.5",
                            card.danger
                              ? "border-red-600/20 bg-red-500/5"
                              : "border-[#0B6B4F]/20 bg-[#0B6B4F]/5",
                          )}
                        >
                          <p className="text-[9.5px] uppercase tracking-[0.08em] text-muted-foreground">
                            {card.label}
                          </p>
                          <p
                            className={cn(
                              "font-display mt-1 text-lg font-semibold tabular-nums",
                              card.danger
                                ? "text-red-700 dark:text-red-400"
                                : "text-emerald-700 dark:text-emerald-400",
                            )}
                          >
                            {card.value}
                          </p>
                          <p className="mt-0.5 text-[9.5px] text-muted-foreground">
                            {card.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 grid gap-2 border-t border-border pt-3 text-[11px] sm:grid-cols-3">
                      <div>
                        <p className="text-muted-foreground">Margin rate</p>
                        <p className="font-display text-base font-semibold tabular-nums">
                          {pct(current.marginPct)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">
                          Pipeline coverage
                        </p>
                        <p className="font-display text-base font-semibold tabular-nums">
                          {current.coverage.toFixed(2)}×
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">
                          Cost of assumptions
                        </p>
                        <p className="font-display text-base font-semibold tabular-nums">
                          {KES(current.assumptionCost, true)}
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 text-[10px] leading-4 text-muted-foreground">
                      This is a deterministic planning model, not a forecast of
                      certainty. It does not change live records.
                    </p>
                  </Panel>

                  <Panel
                    title="Save this scenario"
                    description="Give the team a named version they can return to."
                  >
                    <div className="space-y-2">
                      <Input
                        value={scenarioName}
                        onChange={(event) =>
                          setScenarioName(event.target.value)
                        }
                        placeholder="e.g. Conservative Q1 · delayed Summit"
                        className="h-9 text-xs"
                      />
                      <Textarea
                        value={scenarioDescription}
                        onChange={(event) =>
                          setScenarioDescription(event.target.value)
                        }
                        rows={2}
                        placeholder="What is this scenario testing?"
                        className="text-xs"
                      />
                      <Button
                        size="sm"
                        className="gap-1.5"
                        disabled={busy !== null || !scenarioName.trim()}
                        onClick={async () => {
                          setBusy("save");
                          try {
                            await saveScenario({
                              name: scenarioName,
                              description: scenarioDescription || undefined,
                              ...assumptions,
                            });
                            setScenarioName("");
                            setScenarioDescription("");
                            toast.success("Scenario saved");
                          } catch (error) {
                            toast.error(
                              error instanceof Error
                                ? error.message
                                : "Could not save the scenario",
                            );
                          } finally {
                            setBusy(null);
                          }
                        }}
                      >
                        <Save className="size-3.5" />{" "}
                        {busy === "save" ? "Saving…" : "Save scenario"}
                      </Button>
                    </div>
                  </Panel>
                </div>
              </div>

              <Panel
                title="Saved scenarios"
                description="Apply a saved version back to the planner or remove it."
                bodyClassName="p-0"
              >
                <div className="divide-y divide-border">
                  {data.scenarios.map((scenario) => (
                    <div
                      key={scenario._id}
                      className="flex flex-wrap items-center gap-2 px-3 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[12px] font-semibold">
                          {scenario.name}
                        </p>
                        <p className="text-[10.5px] text-muted-foreground">
                          Rev {scenario.revenueChangePct >= 0 ? "+" : ""}
                          {scenario.revenueChangePct}% · cost{" "}
                          {scenario.costChangePct >= 0 ? "+" : ""}
                          {scenario.costChangePct}% · delay{" "}
                          {scenario.delayWeeks}w · {scenario.hiringCount} hires
                          {scenario.description
                            ? ` · ${scenario.description}`
                            : ""}
                        </p>
                        <p className="text-[9.5px] text-muted-foreground/70">
                          {scenario.createdByName} · {date(scenario.createdAt)}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[10.5px]"
                        onClick={() => {
                          setAssumptions({
                            revenueChangePct: scenario.revenueChangePct,
                            costChangePct: scenario.costChangePct,
                            delayWeeks: scenario.delayWeeks,
                            hiringCount: scenario.hiringCount,
                          });
                          toast.success(`Applied ${scenario.name}`);
                        }}
                      >
                        Apply
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-red-700 hover:bg-red-50 dark:text-red-300"
                        disabled={busy !== null}
                        onClick={async () => {
                          if (
                            !window.confirm(
                              `Delete the scenario "${scenario.name}"?`,
                            )
                          )
                            return;
                          setBusy(`delete:${scenario._id}`);
                          try {
                            await deleteScenario({ id: scenario._id });
                            toast.success("Scenario deleted");
                          } catch (error) {
                            toast.error(
                              error instanceof Error
                                ? error.message
                                : "Could not delete the scenario",
                            );
                          } finally {
                            setBusy(null);
                          }
                        }}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                  {data.scenarios.length === 0 && (
                    <p className="px-3 py-8 text-center text-[11.5px] text-muted-foreground">
                      No saved scenarios yet. Test an assumption above and save
                      the version worth discussing.
                    </p>
                  )}
                </div>
              </Panel>
            </>
          )}
        </TabsContent>

        <TabsContent value="signals" className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {["all", "critical", "high", "medium", "low"].map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setSignalFilter(filter)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[10.5px] font-medium capitalize transition-colors",
                  signalFilter === filter
                    ? "border-[#155F8D]/30 bg-[#155F8D]/10 text-[#155F8D] dark:text-[#8CCFF2]"
                    : "border-border text-muted-foreground hover:border-foreground/20",
                )}
              >
                {filter === "all"
                  ? `All ${data.signals.length}`
                  : `${filter} ${data.signals.filter((signal) => signal.severity === filter).length}`}
              </button>
            ))}
          </div>

          <Panel
            title="Signals needing a decision"
            description="Sorted by severity and due date. Each links back to the source record."
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {filteredSignals.map((signal) => (
                <Link
                  key={signal.id}
                  to={signal.href}
                  className="group flex items-start gap-3 px-3 py-3 transition-colors hover:bg-secondary/25"
                >
                  <span
                    className={cn(
                      "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border",
                      signal.severity === "critical"
                        ? "border-red-600/20 bg-red-500/10 text-red-700 dark:text-red-300"
                        : signal.severity === "high"
                          ? "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                          : "border-[#155F8D]/20 bg-[#155F8D]/10 text-[#155F8D] dark:text-[#8CCFF2]",
                    )}
                  >
                    {signal.severity === "critical" ? (
                      <CircleAlert className="size-4" />
                    ) : signal.category === "Delivery" ? (
                      <CalendarClock className="size-4" />
                    ) : signal.category === "Cash" ? (
                      <Banknote className="size-4" />
                    ) : (
                      <ShieldAlert className="size-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[12px] font-semibold">
                        {signal.title}
                      </span>
                      <StatusPill value={signal.severity} />
                      <span className="rounded-full border border-border px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-muted-foreground">
                        {signal.category}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
                      {signal.detail}
                    </p>
                    <p className="mt-0.5 text-[9.5px] text-muted-foreground/65">
                      {signal.dueDate ? `Due ${date(signal.dueDate)} · ` : ""}
                      {titleCase(signal.category)} signal
                    </p>
                  </div>
                  <ArrowUpRight className="mt-2 size-3.5 shrink-0 text-muted-foreground/35 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-muted-foreground" />
                </Link>
              ))}
              {filteredSignals.length === 0 && (
                <p className="px-3 py-10 text-center text-[11.5px] text-muted-foreground">
                  No signals in this severity band.
                </p>
              )}
            </div>
          </Panel>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Delivery",
                detail: "Overdue tasks and unhealthy projects",
                value: data.signals.filter((signal) =>
                  ["Delivery", "Portfolio"].includes(signal.category),
                ).length,
                icon: Target,
              },
              {
                label: "Cash",
                detail: "Overdue invoice balances",
                value: data.signals.filter(
                  (signal) => signal.category === "Cash",
                ).length,
                icon: Banknote,
              },
              {
                label: "Governance",
                detail: "Contracts, compliance and risks",
                value: data.signals.filter((signal) =>
                  ["Governance", "Compliance", "Risk"].includes(
                    signal.category,
                  ),
                ).length,
                icon: ShieldAlert,
              },
              {
                label: "Supply",
                detail: "Supplier compliance reviews",
                value: data.signals.filter(
                  (signal) => signal.category === "Supply",
                ).length,
                icon: Users,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-border bg-card px-3 py-3"
              >
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    {item.label}
                  </p>
                  <item.icon className="size-3.5 text-[#155F8D]" />
                </div>
                <p className="font-display mt-1 text-xl font-semibold tabular-nums">
                  {item.value}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="pack" className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
            <Panel
              title="Board decision pack"
              description="A print-ready summary of the portfolio, cash view, tested scenario and top signals."
            >
              <div className="space-y-4">
                <div className="rounded-xl border border-border bg-secondary/20 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    What the pack contains
                  </p>
                  <div className="mt-2 space-y-1.5 text-[11px]">
                    {[
                      "Portfolio revenue, cost and projected margin",
                      "Thirteen-week directional cash movement",
                      "The scenario currently tested in the planner",
                      "The highest-severity delivery, cash and governance signals",
                      "Management-reporting caveats and record provenance",
                    ].map((item) => (
                      <p key={item} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 size-3 shrink-0 text-emerald-600" />{" "}
                        {item}
                      </p>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-border px-3 py-2">
                    <p className="text-[9.5px] uppercase tracking-[0.08em] text-muted-foreground">
                      Scenario tested
                    </p>
                    <p className="mt-1 text-[11px] font-semibold">
                      {assumptions.revenueChangePct >= 0 ? "+" : ""}
                      {assumptions.revenueChangePct}% revenue ·{" "}
                      {assumptions.costChangePct >= 0 ? "+" : ""}
                      {assumptions.costChangePct}% cost
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {assumptions.delayWeeks}w delay ·{" "}
                      {assumptions.hiringCount} hires
                    </p>
                  </div>
                  <div className="rounded-xl border border-border px-3 py-2">
                    <p className="text-[9.5px] uppercase tracking-[0.08em] text-muted-foreground">
                      Scenario margin
                    </p>
                    <p
                      className={cn(
                        "mt-1 font-display text-lg font-semibold tabular-nums",
                        (current?.margin ?? 0) >= 0
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-red-700 dark:text-red-400",
                      )}
                    >
                      {current ? KES(current.margin, true) : "Restricted"}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {current
                        ? pct(current.marginPct)
                        : "Finance access required"}
                    </p>
                  </div>
                </div>
                <Button className="w-full gap-1.5" onClick={printBoardPack}>
                  <Printer className="size-3.5" /> Open print-ready board pack
                </Button>
                <p className="text-[10px] leading-4 text-muted-foreground">
                  Opens a formatted A4 document in a new window. The pack is
                  generated from live records at the moment you print it.
                </p>
              </div>
            </Panel>

            <Panel title="Top signals in this pack" bodyClassName="p-0">
              <div className="divide-y divide-border">
                {data.signals
                  .slice()
                  .sort(
                    (a, b) =>
                      severityRank(b.severity) - severityRank(a.severity),
                  )
                  .slice(0, 6)
                  .map((signal) => (
                    <div key={signal.id} className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <StatusPill value={signal.severity} />
                        <span className="text-[9px] uppercase tracking-wide text-muted-foreground">
                          {signal.category}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] font-medium">
                        {signal.title}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {signal.detail}
                      </p>
                    </div>
                  ))}
                {data.signals.length === 0 && (
                  <p className="px-3 py-8 text-center text-[11px] text-muted-foreground">
                    No decision signals right now.
                  </p>
                )}
              </div>
            </Panel>
          </div>
        </TabsContent>
      </Tabs>

      <SummaryStrip
        items={[
          {
            label: "Active projects",
            value: num(baseline?.activeProjects ?? data.counts.projects),
          },
          {
            label: "Off track",
            value: num(baseline?.delayedProjects ?? 0),
            tone: (baseline?.delayedProjects ?? 0) > 0 ? "warning" : "positive",
          },
          {
            label: "Critical signals",
            value: num(data.counts.critical),
            tone: data.counts.critical > 0 ? "danger" : "positive",
          },
          {
            label: "High signals",
            value: num(data.counts.high),
            tone: data.counts.high > 0 ? "warning" : "positive",
          },
          { label: "Scenarios saved", value: num(data.scenarios.length) },
        ]}
      />
    </div>
  );
}
