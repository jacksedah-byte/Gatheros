import { ConvexError } from "convex/values";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { capabilities, requireViewer } from "./lib/access";
import { logAudit } from "./lib/audit";
import type { GatherRole } from "./schema";

const COVER_MAX_BYTES = 8 * 1024 * 1024;
const LANDING_PATHS = [
  "/dashboard",
  "/calendar",
  "/projects",
  "/events",
  "/finance",
  "/people",
  "/directory",
  "/notifications",
];
const THEMES = ["light", "dark", "system"];
const LANGUAGES = ["en", "sw"];
const DATE_FORMATS = ["dmy", "mdy", "ymd"];

function cleanText(value: string | undefined, max: number) {
  const text = value?.trim();
  if (!text) return undefined;
  if (text.length > max) {
    throw new ConvexError("One of your details is too long. Shorten it.");
  }
  return text;
}

function cleanList(value: string[] | undefined) {
  if (!value) return undefined;
  const rows = value
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 20);
  if (rows.some((row) => row.length > 40)) {
    throw new ConvexError("Each entry must be 40 characters or fewer.");
  }
  return rows.length ? rows : undefined;
}

function cleanTime(value: string | undefined) {
  const text = value?.trim();
  if (!text) return undefined;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(text)) {
    throw new ConvexError("Use a 24-hour time such as 18:00.");
  }
  return text;
}

async function readProfile(ctx: QueryCtx, userId: Id<"users">) {
  const user = await ctx.db.get(userId);
  if (!user) throw new ConvexError("Your account could not be found.");
  const [coverUrl, department, manager, buddy] = await Promise.all([
    user.coverStorageId ? ctx.storage.getUrl(user.coverStorageId) : null,
    user.departmentId ? ctx.db.get(user.departmentId) : null,
    user.managerId ? ctx.db.get(user.managerId) : null,
    user.buddyId ? ctx.db.get(user.buddyId) : null,
  ]);
  const photoUrl = user.imageStorageId
    ? await ctx.storage.getUrl(user.imageStorageId)
    : null;
  return {
    name: user.name ?? "",
    preferredName: user.preferredName ?? "",
    pronouns: user.pronouns ?? "",
    bio: user.bio ?? "",
    title: user.title ?? "",
    phone: user.phone ?? "",
    email: user.email ?? "",
    location: user.location ?? "",
    timezone: user.timezone ?? "",
    workHours: user.workHours ?? "",
    skills: user.skills ?? [],
    languages: user.languages ?? [],
    links: user.links ?? "",
    signature: user.signature ?? "",
    photoUrl: photoUrl ?? user.image ?? null,
    coverUrl,
    department: department?.name ?? user.department ?? "",
    departmentRole: user.departmentRole ?? "",
    managerName: manager?.name ?? "",
    buddyName: buddy?.name ?? "",
    startDate: user.startDate ?? null,
    leaveDate: user.leaveDate ?? null,
    preferences: {
      landingPath: user.landingPath ?? "/dashboard",
      theme: user.theme ?? "system",
      language: user.language ?? "en",
      dateFormat: user.dateFormat ?? "dmy",
      quietFrom: user.quietFrom ?? "",
      quietTo: user.quietTo ?? "",
      signInAlerts: user.signInAlerts ?? true,
    },
  };
}

/** The signed-in person's full profile and personal settings. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    return await readProfile(ctx, viewer.userId);
  },
});

/** Save the identity details a person controls themselves. */
export const updateDetails = mutation({
  args: {
    name: v.string(),
    preferredName: v.optional(v.string()),
    pronouns: v.optional(v.string()),
    bio: v.optional(v.string()),
    title: v.optional(v.string()),
    phone: v.optional(v.string()),
    location: v.optional(v.string()),
    timezone: v.optional(v.string()),
    workHours: v.optional(v.string()),
    skills: v.optional(v.array(v.string())),
    languages: v.optional(v.array(v.string())),
    links: v.optional(v.string()),
    signature: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const name = args.name.trim();
    if (!name) throw new ConvexError("Your name cannot be empty.");
    if (name.length > 100) throw new ConvexError("Your name is too long.");
    await ctx.db.patch(viewer.userId, {
      name,
      preferredName: cleanText(args.preferredName, 60),
      pronouns: cleanText(args.pronouns, 40),
      bio: cleanText(args.bio, 600),
      title: cleanText(args.title, 120),
      phone: cleanText(args.phone, 40),
      location: cleanText(args.location, 120),
      timezone: cleanText(args.timezone, 60),
      workHours: cleanText(args.workHours, 60),
      skills: cleanList(args.skills),
      languages: cleanList(args.languages),
      links: cleanText(args.links, 400),
      signature: cleanText(args.signature, 300),
    });
    await logAudit(ctx, {
      action: "profile_update",
      entity: "users",
      entityId: viewer.userId,
      summary: `${name} updated their profile details.`,
      userId: viewer.userId,
      name,
    });
    return true;
  },
});

/** Save personal settings: landing page, theme, language, alerts and quiet hours. */
export const updatePreferences = mutation({
  args: {
    landingPath: v.string(),
    theme: v.string(),
    language: v.string(),
    dateFormat: v.string(),
    quietFrom: v.optional(v.string()),
    quietTo: v.optional(v.string()),
    signInAlerts: v.boolean(),
  },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    if (!LANDING_PATHS.includes(args.landingPath)) {
      throw new ConvexError("Choose a valid start page.");
    }
    if (!THEMES.includes(args.theme)) {
      throw new ConvexError("Choose light, dark or system theme.");
    }
    if (!LANGUAGES.includes(args.language)) {
      throw new ConvexError("Choose a supported language.");
    }
    if (!DATE_FORMATS.includes(args.dateFormat)) {
      throw new ConvexError("Choose a supported date format.");
    }
    const quietFrom = cleanTime(args.quietFrom);
    const quietTo = cleanTime(args.quietTo);
    if (Boolean(quietFrom) !== Boolean(quietTo)) {
      throw new ConvexError("Set both quiet-hour times, or leave both empty.");
    }
    await ctx.db.patch(viewer.userId, {
      landingPath: args.landingPath,
      theme: args.theme,
      language: args.language,
      dateFormat: args.dateFormat,
      quietFrom,
      quietTo,
      signInAlerts: args.signInAlerts,
    });
    await logAudit(ctx, {
      action: "profile_preferences",
      entity: "users",
      entityId: viewer.userId,
      summary: `${viewer.name} updated their personal settings.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

/** Upload URL for the profile cover banner. */
export const createCoverUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireViewer(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

export const setCover = mutation({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const user = await ctx.db.get(viewer.userId);
    if (!user) throw new ConvexError("Your account could not be found.");
    const metadata = await ctx.db.system.get("_storage", args.storageId);
    if (!metadata) {
      throw new ConvexError("The uploaded image could not be found. Try again.");
    }
    if (!metadata.contentType?.startsWith("image/")) {
      await ctx.storage.delete(args.storageId);
      throw new ConvexError("The cover must be an image file.");
    }
    if (metadata.size > COVER_MAX_BYTES) {
      await ctx.storage.delete(args.storageId);
      throw new ConvexError("The cover must be 8 MB or smaller.");
    }
    const previous = user.coverStorageId;
    await ctx.db.patch(viewer.userId, { coverStorageId: args.storageId });
    if (previous && previous !== args.storageId) {
      try {
        await ctx.storage.delete(previous);
      } catch {
        // The older file may already be gone.
      }
    }
    return { coverUrl: await ctx.storage.getUrl(args.storageId) };
  },
});

export const removeCover = mutation({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const user = await ctx.db.get(viewer.userId);
    if (!user) return true;
    const previous = user.coverStorageId;
    await ctx.db.patch(viewer.userId, { coverStorageId: undefined });
    if (previous) {
      try {
        await ctx.storage.delete(previous);
      } catch {
        // Already removed.
      }
    }
    return true;
  },
});

/** The team directory: photos and profile cards for everyone with a role. */
export const directory = query({
  args: {},
  handler: async (ctx) => {
    await requireViewer(ctx);
    const [users, departments] = await Promise.all([
      ctx.db.query("users").collect(),
      ctx.db.query("departments").collect(),
    ]);
    const active = users.filter(
      (user) =>
        !user.isAnonymous && user.gatherRole && user.gatherRole !== "pending",
    );
    return await Promise.all(
      active.map(async (user) => {
        const photoUrl = user.imageStorageId
          ? await ctx.storage.getUrl(user.imageStorageId)
          : null;
        const coverUrl = user.coverStorageId
          ? await ctx.storage.getUrl(user.coverStorageId)
          : null;
        const department = user.departmentId
          ? departments.find((row) => row._id === user.departmentId)
          : undefined;
        const role = (user.gatherRole ?? "pending") as GatherRole;
        return {
          _id: user._id,
          name: user.name ?? user.email ?? "Team member",
          preferredName: user.preferredName ?? null,
          pronouns: user.pronouns ?? null,
          bio: user.bio ?? null,
          email: user.email ?? null,
          phone: user.phone ?? null,
          title: user.title ?? null,
          photoUrl: photoUrl ?? user.image ?? null,
          coverUrl,
          role,
          roleLabel: capabilities(role).label,
          departmentName: department?.name ?? user.department ?? null,
          departmentRole: user.departmentRole ?? null,
          location: user.location ?? null,
          timezone: user.timezone ?? null,
          workHours: user.workHours ?? null,
          skills: user.skills ?? [],
          languages: user.languages ?? [],
          links: user.links ?? null,
          managerName: user.managerId
            ? (users.find((row) => row._id === user.managerId)?.name ?? null)
            : null,
          startDate: user.startDate ?? null,
          disabled: Boolean(user.disabled),
        };
      }),
    );
  },
});
