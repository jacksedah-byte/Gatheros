import { v } from "convex/values";
import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import { requireAccount, requireViewer } from "./lib/access";
import { logAudit, notify } from "./lib/audit";
import {
  DEFAULT_INTERNAL_PAGES,
  DEFAULT_LANDING_PAGE,
  DEFAULT_ORG,
  DEFAULT_THEME,
  DEFAULT_WATERMARK,
  type StudioPage,
} from "../lib/studio-content";

const ASSET_SLOTS = [
  "primary_logo",
  "circular_logo",
  "reversed_logo",
  "favicon_32",
  "apple_touch_180",
  "icon_192",
  "icon_512",
  "icon_maskable_512",
  "email_header",
  "social_share",
] as const;

const ASSET_LABELS: Record<string, string> = {
  primary_logo: "Primary logo",
  circular_logo: "Circular logo (mark)",
  reversed_logo: "Reversed (white) logo",
  favicon_32: "Favicon 32",
  apple_touch_180: "Apple touch 180",
  icon_192: "App icon 192",
  icon_512: "App icon 512",
  icon_maskable_512: "Maskable app icon 512",
  email_header: "Email header logo",
  social_share: "Social share (OG) image",
};

const ALLOWED_SETTINGS = new Set([
  "studio_theme",
  "studio_watermark",
  "studio_org",
  "studio_nav",
  "studio_help",
  "studio_announcement",
  "studio_welcome",
  "studio_email_templates",
  "studio_options",
  "studio_footer",
  "studio_role_content",
]);

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

async function requireStudio(ctx: QueryCtx | MutationCtx) {
  const viewer = await requireAccount(ctx);
  if (viewer.role !== "super_admin") {
    throw new ConvexError("Studio is available only to the Super Administrator.");
  }
  return viewer;
}

async function readSetting<T>(ctx: QueryCtx, key: string, fallback: T): Promise<T> {
  const row = await ctx.db
    .query("settings")
    .withIndex("by_key", (q) => q.eq("key", key))
    .first();
  return (row?.value as T | undefined) ?? fallback;
}

async function writeSetting(
  ctx: MutationCtx,
  key: string,
  value: unknown,
): Promise<{ before: unknown; after: unknown }> {
  const existing = await ctx.db
    .query("settings")
    .withIndex("by_key", (q) => q.eq("key", key))
    .first();
  const before = existing?.value ?? null;
  if (existing) {
    await ctx.db.patch(existing._id, { value, updatedAt: Date.now() });
  } else {
    await ctx.db.insert("settings", { key, value, updatedAt: Date.now() });
  }
  return { before, after: value };
}

function concise(value: unknown) {
  try {
    const text = JSON.stringify(value);
    return text.length > 12_000 ? `${text.slice(0, 12_000)}…` : text;
  } catch {
    return String(value);
  }
}

async function recordStudioChange(
  ctx: MutationCtx,
  viewer: Awaited<ReturnType<typeof requireAccount>>,
  args: {
    action: string;
    entity: string;
    entityId?: string;
    summary: string;
    before?: unknown;
    after?: unknown;
  },
) {
  await ctx.db.insert("studioChanges", {
    action: args.action,
    entity: args.entity,
    entityId: args.entityId,
    summary: args.summary,
    before: args.before === undefined ? undefined : concise(args.before),
    after: args.after === undefined ? undefined : concise(args.after),
    actorId: viewer.userId,
    actorName: viewer.name,
    createdAt: Date.now(),
  });
  await logAudit(ctx, {
    action: args.action,
    entity: args.entity,
    entityId: args.entityId,
    summary: args.summary,
    userId: viewer.userId,
    name: viewer.name,
  });
}

async function assetRows(ctx: QueryCtx) {
  return await ctx.db.query("studioAssets").collect();
}

async function mediaRows(ctx: QueryCtx) {
  return await ctx.db.query("studioMedia").order("desc").collect();
}

const ROLE_ONBOARDING: Record<string, Array<{ key: string; label: string; href: string }>> = {
  super_admin: [
    { key: "access_review", label: "Review pending access requests and roles", href: "/admin?tab=users" },
    { key: "workspace_controls", label: "Check workspace controls and delivery readiness", href: "/controls" },
  ],
  leadership: [
    { key: "delivery_health", label: "Review delivery health and open decisions", href: "/reports" },
    { key: "approvals", label: "Check approvals waiting on leadership", href: "/admin?tab=approvals" },
  ],
  finance: [
    { key: "finance_review", label: "Review budgets, invoices and payments", href: "/finance" },
    { key: "procurement", label: "Check purchase requests waiting on finance", href: "/procurement" },
  ],
  operations: [
    { key: "delivery_plan", label: "Open your current project and event plans", href: "/projects" },
    { key: "supplier_checks", label: "Review supplier and venue requirements", href: "/suppliers" },
  ],
  production: [
    { key: "event_plan", label: "Open the next event plan and run sheet", href: "/events" },
    { key: "crew", label: "Check crew shifts and event-day contacts", href: "/volunteers" },
  ],
  marketing: [
    { key: "campaigns", label: "Open current campaigns and content approvals", href: "/marketing" },
    { key: "website_content", label: "Check website content owned by your department", href: "/cms" },
  ],
  crew: [
    { key: "shifts", label: "Check your shifts, check-in time and location", href: "/volunteers" },
    { key: "event_brief", label: "Read the event brief and run sheet", href: "/events" },
  ],
};

function onboardingForRole(role: string) {
  const common = [
    { key: "profile", label: "Complete your profile", href: "/dashboard" },
    { key: "calendar", label: "Check your calendar for the week", href: "/calendar" },
    { key: "knowledge", label: "Read your starter documents", href: "/knowledge" },
    { key: "department", label: "Find your department page", href: "/cms" },
    { key: "tour", label: "Take the welcome tour", href: "/dashboard" },
  ];
  return [...common, ...(ROLE_ONBOARDING[role] ?? [])];
}

const OFFBOARDING_COMMON = [
  { key: "handover", label: "Hand over open tasks, projects and events", href: "/projects" },
  { key: "equipment", label: "Return equipment, keys and access cards", href: "/assets" },
  { key: "documents", label: "File final documents and signed agreements", href: "/knowledge" },
  { key: "timesheet", label: "Submit the final timesheet", href: "/people" },
  { key: "access", label: "Remove workspace access and connected accounts", href: "/admin?tab=users" },
];

function offboardingForRole(role: string) {
  const extra =
    role === "production" || role === "operations" || role === "crew"
      ? [{ key: "event_kit", label: "Return event kit and close event-day access", href: "/volunteers" }]
      : role === "finance"
        ? [{ key: "finance_handover", label: "Hand over approvals, cards and finance files", href: "/finance" }]
        : [];
  return [...OFFBOARDING_COMMON, ...extra];
}

async function latestAssets(ctx: QueryCtx) {
  const rows = await assetRows(ctx);
  const latest = new Map<string, (typeof rows)[number]>();
  for (const row of rows.sort((a, b) => a.createdAt - b.createdAt)) {
    latest.set(row.slot, row);
  }
  const urls: Record<string, string> = {};
  const assets: Array<{ slot: string; label: string; url: string | null; createdAt: number; assetId: string }> = [];
  for (const [slot, row] of latest) {
    const url = await ctx.storage.getUrl(row.storageId);
    if (url) urls[slot] = url;
    assets.push({
      slot,
      label: row.label,
      url,
      createdAt: row.createdAt,
      assetId: row._id,
    });
  }
  return { urls, assets };
}

function normalizePage(page: StudioPage & { _id?: string; _creationTime?: number }) {
  return {
    title: page.title,
    slug: page.slug,
    kind: page.kind,
    status: page.status,
    seoTitle: page.seoTitle,
    seoDescription: page.seoDescription,
    showInNav: page.showInNav,
    showInFooter: page.showInFooter,
    visibility: page.visibility,
    roles: page.roles,
    sections: page.sections,
    version: page.version,
    updatedAt: page.updatedAt,
  };
}

/**
 * Public and idempotent: makes the database the source of truth even before an
 * administrator has opened Studio. It never overwrites an existing page.
 */
export const ensureSeed = mutation({
  args: {},
  handler: async (ctx) => {
    const marker = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "studio_seeded"))
      .first();
    if (marker) return { seeded: false };

    const existing = await ctx.db
      .query("studioPages")
      .withIndex("by_slug", (q) => q.eq("slug", "home"))
      .first();
    const now = Date.now();
    if (!existing) {
      const page = { ...DEFAULT_LANDING_PAGE, updatedAt: now };
      const pageId = await ctx.db.insert("studioPages", {
        ...page,
        createdAt: now,
        publishedVersion: 1,
        publishedAt: now,
      });
      await ctx.db.insert("studioPageVersions", {
        pageId,
        version: 1,
        snapshot: page,
        createdAt: now,
      });
    }
    for (const page of DEFAULT_INTERNAL_PAGES) {
      const found = await ctx.db
        .query("studioPages")
        .withIndex("by_slug", (q) => q.eq("slug", page.slug))
        .first();
      if (found) continue;
      const snapshot = { ...page, updatedAt: now };
      const pageId = await ctx.db.insert("studioPages", {
        ...snapshot,
        createdAt: now,
        publishedVersion: 1,
        publishedAt: now,
      });
      await ctx.db.insert("studioPageVersions", {
        pageId,
        version: 1,
        snapshot,
        createdAt: now,
      });
    }

    const settings: Array<[string, unknown]> = [
      ["studio_theme", DEFAULT_THEME],
      ["studio_watermark", DEFAULT_WATERMARK],
      ["studio_org", DEFAULT_ORG],
      ["studio_help", DEFAULT_HELP],
      ["studio_nav", { labels: {}, hidden: [], order: [], roleHidden: {} }],
      ["studio_announcement", { active: false, message: "", link: "", roles: [], departments: [], startsAt: null, endsAt: null }],
      ["studio_welcome", DEFAULT_WELCOME],
      ["studio_footer", DEFAULT_FOOTER],
      ["studio_options", DEFAULT_OPTIONS],
    ];
    for (const [key, value] of settings) {
      const row = await ctx.db
        .query("settings")
        .withIndex("by_key", (q) => q.eq("key", key))
        .first();
      if (!row) await ctx.db.insert("settings", { key, value, updatedAt: now });
    }
    await ctx.db.insert("settings", {
      key: "studio_seeded",
      value: true,
      updatedAt: now,
    });
    return { seeded: true };
  },
});

export const publicPage = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const page = await ctx.db
      .query("studioPages")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .first();
    if (!page) {
      if (args.slug === "home") return { ...DEFAULT_LANDING_PAGE, updatedAt: Date.now() };
      return null;
    }
    if (page.status !== "published" || page.kind === "internal" || page.visibility !== "public") {
      return null;
    }
    return page;
  },
});

export const internalPage = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const page = await ctx.db
      .query("studioPages")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .first();
    if (!page || page.kind !== "internal" || page.status !== "published") return null;
    if (page.roles.length && !page.roles.includes(viewer.role)) return null;
    return page;
  },
});

export const internalPages = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const rows = await ctx.db
      .query("studioPages")
      .withIndex("by_status", (q) => q.eq("status", "published"))
      .collect();
    return rows
      .filter(
        (page) =>
          page.kind === "internal" &&
          (!page.roles.length || page.roles.includes(viewer.role)),
      )
      .map((page) => ({ title: page.title, slug: page.slug, showInNav: page.showInNav }));
  },
});

export const publicPages = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db
      .query("studioPages")
      .withIndex("by_status", (q) => q.eq("status", "published"))
      .collect();
    return rows
      .filter((page) => page.visibility === "public" && page.kind !== "internal")
      .map((page) => ({
        title: page.title,
        slug: page.slug,
        showInNav: page.showInNav,
        showInFooter: page.showInFooter,
      }));
  },
});

export const publicAppearance = query({
  args: {},
  handler: async (ctx) => {
    const [theme, watermark, org, assets, nav, footer] = await Promise.all([
      readSetting(ctx, "studio_theme", DEFAULT_THEME),
      readSetting(ctx, "studio_watermark", DEFAULT_WATERMARK),
      readSetting(ctx, "studio_org", DEFAULT_ORG),
      latestAssets(ctx),
      readSetting(ctx, "studio_nav", { labels: {}, hidden: [], order: [], roleHidden: {} }),
      readSetting(ctx, "studio_footer", DEFAULT_FOOTER),
    ]);
    return { theme, watermark, org, assets, nav, footer };
  },
});

export const studioOverview = query({
  args: {},
  handler: async (ctx) => {
    await requireStudio(ctx);
    const [pages, versions, changes, assets, settings, media] = await Promise.all([
      ctx.db.query("studioPages").collect(),
      ctx.db.query("studioPageVersions").order("desc").take(100),
      ctx.db.query("studioChanges").order("desc").take(150),
      latestAssets(ctx),
      ctx.db.query("settings").collect(),
      mediaRows(ctx),
    ]);
    return {
      pages: pages.sort((a, b) => b.updatedAt - a.updatedAt),
      versions,
      changes,
      assets: assets.assets,
      assetUrls: assets.urls,
      settings: settings
        .filter((row) => row.key.startsWith("studio_") && row.key !== "studio_seeded")
        .map((row) => ({ key: row.key, value: row.value, updatedAt: row.updatedAt })),
      media: await Promise.all(
        media.map(async (row) => {
          const url = await ctx.storage.getUrl(row.storageId);
          const usedOn = pages
            .filter((page) =>
              page.sections.some(
                (section: { imageUrl?: string }) => section.imageUrl && section.imageUrl === url,
              ),
            )
            .map((page) => page.title);
          return {
            ...row,
            url,
            usedOn,
            slot: row.mimeType?.startsWith("image/") ? "page image" : "file",
          };
        }),
      ),
    };
  },
});

export const pageVersions = query({
  args: { pageId: v.id("studioPages") },
  handler: async (ctx, args) => {
    await requireStudio(ctx);
    return await ctx.db
      .query("studioPageVersions")
      .withIndex("by_page", (q) => q.eq("pageId", args.pageId))
      .order("desc")
      .collect();
  },
});

export const createPage = mutation({
  args: {
    title: v.string(),
    slug: v.optional(v.string()),
    kind: v.union(v.literal("landing"), v.literal("public"), v.literal("internal")),
    seoTitle: v.optional(v.string()),
    seoDescription: v.optional(v.string()),
    showInNav: v.boolean(),
    showInFooter: v.boolean(),
    visibility: v.union(v.literal("public"), v.literal("signed_in")),
    roles: v.array(v.string()),
    sections: v.array(v.any()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireStudio(ctx);
    const title = args.title.trim();
    if (!title) throw new ConvexError("A page title is required.");
    const slug = slugify(args.slug?.trim() || title);
    if (!slug) throw new ConvexError("Use a valid URL slug.");
    const exists = await ctx.db
      .query("studioPages")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .first();
    if (exists) throw new ConvexError("That URL slug is already in use.");
    const now = Date.now();
    const snapshot: StudioPage = {
      title,
      slug,
      kind: args.kind,
      status: "draft",
      seoTitle: args.seoTitle?.trim() || title,
      seoDescription: args.seoDescription?.trim() || "",
      showInNav: args.showInNav,
      showInFooter: args.showInFooter,
      visibility: args.visibility,
      roles: args.roles,
      sections: args.sections,
      version: 1,
      updatedAt: now,
    };
    const pageId = await ctx.db.insert("studioPages", {
      ...snapshot,
      createdAt: now,
      updatedBy: viewer.userId,
    });
    await ctx.db.insert("studioPageVersions", {
      pageId,
      version: 1,
      snapshot,
      createdAt: now,
      createdBy: viewer.userId,
    });
    await recordStudioChange(ctx, viewer, {
      action: "studio_page_created",
      entity: "studioPages",
      entityId: pageId,
      summary: `Created ${args.kind} page “${title}” as a draft.`,
      after: snapshot,
    });
    return pageId;
  },
});

export const updatePage = mutation({
  args: {
    pageId: v.id("studioPages"),
    title: v.optional(v.string()),
    slug: v.optional(v.string()),
    seoTitle: v.optional(v.string()),
    seoDescription: v.optional(v.string()),
    showInNav: v.optional(v.boolean()),
    showInFooter: v.optional(v.boolean()),
    visibility: v.optional(v.union(v.literal("public"), v.literal("signed_in"))),
    roles: v.optional(v.array(v.string())),
    sections: v.optional(v.array(v.any())),
  },
  handler: async (ctx, args) => {
    const viewer = await requireStudio(ctx);
    const page = await ctx.db.get(args.pageId);
    if (!page) throw new ConvexError("Page not found.");
    const before = normalizePage(page as never);
    const patch: Record<string, unknown> = { updatedAt: Date.now(), updatedBy: viewer.userId };
    if (args.title !== undefined) {
      const title = args.title.trim();
      if (!title) throw new ConvexError("A page title is required.");
      patch.title = title;
    }
    if (args.slug !== undefined) {
      const slug = slugify(args.slug);
      if (!slug) throw new ConvexError("Use a valid URL slug.");
      const clash = await ctx.db
        .query("studioPages")
        .withIndex("by_slug", (q) => q.eq("slug", slug))
        .first();
      if (clash && clash._id !== args.pageId) {
        throw new ConvexError("That URL slug is already in use.");
      }
      if (page.slug === "home" && slug !== "home") {
        throw new ConvexError("The home page slug cannot be changed.");
      }
      patch.slug = slug;
    }
    for (const key of ["seoTitle", "seoDescription"] as const) {
      if (args[key] !== undefined) patch[key] = args[key]?.trim() ?? "";
    }
    for (const key of ["showInNav", "showInFooter", "visibility", "roles", "sections"] as const) {
      if (args[key] !== undefined) patch[key] = args[key];
    }
    await ctx.db.patch(args.pageId, patch);
    await ctx.db.insert("studioPageVersions", {
      pageId: args.pageId,
      version: page.version,
      snapshot: before,
      createdAt: Date.now(),
      createdBy: viewer.userId,
    });
    await ctx.db.patch(args.pageId, { version: page.version + 1 });
    await recordStudioChange(ctx, viewer, {
      action: "studio_page_updated",
      entity: "studioPages",
      entityId: args.pageId,
      summary: `Updated “${page.title}” (version ${page.version + 1}).`,
      before,
      after: { ...before, ...patch, version: page.version + 1 },
    });
    return { version: page.version + 1 };
  },
});

export const publishPage = mutation({
  args: { pageId: v.id("studioPages") },
  handler: async (ctx, args) => {
    const viewer = await requireStudio(ctx);
    const page = await ctx.db.get(args.pageId);
    if (!page) throw new ConvexError("Page not found.");
    const before = normalizePage(page as never);
    await ctx.db.patch(args.pageId, {
      status: "published",
      publishedVersion: page.version,
      publishedAt: Date.now(),
      updatedAt: Date.now(),
      updatedBy: viewer.userId,
    });
    await recordStudioChange(ctx, viewer, {
      action: "studio_page_published",
      entity: "studioPages",
      entityId: args.pageId,
      summary: `Published “${page.title}” version ${page.version}.`,
      before,
      after: { ...before, status: "published", publishedVersion: page.version },
    });
    return page.slug;
  },
});

export const archivePage = mutation({
  args: { pageId: v.id("studioPages") },
  handler: async (ctx, args) => {
    const viewer = await requireStudio(ctx);
    const page = await ctx.db.get(args.pageId);
    if (!page) throw new ConvexError("Page not found.");
    if (page.slug === "home") throw new ConvexError("The home page cannot be archived.");
    const before = normalizePage(page as never);
    await ctx.db.patch(args.pageId, {
      status: "archived",
      updatedAt: Date.now(),
      updatedBy: viewer.userId,
    });
    await recordStudioChange(ctx, viewer, {
      action: "studio_page_archived",
      entity: "studioPages",
      entityId: args.pageId,
      summary: `Archived “${page.title}”.`,
      before,
      after: { ...before, status: "archived" },
    });
  },
});

export const duplicatePage = mutation({
  args: { pageId: v.id("studioPages") },
  handler: async (ctx, args) => {
    const viewer = await requireStudio(ctx);
    const page = await ctx.db.get(args.pageId);
    if (!page) throw new ConvexError("Page not found.");
    let suffix = 1;
    let slug = `${page.slug}-copy`;
    while (
      await ctx.db
        .query("studioPages")
        .withIndex("by_slug", (q) => q.eq("slug", slug))
        .first()
    ) {
      suffix += 1;
      slug = `${page.slug}-copy-${suffix}`;
    }
    const now = Date.now();
    const snapshot: StudioPage = {
      ...normalizePage(page as never),
      title: `${page.title} (copy)`,
      slug,
      status: "draft",
      version: 1,
      updatedAt: now,
    };
    const pageId = await ctx.db.insert("studioPages", {
      ...snapshot,
      createdAt: now,
      updatedBy: viewer.userId,
    });
    await ctx.db.insert("studioPageVersions", {
      pageId,
      version: 1,
      snapshot,
      createdAt: now,
      createdBy: viewer.userId,
    });
    await recordStudioChange(ctx, viewer, {
      action: "studio_page_duplicated",
      entity: "studioPages",
      entityId: pageId,
      summary: `Duplicated “${page.title}” as “${snapshot.title}”.`,
      before: normalizePage(page as never),
      after: snapshot,
    });
    return pageId;
  },
});

export const restorePageVersion = mutation({
  args: { pageId: v.id("studioPages"), versionId: v.id("studioPageVersions") },
  handler: async (ctx, args) => {
    const viewer = await requireStudio(ctx);
    const [page, version] = await Promise.all([
      ctx.db.get(args.pageId),
      ctx.db.get(args.versionId),
    ]);
    if (!page || !version || version.pageId !== args.pageId) {
      throw new ConvexError("Version not found for this page.");
    }
    const before = normalizePage(page as never);
    const snapshot = version.snapshot as StudioPage;
    const next = {
      ...snapshot,
      version: page.version + 1,
      updatedAt: Date.now(),
      updatedBy: viewer.userId,
    };
    await ctx.db.patch(args.pageId, next);
    await ctx.db.insert("studioPageVersions", {
      pageId: args.pageId,
      version: page.version,
      snapshot: before,
      createdAt: Date.now(),
      createdBy: viewer.userId,
    });
    await recordStudioChange(ctx, viewer, {
      action: "studio_page_restored",
      entity: "studioPages",
      entityId: args.pageId,
      summary: `Restored “${page.title}” to version ${version.version}.`,
      before,
      after: next,
    });
    return version.version;
  },
});

export const createAssetUpload = mutation({
  args: {},
  handler: async (ctx) => {
    await requireStudio(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

export const mediaLibrary = query({
  args: {},
  handler: async (ctx) => {
    await requireStudio(ctx);
    const rows = await mediaRows(ctx);
    return await Promise.all(
      rows.map(async (row) => ({
        ...row,
        url: await ctx.storage.getUrl(row.storageId),
      })),
    );
  },
});

export const saveMedia = mutation({
  args: {
    storageId: v.id("_storage"),
    label: v.optional(v.string()),
    alt: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireStudio(ctx);
    const metadata = await ctx.db.system.get("_storage", args.storageId);
    if (!metadata) throw new ConvexError("The uploaded file could not be found.");
    if (!metadata.contentType?.startsWith("image/")) {
      await ctx.storage.delete(args.storageId);
      throw new ConvexError("Page media must be an image file.");
    }
    if (metadata.size > 12 * 1024 * 1024) {
      await ctx.storage.delete(args.storageId);
      throw new ConvexError("Page images must be 12 MB or smaller.");
    }
    const id = await ctx.db.insert("studioMedia", {
      label: args.label?.trim() || "Page image",
      storageId: args.storageId,
      alt: args.alt?.trim() || undefined,
      mimeType: metadata.contentType,
      size: metadata.size,
      createdAt: Date.now(),
      createdBy: viewer.userId,
    });
    await recordStudioChange(ctx, viewer, {
      action: "studio_media_uploaded",
      entity: "studioMedia",
      entityId: id,
      summary: `Uploaded page media “${args.label?.trim() || "Page image"}”.`,
      after: { label: args.label, storageId: args.storageId },
    });
    return id;
  },
});

export const updateMediaAlt = mutation({
  args: { mediaId: v.id("studioMedia"), alt: v.string() },
  handler: async (ctx, args) => {
    const viewer = await requireStudio(ctx);
    const row = await ctx.db.get(args.mediaId);
    if (!row) throw new ConvexError("Media not found.");
    const before = row.alt ?? "";
    await ctx.db.patch(args.mediaId, { alt: args.alt.trim() || undefined });
    await recordStudioChange(ctx, viewer, {
      action: "studio_media_alt_updated",
      entity: "studioMedia",
      entityId: args.mediaId,
      summary: `Updated alt text for “${row.label}”.`,
      before,
      after: args.alt.trim(),
    });
    return true;
  },
});

export const saveAsset = mutation({
  args: {
    slot: v.string(),
    storageId: v.id("_storage"),
    alt: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireStudio(ctx);
    if (!(ASSET_SLOTS as readonly string[]).includes(args.slot)) {
      throw new ConvexError("Unknown brand asset slot.");
    }
    const metadata = await ctx.db.system.get("_storage", args.storageId);
    if (!metadata) throw new ConvexError("The uploaded file could not be found.");
    if (!metadata.contentType?.startsWith("image/")) {
      await ctx.storage.delete(args.storageId);
      throw new ConvexError("Brand assets must be image files.");
    }
    if (metadata.size > 8 * 1024 * 1024) {
      await ctx.storage.delete(args.storageId);
      throw new ConvexError("Brand images must be 8 MB or smaller.");
    }
    const before = await ctx.db
      .query("studioAssets")
      .withIndex("by_slot", (q) => q.eq("slot", args.slot))
      .order("desc")
      .first();
    const assetId = await ctx.db.insert("studioAssets", {
      slot: args.slot,
      label: ASSET_LABELS[args.slot] ?? args.slot,
      storageId: args.storageId,
      alt: args.alt?.trim() || undefined,
      mimeType: metadata.contentType,
      size: metadata.size,
      createdAt: Date.now(),
      createdBy: viewer.userId,
    });
    await recordStudioChange(ctx, viewer, {
      action: "studio_asset_uploaded",
      entity: "studioAssets",
      entityId: assetId,
      summary: `${ASSET_LABELS[args.slot] ?? args.slot} replaced.`,
      before: before ? { slot: before.slot, storageId: before.storageId } : null,
      after: { slot: args.slot, storageId: args.storageId },
    });
    return assetId;
  },
});

export const rollbackAsset = mutation({
  args: { assetId: v.id("studioAssets") },
  handler: async (ctx, args) => {
    const viewer = await requireStudio(ctx);
    const version = await ctx.db.get(args.assetId);
    if (!version) throw new ConvexError("Asset version not found.");
    const current = await ctx.db
      .query("studioAssets")
      .withIndex("by_slot", (q) => q.eq("slot", version.slot))
      .order("desc")
      .first();
    const newId = await ctx.db.insert("studioAssets", {
      slot: version.slot,
      label: version.label,
      storageId: version.storageId,
      alt: version.alt,
      mimeType: version.mimeType,
      size: version.size,
      createdAt: Date.now(),
      createdBy: viewer.userId,
    });
    await recordStudioChange(ctx, viewer, {
      action: "studio_asset_rolled_back",
      entity: "studioAssets",
      entityId: newId,
      summary: `${version.label} rolled back to a previous upload.`,
      before: current ? { storageId: current.storageId, createdAt: current.createdAt } : null,
      after: { storageId: version.storageId, sourceVersion: version.createdAt },
    });
    return newId;
  },
});

export const assetVersions = query({
  args: { slot: v.string() },
  handler: async (ctx, args) => {
    await requireStudio(ctx);
    const rows = await ctx.db
      .query("studioAssets")
      .withIndex("by_slot", (q) => q.eq("slot", args.slot))
      .order("desc")
      .collect();
    return await Promise.all(
      rows.map(async (row) => ({ ...row, url: await ctx.storage.getUrl(row.storageId) })),
    );
  },
});

export const updateSetting = mutation({
  args: { key: v.string(), value: v.any() },
  handler: async (ctx, args) => {
    const viewer = await requireStudio(ctx);
    if (!ALLOWED_SETTINGS.has(args.key)) {
      throw new ConvexError("That Studio setting is not editable here.");
    }
    const { before, after } = await writeSetting(ctx, args.key, args.value);
    await recordStudioChange(ctx, viewer, {
      action: "studio_setting_updated",
      entity: "settings",
      entityId: args.key,
      summary: `Updated ${args.key.replace("studio_", "").replace(/_/g, " ")}.`,
      before,
      after,
    });
    return true;
  },
});

export const updateTheme = mutation({
  args: {
    theme: v.object({
      navy: v.string(),
      green: v.string(),
      deepNavy: v.string(),
      paper: v.string(),
      sand: v.string(),
      radius: v.string(),
      darkMode: v.boolean(),
    }),
  },
  handler: async (ctx, args) => {
    const viewer = await requireStudio(ctx);
    const token = args.theme;
    for (const colour of [token.navy, token.green, token.deepNavy, token.paper, token.sand]) {
      if (!/^#[0-9a-fA-F]{6}$/.test(colour)) {
        throw new ConvexError("Brand colours must be six-digit hex values.");
      }
    }
    const { before } = await writeSetting(ctx, "studio_theme", token);
    await recordStudioChange(ctx, viewer, {
      action: "studio_theme_updated",
      entity: "settings",
      entityId: "studio_theme",
      summary: "Updated the Studio theme.",
      before,
      after: token,
    });
    return true;
  },
});

export const updateWatermark = mutation({
  args: {
    watermark: v.object({
      enabled: v.boolean(),
      opacity: v.number(),
      size: v.number(),
      position: v.union(v.literal("centre"), v.literal("bottom-right"), v.literal("behind-heading")),
      placements: v.object({
        landing_os: v.boolean(),
        sign_in: v.boolean(),
        portal: v.boolean(),
        empty_states: v.boolean(),
        reports: v.boolean(),
        about: v.boolean(),
        signing: v.boolean(),
      }),
    }),
  },
  handler: async (ctx, args) => {
    const viewer = await requireStudio(ctx);
    if (args.watermark.opacity < 0 || args.watermark.opacity > 12) {
      throw new ConvexError("Keep watermark opacity between 0% and 12%.");
    }
    if (args.watermark.size < 80 || args.watermark.size > 640) {
      throw new ConvexError("Watermark size must be between 80 and 640 pixels.");
    }
    const { before } = await writeSetting(ctx, "studio_watermark", args.watermark);
    await recordStudioChange(ctx, viewer, {
      action: "studio_watermark_updated",
      entity: "settings",
      entityId: "studio_watermark",
      summary: "Updated watermark placements and appearance.",
      before,
      after: args.watermark,
    });
    return true;
  },
});

export const navigation = query({
  args: {},
  handler: async (ctx) => {
    await requireViewer(ctx);
    return await readSetting<{
      labels: Record<string, string>;
      hidden: string[];
      order: string[];
      roleHidden: Record<string, string[]>;
    }>(ctx, "studio_nav", { labels: {}, hidden: [], order: [], roleHidden: {} });
  },
});

export const helpTexts = query({
  args: {},
  handler: async (ctx) => {
    await requireAccount(ctx);
    return await readSetting(ctx, "studio_help", DEFAULT_HELP);
  },
});

export const welcomeTour = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireAccount(ctx);
    return {
      ...(await readSetting(ctx, "studio_welcome", DEFAULT_WELCOME)),
      role: viewer.role,
      name: viewer.name,
    };
  },
});

export const roleHome = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const [tasks, entries, signatures, onboarding, announcement] = await Promise.all([
      ctx.db.query("tasks").collect(),
      ctx.db.query("calendarEntries").collect(),
      ctx.db.query("signatureRequests").collect(),
      ctx.db
        .query("onboardingItems")
        .withIndex("by_user", (q) => q.eq("userId", viewer.userId))
        .collect(),
      readSetting(ctx, "studio_announcement", {
        active: false,
        message: "",
        link: "",
        roles: [],
        departments: [],
        startsAt: null,
        endsAt: null,
      } as {
        active: boolean;
        message: string;
        link?: string;
        roles: string[];
        departments: string[];
        startsAt: number | null;
        endsAt: number | null;
      }),
    ]);
    const now = Date.now();
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    const weekEnd = now + 7 * 86_400_000;
    const email = viewer.user.email?.toLowerCase() ?? "";
    const myTasks = tasks
      .filter(
        (task) =>
          task.assigneeId === viewer.userId &&
          task.status !== "done" &&
          (!task.dueDate || task.dueDate <= endOfToday.getTime()),
      )
      .sort((a, b) => (a.dueDate ?? 0) - (b.dueDate ?? 0))
      .slice(0, 8)
      .map((task) => ({
        _id: task._id,
        title: task.title,
        dueDate: task.dueDate ?? null,
        priority: task.priority,
        status: task.status,
        href: task.projectId ? `/projects/${task.projectId}` : task.eventId ? `/events/${task.eventId}` : "/calendar",
      }));
    const myWeek = entries
      .filter(
        (entry) =>
          (entry.ownerEmail?.toLowerCase() === email ||
            entry.assigneeEmails?.some((value) => value.toLowerCase() === email)) &&
          entry.start <= weekEnd &&
          (entry.end ?? entry.start) >= now,
      )
      .sort((a, b) => a.start - b.start)
      .slice(0, 8)
      .map((entry) => ({
        _id: entry._id,
        title: entry.title,
        start: entry.start,
        end: entry.end ?? null,
        allDay: entry.allDay,
      }));
    const documents = signatures
      .filter(
        (row) =>
          row.status === "sent" &&
          row.signerEmail.toLowerCase() === email,
      )
      .slice(0, 8)
      .map((row) => ({
        _id: row._id,
        title: row.title,
        status: row.status,
        href: `/sign/${row.token}`,
      }));
    const announcementVisible =
      announcement.active &&
      (!announcement.roles?.length || announcement.roles.includes(viewer.role)) &&
      (!announcement.departments?.length ||
        (viewer.departmentId ? announcement.departments.includes(viewer.departmentId) : false)) &&
      (!announcement.startsAt || announcement.startsAt <= now) &&
      (!announcement.endsAt || announcement.endsAt >= now);
    return {
      tasks: myTasks,
      calendar: myWeek,
      documents,
      onboarding,
      announcement: announcementVisible ? announcement : null,
    };
  },
});

export const completeOnboardingItem = mutation({
  args: { itemId: v.id("onboardingItems") },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const item = await ctx.db.get(args.itemId);
    if (!item || item.userId !== viewer.userId) {
      throw new ConvexError("Onboarding item not found.");
    }
    await ctx.db.patch(args.itemId, { status: "done", completedAt: Date.now() });
    return true;
  },
});

export const seedOnboarding = mutation({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const existing = await ctx.db
      .query("onboardingItems")
      .withIndex("by_user", (q) => q.eq("userId", viewer.userId))
      .collect();
    const existingKeys = new Set(
      existing
        .filter((item) => item.kind !== "offboarding")
        .map((item) => item.key),
    );
    const items = onboardingForRole(viewer.role).filter(
      (item) => !existingKeys.has(item.key),
    );
    for (const item of items) {
      await ctx.db.insert("onboardingItems", {
        userId: viewer.userId,
        key: item.key,
        label: item.label,
        kind: "onboarding",
        href: item.href,
        status: "todo",
        createdAt: Date.now(),
      });
    }
    return items.length;
  },
});

export const userChecklist = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    await requireStudio(ctx);
    const user = await ctx.db.get(args.userId);
    if (!user) throw new ConvexError("User not found.");
    const [items, signatures] = await Promise.all([
      ctx.db
        .query("onboardingItems")
        .withIndex("by_user", (q) => q.eq("userId", args.userId))
        .collect(),
      ctx.db.query("signatureRequests").collect(),
    ]);
    const email = (user.email ?? "").toLowerCase();
    const documentsOutstanding = signatures.filter(
      (row) =>
        row.signerEmail.toLowerCase() === email &&
        row.status !== "signed" &&
        row.status !== "declined",
    ).length;
    return {
      userId: user._id,
      name: user.name ?? user.email ?? "Team member",
      email: user.email ?? "",
      role: user.role ?? "",
      documentsOutstanding,
      items: items.sort((a, b) => a.createdAt - b.createdAt),
    };
  },
});

export const seedUserChecklist = mutation({
  args: {
    userId: v.id("users"),
    kind: v.union(v.literal("onboarding"), v.literal("offboarding")),
  },
  handler: async (ctx, args) => {
    const viewer = await requireStudio(ctx);
    const user = await ctx.db.get(args.userId);
    if (!user) throw new ConvexError("User not found.");
    const existing = await ctx.db
      .query("onboardingItems")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    const existingKeys = new Set(
      existing
        .filter((item) => (item.kind ?? "onboarding") === args.kind)
        .map((item) => item.key),
    );
    const items = (
      args.kind === "offboarding"
        ? offboardingForRole(user.role ?? "")
        : onboardingForRole(user.role ?? "")
    ).filter((item) => !existingKeys.has(item.key));
    for (const item of items) {
      await ctx.db.insert("onboardingItems", {
        userId: args.userId,
        key: item.key,
        label: item.label,
        kind: args.kind,
        href: item.href,
        status: "todo",
        createdAt: Date.now(),
      });
    }
    await recordStudioChange(ctx, viewer, {
      action: `studio_${args.kind}_checklist_seeded`,
      entity: "onboardingItems",
      entityId: args.userId,
      summary: `Created the ${args.kind} checklist for ${user.name ?? user.email ?? "a team member"}.`,
      after: items,
    });
    return items.length;
  },
});

export const toggleUserChecklistItem = mutation({
  args: { itemId: v.id("onboardingItems"), done: v.boolean() },
  handler: async (ctx, args) => {
    const viewer = await requireStudio(ctx);
    const item = await ctx.db.get(args.itemId);
    if (!item) throw new ConvexError("Checklist item not found.");
    await ctx.db.patch(
      args.itemId,
      args.done
        ? { status: "done", completedAt: Date.now() }
        : { status: "todo" },
    );
    await recordStudioChange(ctx, viewer, {
      action: "studio_checklist_item_updated",
      entity: "onboardingItems",
      entityId: args.itemId,
      summary: `${args.done ? "Completed" : "Reopened"} checklist item “${item.label}”.`,
      before: item.status,
      after: args.done ? "done" : "todo",
    });
    return true;
  },
});

export const sendAnnouncementTest = mutation({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireStudio(ctx);
    await notify(ctx, {
      userId: viewer.userId,
      type: "studio_test",
      title: "Studio announcement test",
      body: "This is a test of the Studio announcement workflow.",
      link: "/dashboard",
      priority: "normal",
    });
    await recordStudioChange(ctx, viewer, {
      action: "studio_announcement_tested",
      entity: "settings",
      entityId: "studio_announcement",
      summary: "Sent an announcement test notification.",
    });
    return true;
  },
});

export const DEFAULT_HELP: Record<string, string> = {
  dashboard:
    "Your home page brings together the tasks, dates, documents and announcements that need you today.",
  calendar:
    "Your personal and team dates, event milestones and task deadlines. Use the feed link to add your calendar to Google or Apple Calendar.",
  crm: "Client and partner organisations, their people and the history of your relationship.",
  "business-development":
    "Enquiries, opportunities, proposals and tenders. A won deal becomes a project with its details carried forward.",
  projects:
    "The scope, dates, budget, milestones and delivery health for a piece of work.",
  events:
    "Event plans, sessions, guests, crew, run sheets and live event-day operations.",
  properties:
    "Recurring event brands, their editions, ownership and licensing.",
  talent:
    "Speaker and performer details, briefs, confirmations and presentation status.",
  finance:
    "Budgets, invoices, payments, expenses and receivables. Figures come from recorded transactions.",
  procurement:
    "Requests for goods or services, quotes and purchase orders.",
  suppliers:
    "Supplier and venue records, contacts, rates and compliance details.",
  guests:
    "Guest lists, ticket tiers, registrations, payments and check-in.",
  marketing:
    "Campaign plans, content approvals and the performance that follows publication.",
  portals:
    "Private links that let a client or supplier see agreed project or event updates.",
  people:
    "Team profiles, contractors, availability, onboarding and timesheets.",
  assets:
    "Equipment and inventory, where it is, who has it and when it needs attention.",
  contracts:
    "Agreements, signature status, renewals and the obligations attached to them.",
  risk:
    "Risks, incidents, compliance actions and the controls that keep delivery safe.",
  mne:
    "Indicators, surveys and the learning we carry into the next event.",
  knowledge:
    "Policies, guides, templates and starter documents. Read or sign what has been assigned to you.",
  cms: "Website content owned by departments, department structures and access approvals.",
  reports:
    "Delivery, financial and audit reporting drawn from current records.",
  intelligence:
    "Decision support, scenarios and patterns across the work you can access.",
  assistant:
    "Ask a plain-language question about the records your role can already see.",
  notifications:
    "System updates, assignments, approvals and announcements for you.",
  admin:
    "Workspace settings, people, roles, approvals, security and operational controls.",
  studio:
    "The Super Administrator's control room for brand, public pages, theme, wording and organisation settings.",
};

const DEFAULT_WELCOME = {
  title: "Welcome to GatherOS",
  body: "This short tour shows you where things are. You can skip it and replay it from your profile menu at any time.",
  steps: [
    { title: "Start at home", body: "Your dashboard brings together tasks, dates, documents and announcements." },
    { title: "Find your work", body: "The navigation only shows modules your role can use. Permissions are checked by the server." },
    { title: "Keep the record current", body: "Tasks and updates belong to the event, project or person they describe." },
    { title: "Use the Knowledge Hub", body: "Read and sign starter documents there. Signed status is visible to your team." },
    { title: "Ask for help", body: "Every module has a “What is this page?” button. Your manager or a Super Administrator can review access." },
    { title: "Make it yours", body: "Turn on your calendar feed and choose how you want notifications." },
  ],
};

const DEFAULT_FOOTER = {
  contactEmail: "hello@thegatheringandco.online",
  contactPhone: "",
  address: "Nairobi, Kenya",
  instagram: "",
  linkedin: "",
  note: "Good things happen when people come together.",
};

const DEFAULT_OPTIONS = {
  statuses: ["draft", "active", "on_hold", "completed", "archived"],
  categories: ["Event", "Project", "Partnership", "Campaign", "Operations"],
  types: ["Client", "Prospect", "Partner", "Supplier", "Sponsor", "Institution"],
  departments: [],
};
