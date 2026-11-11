import { ConvexError, v } from "convex/values";
import type { MutationCtx } from "./_generated/server";
import { internalMutation, mutation, query } from "./_generated/server";
import { can, requireAdmin, requireViewer } from "./lib/access";
import { logAudit, notify } from "./lib/audit";
import { STARTER_DEPARTMENTS } from "./lib/departments";

const DEPARTMENT_STATUSES = ["active", "archived"] as const;
const SYSTEM_STATUSES = ["active", "planned", "archived"] as const;
const CRITICALITIES = ["low", "medium", "high", "critical"] as const;
const DEPARTMENT_ROLES = ["head", "lead", "member"] as const;

function clean(value: string | undefined, max: number, label: string) {
  const output = value?.trim() ?? "";
  if (output.length > max)
    throw new ConvexError(`${label} must be ${max} characters or fewer.`);
  return output;
}

function normalizeCode(value: string, label: string) {
  const code = value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "-")
    .replace(/-+/g, "-");
  if (!code) throw new ConvexError(`${label} code is required.`);
  if (code.length > 24)
    throw new ConvexError(`${label} code must be 24 characters or fewer.`);
  return code;
}

function normalizeColor(value: string | undefined) {
  const color = value?.trim() || "#0B6B4F";
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) {
    throw new ConvexError(
      "Department colour must be a six-digit hex colour, for example #0B6B4F.",
    );
  }
  return color;
}

function isAdminRole(role: Parameters<typeof can>[0]) {
  return can(role, "admin", "write");
}

async function requireDepartmentManager(
  ctx: MutationCtx,
  departmentId: string,
) {
  const viewer = await requireViewer(ctx);
  if (isAdminRole(viewer.role)) return viewer;
  const user = await ctx.db.get(viewer.userId);
  const assigned =
    user &&
    (user as { departmentId?: string }).departmentId === departmentId &&
    ["head", "lead"].includes(
      (user as { departmentRole?: string }).departmentRole ?? "",
    );
  if (!assigned) {
    throw new ConvexError(
      "Only a super administrator, department head or department lead can manage this system.",
    );
  }
  return viewer;
}

async function departmentDoc(ctx: MutationCtx, id: string) {
  const normalized = ctx.db.normalizeId("departments", id);
  if (!normalized) throw new ConvexError("Department not found.");
  const department = await ctx.db.get(normalized);
  if (!department) throw new ConvexError("Department not found.");
  return department;
}

export const directory = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    if (
      !can(viewer.role, "cms", "read") &&
      !can(viewer.role, "admin", "read")
    ) {
      throw new ConvexError(
        "You do not have access to the operating department register.",
      );
    }
    const admin = isAdminRole(viewer.role);
    const viewerUser = await ctx.db.get(viewer.userId);
    const [departmentRows, systemRows, userRows, contentRows] =
      await Promise.all([
        ctx.db.query("departments").collect(),
        ctx.db.query("departmentSystems").collect(),
        ctx.db.query("users").collect(),
        ctx.db.query("cmsEntries").collect(),
      ]);

    const membersFor = (departmentId: string) =>
      userRows
        .filter(
          (user) =>
            (user as { departmentId?: string }).departmentId === departmentId,
        )
        .sort((a, b) => {
          const rank = { head: 0, lead: 1, member: 2 };
          const aRole =
            (a as { departmentRole?: keyof typeof rank }).departmentRole ??
            "member";
          const bRole =
            (b as { departmentRole?: keyof typeof rank }).departmentRole ??
            "member";
          return (
            (rank[aRole] ?? 2) - (rank[bRole] ?? 2) ||
            (a.name ?? "").localeCompare(b.name ?? "")
          );
        })
        .map((user) => ({
          _id: user._id as string,
          name: user.name ?? user.email?.split("@")[0] ?? "Team member",
          email: admin ? (user.email ?? null) : null,
          role: user.gatherRole ?? "executive",
          departmentRole:
            (user as { departmentRole?: string }).departmentRole ?? "member",
          departmentTitle:
            (user as { departmentTitle?: string }).departmentTitle ?? null,
          isAnonymous: Boolean(user.isAnonymous),
        }));

    const viewerDepartmentId = (viewerUser as { departmentId?: string } | null)
      ?.departmentId;
    const viewerDepartmentRole = (
      viewerUser as { departmentRole?: string } | null
    )?.departmentRole;

    return {
      canManage: admin,
      departments: departmentRows
        .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))
        .map((department) => {
          const systems = systemRows
            .filter((system) => system.departmentId === department._id)
            .sort(
              (a, b) => a.position - b.position || a.name.localeCompare(b.name),
            );
          const members = membersFor(department._id);
          return {
            ...department,
            systems,
            members,
            head:
              members.find((member) => member.departmentRole === "head") ??
              null,
            leads: members.filter((member) => member.departmentRole === "lead"),
            contentCount: contentRows.filter(
              (entry) => entry.departmentId === department._id,
            ).length,
            activeSystemCount: systems.filter(
              (system) => system.status === "active",
            ).length,
            canManage:
              admin ||
              (viewerDepartmentId === department._id &&
                ["head", "lead"].includes(viewerDepartmentRole ?? "")),
          };
        }),
      users: admin
        ? userRows
            .filter((user) => !user.isAnonymous)
            .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""))
            .map((user) => ({
              _id: user._id as string,
              name: user.name ?? user.email ?? "Team member",
              email: user.email ?? null,
              role: user.gatherRole ?? "executive",
              departmentId:
                (user as { departmentId?: string }).departmentId ?? null,
              departmentRole:
                (user as { departmentRole?: string }).departmentRole ?? null,
              departmentTitle:
                (user as { departmentTitle?: string }).departmentTitle ?? null,
            }))
        : [],
      totals: {
        departments: departmentRows.filter(
          (department) => department.status === "active",
        ).length,
        systems: systemRows.filter((system) => system.status !== "archived")
          .length,
        criticalSystems: systemRows.filter(
          (system) =>
            system.status === "active" && system.criticality === "critical",
        ).length,
        assignedLeaders: userRows.filter((user) =>
          ["head", "lead"].includes(
            (user as { departmentRole?: string }).departmentRole ?? "",
          ),
        ).length,
        unownedSystems: systemRows.filter(
          (system) => system.status !== "archived" && !system.ownerId,
        ).length,
      },
    };
  },
});

export const myPosition = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const user = await ctx.db.get(viewer.userId);
    const departmentId = (user as { departmentId?: string } | null)
      ?.departmentId;
    const normalizedDepartmentId = departmentId
      ? ctx.db.normalizeId("departments", departmentId)
      : null;
    const department = normalizedDepartmentId
      ? await ctx.db.get(normalizedDepartmentId)
      : null;
    const systems = normalizedDepartmentId
      ? await ctx.db
          .query("departmentSystems")
          .withIndex("by_department", (q) =>
            q.eq("departmentId", normalizedDepartmentId),
          )
          .collect()
      : [];
    const departmentRole =
      (user as { departmentRole?: string } | null)?.departmentRole ?? "member";
    return {
      role: viewer.role,
      department: department
        ? {
            id: department._id as string,
            name: department.name,
            code: department.code,
            role: departmentRole,
            title:
              (user as { departmentTitle?: string } | null)?.departmentTitle ??
              null,
            canManage:
              ["head", "lead"].includes(departmentRole) ||
              isAdminRole(viewer.role),
            systemCount: systems.filter(
              (system) => system.status !== "archived",
            ).length,
          }
        : null,
      ownedSystems: systems
        .filter(
          (system) =>
            system.ownerId === viewer.userId && system.status !== "archived",
        )
        .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))
        .map((system) => ({
          id: system._id as string,
          name: system.name,
          code: system.code,
          criticality: system.criticality,
          status: system.status,
        })),
    };
  },
});

export const backfillStarterCatalogue = internalMutation({
  args: {},
  handler: async (ctx) => {
    const existingDepartments = await ctx.db.query("departments").collect();
    const existingSystems = await ctx.db.query("departmentSystems").collect();
    const departmentIds: Record<string, string> = {};
    for (const existing of existingDepartments)
      departmentIds[existing.code] = existing._id;
    let createdDepartments = 0;
    let createdSystems = 0;
    let position = existingDepartments.length;

    for (const starter of STARTER_DEPARTMENTS) {
      let departmentId = departmentIds[starter.code];
      if (!departmentId) {
        position += 1;
        const now = Date.now();
        departmentId = await ctx.db.insert("departments", {
          name: starter.name,
          code: starter.code,
          description: starter.description,
          mandate: starter.mandate,
          status: "active",
          color: starter.color,
          position,
          createdAt: now,
          updatedAt: now,
        });
        departmentIds[starter.code] = departmentId;
        createdDepartments += 1;
      }
      let systemPosition = existingSystems.filter(
        (system) => system.departmentId === departmentId,
      ).length;
      for (const system of starter.systems) {
        const exists = existingSystems.find(
          (row) =>
            row.departmentId === departmentId && row.code === system.code,
        );
        if (exists) continue;
        systemPosition += 1;
        const now = Date.now();
        const id = await ctx.db.insert("departmentSystems", {
          departmentId: departmentId as never,
          name: system.name,
          code: system.code,
          description: system.description,
          category: system.category,
          status: "active",
          criticality: system.criticality,
          linkedModule: system.linkedModule,
          position: systemPosition,
          createdAt: now,
          updatedAt: now,
        });
        existingSystems.push((await ctx.db.get(id))!);
        createdSystems += 1;
      }
    }

    const users = await ctx.db.query("users").collect();
    const unassignedAdmin = users.find(
      (user) =>
        user.gatherRole === "super_admin" &&
        !(user as { departmentId?: string }).departmentId,
    );
    const normalizedExecutiveId = departmentIds.EXEC
      ? ctx.db.normalizeId("departments", departmentIds.EXEC)
      : null;
    const executive = normalizedExecutiveId
      ? await ctx.db.get(normalizedExecutiveId)
      : null;
    if (unassignedAdmin && executive) {
      await ctx.db.patch(unassignedAdmin._id, {
        departmentId: executive._id,
        departmentRole: "head",
        departmentTitle: "Super Administrator",
        department: executive.name,
      } as never);
    }

    const contentDepartmentBySlug: Record<string, string> = {
      home: "MKT",
      "what-we-do": "COMM",
      "fuckup-nights-nairobi": "PROD",
      "summit-2026-save-the-date": "MKT",
      "creative-industries-expo": "MKT",
    };
    let linkedContent = 0;
    const content = await ctx.db.query("cmsEntries").collect();
    for (const entry of content) {
      if (entry.departmentId) continue;
      const departmentId = departmentIds[contentDepartmentBySlug[entry.slug]];
      if (!departmentId) continue;
      await ctx.db.patch(entry._id, { departmentId: departmentId as never });
      linkedContent += 1;
    }

    if (createdDepartments || createdSystems || linkedContent) {
      await ctx.db.insert("auditLogs", {
        actorName: "Deployment migration",
        action: "department_catalogue_backfill",
        entity: "departments",
        summary: `Starter operating model backfilled: ${createdDepartments} departments, ${createdSystems} systems, ${linkedContent} content records linked.`,
        createdAt: Date.now(),
      });
    }
    return { createdDepartments, createdSystems, linkedContent };
  },
});

export const createDepartment = mutation({
  args: {
    name: v.string(),
    code: v.string(),
    description: v.optional(v.string()),
    mandate: v.optional(v.string()),
    status: v.optional(v.string()),
    color: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    const name = clean(args.name, 100, "Department name");
    if (!name) throw new ConvexError("Department name is required.");
    const code = normalizeCode(args.code, "Department");
    const existing = await ctx.db
      .query("departments")
      .withIndex("by_code", (q) => q.eq("code", code))
      .first();
    if (existing)
      throw new ConvexError(`A department with code ${code} already exists.`);
    const status = (DEPARTMENT_STATUSES as readonly string[]).includes(
      args.status ?? "active",
    )
      ? (args.status ?? "active")
      : "active";
    const rows = await ctx.db.query("departments").collect();
    const now = Date.now();
    const id = await ctx.db.insert("departments", {
      name,
      code,
      description: clean(args.description, 500, "Description") || undefined,
      mandate: clean(args.mandate, 1000, "Mandate") || undefined,
      status,
      color: normalizeColor(args.color),
      position: rows.length + 1,
      createdAt: now,
      updatedAt: now,
      createdBy: viewer.userId,
    });
    await logAudit(ctx, {
      action: "department_created",
      entity: "departments",
      entityId: id,
      summary: `Department ${name} (${code}) created by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return id;
  },
});

export const updateDepartment = mutation({
  args: {
    departmentId: v.id("departments"),
    name: v.string(),
    code: v.string(),
    description: v.optional(v.string()),
    mandate: v.optional(v.string()),
    status: v.string(),
    color: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    const department = await departmentDoc(ctx, args.departmentId);
    const name = clean(args.name, 100, "Department name");
    if (!name) throw new ConvexError("Department name is required.");
    const code = normalizeCode(args.code, "Department");
    const duplicate = await ctx.db
      .query("departments")
      .withIndex("by_code", (q) => q.eq("code", code))
      .first();
    if (duplicate && duplicate._id !== department._id) {
      throw new ConvexError(`A department with code ${code} already exists.`);
    }
    if (!(DEPARTMENT_STATUSES as readonly string[]).includes(args.status)) {
      throw new ConvexError("Unknown department status.");
    }
    await ctx.db.patch(department._id, {
      name,
      code,
      description: clean(args.description, 500, "Description") || undefined,
      mandate: clean(args.mandate, 1000, "Mandate") || undefined,
      status: args.status,
      color: normalizeColor(args.color),
      updatedAt: Date.now(),
    });
    await logAudit(ctx, {
      action: "department_updated",
      entity: "departments",
      entityId: department._id,
      summary: `Department ${name} updated by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return department._id;
  },
});

export const bootstrapDepartments = mutation({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireAdmin(ctx);
    const existingDepartments = await ctx.db.query("departments").collect();
    const existingSystems = await ctx.db.query("departmentSystems").collect();
    let createdDepartments = 0;
    let createdSystems = 0;
    let position = existingDepartments.length;

    for (const starter of STARTER_DEPARTMENTS) {
      let department = existingDepartments.find(
        (row) => row.code === starter.code,
      );
      if (!department) {
        position += 1;
        const now = Date.now();
        const id = await ctx.db.insert("departments", {
          name: starter.name,
          code: starter.code,
          description: starter.description,
          mandate: starter.mandate,
          status: "active",
          color: starter.color,
          position,
          createdAt: now,
          updatedAt: now,
          createdBy: viewer.userId,
        });
        department = (await ctx.db.get(id)) ?? undefined;
        createdDepartments += 1;
      }
      if (!department) continue;
      let systemPosition = existingSystems.filter(
        (system) => system.departmentId === department!._id,
      ).length;
      for (const starterSystem of starter.systems) {
        const exists = existingSystems.find(
          (system) =>
            system.departmentId === department!._id &&
            system.code === starterSystem.code,
        );
        if (exists) continue;
        systemPosition += 1;
        const now = Date.now();
        const id = await ctx.db.insert("departmentSystems", {
          departmentId: department._id,
          name: starterSystem.name,
          code: starterSystem.code,
          description: starterSystem.description,
          category: starterSystem.category,
          status: "active",
          criticality: starterSystem.criticality,
          linkedModule: starterSystem.linkedModule,
          position: systemPosition,
          createdAt: now,
          updatedAt: now,
          createdBy: viewer.userId,
        });
        existingSystems.push((await ctx.db.get(id))!);
        createdSystems += 1;
      }
    }

    const currentUser = await ctx.db.get(viewer.userId);
    if (
      currentUser &&
      !(currentUser as { departmentId?: string }).departmentId
    ) {
      const executive = await ctx.db
        .query("departments")
        .withIndex("by_code", (q) => q.eq("code", "EXEC"))
        .first();
      if (executive) {
        await ctx.db.patch(viewer.userId, {
          departmentId: executive._id,
          departmentRole: "head",
          departmentTitle: "Super Administrator",
          department: executive.name,
        } as never);
      }
    }

    if (createdDepartments || createdSystems) {
      await logAudit(ctx, {
        action: "department_catalogue_bootstrapped",
        entity: "departments",
        summary: `Starter department catalogue provisioned by ${viewer.name}: ${createdDepartments} departments, ${createdSystems} systems.`,
        userId: viewer.userId,
        name: viewer.name,
      });
    }
    return { createdDepartments, createdSystems };
  },
});

export const createSystem = mutation({
  args: {
    departmentId: v.id("departments"),
    name: v.string(),
    code: v.string(),
    description: v.optional(v.string()),
    category: v.optional(v.string()),
    status: v.optional(v.string()),
    criticality: v.optional(v.string()),
    linkedModule: v.optional(v.string()),
    url: v.optional(v.string()),
    ownerId: v.optional(v.id("users")),
  },
  handler: async (ctx, args) => {
    const department = await departmentDoc(ctx, args.departmentId);
    const viewer = await requireDepartmentManager(ctx, department._id);
    const name = clean(args.name, 120, "System name");
    if (!name) throw new ConvexError("System name is required.");
    const code = normalizeCode(args.code, "System");
    const duplicate = await ctx.db
      .query("departmentSystems")
      .withIndex("by_department", (q) => q.eq("departmentId", department._id))
      .collect()
      .then((rows) => rows.find((row) => row.code === code));
    if (duplicate)
      throw new ConvexError(
        `This department already has a system with code ${code}.`,
      );
    if (args.ownerId) {
      const owner = await ctx.db.get(args.ownerId);
      if (!owner) throw new ConvexError("System owner not found.");
    }
    const status = (SYSTEM_STATUSES as readonly string[]).includes(
      args.status ?? "active",
    )
      ? (args.status ?? "active")
      : "active";
    const criticality = (CRITICALITIES as readonly string[]).includes(
      args.criticality ?? "medium",
    )
      ? (args.criticality ?? "medium")
      : "medium";
    const rows = await ctx.db
      .query("departmentSystems")
      .withIndex("by_department", (q) => q.eq("departmentId", department._id))
      .collect();
    const now = Date.now();
    const id = await ctx.db.insert("departmentSystems", {
      departmentId: department._id,
      name,
      code,
      description: clean(args.description, 500, "Description") || undefined,
      category: clean(args.category, 60, "Category") || undefined,
      status,
      criticality,
      linkedModule: clean(args.linkedModule, 160, "Linked module") || undefined,
      url: clean(args.url, 300, "URL") || undefined,
      ownerId: args.ownerId,
      position: rows.length + 1,
      createdAt: now,
      updatedAt: now,
      createdBy: viewer.userId,
    });
    if (args.ownerId && args.ownerId !== viewer.userId) {
      await notify(ctx, {
        userId: args.ownerId as string,
        type: "system_ownership",
        title: `You own ${name}`,
        body: `${name} in ${department.name} has been assigned to you.`,
        link: "/notifications",
        priority: criticality === "critical" ? "high" : "normal",
      });
    }
    await logAudit(ctx, {
      action: "department_system_created",
      entity: "departmentSystems",
      entityId: id,
      summary: `${name} added to ${department.name} by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return id;
  },
});

export const updateSystem = mutation({
  args: {
    systemId: v.id("departmentSystems"),
    departmentId: v.optional(v.id("departments")),
    name: v.string(),
    code: v.string(),
    description: v.optional(v.string()),
    category: v.optional(v.string()),
    status: v.string(),
    criticality: v.string(),
    linkedModule: v.optional(v.string()),
    url: v.optional(v.string()),
    ownerId: v.optional(v.id("users")),
  },
  handler: async (ctx, args) => {
    const system = await ctx.db.get(args.systemId);
    if (!system) throw new ConvexError("System not found.");
    const viewer = await requireDepartmentManager(ctx, system.departmentId);
    const targetDepartmentId = args.departmentId ?? system.departmentId;
    if (
      targetDepartmentId !== system.departmentId &&
      !isAdminRole(viewer.role)
    ) {
      throw new ConvexError(
        "Only a super administrator can move a system between departments.",
      );
    }
    const department = await departmentDoc(ctx, targetDepartmentId);
    const name = clean(args.name, 120, "System name");
    if (!name) throw new ConvexError("System name is required.");
    const code = normalizeCode(args.code, "System");
    const duplicate = await ctx.db
      .query("departmentSystems")
      .withIndex("by_department", (q) => q.eq("departmentId", department._id))
      .collect()
      .then((rows) =>
        rows.find((row) => row.code === code && row._id !== system._id),
      );
    if (duplicate)
      throw new ConvexError(
        `This department already has a system with code ${code}.`,
      );
    if (!(SYSTEM_STATUSES as readonly string[]).includes(args.status)) {
      throw new ConvexError("Unknown system status.");
    }
    if (!(CRITICALITIES as readonly string[]).includes(args.criticality)) {
      throw new ConvexError("Unknown criticality level.");
    }
    if (args.ownerId) {
      const owner = await ctx.db.get(args.ownerId);
      if (!owner) throw new ConvexError("System owner not found.");
    }
    await ctx.db.patch(system._id, {
      departmentId: department._id,
      name,
      code,
      description: clean(args.description, 500, "Description") || undefined,
      category: clean(args.category, 60, "Category") || undefined,
      status: args.status,
      criticality: args.criticality,
      linkedModule: clean(args.linkedModule, 160, "Linked module") || undefined,
      url: clean(args.url, 300, "URL") || undefined,
      ownerId: args.ownerId,
      updatedAt: Date.now(),
    });
    if (
      args.ownerId &&
      args.ownerId !== system.ownerId &&
      args.ownerId !== viewer.userId
    ) {
      await notify(ctx, {
        userId: args.ownerId as string,
        type: "system_ownership",
        title: `You now own ${name}`,
        body: `${name} in ${department.name} has been assigned to you.`,
        link: "/notifications",
        priority: args.criticality === "critical" ? "high" : "normal",
      });
    }
    if (
      system.ownerId &&
      system.ownerId !== args.ownerId &&
      system.ownerId !== viewer.userId
    ) {
      await notify(ctx, {
        userId: system.ownerId as string,
        type: "system_ownership",
        title: `Ownership of ${system.name} changed`,
        body: `${system.name} in ${department.name} is no longer assigned to you.`,
        link: "/notifications",
        priority: "normal",
      });
    }
    await logAudit(ctx, {
      action: "department_system_updated",
      entity: "departmentSystems",
      entityId: system._id,
      summary: `${name} in ${department.name} updated by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return system._id;
  },
});

export const archiveSystem = mutation({
  args: { systemId: v.id("departmentSystems") },
  handler: async (ctx, args) => {
    const system = await ctx.db.get(args.systemId);
    if (!system) throw new ConvexError("System not found.");
    const viewer = await requireDepartmentManager(ctx, system.departmentId);
    await ctx.db.patch(system._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    if (system.ownerId && system.ownerId !== viewer.userId) {
      await notify(ctx, {
        userId: system.ownerId as string,
        type: "system_ownership",
        title: `${system.name} archived`,
        body: "A system you own has been archived. Review the department record if ownership needs reassigning.",
        link: "/notifications",
        priority: "normal",
      });
    }
    await logAudit(ctx, {
      action: "department_system_archived",
      entity: "departmentSystems",
      entityId: system._id,
      summary: `${system.name} archived by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const assignDepartmentUser = mutation({
  args: {
    departmentId: v.id("departments"),
    userId: v.id("users"),
    role: v.string(),
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    if (!(DEPARTMENT_ROLES as readonly string[]).includes(args.role)) {
      throw new ConvexError("Unknown department role.");
    }
    const department = await departmentDoc(ctx, args.departmentId);
    const user = await ctx.db.get(args.userId);
    if (!user) throw new ConvexError("User not found.");
    if (user.isAnonymous) {
      throw new ConvexError(
        "Anonymous evaluation users cannot be appointed to departmental leadership.",
      );
    }
    if (args.role === "head") {
      const peers = await ctx.db.query("users").collect();
      for (const peer of peers) {
        if (
          peer._id !== user._id &&
          (peer as { departmentId?: string }).departmentId === department._id &&
          (peer as { departmentRole?: string }).departmentRole === "head"
        ) {
          await ctx.db.patch(peer._id, { departmentRole: "member" } as never);
          await notify(ctx, {
            userId: peer._id as string,
            type: "department_assignment",
            title: `Head of ${department.name} changed`,
            body: `${user.name ?? user.email ?? "A new head"} has been appointed. You remain a member of ${department.name}.`,
            link: "/notifications",
            priority: "normal",
          });
        }
      }
    }
    const title = clean(args.title, 120, "Department title") || undefined;
    await ctx.db.patch(user._id, {
      departmentId: department._id,
      departmentRole: args.role as never,
      departmentTitle: title,
      department: department.name,
    } as never);
    const roleLabel = args.role.charAt(0).toUpperCase() + args.role.slice(1);
    await notify(ctx, {
      userId: user._id,
      type: "department_assignment",
      title: `You are now ${roleLabel} of ${department.name}`,
      body: title
        ? `Your operating title is ${title}.`
        : "Your departmental access and leadership allocation have been updated.",
      link: "/notifications",
      priority: args.role === "head" ? "high" : "normal",
    });
    const leaders = await ctx.db
      .query("users")
      .collect()
      .then((users) =>
        users.filter(
          (candidate) =>
            candidate._id !== user._id &&
            candidate._id !== viewer.userId &&
            (candidate as { departmentId?: string }).departmentId ===
              department._id &&
            ["head", "lead"].includes(
              (candidate as { departmentRole?: string }).departmentRole ?? "",
            ),
        ),
      );
    for (const leader of leaders) {
      await notify(ctx, {
        userId: leader._id as string,
        type: "department_team",
        title: `Team change in ${department.name}`,
        body: `${user.name ?? user.email ?? "A team member"} is now ${roleLabel.toLowerCase()} of ${department.name}.`,
        link: "/notifications",
        priority: "normal",
      });
    }
    await logAudit(ctx, {
      action: "department_assignment",
      entity: "users",
      entityId: user._id,
      summary: `${user.name ?? user.email ?? "User"} assigned as ${args.role} of ${department.name} by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const removeDepartmentUser = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    const user = await ctx.db.get(args.userId);
    if (!user) throw new ConvexError("User not found.");
    const departmentId = (user as { departmentId?: string }).departmentId;
    const normalizedDepartmentId = departmentId
      ? ctx.db.normalizeId("departments", departmentId)
      : null;
    const department = normalizedDepartmentId
      ? await ctx.db.get(normalizedDepartmentId)
      : null;
    await ctx.db.patch(user._id, {
      departmentId: undefined,
      departmentRole: undefined,
      departmentTitle: undefined,
      department: undefined,
    } as never);
    await notify(ctx, {
      userId: user._id,
      type: "department_removal",
      title: "Department allocation removed",
      body: department
        ? `You are no longer assigned to ${department.name}.`
        : "Your department allocation was removed.",
      link: "/notifications",
      priority: "normal",
    });
    if (department) {
      const leaders = await ctx.db
        .query("users")
        .collect()
        .then((users) =>
          users.filter(
            (candidate) =>
              candidate._id !== user._id &&
              candidate._id !== viewer.userId &&
              (candidate as { departmentId?: string }).departmentId ===
                department._id &&
              ["head", "lead"].includes(
                (candidate as { departmentRole?: string }).departmentRole ?? "",
              ),
          ),
        );
      for (const leader of leaders) {
        await notify(ctx, {
          userId: leader._id as string,
          type: "department_team",
          title: `Team change in ${department.name}`,
          body: `${user.name ?? user.email ?? "A team member"} was removed from ${department.name}.`,
          link: "/notifications",
          priority: "normal",
        });
      }
    }
    await logAudit(ctx, {
      action: "department_removal",
      entity: "users",
      entityId: user._id,
      summary: `${user.name ?? user.email ?? "User"} removed from ${department?.name ?? "department"} by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});
