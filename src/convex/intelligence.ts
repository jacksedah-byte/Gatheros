import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { can, requireAccess } from "./lib/access";
import { logAudit } from "./lib/audit";
import { live, recordAllows } from "./lib/scope";

const DAY = 86_400_000;
const WEEK = 7 * DAY;

function startOfWeek(timestamp: number) {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  const offset = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - offset);
  return date.getTime();
}

function shortDate(timestamp: number) {
  return new Date(timestamp).toLocaleDateString("en-KE", {
    day: "2-digit",
    month: "short",
  });
}

async function scoped<T extends { _id: unknown }>(
  ctx: Parameters<typeof recordAllows>[0],
  viewer: Parameters<typeof recordAllows>[1],
  table: string,
  rows: T[],
) {
  const visible: T[] = [];
  for (const row of rows) {
    if (await recordAllows(ctx, viewer, table, row as never)) visible.push(row);
  }
  return visible;
}

export const overview = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireAccess(ctx, "reports", "read");
    const finance = can(viewer.role, "finance", "read");
    const contracts = can(viewer.role, "contracts", "read");
    const risk = can(viewer.role, "risk", "read");
    const suppliersAllowed = can(viewer.role, "suppliers", "read");
    const now = Date.now();

    const [
      invoiceRows,
      expenseRows,
      orderRows,
      projectRows,
      taskRows,
      approvalRows,
      contractRows,
      complianceRows,
      supplierRows,
      riskRows,
      scenarioRows,
      users,
      opportunities,
      budgetRows,
      budgetLineRows,
    ] = await Promise.all([
      ctx.db.query("invoices").take(400).then(live),
      ctx.db.query("expenses").take(400).then(live),
      ctx.db.query("purchaseOrders").take(300).then(live),
      ctx.db.query("projects").take(200).then(live),
      ctx.db.query("tasks").take(600).then(live),
      ctx.db.query("approvals").take(200),
      ctx.db.query("contracts").take(200).then(live),
      ctx.db.query("complianceItems").take(120).then(live),
      ctx.db.query("suppliers").take(200).then(live),
      ctx.db.query("risks").take(200).then(live),
      ctx.db.query("scenarios").order("desc").take(30),
      ctx.db.query("users").take(200),
      ctx.db.query("opportunities").take(200).then(live),
      ctx.db.query("budgets").take(300).then(live),
      ctx.db.query("budgetLines").take(800).then(live),
    ]);

    const invoices = await scoped(ctx, viewer, "invoices", invoiceRows);
    const expenses = await scoped(ctx, viewer, "expenses", expenseRows);
    const orders = await scoped(ctx, viewer, "purchaseOrders", orderRows);
    const projects = await scoped(ctx, viewer, "projects", projectRows);
    const tasks = await scoped(ctx, viewer, "tasks", taskRows);

    const zoneStart = startOfWeek(now);
    const weeks = Array.from({ length: 13 }, (_, index) => {
      const start = zoneStart + index * WEEK;
      return {
        index,
        start,
        end: start + WEEK - 1,
        label: index === 0 ? "This week" : shortDate(start),
        inflow: 0,
        outflow: 0,
        net: 0,
        cumulative: 0,
      };
    });
    const add = (
      amount: number,
      timestamp: number,
      direction: "inflow" | "outflow",
    ) => {
      if (amount <= 0) return;
      const index = Math.floor((timestamp - zoneStart) / WEEK);
      if (index < 0 || index >= weeks.length) return;
      weeks[index][direction] += Math.round(amount);
    };

    const openInvoices = invoices.filter(
      (invoice) =>
        !["draft", "cancelled", "written_off"].includes(invoice.status) &&
        invoice.total - invoice.amountPaid > 0.01,
    );
    for (const invoice of openInvoices) {
      const due = Math.max(invoice.dueDate, now + 2 * DAY);
      add(invoice.total - invoice.amountPaid, due, "inflow");
    }

    const committedOrders = orders.filter(
      (order) =>
        !["draft", "cancelled", "delivered", "paid"].includes(order.status),
    );
    for (const order of committedOrders) {
      const due = Math.max(
        order.deliveryDate ?? order.issueDate + 30 * DAY,
        now + 3 * DAY,
      );
      add(order.total, due, "outflow");
    }

    const pendingExpenses = expenses.filter(
      (expense) => expense.status === "submitted",
    );
    for (const expense of pendingExpenses) {
      add(expense.amount, Math.max(expense.date, now + 3 * DAY), "outflow");
    }

    let cumulative = 0;
    for (const week of weeks) {
      week.net = week.inflow - week.outflow;
      cumulative += week.net;
      week.cumulative = cumulative;
    }

    const activeProjects = projects.filter((project) =>
      ["active", "planning"].includes(project.status),
    );
    const baselineRevenue = activeProjects.reduce(
      (sum, project) => sum + Number(project.revenueTarget ?? 0),
      0,
    );
    const deliveryCost = activeProjects.reduce(
      (sum, project) => sum + Number(project.budget ?? 0),
      0,
    );
    const weightedPipeline = opportunities
      .filter((opportunity) => !["lost", "won"].includes(opportunity.stage))
      .reduce(
        (sum, opportunity) =>
          sum +
          (Number(opportunity.value) * Number(opportunity.probability)) / 100,
        0,
      );
    const outstandingReceivables = openInvoices.reduce(
      (sum, invoice) => sum + Math.max(invoice.total - invoice.amountPaid, 0),
      0,
    );
    const committedPayables = committedOrders.reduce(
      (sum, order) => sum + Number(order.total),
      0,
    );
    const budgetById = new Map(
      budgetRows.map((budget) => [String(budget._id), budget]),
    );
    const budgetActuals = new Map<string, number>();
    for (const line of budgetLineRows) {
      const budget = budgetById.get(String(line.budgetId));
      if (!budget?.projectId) continue;
      const projectId = String(budget.projectId);
      budgetActuals.set(
        projectId,
        (budgetActuals.get(projectId) ?? 0) + Number(line.actual),
      );
    }

    const signals: {
      id: string;
      category: string;
      severity: "critical" | "high" | "medium" | "low";
      title: string;
      detail: string;
      href: string;
      dueDate?: number;
    }[] = [];
    const score = { critical: 4, high: 3, medium: 2, low: 1 };

    for (const task of tasks) {
      if (!task.dueDate || task.status === "done" || task.dueDate >= now)
        continue;
      const lateDays = Math.floor((now - task.dueDate) / DAY);
      signals.push({
        id: `task-${task._id}`,
        category: "Delivery",
        severity: lateDays > 7 ? "critical" : "high",
        title: task.title,
        detail: `${lateDays} day${lateDays === 1 ? "" : "s"} overdue · ${task.priority} priority`,
        href: task.projectId
          ? `/projects/${task.projectId}`
          : task.eventId
            ? `/events/${task.eventId}`
            : "/projects",
        dueDate: task.dueDate,
      });
    }

    for (const invoice of openInvoices) {
      if (!finance || invoice.dueDate >= now) continue;
      const lateDays = Math.floor((now - invoice.dueDate) / DAY);
      signals.push({
        id: `invoice-${invoice._id}`,
        category: "Cash",
        severity: lateDays > 30 ? "critical" : lateDays > 7 ? "high" : "medium",
        title: `Invoice ${invoice.number} is overdue`,
        detail: `${lateDays} days late · ${new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(invoice.total - invoice.amountPaid)} outstanding`,
        href: "/finance",
        dueDate: invoice.dueDate,
      });
    }

    for (const project of projects) {
      if (
        !["over_budget", "at_risk", "delayed", "blocked"].includes(
          project.health,
        )
      )
        continue;
      const actual = budgetActuals.get(String(project._id)) ?? 0;
      signals.push({
        id: `project-${project._id}`,
        category: "Portfolio",
        severity:
          project.health === "over_budget" || project.health === "blocked"
            ? "high"
            : "medium",
        title: `${project.code} · ${project.name}`,
        detail:
          finance &&
          actual > Number(project.budget ?? 0) &&
          Number(project.budget ?? 0) > 0
            ? `Recorded actuals exceed the approved budget by ${new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(actual - Number(project.budget))}`
            : (project.healthReasons?.[0] ??
              `Project health is ${String(project.health).replace(/_/g, " ")}`),
        href: `/projects/${project._id}`,
        dueDate: project.endDate,
      });
    }

    if (
      can(viewer.role, "finance", "write") ||
      can(viewer.role, "procurement", "write") ||
      can(viewer.role, "contracts", "write")
    ) {
      for (const approval of approvalRows) {
        if (
          approval.status !== "pending" ||
          !approval.dueDate ||
          approval.dueDate >= now
        )
          continue;
        signals.push({
          id: `approval-${approval._id}`,
          category: "Decision",
          severity: "high",
          title: `Approval overdue · ${approval.title}`,
          detail: `${approval.policyName ?? "Approval queue"} · step ${Number(approval.currentStep ?? 0) + 1}`,
          href: "/admin?tab=approvals",
          dueDate: approval.dueDate,
        });
      }
    }

    if (contracts) {
      for (const contract of contractRows) {
        if (
          !contract.expiryDate ||
          contract.expiryDate < now ||
          contract.expiryDate > now + 60 * DAY
        )
          continue;
        const days = Math.ceil((contract.expiryDate - now) / DAY);
        signals.push({
          id: `contract-${contract._id}`,
          category: "Governance",
          severity: days <= 14 ? "high" : "medium",
          title: `Contract expires in ${days} days · ${contract.title}`,
          detail: `${contract.ref} · ${contract.type}`,
          href: "/contracts",
          dueDate: contract.expiryDate,
        });
      }
    }

    if (risk) {
      for (const item of complianceRows) {
        if (item.status === "complete" || item.dueDate > now + 21 * DAY)
          continue;
        const days = Math.floor((now - item.dueDate) / DAY);
        signals.push({
          id: `compliance-${item._id}`,
          category: "Compliance",
          severity: days > 0 ? "high" : days > -7 ? "medium" : "low",
          title: item.title,
          detail:
            days > 0
              ? `${days} days overdue · ${item.category}`
              : `Due in ${Math.abs(days)} days · ${item.category}`,
          href: "/risk",
          dueDate: item.dueDate,
        });
      }
      for (const riskItem of riskRows) {
        if (riskItem.status !== "open" || Number(riskItem.score) < 15) continue;
        signals.push({
          id: `risk-${riskItem._id}`,
          category: "Risk",
          severity: Number(riskItem.score) >= 20 ? "critical" : "high",
          title: riskItem.title,
          detail: `Risk score ${riskItem.score} · ${riskItem.category ?? "Uncategorised"}`,
          href: "/risk",
          dueDate: riskItem.dueDate,
        });
      }
    }

    if (suppliersAllowed) {
      for (const supplier of supplierRows) {
        if (
          !supplier.complianceStatus ||
          supplier.complianceStatus.toLowerCase() === "compliant"
        )
          continue;
        signals.push({
          id: `supplier-${supplier._id}`,
          category: "Supply",
          severity: supplier.complianceStatus.toLowerCase().includes("review")
            ? "medium"
            : "high",
          title: `${supplier.name} · compliance needs review`,
          detail: supplier.complianceStatus,
          href: "/suppliers",
        });
      }
    }

    signals.sort(
      (a, b) =>
        score[b.severity] - score[a.severity] ||
        (a.dueDate ?? Infinity) - (b.dueDate ?? Infinity),
    );

    const scenarioRowsWithNames = scenarioRows.map((scenario) => ({
      ...scenario,
      createdByName:
        users.find((user) => user._id === scenario.createdBy)?.name ??
        "Team member",
    }));

    return {
      permissions: { finance, contracts, risk },
      generatedAt: now,
      forecast: {
        weeks: finance ? weeks : [],
        totals: finance
          ? {
              inflow: weeks.reduce((sum, week) => sum + week.inflow, 0),
              outflow: weeks.reduce((sum, week) => sum + week.outflow, 0),
              net: weeks.reduce((sum, week) => sum + week.net, 0),
              receivables: outstandingReceivables,
              payables: committedPayables,
            }
          : { inflow: 0, outflow: 0, net: 0, receivables: 0, payables: 0 },
        note: finance
          ? "Directional cash movement based on invoice due dates, open purchase orders and submitted expenses. It is not a bank balance or statutory cash-flow statement."
          : "Financial values are restricted for your role. Delivery, governance and supply signals remain available.",
      },
      baseline: finance
        ? {
            revenueTarget: baselineRevenue,
            deliveryCost,
            projectedMargin: baselineRevenue - deliveryCost,
            weightedPipeline,
            outstandingReceivables,
            committedPayables,
            activeProjects: activeProjects.length,
            delayedProjects: activeProjects.filter((project) =>
              ["delayed", "at_risk", "blocked"].includes(project.health),
            ).length,
          }
        : null,
      scenarios: scenarioRowsWithNames,
      signals: signals.slice(0, 30),
      counts: {
        signals: signals.length,
        critical: signals.filter((signal) => signal.severity === "critical")
          .length,
        high: signals.filter((signal) => signal.severity === "high").length,
        projects: projects.length,
        tasks: tasks.length,
      },
    };
  },
});

export const saveScenario = mutation({
  args: {
    id: v.optional(v.id("scenarios")),
    name: v.string(),
    description: v.optional(v.string()),
    revenueChangePct: v.number(),
    costChangePct: v.number(),
    delayWeeks: v.number(),
    hiringCount: v.number(),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "reports", "write");
    const name = args.name.trim();
    if (!name) throw new ConvexError("Give the scenario a name.");
    if (args.revenueChangePct < -80 || args.revenueChangePct > 250) {
      throw new ConvexError("Revenue change must be between -80% and 250%.");
    }
    if (args.costChangePct < -60 || args.costChangePct > 250) {
      throw new ConvexError("Cost change must be between -60% and 250%.");
    }
    if (args.delayWeeks < 0 || args.delayWeeks > 26) {
      throw new ConvexError("Delay must be between 0 and 26 weeks.");
    }
    if (args.hiringCount < 0 || args.hiringCount > 50) {
      throw new ConvexError("Hiring count must be between 0 and 50.");
    }
    const now = Date.now();
    if (args.id) {
      const existing = await ctx.db.get(args.id);
      if (!existing) throw new ConvexError("Scenario not found.");
      await ctx.db.patch(args.id, {
        name,
        description: args.description?.trim() || undefined,
        revenueChangePct: args.revenueChangePct,
        costChangePct: args.costChangePct,
        delayWeeks: args.delayWeeks,
        hiringCount: args.hiringCount,
        updatedAt: now,
      });
      await logAudit(ctx, {
        action: "scenario_updated",
        entity: "scenarios",
        entityId: args.id,
        summary: `${viewer.name} updated the scenario "${name}".`,
        userId: viewer.userId,
        name: viewer.name,
      });
      return args.id;
    }
    const id = await ctx.db.insert("scenarios", {
      name,
      description: args.description?.trim() || undefined,
      revenueChangePct: args.revenueChangePct,
      costChangePct: args.costChangePct,
      delayWeeks: args.delayWeeks,
      hiringCount: args.hiringCount,
      createdBy: viewer.userId,
      createdAt: now,
      updatedAt: now,
    });
    await logAudit(ctx, {
      action: "scenario_created",
      entity: "scenarios",
      entityId: id,
      summary: `${viewer.name} saved the scenario "${name}".`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return id;
  },
});

export const deleteScenario = mutation({
  args: { id: v.id("scenarios") },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "reports", "write");
    const scenario = await ctx.db.get(args.id);
    if (!scenario) throw new ConvexError("Scenario not found.");
    if (
      scenario.createdBy !== viewer.userId &&
      !can(viewer.role, "admin", "write")
    ) {
      throw new ConvexError(
        "Only the person who saved this scenario or an administrator can delete it.",
      );
    }
    await ctx.db.delete(args.id);
    await logAudit(ctx, {
      action: "scenario_deleted",
      entity: "scenarios",
      entityId: args.id,
      summary: `${viewer.name} deleted the scenario "${scenario.name}".`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});
