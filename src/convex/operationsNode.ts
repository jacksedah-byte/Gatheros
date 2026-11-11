"use node";

import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { action } from "./_generated/server";
import type { ActionCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { api, internal } from "./_generated/api";

type TableCount = { table: string; count: number };
type SnapshotPayload = {
  generatedAt: number;
  format: string;
  tableLimit: number;
  tableCounts: TableCount[];
  truncatedTables: string[];
  tables: Record<string, Record<string, unknown>[]>;
};
type SnapshotRow = {
  _id: Id<"backupSnapshots">;
  storageId: Id<"_storage">;
  tableCounts: TableCount[];
  truncatedTables: string[];
};
type CreateSnapshotResult = {
  id: Id<"backupSnapshots">;
  label: string;
  sizeBytes: number;
  tableCounts: TableCount[];
  truncatedTables: string[];
};
type VerifySnapshotResult = {
  ok: boolean;
  mismatches: string[];
  truncatedTables: string[];
  verifiedAt: number;
};

async function requireOperationsAdmin(ctx: ActionCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError("Sign in to continue.");
  const access = await ctx.runQuery(api.admin.myAccess);
  if (!access.admin) {
    throw new ConvexError(
      "Super-administrator access is required for production operations.",
    );
  }
  return userId;
}

export const createSnapshot = action({
  args: { label: v.optional(v.string()) },
  handler: async (ctx, args): Promise<CreateSnapshotResult> => {
    const userId = await requireOperationsAdmin(ctx);
    const payload = (await ctx.runQuery(
      internal.operations.collectSnapshot,
      {},
    )) as SnapshotPayload;
    const json = JSON.stringify(payload);
    const sizeBytes = new TextEncoder().encode(json).byteLength;
    const storageId = (await ctx.storage.store(
      new Blob([json], { type: "application/json" }),
    )) as Id<"_storage">;
    const label =
      args.label?.trim().slice(0, 120) ||
      `Logical snapshot ${new Date().toISOString().slice(0, 16).replace("T", " ")}`;
    const id = (await ctx.runMutation(internal.operations.recordSnapshot, {
      label,
      storageId,
      sizeBytes,
      tableCounts: payload.tableCounts,
      truncatedTables: payload.truncatedTables,
      createdBy: userId,
    })) as Id<"backupSnapshots">;
    return {
      id,
      label,
      sizeBytes,
      tableCounts: payload.tableCounts,
      truncatedTables: payload.truncatedTables,
    };
  },
});

export const verifySnapshot = action({
  args: { id: v.id("backupSnapshots") },
  handler: async (ctx, args): Promise<VerifySnapshotResult> => {
    const userId = await requireOperationsAdmin(ctx);
    const row = (await ctx.runQuery(internal.operations.snapshotById, {
      id: args.id,
    })) as SnapshotRow | null;
    if (!row) throw new ConvexError("Snapshot not found.");
    const blob = await ctx.storage.get(row.storageId);
    if (!blob) {
      await ctx.runMutation(internal.operations.markSnapshotVerified, {
        id: args.id,
        status: "failed",
        error: "The stored snapshot file could not be read.",
        verifiedBy: userId,
      });
      throw new ConvexError("The stored snapshot file could not be read.");
    }
    try {
      const parsed = JSON.parse(await blob.text()) as {
        tableCounts?: { table: string; count: number }[];
        tables?: Record<string, unknown[]>;
      };
      const expected = new Map(
        row.tableCounts.map((entry: TableCount) => [entry.table, entry.count]),
      );
      const mismatches: string[] = [];
      for (const entry of parsed.tableCounts ?? []) {
        if (expected.get(entry.table) !== entry.count) {
          mismatches.push(
            `${entry.table}: expected ${expected.get(entry.table) ?? "missing"}, found ${entry.count}`,
          );
        }
      }
      for (const table of Object.keys(parsed.tables ?? {})) {
        if (!expected.has(table)) mismatches.push(`${table}: unexpected table`);
      }
      const ok = mismatches.length === 0;
      await ctx.runMutation(internal.operations.markSnapshotVerified, {
        id: args.id,
        status: ok ? "verified" : "failed",
        error: ok ? undefined : mismatches.slice(0, 8).join(" · "),
        verifiedBy: userId,
      });
      return {
        ok,
        mismatches,
        truncatedTables: row.truncatedTables,
        verifiedAt: Date.now(),
      };
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Snapshot verification failed.";
      await ctx.runMutation(internal.operations.markSnapshotVerified, {
        id: args.id,
        status: "failed",
        error: message,
        verifiedBy: userId,
      });
      throw new ConvexError(message);
    }
  },
});
