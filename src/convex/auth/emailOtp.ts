import { ConvexError } from "convex/values";
import { Email } from "@convex-dev/auth/providers/Email";
import axios from "axios";
import { RandomReader, generateRandomString } from "@oslojs/crypto/random";
import { internal } from "../_generated/api";

// Sign-in codes go out through Resend when RESEND_API_KEY and COMM_FROM_EMAIL
// are set. The Freebuff integrations gateway stays as a fallback for
// deployments that hold VLY_INTEGRATION_KEY instead.
type AccessResult = { allowed: boolean; status?: string };

type SignInContext = {
  runQuery: (
    fn: unknown,
    args: { email: string },
  ) => Promise<AccessResult>;
};

type SendArgs = {
  identifier: string;
  token: string;
  expires: Date;
};

export const emailOtp = Email({
  id: "email-otp",
  maxAge: 60 * 15, // 15 minutes
  // This function can be asynchronous
  async generateVerificationToken() {
    const random: RandomReader = {
      read(bytes: Uint8Array) {
        crypto.getRandomValues(bytes);
      },
    };
    const alphabet = "0123456789";
    return generateRandomString(random, alphabet, 6);
  },
  // @convex-dev/auth hands the action context to the sender as a second
  // argument even though the published type shows only one. The context lets
  // us read the access list in this deployment directly, with no shared key.
  sendVerificationRequest: sendSignInCode as never,
});

async function sendSignInCode(params: SendArgs, ctx: SignInContext) {
  const email = params.identifier.trim().toLowerCase();
  await assertEmailMaySignIn(ctx, email);

  if (process.env.RESEND_API_KEY && process.env.COMM_FROM_EMAIL) {
    await sendWithResend(email, params.token);
    return;
  }
  await sendWithGateway(email, params.token);
}

// No code is sent until the address is an active account, a founder address or
// an approved request. This runs before any sender is called, so an
// unapproved address never receives a login code.
async function assertEmailMaySignIn(ctx: SignInContext, email: string) {
  let result: AccessResult;
  try {
    result = await ctx.runQuery(internal.access.checkEmail, { email });
  } catch {
    throw new ConvexError(
      "Access verification is temporarily unavailable. Try again in a moment.",
    );
  }
  if (result.allowed) return;
  if (result.status === "pending") {
    throw new ConvexError(
      "Your access request is waiting for a super administrator to approve it.",
    );
  }
  if (result.status === "rejected") {
    throw new ConvexError(
      "Access for this email was declined. Contact a super administrator if you believe this is a mistake.",
    );
  }
  if (result.status === "disabled") {
    throw new ConvexError(
      "This account has been disabled. Contact a super administrator.",
    );
  }
  if (result.status === "invalid") {
    throw new ConvexError("Enter a valid email address.");
  }
  throw new ConvexError(
    "This email has not been approved for workspace access. Request access, then wait for a super administrator to approve you.",
  );
}

async function sendWithResend(email: string, token: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.COMM_FROM_EMAIL;
  if (!apiKey || !from) return;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: `${token} is your GatherOS sign-in code`,
      text: `Your GatherOS sign-in code is ${token}. It expires in 15 minutes. If you did not ask for it, ignore this email.`,
      html: codeHtml(token),
    }),
  });
  const payload = (await response.json().catch(() => ({}))) as {
    message?: string;
  };
  if (!response.ok) {
    throw new ConvexError(
      `Could not send the sign-in code (HTTP ${response.status})${payload.message ? `: ${payload.message}` : ""}`,
    );
  }
}

function codeHtml(token: string) {
  return `<!doctype html><html><body style="margin:0;padding:0;background:#EFE7DC;font-family:Montserrat,Arial,sans-serif;color:#1F3954"><div style="max-width:520px;margin:0 auto;background:#FAF6F0"><div style="background:#172C42;padding:20px 24px;color:#F7F3ED;font-size:13px;letter-spacing:0.08em;text-transform:uppercase">The Gathering &amp; Co.</div><div style="padding:28px 24px"><p style="margin:0 0 12px;font-size:14px">Use this code to sign in to GatherOS.</p><p style="margin:0 0 16px;font-size:32px;letter-spacing:0.22em;font-weight:600">${token}</p><p style="margin:0;font-size:12px;color:#6B7785">The code expires in 15 minutes. If you did not ask for it, ignore this email.</p></div><div style="border-top:1px solid #E2D8CB;padding:14px 24px;font-size:11px;color:#6B7785">Sent by GatherOS · The Gathering &amp; Co.</div></div></body></html>`;
}

// Fallback sender. The Freebuff integrations gateway knows this project by
// VLY_INTEGRATION_KEY, a Convex environment variable set when the project was
// created. The email's wording is fixed by the gateway.
async function sendWithGateway(email: string, token: string) {
  try {
    await axios.post(
      freebuffEmailOtpUrl(),
      { to: email, otp: token },
      { headers: freebuffEmailOtpHeaders() },
    );
  } catch (error) {
    throw freebuffEmailOtpError(error);
  }
}

function freebuffEmailOtpUrl(): string {
  const base =
    process.env.VLY_INTEGRATION_BASE_URL || "https://integrations.vly.ai";
  return `${base.replace(/\/+$/, "")}/v1/email/otp`;
}

function freebuffEmailOtpHeaders(): Record<string, string> {
  const key = process.env.VLY_INTEGRATION_KEY;
  if (!key) {
    throw new ConvexError(
      "No email sender is configured. Set RESEND_API_KEY and COMM_FROM_EMAIL, or VLY_INTEGRATION_KEY, on this Convex deployment.",
    );
  }
  return { Authorization: `Bearer ${key}` };
}

// Never stringify the whole request error: it carries the request headers.
function freebuffEmailOtpError(error: unknown): Error {
  const response = (
    error as { response?: { status?: number; data?: { error?: unknown } } }
  )?.response;
  if (response) {
    const detail =
      typeof response.data?.error === "string"
        ? `: ${response.data.error}`
        : "";
    return new Error(
      `Could not send the sign-in code (HTTP ${response.status})${detail}`,
    );
  }
  const message = error instanceof Error ? error.message : String(error);
  return new Error(`Could not send the sign-in code: ${message}`);
}
