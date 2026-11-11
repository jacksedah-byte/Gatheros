import { getAuthSessionId, getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { AccessScope, GatherRole } from "../schema";

// Stands in for the session id when the identity token does not carry one.
export const ACCOUNT_WIDE = "account";

export const MODULES = [
  "overview",
  "bd",
  "crm",
  "projects",
  "events",
  "properties",
  "finance",
  "procurement",
  "suppliers",
  "talent",
  "sponsors",
  "partners",
  "guests",
  "marketing",
  "people",
  "assets",
  "contracts",
  "risk",
  "mne",
  "knowledge",
  "cms",
  "reports",
  "calendar",
  "assistant",
  "notifications",
  "portals",
  "admin",
] as const;

export type ModuleName = (typeof MODULES)[number];
export type AccessMode = "read" | "write";

const ALL: ModuleName[] = [...MODULES];

type Access = {
  read: ModuleName[] | "all";
  write: ModuleName[] | "all";
  admin: boolean;
  label: string;
};

export const ROLE_ACCESS: Record<GatherRole, Access> = {
  super_admin: {
    read: "all",
    write: "all",
    admin: true,
    label: "Super Administrator",
  },
  executive: {
    read: "all",
    write: ALL.filter((m) => m !== "admin"),
    admin: false,
    label: "Founder / Executive",
  },
  ops_manager: {
    read: "all",
    write: [
      "overview",
      "bd",
      "crm",
      "projects",
      "events",
      "properties",
      "procurement",
      "suppliers",
      "talent",
      "sponsors",
      "partners",
      "guests",
      "marketing",
      "people",
      "assets",
      "contracts",
      "risk",
      "mne",
      "knowledge",
      "cms",
      "reports",
      "calendar",
      "assistant",
      "portals",
    ],
    admin: false,
    label: "Operations Manager",
  },
  finance_manager: {
    read: [
      "overview",
      "bd",
      "crm",
      "projects",
      "events",
      "properties",
      "finance",
      "procurement",
      "suppliers",
      "contracts",
      "risk",
      "reports",
      "calendar",
      "knowledge",
      "assistant",
    ],
    write: [
      "finance",
      "procurement",
      "suppliers",
      "contracts",
      "reports",
      "calendar",
    ],
    admin: false,
    label: "Finance Manager",
  },
  bd_manager: {
    read: [
      "overview",
      "bd",
      "crm",
      "projects",
      "events",
      "sponsors",
      "partners",
      "contracts",
      "reports",
      "calendar",
      "knowledge",
      "assistant",
      "marketing",
      "finance",
      "portals",
    ],
    write: [
      "bd",
      "crm",
      "sponsors",
      "partners",
      "calendar",
      "knowledge",
      "portals",
    ],
    admin: false,
    label: "Business Development Manager",
  },
  project_manager: {
    read: [
      "overview",
      "projects",
      "events",
      "talent",
      "suppliers",
      "properties",
      "contracts",
      "risk",
      "knowledge",
      "guests",
      "reports",
      "people",
      "calendar",
      "assistant",
      "procurement",
      "portals",
    ],
    write: [
      "projects",
      "events",
      "talent",
      "risk",
      "knowledge",
      "guests",
      "calendar",
      "procurement",
      "portals",
    ],
    admin: false,
    label: "Project Manager",
  },
  event_producer: {
    read: [
      "overview",
      "events",
      "properties",
      "projects",
      "talent",
      "suppliers",
      "guests",
      "assets",
      "risk",
      "knowledge",
      "marketing",
      "calendar",
      "reports",
      "assistant",
      "portals",
    ],
    write: [
      "events",
      "properties",
      "talent",
      "guests",
      "assets",
      "risk",
      "knowledge",
      "marketing",
      "calendar",
    ],
    admin: false,
    label: "Event Producer",
  },
  marketing_manager: {
    read: [
      "overview",
      "marketing",
      "cms",
      "bd",
      "crm",
      "events",
      "reports",
      "calendar",
      "knowledge",
      "assistant",
      "sponsors",
    ],
    write: ["marketing", "cms", "calendar", "reports"],
    admin: false,
    label: "Marketing Manager",
  },
  creative: {
    read: [
      "overview",
      "projects",
      "events",
      "marketing",
      "knowledge",
      "calendar",
      "assistant",
      "cms",
    ],
    write: ["projects", "marketing", "knowledge", "calendar"],
    admin: false,
    label: "Creative Team",
  },
  hr_admin: {
    read: [
      "overview",
      "people",
      "knowledge",
      "admin",
      "reports",
      "calendar",
      "contracts",
      "assistant",
    ],
    write: ["people", "knowledge", "calendar"],
    admin: false,
    label: "HR / Administration",
  },
  procurement_officer: {
    read: [
      "overview",
      "procurement",
      "suppliers",
      "finance",
      "projects",
      "events",
      "assets",
      "contracts",
      "reports",
      "calendar",
      "knowledge",
      "assistant",
      "portals",
    ],
    write: ["procurement", "suppliers", "assets", "calendar", "portals"],
    admin: false,
    label: "Procurement Officer",
  },
  freelancer: {
    read: [
      "projects",
      "events",
      "calendar",
      "knowledge",
      "assistant",
      "overview",
    ],
    write: ["projects", "events"],
    admin: false,
    label: "External Freelancer",
  },
  collaborator: {
    read: [
      "overview",
      "projects",
      "events",
      "calendar",
      "knowledge",
      "guests",
      "assistant",
    ],
    write: ["projects", "events"],
    admin: false,
    label: "External Collaborator",
  },
  reviewer: {
    read: ALL.filter((m) => m !== "admin" && m !== "portals"),
    write: [],
    admin: false,
    label: "Read-only Reviewer",
  },
  // Holding state for accounts that have signed in but have not been given a
  // role yet. It opens nothing, including notifications.
  pending: { read: [], write: [], admin: false, label: "Awaiting access" },
};

export function can(
  role: GatherRole,
  moduleName: ModuleName,
  mode: AccessMode,
) {
  if (role === "pending") return false;
  // Personal notifications belong to every member with a role, whatever
  // their module permissions.
  if (moduleName === "notifications") return true;
  const access = ROLE_ACCESS[role] ?? ROLE_ACCESS.pending;
  const list = mode === "read" ? access.read : access.write;
  return list === "all" || list.includes(moduleName);
}

// Modules with a live request path in the product. Event-stage changes are
// audited operations, not approval-queue records, so events are excluded.
const APPROVAL_MODULES: ModuleName[] = [
  "finance",
  "procurement",
  "bd",
  "contracts",
];

export function capabilities(role: GatherRole) {
  const access = ROLE_ACCESS[role] ?? ROLE_ACCESS.pending;
  return {
    role,
    label: access.label,
    admin: access.admin,
    canApprove: APPROVAL_MODULES.some((moduleName) =>
      can(role, moduleName, "write"),
    ),
    modules: Object.fromEntries(
      MODULES.map((m) => [
        m,
        { read: can(role, m, "read"), write: can(role, m, "write") },
      ]),
    ) as Record<ModuleName, { read: boolean; write: boolean }>,
  };
}

export type Viewer = {
  userId: Id<"users">;
  user: {
    _id: string;
    name?: string;
    email?: string;
    phone?: string;
  };
  role: GatherRole;
  name: string;
  accessScope: AccessScope;
  departmentId?: string;
};

export const DEFAULT_ACCESS_SCOPE: Record<GatherRole, AccessScope> = {
  super_admin: "all",
  executive: "all",
  ops_manager: "all",
  finance_manager: "all",
  bd_manager: "all",
  project_manager: "assigned",
  event_producer: "assigned",
  marketing_manager: "all",
  creative: "assigned",
  hr_admin: "all",
  procurement_officer: "all",
  freelancer: "assigned",
  collaborator: "assigned",
  reviewer: "all",
  pending: "own",
};

export function effectiveAccessScope(user: {
  gatherRole?: string;
  accessScope?: string;
}): AccessScope {
  const role = (user.gatherRole as GatherRole | undefined) ?? "pending";
  if (
    ["all", "department", "assigned", "own"].includes(String(user.accessScope))
  ) {
    return user.accessScope as AccessScope;
  }
  return DEFAULT_ACCESS_SCOPE[role] ?? "assigned";
}

export async function getViewer(
  ctx: QueryCtx | MutationCtx,
): Promise<Viewer | null> {
  const userId = await getAuthUserId(ctx);
  if (!userId) return null;
  const user = await ctx.db.get(userId);
  if (!user) return null;
  // An account without a role gets nothing until an administrator assigns one.
  // Signing in proves control of an email address, not membership of the team.
  const stored = user.gatherRole as GatherRole | undefined;
  const role: GatherRole =
    stored && stored in ROLE_ACCESS
      ? stored
      : user.role === "admin"
        ? "super_admin"
        : "pending";
  const name = user.name?.trim() || user.email?.split("@")[0] || "Team member";
  return {
    userId,
    user: user as Viewer["user"],
    role,
    name,
    accessScope: effectiveAccessScope(user),
    departmentId: (user as { departmentId?: string }).departmentId,
  };
}

/**
 * Signed in and not disabled, but possibly still waiting for a role. Only the
 * handful of calls the waiting screen needs should use this; everything else
 * goes through requireViewer.
 */
export async function requireAccount(
  ctx: QueryCtx | MutationCtx,
): Promise<Viewer> {
  const viewer = await getViewer(ctx);
  if (!viewer) {
    throw new ConvexError("Sign in to continue.");
  }
  const account = await ctx.db.get(viewer.userId);
  if (account?.disabled) {
    throw new ConvexError(
      "This account has been disabled. Contact a workspace administrator.",
    );
  }
  return viewer;
}

export async function requireViewer(
  ctx: QueryCtx | MutationCtx,
): Promise<Viewer> {
  const viewer = await requireAccount(ctx);
  if (viewer.role === "pending") {
    throw new ConvexError(
      "Your account is waiting for an administrator to grant access.",
    );
  }
  return viewer;
}

export async function requireAccess(
  ctx: QueryCtx | MutationCtx,
  moduleName: ModuleName,
  mode: AccessMode = "read",
): Promise<Viewer> {
  const viewer = await requireViewer(ctx);
  if (!can(viewer.role, moduleName, mode)) {
    throw new ConvexError(
      `Your role (${ROLE_ACCESS[viewer.role]?.label ?? viewer.role}) does not permit ${
        mode === "read" ? "viewing" : "changing"
      } this module.`,
    );
  }
  return viewer;
}

export async function requireAdmin(
  ctx: QueryCtx | MutationCtx,
): Promise<Viewer> {
  const viewer = await requireViewer(ctx);
  if (!ROLE_ACCESS[viewer.role]?.admin) {
    throw new ConvexError("Administrator access is required for this action.");
  }
  return viewer;
}

/**
 * Step-up protection for high-risk operations. The policy is opt-in until an
 * administrator has enrolled an authenticator, so enabling it cannot lock a
 * workspace out of its own controls. Once enabled, privileged users must verify
 * a TOTP code within the active session window.
 */
export async function requireMfa(ctx: QueryCtx | MutationCtx, viewer: Viewer) {
  const policy = await ctx.db
    .query("settings")
    .withIndex("by_key", (q) => q.eq("key", "security_policy"))
    .first();
  const value = (policy?.value ?? {}) as { requireMfaForPrivileged?: boolean };
  if (!value.requireMfaForPrivileged) return;
  if (
    !["super_admin", "executive", "finance_manager", "hr_admin"].includes(
      viewer.role,
    )
  )
    return;
  const sessions = await ctx.db
    .query("mfaSessions")
    .withIndex("by_user", (q) => q.eq("userId", viewer.userId))
    .collect();
  // Verification belongs to the sign-in session it was done in. Passing the
  // check on a laptop does not unlock a phone that is signed in separately.
  const current = (await getAuthSessionId(ctx)) ?? ACCOUNT_WIDE;
  const active = sessions.some(
    (session) => session.token === current && session.expiresAt > Date.now(),
  );
  if (!active) {
    throw new ConvexError(
      "Two-factor verification is required for this action. Verify your authenticator code under Notifications → Account security.",
    );
  }
}
