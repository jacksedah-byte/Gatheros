"use node";

import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import type { ActionCtx } from "./_generated/server";
import { action, internalAction } from "./_generated/server";
import { api, internal } from "./_generated/api";

async function requireControlAccess(ctx: ActionCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError("Sign in to continue.");
  const access = await ctx.runQuery(api.admin.myAccess);
  if (!access.admin)
    throw new ConvexError(
      "Administrator access is required to send communications.",
    );
  return userId;
}

export const providerStatus = action({
  args: {},
  handler: async (
    ctx,
  ): Promise<{ email: boolean; sms: boolean; whatsapp: boolean }> => {
    await requireControlAccess(ctx);
    return {
      email: Boolean(process.env.RESEND_API_KEY && process.env.COMM_FROM_EMAIL),
      sms: Boolean(
        process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.TWILIO_FROM_NUMBER,
      ),
      whatsapp: Boolean(
        process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.WHATSAPP_FROM_NUMBER,
      ),
    };
  },
});

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function emailHtml(body: string, headerUrl: string | null) {
  const paragraphs = escapeHtml(body)
    .split(/\n{2,}/)
    .map((part) => `<p style="margin:0 0 14px;line-height:1.65">${part.replace(/\n/g, "<br />")}</p>`)
    .join("");
  const header = headerUrl
    ? `<div style="background:#172C42;padding:20px 24px;text-align:left"><img src="${escapeHtml(headerUrl)}" alt="The Gathering &amp; Co." style="max-height:56px;max-width:220px;object-fit:contain" /></div>`
    : "";
  return `<!doctype html><html><body style="margin:0;padding:0;background:#EFE7DC;font-family:Montserrat,Arial,sans-serif;color:#1F3954"><div style="max-width:620px;margin:0 auto;background:#FAF6F0">${header}<div style="padding:26px 24px;font-size:14px">${paragraphs}</div><div style="border-top:1px solid #E2D8CB;padding:16px 24px;font-size:11px;color:#6B7785">Sent by GatherOS · The Gathering &amp; Co.</div></div></body></html>`;
}

async function sendEmail(message: {
  to?: string;
  subject?: string;
  body: string;
  _id: string;
  headerUrl: string | null;
}) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.COMM_FROM_EMAIL;
  if (!apiKey || !from) {
    return {
      ok: false as const,
      status: "not_configured",
      error: "Set RESEND_API_KEY and COMM_FROM_EMAIL to enable email delivery.",
    };
  }
  if (!message.to)
    return {
      ok: false as const,
      status: "failed",
      error: "Recipient email is missing.",
    };
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [message.to],
      subject: message.subject || "GatherOS notification",
      text: message.body,
      html: emailHtml(message.body, message.headerUrl),
    }),
  });
  const payload = (await response.json().catch(() => ({}))) as {
    id?: string;
    message?: string;
  };
  if (!response.ok) {
    return {
      ok: false as const,
      status: "failed",
      error:
        payload.message ?? `Email provider returned HTTP ${response.status}.`,
    };
  }
  return { ok: true as const, provider: "resend", id: payload.id };
}

async function sendTwilio(
  channel: "sms" | "whatsapp",
  message: { to?: string; body: string },
) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from =
    channel === "whatsapp"
      ? process.env.WHATSAPP_FROM_NUMBER
      : process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from) {
    return {
      ok: false as const,
      status: "not_configured",
      error: `Set Twilio credentials and ${channel === "whatsapp" ? "WHATSAPP_FROM_NUMBER" : "TWILIO_FROM_NUMBER"} to enable ${channel}.`,
    };
  }
  if (!message.to)
    return {
      ok: false as const,
      status: "failed",
      error: "Recipient phone number is missing.",
    };
  const body = new URLSearchParams({
    To: channel === "whatsapp" ? `whatsapp:${message.to}` : message.to,
    From: channel === "whatsapp" ? `whatsapp:${from}` : from,
    Body: message.body,
  });
  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    },
  );
  const payload = (await response.json().catch(() => ({}))) as {
    sid?: string;
    message?: string;
  };
  if (!response.ok) {
    return {
      ok: false as const,
      status: "failed",
      error:
        payload.message ??
        `Messaging provider returned HTTP ${response.status}.`,
    };
  }
  return { ok: true as const, provider: "twilio", id: payload.sid };
}

type QueueResult = {
  processed: number;
  sent: number;
  failed: number;
  notConfigured: number;
};

async function runQueue(ctx: ActionCtx, limit?: number): Promise<QueueResult> {
  const [messages, branding] = await Promise.all([
    ctx.runQuery(internal.communications.queuedMessages, {
      limit: limit ?? 12,
    }),
    ctx.runQuery(api.admin.publicBranding, {}),
  ]);
  let sent = 0;
  let failed = 0;
  let notConfigured = 0;
  for (const message of messages) {
    await ctx.runMutation(internal.communications.markSending, {
      id: message._id,
    });
    try {
      const result =
        message.channel === "email"
          ? await sendEmail({
              to: message.to,
              subject: message.subject,
              body: message.body,
              _id: message._id,
              headerUrl: branding.emailHeaderUrl ?? branding.primaryLogoUrl ?? null,
            })
          : message.channel === "sms" || message.channel === "whatsapp"
            ? await sendTwilio(message.channel, {
                to: message.to,
                body: message.body,
              })
            : {
                ok: false as const,
                status: "failed",
                error: `Unknown channel ${message.channel}.`,
              };
      if (result.ok) {
        await ctx.runMutation(internal.communications.markSent, {
          id: message._id,
          provider: result.provider,
          providerMessageId: result.id,
        });
        sent += 1;
      } else {
        await ctx.runMutation(internal.communications.markFailed, {
          id: message._id,
          status: result.status,
          error: result.error,
        });
        if (result.status === "not_configured") notConfigured += 1;
        else failed += 1;
      }
    } catch (error) {
      await ctx.runMutation(internal.communications.markFailed, {
        id: message._id,
        status: "failed",
        error:
          error instanceof Error ? error.message : "Unknown delivery error.",
      });
      failed += 1;
    }
  }
  return { processed: messages.length, sent, failed, notConfigured };
}

export const sendPending = action({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args): Promise<QueueResult> => {
    await requireControlAccess(ctx);
    return runQueue(ctx, args.limit);
  },
});

export const sendQueued = internalAction({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args): Promise<QueueResult> =>
    runQueue(ctx, args.limit ?? 20),
});
