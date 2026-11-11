import { v } from "convex/values";
import { query } from "./_generated/server";
import {
  can,
  requireAccess,
  requireAccount,
  requireViewer,
} from "./lib/access";
import { live, recordAllows } from "./lib/scope";

const DAY = 86_400_000;
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function monthKey(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function monthLabel(ts: number) {
  const d = new Date(ts);
  return `${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
}
function lastSixMonths() {
  const out: { key: string; label: string }[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: monthLabel(d.getTime()),
    });
  }
  return out;
}
const outstanding = (i: { total: number; amountPaid: number }) =>
  Math.max(i.total - i.amountPaid, 0);
const ACTIVE_INVOICE_STATUSES = ["issued", "partially_paid", "overdue"];

async function visibleRows<T extends { _id?: string }>(
  ctx: Parameters<typeof recordAllows>[0],
  viewer: Awaited<ReturnType<typeof requireViewer>>,
  table: string,
  rows: T[],
) {
  const output: T[] = [];
  for (const row of rows) {
    if (
      await recordAllows(ctx, viewer, table, row as Record<string, unknown>)
    ) {
      output.push(row);
    }
  }
  return output;
}

export const executive = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireAccess(ctx, "overview", "read");
    const financeAllowed = can(viewer.role, "finance", "read");
    const bdAllowed = can(viewer.role, "bd", "read");
    const projectsAllowed = can(viewer.role, "projects", "read");
    const eventsAllowed = can(viewer.role, "events", "read");
    const sponsorsAllowed = can(viewer.role, "sponsors", "read");
    const suppliersAllowed = can(viewer.role, "suppliers", "read");
    const guestsAllowed = can(viewer.role, "guests", "read");
    const crmAllowed = can(viewer.role, "crm", "read");
    const contractsAllowed = can(viewer.role, "contracts", "read");
    const propertiesAllowed = can(viewer.role, "properties", "read");
    const riskAllowed = can(viewer.role, "risk", "read");
    const now = Date.now();
    const projects = await visibleRows(
      ctx,
      viewer,
      "projects",
      live(await ctx.db.query("projects").collect()),
    );
    const events = await visibleRows(
      ctx,
      viewer,
      "events",
      live(await ctx.db.query("events").collect()),
    );
    const tasks = await visibleRows(
      ctx,
      viewer,
      "tasks",
      live(await ctx.db.query("tasks").collect()),
    );
    const invoices = await visibleRows(
      ctx,
      viewer,
      "invoices",
      live(await ctx.db.query("invoices").collect()),
    );
    const expenses = await visibleRows(
      ctx,
      viewer,
      "expenses",
      live(await ctx.db.query("expenses").collect()),
    );
    const opportunities = live(await ctx.db.query("opportunities").collect());
    const sponsorships = live(await ctx.db.query("sponsorships").collect());
    const risks = await visibleRows(
      ctx,
      viewer,
      "risks",
      live(await ctx.db.query("risks").collect()),
    );
    const approvals = await ctx.db.query("approvals").collect();
    const contracts = await visibleRows(
      ctx,
      viewer,
      "contracts",
      live(await ctx.db.query("contracts").collect()),
    );
    const properties = live(await ctx.db.query("eventProperties").collect());
    const registrations = await visibleRows(
      ctx,
      viewer,
      "registrations",
      live(await ctx.db.query("registrations").collect()),
    );
    const budgets = await visibleRows(
      ctx,
      viewer,
      "budgets",
      live(await ctx.db.query("budgets").collect()),
    );
    const budgetLines = await visibleRows(
      ctx,
      viewer,
      "budgetLines",
      live(await ctx.db.query("budgetLines").collect()),
    );
    const payments = await visibleRows(
      ctx,
      viewer,
      "payments",
      live(await ctx.db.query("payments").collect()),
    );
    const organisations = live(await ctx.db.query("organisations").collect());
    const suppliers = live(await ctx.db.query("suppliers").collect());
    const sponsors = live(await ctx.db.query("sponsors").collect());

    const activeProjects = projects.filter((p) => p.status === "active").length;
    const completedProjects = projects.filter(
      (p) => p.status === "completed",
    ).length;
    const upcomingEvents = events.filter(
      (e) => e.startDate >= now && e.status !== "cancelled",
    ).length;
    const openOpportunities = opportunities.filter(
      (o) => !["won", "lost"].includes(o.stage),
    );
    const pipelineValue = openOpportunities.reduce((s, o) => s + o.value, 0);
    const weightedPipeline = openOpportunities.reduce(
      (s, o) => s + (o.value * o.probability) / 100,
      0,
    );

    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const monthlyRevenue = invoices
      .filter(
        (i) =>
          !["draft", "cancelled", "credited"].includes(i.status) &&
          i.issueDate >= monthStart.getTime(),
      )
      .reduce((s, i) => s + i.subtotal, 0);
    const monthlyExpenditure = expenses
      .filter((e) => e.status === "approved" && e.date >= monthStart.getTime())
      .reduce((s, e) => s + e.amount, 0);

    const receivables = invoices.filter((i) =>
      ACTIVE_INVOICE_STATUSES.includes(i.status),
    );
    const outstandingReceivables = receivables.reduce(
      (s, i) => s + outstanding(i),
      0,
    );
    const overdueReceivables = receivables
      .filter((i) => i.dueDate < now)
      .reduce((s, i) => s + outstanding(i), 0);
    const outstandingPayables = expenses
      .filter((e) => ["approved", "submitted"].includes(e.status))
      .reduce((s, e) => s + e.amount, 0);
    const confirmedReceipts = payments
      .filter((p) => p.status === "confirmed" && p.direction === "in")
      .reduce((s, p) => s + p.amount, 0);
    const approvedSpend = expenses
      .filter((e) => e.status === "approved")
      .reduce((s, e) => s + e.amount, 0);
    const netCashMovement = confirmedReceipts - approvedSpend;

    const approvedBudgets = budgets
      .filter((b) => b.status === "approved")
      .reduce((s, b) => s + b.total, 0);
    const actualExpenditure = budgetLines.reduce((s, l) => s + l.actual, 0);
    const committedExpenditure = budgetLines.reduce(
      (s, l) => s + l.committed,
      0,
    );

    const activeSponsors = new Set(
      sponsorships
        .filter((s) => ["agreed", "paid"].includes(s.status))
        .map((s) => s.sponsorId),
    ).size;
    const pendingPartnerships = sponsors.filter((s) =>
      ["prospect", "approach", "negotiation"].includes(s.stage),
    ).length;
    const overdueTasks = tasks.filter(
      (t) => t.dueDate && t.dueDate < now && t.status !== "done",
    );
    const pendingApprovals = approvals.filter((a) => a.status === "pending");
    const highRisks = risks.filter(
      (r) => r.score >= 12 && r.status !== "closed",
    );

    const months = lastSixMonths();
    const revenueSeries = months.map((m) => ({
      month: m.label,
      revenue: Math.round(
        invoices
          .filter(
            (i) =>
              !["draft", "cancelled", "credited"].includes(i.status) &&
              monthKey(i.issueDate) === m.key,
          )
          .reduce((s, i) => s + i.subtotal, 0),
      ),
      expenditure: Math.round(
        expenses
          .filter((e) => e.status === "approved" && monthKey(e.date) === m.key)
          .reduce((s, e) => s + e.amount, 0),
      ),
    }));

    const categoryTotals: Record<string, number> = {};
    for (const invoice of invoices) {
      if (["draft", "cancelled", "credited"].includes(invoice.status)) continue;
      const project = projects.find((p) => p._id === invoice.projectId);
      const category = project?.category ?? "Other / unallocated";
      categoryTotals[category] =
        (categoryTotals[category] ?? 0) + invoice.subtotal;
    }

    const statusDistribution = [
      "planning",
      "active",
      "on_hold",
      "completed",
      "cancelled",
    ].map((status) => ({
      status: status.replace(/_/g, " "),
      count: projects.filter((p) => p.status === status).length,
    }));

    const pipeline = [
      "new_enquiry",
      "initial_review",
      "qualified",
      "discovery",
      "concept",
      "proposal_prep",
      "proposal_submitted",
      "negotiation",
      "contract_pending",
      "won",
      "lost",
      "on_hold",
    ].map((stage) => ({
      stage: stage.replace(/_/g, " "),
      count: opportunities.filter((o) => o.stage === stage).length,
      value: opportunities
        .filter((o) => o.stage === stage)
        .reduce((s, o) => s + o.value, 0),
    }));

    const ageing = [
      { bucket: "Current", amount: 0 },
      { bucket: "1–30 days", amount: 0 },
      { bucket: "31–60 days", amount: 0 },
      { bucket: "60+ days", amount: 0 },
    ];
    for (const invoice of receivables) {
      const balance = outstanding(invoice);
      if (balance <= 0) continue;
      const days = Math.floor((now - invoice.dueDate) / DAY);
      if (days <= 0) ageing[0].amount += balance;
      else if (days <= 30) ageing[1].amount += balance;
      else if (days <= 60) ageing[2].amount += balance;
      else ageing[3].amount += balance;
    }

    const budgetVsActual = budgets.slice(0, 8).map((budget) => {
      const lines = budgetLines.filter((l) => l.budgetId === budget._id);
      const project = projects.find((p) => p._id === budget.projectId);
      const event = events.find((e) => e._id === budget.eventId);
      return {
        name: project?.name ?? event?.title ?? budget.name,
        budget: budget.total,
        actual: lines.reduce((s, l) => s + l.actual, 0),
        committed: lines.reduce((s, l) => s + l.committed, 0),
      };
    });

    const eventStageCounts: Record<string, number> = {};
    for (const event of events) {
      eventStageCounts[event.stage] = (eventStageCounts[event.stage] ?? 0) + 1;
    }

    const clientTrend = months.map((m) => ({
      month: m.label,
      clients: organisations.filter(
        (o) => o.type === "client" && monthKey(o.createdAt) === m.key,
      ).length,
    }));
    const clientTrendFilled = clientTrend.map((row, index) => {
      if (index === 0) return row;
      return { ...row, clients: row.clients + clientTrend[index - 1].clients };
    });

    const sponsorshipRevenue = sponsorships
      .filter((s) => s.contributionType === "cash")
      .reduce((s, sp) => s + sp.amount, 0);
    const sponsorshipCashReceived = sponsorships.reduce(
      (s, sp) => s + sp.paidAmount,
      0,
    );

    const completedOnTime = projects.filter(
      (p) =>
        p.status === "completed" && p.endDate && p.updatedAt <= p.endDate + DAY,
    ).length;

    const alerts: {
      id: string;
      severity: "critical" | "high" | "medium";
      title: string;
      detail: string;
      href: string;
      kind: string;
    }[] = [];
    for (const project of (projectsAllowed ? projects : []).filter((p) =>
      ["at_risk", "delayed", "over_budget", "blocked"].includes(p.health),
    )) {
      alerts.push({
        id: `project-${project._id}`,
        severity:
          project.health === "delayed" || project.health === "blocked"
            ? "high"
            : "medium",
        title: `${project.name} — ${project.health.replace(/_/g, " ")}`,
        detail: project.healthReasons?.[0] ?? "Review project health factors.",
        href: `/projects/${project._id}`,
        kind: "Project",
      });
    }
    for (const invoice of (financeAllowed
      ? receivables.filter((i) => i.dueDate < now - 5 * DAY)
      : []
    ).slice(0, 4)) {
      alerts.push({
        id: `invoice-${invoice._id}`,
        severity: invoice.dueDate < now - 30 * DAY ? "critical" : "high",
        title: `Invoice ${invoice.number} overdue`,
        detail: `KES ${outstanding(invoice).toLocaleString("en-KE")} outstanding past due date.`,
        href: "/finance",
        kind: "Receivable",
      });
    }
    for (const contract of (contractsAllowed ? contracts : []).filter(
      (c) =>
        c.expiryDate && c.expiryDate < now + 30 * DAY && c.expiryDate > now,
    )) {
      alerts.push({
        id: `contract-${contract._id}`,
        severity: "medium",
        title: `Contract expiring: ${contract.title}`,
        detail: `Expires in ${Math.ceil((contract.expiryDate! - now) / DAY)} days.`,
        href: "/contracts",
        kind: "Contract",
      });
    }
    for (const property of (propertiesAllowed ? properties : []).filter(
      (p) => p.licenceExpiry && p.licenceExpiry < now + 45 * DAY,
    )) {
      alerts.push({
        id: `licence-${property._id}`,
        severity: "high",
        title: `Licence deadline: ${property.name}`,
        detail: `Licence expiry in ${Math.ceil((property.licenceExpiry! - now) / DAY)} days.`,
        href: "/properties",
        kind: "Licensing",
      });
    }
    for (const event of (eventsAllowed ? events : []).filter(
      (e) =>
        e.riskLevel === "high" &&
        e.status !== "completed" &&
        e.status !== "closed",
    )) {
      alerts.push({
        id: `event-risk-${event._id}`,
        severity: "high",
        title: `High-risk event: ${event.title}`,
        detail: "Confirm safety and risk controls before delivery.",
        href: `/events/${event._id}`,
        kind: "Safety",
      });
    }
    for (const sponsorship of (sponsorsAllowed ? sponsorships : []).filter(
      (s) =>
        s.status !== "fulfilled" &&
        s.deliverables?.some((d) => d.status !== "delivered"),
    )) {
      alerts.push({
        id: `sponsor-${sponsorship._id}`,
        severity: "medium",
        title: "Sponsorship deliverables outstanding",
        detail: `${sponsorship.deliverables?.filter((d) => d.status !== "delivered").length} commitment(s) not yet delivered.`,
        href: "/sponsors",
        kind: "Sponsorship",
      });
    }
    for (const budget of financeAllowed
      ? budgetVsActual.filter((b) => b.actual > b.budget)
      : []) {
      alerts.push({
        id: `budget-${budget.name}`,
        severity: "high",
        title: `Budget exceeded: ${budget.name}`,
        detail: `Actual expenditure exceeds approved budget by KES ${(budget.actual - budget.budget).toLocaleString("en-KE")}.`,
        href: "/finance",
        kind: "Budget",
      });
    }
    if (pendingApprovals.length && financeAllowed) {
      alerts.push({
        id: "approvals",
        severity: "high",
        title: `${pendingApprovals.length} approval${pendingApprovals.length === 1 ? "" : "s"} pending`,
        detail: pendingApprovals
          .map((a) => a.title)
          .slice(0, 2)
          .join(" · "),
        href: "/admin?tab=approvals",
        kind: "Approval",
      });
    }

    const upcomingDeliveries = (eventsAllowed ? events : [])
      .filter((e) => e.startDate >= now)
      .sort((a, b) => a.startDate - b.startDate)
      .slice(0, 5)
      .map((e) => ({
        _id: e._id,
        title: e.title,
        startDate: e.startDate,
        stage: e.stage,
        status: e.status,
        expectedAttendance: e.expectedAttendance,
      }));

    const attentionTasks = (projectsAllowed ? overdueTasks : [])
      .sort((a, b) => (a.dueDate ?? 0) - (b.dueDate ?? 0))
      .slice(0, 6)
      .map((t) => ({
        _id: t._id,
        title: t.title,
        dueDate: t.dueDate,
        priority: t.priority,
        projectId: t.projectId,
        eventId: t.eventId,
        status: t.status,
      }));

    const permissions = {
      finance: financeAllowed,
      bd: bdAllowed,
      projects: projectsAllowed,
      events: eventsAllowed,
      sponsors: sponsorsAllowed,
      suppliers: suppliersAllowed,
      guests: guestsAllowed,
      crm: crmAllowed,
      contracts: contractsAllowed,
      properties: propertiesAllowed,
      risk: riskAllowed,
    };
    return {
      generatedAt: now,
      permissions,
      metrics: {
        activeProjects: projectsAllowed ? activeProjects : null,
        completedProjects: projectsAllowed ? completedProjects : null,
        upcomingEvents: eventsAllowed ? upcomingEvents : null,
        openOpportunities: bdAllowed ? openOpportunities.length : null,
        pipelineValue: bdAllowed ? pipelineValue : null,
        weightedPipeline: bdAllowed ? weightedPipeline : null,
        monthlyRevenue: financeAllowed ? monthlyRevenue : null,
        monthlyExpenditure: financeAllowed ? monthlyExpenditure : null,
        outstandingReceivables: financeAllowed ? outstandingReceivables : null,
        overdueReceivables: financeAllowed ? overdueReceivables : null,
        outstandingPayables: financeAllowed ? outstandingPayables : null,
        netCashMovement: financeAllowed ? netCashMovement : null,
        approvedBudgets: financeAllowed ? approvedBudgets : null,
        actualExpenditure: financeAllowed ? actualExpenditure : null,
        committedExpenditure: financeAllowed ? committedExpenditure : null,
        activeSponsors: sponsorsAllowed ? activeSponsors : null,
        pendingPartnerships:
          (sponsorsAllowed ? pendingPartnerships : 0) +
          (financeAllowed ? pendingApprovals.length : 0),
        overdueTasks: projectsAllowed ? overdueTasks.length : null,
        pendingApprovals: financeAllowed ? pendingApprovals.length : null,
        majorRisks: riskAllowed ? highRisks.length : null,
        registrationsCheckedIn: guestsAllowed
          ? registrations.filter((r) => r.checkInAt).length
          : null,
        registrationsTotal: guestsAllowed ? registrations.length : null,
        sponsorshipRevenue:
          financeAllowed && sponsorsAllowed ? sponsorshipRevenue : null,
        sponsorshipCashReceived:
          financeAllowed && sponsorsAllowed ? sponsorshipCashReceived : null,
        supplierCount: suppliersAllowed ? suppliers.length : null,
        completedOnTime: projectsAllowed ? completedOnTime : null,
        projectProfitability: financeAllowed
          ? Math.round(
              ((invoices
                .filter(
                  (i) => !["draft", "cancelled", "credited"].includes(i.status),
                )
                .reduce((s, i) => s + i.subtotal, 0) -
                expenses
                  .filter((e) => e.status === "approved")
                  .reduce((s, e) => s + e.amount, 0)) /
                Math.max(
                  invoices.reduce((s, i) => s + i.subtotal, 0),
                  1,
                )) *
                100,
            )
          : null,
      },
      revenueSeries: financeAllowed ? revenueSeries : [],
      categoryTotals: financeAllowed
        ? Object.entries(categoryTotals).map(([category, amount]) => ({
            category,
            amount,
          }))
        : [],
      statusDistribution: projectsAllowed ? statusDistribution : [],
      pipeline: bdAllowed ? pipeline : [],
      ageing: financeAllowed ? ageing : [],
      budgetVsActual: financeAllowed ? budgetVsActual : [],
      eventStageCounts: eventsAllowed
        ? Object.entries(eventStageCounts).map(([stage, count]) => ({
            stage: stage.replace(/_/g, " "),
            count,
          }))
        : [],
      clientTrend: crmAllowed ? clientTrendFilled : [],
      alerts: alerts.slice(0, 14),
      upcomingDeliveries,
      attentionTasks,
    };
  },
});

export const notifications = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const rows = await ctx.db.query("notifications").order("desc").take(120);
    const reads = await ctx.db
      .query("notificationReads")
      .withIndex("by_user", (q) => q.eq("userId", viewer.userId))
      .collect();
    const readMap = new Map(
      reads.map((row) => [row.notificationId as string, row.readAt]),
    );
    return rows
      .filter(
        (n) =>
          !n.userId ||
          n.userId === viewer.userId ||
          n.audienceRole === viewer.role,
      )
      .slice(0, 80)
      .map((n) => ({
        ...n,
        readAt:
          readMap.get(n._id as string) ??
          (n.userId === viewer.userId ? n.readAt : undefined),
      }));
  },
});

type SearchHit = {
  id: string;
  type: string;
  title: string;
  subtitle?: string;
  href: string;
};

export const search = query({
  args: { q: v.string() },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const q = args.q.trim().toLowerCase();
    if (q.length < 2) return [] as SearchHit[];
    const hits: SearchHit[] = [];
    const match = (...fields: (string | undefined)[]) =>
      fields.some((f) => f?.toLowerCase().includes(q));

    const seesConfidential =
      can(viewer.role, "knowledge", "write") ||
      can(viewer.role, "admin", "read");

    const add = (module: Parameters<typeof can>[1], hit: SearchHit) => {
      if (!can(viewer.role, module, "read")) return;
      hits.push(hit);
    };

    for (const org of live(await ctx.db.query("organisations").collect())) {
      if (match(org.name, org.tradingName, org.industry))
        add("crm", {
          id: org._id,
          type: "Client",
          title: org.name,
          subtitle: org.industry,
          href: "/crm",
        });
    }
    for (const contact of live(await ctx.db.query("contacts").collect())) {
      if (match(contact.name, contact.email, contact.jobTitle))
        add("crm", {
          id: contact._id,
          type: "Contact",
          title: contact.name,
          subtitle: contact.jobTitle,
          href: "/crm",
        });
    }
    for (const project of live(await ctx.db.query("projects").collect())) {
      if (
        match(project.name, project.code) &&
        (await recordAllows(ctx, viewer, "projects", project))
      )
        add("projects", {
          id: project._id,
          type: "Project",
          title: project.name,
          subtitle: `${project.code} · ${project.status}`,
          href: `/projects/${project._id}`,
        });
    }
    for (const event of live(await ctx.db.query("events").collect())) {
      if (
        match(event.title, event.code, event.theme) &&
        (await recordAllows(ctx, viewer, "events", event))
      )
        add("events", {
          id: event._id,
          type: "Event",
          title: event.title,
          subtitle: `${event.code} · ${event.stage.replace(/_/g, " ")}`,
          href: `/events/${event._id}`,
        });
    }
    for (const property of live(
      await ctx.db.query("eventProperties").collect(),
    )) {
      if (match(property.name, property.code))
        add("properties", {
          id: property._id,
          type: "Event property",
          title: property.name,
          subtitle: property.ownership.replace(/_/g, " "),
          href: "/properties",
        });
    }
    for (const supplier of live(await ctx.db.query("suppliers").collect())) {
      if (match(supplier.name, supplier.location, ...supplier.categories))
        add("suppliers", {
          id: supplier._id,
          type: "Supplier",
          title: supplier.name,
          subtitle: supplier.categories.join(", "),
          href: "/suppliers",
        });
    }
    for (const venue of live(await ctx.db.query("venues").collect())) {
      if (match(venue.name, venue.location))
        add("suppliers", {
          id: venue._id,
          type: "Venue",
          title: venue.name,
          subtitle: venue.location,
          href: "/suppliers",
        });
    }
    for (const speaker of live(await ctx.db.query("speakers").collect())) {
      if (match(speaker.name, speaker.organisation, speaker.topics))
        add("talent", {
          id: speaker._id,
          type: "Speaker",
          title: speaker.name,
          subtitle: speaker.organisation,
          href: "/talent",
        });
    }
    for (const sponsor of live(await ctx.db.query("sponsors").collect())) {
      if (match(sponsor.name, sponsor.contactName, sponsor.category))
        add("sponsors", {
          id: sponsor._id,
          type: "Sponsor",
          title: sponsor.name,
          subtitle: sponsor.category,
          href: "/sponsors",
        });
    }
    for (const partner of live(await ctx.db.query("partners").collect())) {
      if (match(partner.name, partner.type))
        add("partners", {
          id: partner._id,
          type: "Partner",
          title: partner.name,
          subtitle: partner.type,
          href: "/sponsors?tab=partners",
        });
    }
    for (const contract of live(await ctx.db.query("contracts").collect())) {
      if (
        match(contract.title, contract.ref, ...contract.parties) &&
        (await recordAllows(ctx, viewer, "contracts", contract))
      )
        add("contracts", {
          id: contract._id,
          type: "Contract",
          title: contract.title,
          subtitle: `${contract.ref} · ${contract.status}`,
          href: "/contracts",
        });
    }
    for (const invoice of live(await ctx.db.query("invoices").collect())) {
      if (
        match(invoice.number) &&
        (await recordAllows(ctx, viewer, "invoices", invoice))
      )
        add("finance", {
          id: invoice._id,
          type: "Invoice",
          title: invoice.number,
          subtitle: `${invoice.currency} ${invoice.total.toLocaleString("en-KE")} · ${invoice.status}`,
          href: "/finance",
        });
    }
    for (const expense of live(await ctx.db.query("expenses").collect())) {
      if (
        match(expense.ref, expense.description) &&
        (await recordAllows(ctx, viewer, "expenses", expense))
      )
        add("finance", {
          id: expense._id,
          type: "Expense",
          title: expense.ref,
          subtitle: expense.description,
          href: "/finance?tab=expenses",
        });
    }
    for (const po of live(await ctx.db.query("purchaseOrders").collect())) {
      if (
        match(po.ref, po.notes) &&
        (await recordAllows(ctx, viewer, "purchaseOrders", po))
      )
        add("procurement", {
          id: po._id,
          type: "Purchase order",
          title: po.ref,
          subtitle: `KES ${po.total.toLocaleString("en-KE")} · ${po.status}`,
          href: "/procurement",
        });
    }
    for (const doc of live(await ctx.db.query("documents").collect())) {
      if (
        (!doc.confidential || seesConfidential) &&
        match(doc.name, doc.category, doc.folder, ...(doc.tags ?? [])) &&
        (await recordAllows(ctx, viewer, "documents", doc))
      )
        add("knowledge", {
          id: doc._id,
          type: "Document",
          title: doc.name,
          subtitle: doc.category,
          href: "/knowledge",
        });
    }
    for (const person of live(await ctx.db.query("people").collect())) {
      if (match(person.name, person.roleTitle, person.department))
        add("people", {
          id: person._id,
          type: "Person",
          title: person.name,
          subtitle: person.roleTitle,
          href: "/people",
        });
    }
    for (const task of live(await ctx.db.query("tasks").collect())) {
      if (
        match(task.title, task.description) &&
        (await recordAllows(ctx, viewer, "tasks", task))
      )
        add("projects", {
          id: task._id,
          type: "Task",
          title: task.title,
          subtitle: task.status.replace(/_/g, " "),
          href: task.eventId
            ? `/events/${task.eventId}`
            : task.projectId
              ? `/projects/${task.projectId}`
              : "/projects",
        });
    }
    for (const meeting of live(await ctx.db.query("meetings").collect())) {
      if (match(meeting.title, meeting.minutes))
        add("calendar", {
          id: meeting._id,
          type: "Meeting",
          title: meeting.title,
          subtitle: new Date(meeting.date).toLocaleDateString("en-KE"),
          href: meeting.projectId
            ? `/projects/${meeting.projectId}`
            : "/calendar",
        });
    }
    for (const entry of live(await ctx.db.query("cmsEntries").collect())) {
      if (match(entry.title, entry.slug, entry.summary))
        add("cms", {
          id: entry._id,
          type: "Website content",
          title: entry.title,
          subtitle: entry.type.replace(/_/g, " "),
          href: "/cms",
        });
    }
    const seen = new Set<string>();
    return hits
      .filter((h) => {
        const key = `${h.type}-${h.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 24);
  },
});

export const calendar = query({
  args: { from: v.number(), to: v.number() },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const items: {
      id: string;
      title: string;
      date: number;
      type: string;
      href: string;
      meta?: string;
    }[] = [];
    const inRange = (ts?: number) =>
      ts !== undefined && ts >= args.from && ts <= args.to;

    if (can(viewer.role, "events", "read")) {
      for (const event of live(await ctx.db.query("events").collect())) {
        if (
          inRange(event.startDate) &&
          (await recordAllows(ctx, viewer, "events", event))
        )
          items.push({
            id: event._id,
            title: event.title,
            date: event.startDate,
            type: "Event",
            href: `/events/${event._id}`,
            meta: event.stage.replace(/_/g, " "),
          });
      }
    }
    if (can(viewer.role, "projects", "read")) {
      for (const task of live(await ctx.db.query("tasks").collect())) {
        if (
          inRange(task.dueDate) &&
          task.status !== "done" &&
          (await recordAllows(ctx, viewer, "tasks", task))
        )
          items.push({
            id: task._id,
            title: task.title,
            date: task.dueDate!,
            type: "Task deadline",
            href: task.projectId
              ? `/projects/${task.projectId}`
              : task.eventId
                ? `/events/${task.eventId}`
                : "/projects",
            meta: task.priority,
          });
      }
      for (const milestone of live(
        await ctx.db.query("milestones").collect(),
      )) {
        if (
          inRange(milestone.dueDate) &&
          (await recordAllows(ctx, viewer, "milestones", milestone))
        )
          items.push({
            id: milestone._id,
            title: milestone.title,
            date: milestone.dueDate,
            type: "Milestone",
            href: milestone.projectId
              ? `/projects/${milestone.projectId}`
              : "/projects",
            meta: milestone.status,
          });
      }
      for (const meeting of live(await ctx.db.query("meetings").collect())) {
        if (inRange(meeting.date))
          items.push({
            id: meeting._id,
            title: meeting.title,
            date: meeting.date,
            type: "Meeting",
            href: "/calendar",
          });
      }
    }
    if (can(viewer.role, "finance", "read")) {
      for (const invoice of live(await ctx.db.query("invoices").collect())) {
        if (
          inRange(invoice.dueDate) &&
          ACTIVE_INVOICE_STATUSES.includes(invoice.status) &&
          (await recordAllows(ctx, viewer, "invoices", invoice))
        )
          items.push({
            id: invoice._id,
            title: `Invoice due — ${invoice.number}`,
            date: invoice.dueDate,
            type: "Invoice due",
            href: "/finance",
            meta: invoice.status,
          });
      }
    }
    if (can(viewer.role, "contracts", "read")) {
      for (const contract of live(await ctx.db.query("contracts").collect())) {
        if (
          inRange(contract.expiryDate) &&
          (await recordAllows(ctx, viewer, "contracts", contract))
        )
          items.push({
            id: contract._id,
            title: `Contract expiry — ${contract.title}`,
            date: contract.expiryDate!,
            type: "Contract",
            href: "/contracts",
          });
      }
    }
    if (can(viewer.role, "risk", "read")) {
      for (const item of live(
        await ctx.db.query("complianceItems").collect(),
      )) {
        if (inRange(item.dueDate))
          items.push({
            id: item._id,
            title: item.title,
            date: item.dueDate,
            type: "Compliance",
            href: "/risk",
            meta: item.status,
          });
      }
    }
    if (can(viewer.role, "properties", "read")) {
      for (const property of live(
        await ctx.db.query("eventProperties").collect(),
      )) {
        if (inRange(property.licenceExpiry))
          items.push({
            id: property._id,
            title: `Licence expiry — ${property.name}`,
            date: property.licenceExpiry!,
            type: "Licence",
            href: "/properties",
          });
      }
    }
    return items.sort((a, b) => a.date - b.date);
  },
});

export const reportsData = query({
  args: { from: v.optional(v.number()), to: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "reports", "read");
    const financeAllowed = can(viewer.role, "finance", "read");
    const projectsAllowed = can(viewer.role, "projects", "read");
    const eventsAllowed = can(viewer.role, "events", "read");
    const guestsAllowed = can(viewer.role, "guests", "read");
    const auditAllowed = can(viewer.role, "admin", "read");
    const from = args.from ?? 0;
    const to = args.to ?? Date.now() + DAY;
    const projects = await visibleRows(
      ctx,
      viewer,
      "projects",
      live(await ctx.db.query("projects").collect()),
    );
    const invoices = await visibleRows(
      ctx,
      viewer,
      "invoices",
      live(await ctx.db.query("invoices").collect()),
    );
    const expenses = await visibleRows(
      ctx,
      viewer,
      "expenses",
      live(await ctx.db.query("expenses").collect()),
    );
    const events = await visibleRows(
      ctx,
      viewer,
      "events",
      live(await ctx.db.query("events").collect()),
    );
    const tasks = await visibleRows(
      ctx,
      viewer,
      "tasks",
      live(await ctx.db.query("tasks").collect()),
    );
    const registrations = await visibleRows(
      ctx,
      viewer,
      "registrations",
      live(await ctx.db.query("registrations").collect()),
    );
    const budgets = await visibleRows(
      ctx,
      viewer,
      "budgets",
      live(await ctx.db.query("budgets").collect()),
    );
    const budgetLines = await visibleRows(
      ctx,
      viewer,
      "budgetLines",
      live(await ctx.db.query("budgetLines").collect()),
    );
    const approvals = await ctx.db.query("approvals").collect();
    const audits = auditAllowed
      ? await ctx.db.query("auditLogs").order("desc").take(20)
      : [];
    const filteredInvoices = invoices.filter(
      (i) => i.issueDate >= from && i.issueDate <= to,
    );
    const filteredExpenses = expenses.filter(
      (e) => e.date >= from && e.date <= to,
    );
    const projectRows = projects.map((p) => {
      const projectBudget = budgets.find((b) => b.projectId === p._id);
      const lines = projectBudget
        ? budgetLines.filter((l) => l.budgetId === projectBudget._id)
        : [];
      const revenue = filteredInvoices
        .filter(
          (i) =>
            i.projectId === p._id &&
            !["draft", "cancelled", "credited"].includes(i.status),
        )
        .reduce((s, i) => s + i.subtotal, 0);
      const cost = filteredExpenses
        .filter((e) => e.projectId === p._id && e.status === "approved")
        .reduce((s, e) => s + e.amount, 0);
      return {
        _id: p._id,
        name: p.name,
        code: p.code,
        status: p.status,
        health: p.health,
        budget: projectBudget?.total ?? p.budget ?? 0,
        committed: lines.reduce((s, l) => s + l.committed, 0),
        actual: lines.reduce((s, l) => s + l.actual, 0),
        revenue,
        cost,
        margin: revenue - cost,
      };
    });
    return {
      from,
      to,
      permissions: {
        finance: financeAllowed,
        projects: projectsAllowed,
        events: eventsAllowed,
        guests: guestsAllowed,
        audit: auditAllowed,
      },
      totals: {
        revenue: financeAllowed
          ? filteredInvoices
              .filter(
                (i) => !["draft", "cancelled", "credited"].includes(i.status),
              )
              .reduce((s, i) => s + i.subtotal, 0)
          : null,
        collected: financeAllowed
          ? filteredInvoices.reduce((s, i) => s + i.amountPaid, 0)
          : null,
        expenditure: financeAllowed
          ? filteredExpenses
              .filter((e) => e.status === "approved")
              .reduce((s, e) => s + e.amount, 0)
          : null,
        receivable: financeAllowed
          ? invoices
              .filter((i) => ACTIVE_INVOICE_STATUSES.includes(i.status))
              .reduce((s, i) => s + outstanding(i), 0)
          : null,
        eventsDelivered: eventsAllowed
          ? events.filter(
              (e) => e.status === "completed" || e.status === "closed",
            ).length
          : null,
        attendance: guestsAllowed
          ? registrations.filter((r) => r.checkInAt).length
          : null,
        registrations: guestsAllowed ? registrations.length : null,
        overdueTasks: projectsAllowed
          ? tasks.filter(
              (t) => t.dueDate && t.dueDate < Date.now() && t.status !== "done",
            ).length
          : null,
        pendingApprovals: financeAllowed
          ? approvals.filter((a) => a.status === "pending").length
          : null,
      },
      projectRows: projectsAllowed && financeAllowed ? projectRows : [],
      eventRows: eventsAllowed
        ? events.map((e) => ({
            _id: e._id,
            title: e.title,
            status: e.status,
            stage: e.stage,
            startDate: e.startDate,
            registered: guestsAllowed
              ? registrations.filter((r) => r.eventId === e._id).length
              : null,
            checkedIn: guestsAllowed
              ? registrations.filter((r) => r.eventId === e._id && r.checkInAt)
                  .length
              : null,
            expected: e.expectedAttendance ?? 0,
            budget: financeAllowed ? (e.budget ?? 0) : null,
          }))
        : [],
      auditTrail: auditAllowed ? audits : [],
    };
  },
});

export const assistant = query({
  args: { question: v.string() },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "assistant", "read");
    const financeAllowed = can(viewer.role, "finance", "read");
    const projectsAllowed = can(viewer.role, "projects", "read");
    const eventsAllowed = can(viewer.role, "events", "read");
    const sponsorsAllowed = can(viewer.role, "sponsors", "read");
    const propertiesAllowed = can(viewer.role, "properties", "read");
    const riskAllowed = can(viewer.role, "risk", "read");
    const q = args.question.toLowerCase();
    const projects = await visibleRows(
      ctx,
      viewer,
      "projects",
      live(await ctx.db.query("projects").collect()),
    );
    const tasks = await visibleRows(
      ctx,
      viewer,
      "tasks",
      live(await ctx.db.query("tasks").collect()),
    );
    const milestones = await visibleRows(
      ctx,
      viewer,
      "milestones",
      live(await ctx.db.query("milestones").collect()),
    );
    const events = await visibleRows(
      ctx,
      viewer,
      "events",
      live(await ctx.db.query("events").collect()),
    );
    const invoices = await visibleRows(
      ctx,
      viewer,
      "invoices",
      live(await ctx.db.query("invoices").collect()),
    );
    const expenses = await visibleRows(
      ctx,
      viewer,
      "expenses",
      live(await ctx.db.query("expenses").collect()),
    );
    const risks = await visibleRows(
      ctx,
      viewer,
      "risks",
      live(await ctx.db.query("risks").collect()),
    );
    const sponsorships = live(await ctx.db.query("sponsorships").collect());
    const properties = live(await ctx.db.query("eventProperties").collect());
    const now = Date.now();
    const references: { label: string; href: string }[] = [];
    const fmt = (n: number) => `KES ${Math.round(n).toLocaleString("en-KE")}`;

    const matchedProject = projectsAllowed
      ? projects.find(
          (p) =>
            q.includes(p.name.toLowerCase().split(" ")[0].toLowerCase()) ||
            q.includes(p.name.toLowerCase()),
        )
      : undefined;
    if (matchedProject) {
      const projectTasks = tasks.filter(
        (t) => t.projectId === matchedProject._id,
      );
      const projectMilestones = milestones.filter(
        (m) => m.projectId === matchedProject._id,
      );
      const projectInvoices = invoices.filter(
        (i) => i.projectId === matchedProject._id,
      );
      const projectRisks = risks.filter(
        (r) => r.projectId === matchedProject._id,
      );
      const overdue = projectTasks.filter(
        (t) => t.dueDate && t.dueDate < now && t.status !== "done",
      );
      const openInvoices = projectInvoices.filter((i) =>
        ACTIVE_INVOICE_STATUSES.includes(i.status),
      );
      references.push({
        label: matchedProject.name,
        href: `/projects/${matchedProject._id}`,
      });
      for (const event of events.filter(
        (e) => e.projectId === matchedProject._id,
      )) {
        references.push({ label: event.title, href: `/events/${event._id}` });
      }
      return {
        mode: "record_grounded_rules",
        answer: [
          `${matchedProject.name} (${matchedProject.code}) is ${matchedProject.status.replace(/_/g, " ")}, with a health status of ${matchedProject.health.replace(/_/g, " ")}.`,
          matchedProject.healthReasons?.length
            ? `Health factors: ${matchedProject.healthReasons.join(" ")}`
            : "",
          `${projectTasks.length} tasks are recorded, of which ${overdue.length} are overdue.`,
          `${projectMilestones.filter((m) => m.status !== "complete").length} milestones remain open.`,
          financeAllowed
            ? `${openInvoices.length} invoices are outstanding with ${fmt(openInvoices.reduce((s, i) => s + outstanding(i), 0))} due.`
            : "",
          riskAllowed
            ? `${projectRisks.filter((r) => r.status !== "closed").length} open risks are linked to this project.`
            : "",
          financeAllowed
            ? `Budget: ${fmt(matchedProject.budget ?? 0)} approved · revenue target ${fmt(matchedProject.revenueTarget ?? 0)}.`
            : "",
        ]
          .filter(Boolean)
          .join("\n\n"),
        references,
        note: "Generated from current GatherOS records using deterministic analysis. No external AI model is connected in this workspace; verify before acting.",
      };
    }

    if (/invoice|receivable|cash|finance|payment|budget/.test(q)) {
      if (!financeAllowed) {
        return {
          mode: "record_grounded_rules",
          answer:
            "Your role does not include finance access, so I cannot summarise invoices, payments or budgets. Ask about projects, events or delivery instead.",
          references: [],
          note: "Permission-controlled response. Financial records are only summarised for roles with finance read access.",
        };
      }
      const receivables = invoices.filter((i) =>
        ACTIVE_INVOICE_STATUSES.includes(i.status),
      );
      const overdueInvoices = receivables.filter((i) => i.dueDate < now);
      const approvedExpenses = expenses.filter((e) => e.status === "approved");
      references.push({ label: "Finance dashboard", href: "/finance" });
      return {
        mode: "record_grounded_rules",
        answer: [
          `${receivables.length} invoices are outstanding, totalling ${fmt(receivables.reduce((s, i) => s + outstanding(i), 0))}.`,
          `${overdueInvoices.length} of those are past their due date, representing ${fmt(overdueInvoices.reduce((s, i) => s + outstanding(i), 0))}.`,
          `Approved expenditure recorded to date is ${fmt(approvedExpenses.reduce((s, e) => s + e.amount, 0))}.`,
          `Recorded confirmed receipts total ${fmt(invoices.reduce((s, i) => s + i.amountPaid, 0))}.`,
          "These figures come from invoice and expense records only. They are not a bank reconciliation and do not include tax adjustments.",
        ].join("\n\n"),
        references,
        note: "Deterministic analysis of current records. No external AI model is connected; figures should be verified against the accounting system.",
      };
    }

    if (/sponsor|partnership/.test(q)) {
      if (!sponsorsAllowed) {
        return {
          mode: "record_grounded_rules",
          answer:
            "Your role does not include the sponsors and partnerships module, so sponsorship records are not available through the assistant.",
          references: [],
          note: "Permission-controlled response. Sponsorship data is only summarised for roles with sponsors read access.",
        };
      }
      const outstandingDeliverables = sponsorships.flatMap(
        (s) => s.deliverables?.filter((d) => d.status !== "delivered") ?? [],
      );
      references.push({ label: "Sponsors & partnerships", href: "/sponsors" });
      return {
        mode: "record_grounded_rules",
        answer: [
          `${sponsorships.length} sponsorship commitments are recorded.`,
          `Cash commitments total ${fmt(sponsorships.filter((s) => s.contributionType === "cash").reduce((s, sp) => s + sp.amount, 0))}, with ${fmt(sponsorships.reduce((s, sp) => s + sp.paidAmount, 0))} recorded as received.`,
          `In-kind commitments total ${fmt(sponsorships.filter((s) => s.contributionType !== "cash").reduce((s, sp) => s + sp.amount, 0))} and are deliberately not treated as cash.`,
          `${outstandingDeliverables.length} benefits remain undelivered across ${new Set(sponsorships.filter((s) => s.deliverables?.some((d) => d.status !== "delivered")).map((s) => s.sponsorId)).size} sponsors.`,
        ].join("\n\n"),
        references,
        note: "Derived from sponsorship commitments and fulfilment records. Not an audited revenue statement.",
      };
    }

    if (/licence|license|propert/.test(q)) {
      if (!propertiesAllowed) {
        return {
          mode: "record_grounded_rules",
          answer:
            "Your role does not include the event properties module, so licence and ownership records are not available through the assistant.",
          references: [],
          note: "Permission-controlled response. Property and licensing data is only summarised for roles with properties read access.",
        };
      }
      const expiring = properties.filter(
        (p) => p.licenceExpiry && p.licenceExpiry < now + 60 * DAY,
      );
      for (const p of properties)
        references.push({ label: p.name, href: "/properties" });
      return {
        mode: "record_grounded_rules",
        answer: [
          `${properties.length} event properties are registered across ownership categories: ${[...new Set(properties.map((p) => p.ownership.replace(/_/g, " ")))].join(", ")}.`,
          `${expiring.length} licence${expiring.length === 1 ? "" : "s"} require attention within 60 days.`,
          ...expiring.map(
            (p) =>
              `${p.name}: expiry ${p.licenceExpiry ? new Date(p.licenceExpiry).toLocaleDateString("en-KE") : "not recorded"}, holder ${p.licenceHolder ?? "not recorded"}.`,
          ),
          "Ownership is explicitly recorded per property; producing an event does not imply company ownership.",
        ].join("\n\n"),
        references,
        note: "Derived from the event property register. Legal interpretation requires review of the underlying agreements.",
      };
    }

    if (/event/.test(q)) {
      if (!eventsAllowed) {
        return {
          mode: "record_grounded_rules",
          answer:
            "Your role does not include the events module, so event records are not available through the assistant.",
          references: [],
          note: "Permission-controlled response. Event data is only summarised for roles with events read access.",
        };
      }
      const upcoming = events
        .filter((e) => e.startDate >= now)
        .sort((a, b) => a.startDate - b.startDate);
      for (const event of upcoming.slice(0, 5))
        references.push({ label: event.title, href: `/events/${event._id}` });
      return {
        mode: "record_grounded_rules",
        answer: [
          `${events.length} events are recorded; ${upcoming.length} are upcoming.`,
          ...upcoming
            .slice(0, 5)
            .map(
              (e) =>
                `${e.title} — ${new Date(e.startDate).toLocaleDateString("en-KE")}, stage ${e.stage.replace(/_/g, " ")}, risk ${e.riskLevel}.`,
            ),
          `${events.filter((e) => e.riskLevel === "high" && !["completed", "closed"].includes(e.status)).length} active events carry a high risk rating and require safety review.`,
        ].join("\n\n"),
        references,
        note: "Derived from event records. Operational readiness must be confirmed by the assigned producer.",
      };
    }

    const atRisk = projects.filter(
      (p) => p.health !== "on_track" && p.health !== "completed",
    );
    const overdueTasks = tasks.filter(
      (t) => t.dueDate && t.dueDate < now && t.status !== "done",
    );
    const summary: string[] = [];
    if (projectsAllowed) {
      summary.push(
        `${projects.filter((p) => p.status === "active").length} projects are active and ${atRisk.length} require attention based on recorded health factors.`,
      );
      summary.push(`${overdueTasks.length} tasks are overdue.`);
      references.push({ label: "Executive overview", href: "/dashboard" });
    }
    if (eventsAllowed) {
      summary.push(
        `${events.filter((e) => e.status === "live").length} event${events.filter((e) => e.status === "live").length === 1 ? " is" : "s are"} live today.`,
      );
    }
    if (financeAllowed) {
      summary.push(
        `${invoices.filter((i) => ACTIVE_INVOICE_STATUSES.includes(i.status) && i.dueDate < now).length} invoices are past due.`,
      );
    }
    if (riskAllowed) {
      summary.push(
        `${risks.filter((r) => r.score >= 12 && r.status !== "closed").length} high-score risks remain open.`,
      );
    }
    if (!summary.length) {
      summary.push(
        "There are no overview modules available to your role. Ask about a record in a module you can access.",
      );
    }
    summary.push(
      "Ask about a specific project, finance, sponsors, event properties or the event programme for a record-level summary.",
    );
    return {
      mode: "record_grounded_rules",
      answer: summary.join("\n\n"),
      references,
      note: "GatherOS assistant is running in deterministic, record-grounded mode. No external AI provider is configured in this workspace.",
    };
  },
});

export const lookups = query({
  args: {},
  handler: async (ctx) => {
    await requireViewer(ctx);
    const orgs = live(await ctx.db.query("organisations").collect());
    const venues = live(await ctx.db.query("venues").collect());
    return {
      organisations: orgs.map((o) => ({
        _id: o._id as string,
        name: o.name,
        type: o.type,
      })),
      venues: venues.map((v) => ({
        _id: v._id as string,
        name: v.name,
        capacity: v.capacity ?? null,
      })),
    };
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireAccount(ctx);
    const company = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "company"))
      .first();
    const user = await ctx.db.get(viewer.userId);
    const departmentId = (user as { departmentId?: string } | null)
      ?.departmentId;
    const normalizedDepartmentId = departmentId
      ? ctx.db.normalizeId("departments", departmentId)
      : null;
    const department = normalizedDepartmentId
      ? await ctx.db.get(normalizedDepartmentId)
      : null;
    return {
      ...viewer,
      department: department
        ? {
            id: department._id as string,
            name: department.name,
            role:
              (user as { departmentRole?: string } | null)?.departmentRole ??
              "member",
            title:
              (user as { departmentTitle?: string } | null)?.departmentTitle ??
              null,
          }
        : null,
      company: company?.value ?? null,
    };
  },
});
