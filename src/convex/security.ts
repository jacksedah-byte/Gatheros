"use node";

import { getAuthSessionId, getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { ActionCtx } from "./_generated/server";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { ACCOUNT_WIDE } from "./lib/access";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Encode(bytes: Buffer) {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

function base32Decode(input: string) {
  const clean = input.replace(/=+$/, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (const char of clean) {
    const index = ALPHABET.indexOf(char);
    if (index < 0) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

function codeFor(secret: string, counter: number) {
  const key = base32Decode(secret);
  const buffer = Buffer.alloc(8);
  buffer.writeUInt32BE(Math.floor(counter / 2 ** 32), 0);
  buffer.writeUInt32BE(counter % 2 ** 32, 4);
  const digest = createHmac("sha1", key).update(buffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, "0");
}

/** Returns the time-step counter the code belongs to, or null if it is wrong. */
function matchCode(secret: string, token: string) {
  const normalized = token.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(normalized)) return null;
  const counter = Math.floor(Date.now() / 30_000);
  for (let offset = -1; offset <= 1; offset += 1) {
    const expected = codeFor(secret, counter + offset);
    if (timingSafeEqual(Buffer.from(expected), Buffer.from(normalized))) {
      return counter + offset;
    }
  }
  return null;
}

type Factor = { _id: Id<"mfaFactors">; secret: string; lastCounter?: number };

// Six digits is only a million guesses, so attempts are throttled per account
// before the code is looked at, and a code that has been used once is spent.
async function checkCode(
  ctx: ActionCtx,
  userId: Id<"users">,
  factor: Factor,
  code: string,
) {
  await ctx.runMutation(internal.securityInternal.countAttempt, { userId });
  const counter = matchCode(factor.secret, code);
  if (counter === null || counter <= (factor.lastCounter ?? 0)) {
    throw new ConvexError(
      "That authenticator code is not valid. Try the current six-digit code.",
    );
  }
  return counter;
}

async function authenticatedUser(ctx: ActionCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError("Sign in to continue.");
  return userId;
}

export const beginEnrollment = action({
  args: {},
  handler: async (
    ctx,
  ): Promise<{
    alreadyEnrolled: boolean;
    secret: string | null;
    otpauth: string | null;
  }> => {
    const userId = await authenticatedUser(ctx);
    const existing = await ctx.runQuery(internal.securityInternal.getFactor, {
      userId,
    });
    if (existing?.confirmedAt) {
      return { alreadyEnrolled: true, secret: null, otpauth: null };
    }
    const secret = base32Encode(randomBytes(20));
    await ctx.runMutation(internal.securityInternal.saveFactor, {
      userId,
      secret,
    });
    const user = await ctx.runQuery(internal.securityInternal.getUser, {
      userId,
    });
    const label = user?.email ?? user?.name ?? "GatherOS user";
    return {
      alreadyEnrolled: false,
      secret,
      otpauth: `otpauth://totp/${encodeURIComponent(`GatherOS:${label}`)}?secret=${secret}&issuer=GatherOS&algorithm=SHA1&digits=6&period=30`,
    };
  },
});

export const confirmEnrollment = action({
  args: { code: v.string() },
  handler: async (ctx, args): Promise<{ verified: boolean }> => {
    const userId = await authenticatedUser(ctx);
    const factor = await ctx.runQuery(internal.securityInternal.getFactor, {
      userId,
    });
    if (!factor) throw new ConvexError("Start authenticator setup first.");
    const counter = await checkCode(ctx, userId, factor, args.code);
    await ctx.runMutation(internal.securityInternal.markFactorConfirmed, {
      factorId: factor._id,
      counter,
    });
    await ctx.runMutation(internal.securityInternal.createSession, {
      userId,
      token: (await getAuthSessionId(ctx)) ?? ACCOUNT_WIDE,
    });
    return { verified: true };
  },
});

export const verify = action({
  args: { code: v.string() },
  handler: async (ctx, args): Promise<{ verified: boolean }> => {
    const userId = await authenticatedUser(ctx);
    const factor = await ctx.runQuery(internal.securityInternal.getFactor, {
      userId,
    });
    if (!factor?.confirmedAt)
      throw new ConvexError("Enrol an authenticator before verifying.");
    const counter = await checkCode(ctx, userId, factor, args.code);
    await ctx.runMutation(internal.securityInternal.markFactorConfirmed, {
      factorId: factor._id,
      counter,
    });
    await ctx.runMutation(internal.securityInternal.createSession, {
      userId,
      token: (await getAuthSessionId(ctx)) ?? ACCOUNT_WIDE,
    });
    return { verified: true };
  },
});
