import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { auth } from "./auth";
import { helloHttp, inboxHttp, queryHttp } from "./tgc";

const http = httpRouter();

auth.addHttpRoutes(http);

// Server-to-server gate used by the email provider before it sends a sign-in
// code. The provider runs in the same deployment but has no database context,
// so it calls this route with the integration key it already holds.
http.route({
  path: "/auth/access-check",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const expected = process.env.AUTH_ACCESS_KEY ?? process.env.VLY_INTEGRATION_KEY;
    const supplied = request.headers.get("x-auth-gate");
    if (!expected || supplied !== expected) {
      return new Response("Unauthorized", { status: 401 });
    }
    let body: { email?: unknown };
    try {
      body = (await request.json()) as { email?: unknown };
    } catch {
      return new Response("Invalid JSON body", { status: 400 });
    }
    if (typeof body.email !== "string" || !body.email.trim()) {
      return new Response("An email address is required", { status: 400 });
    }
    const result = await ctx.runQuery(internal.access.checkEmail, {
      email: body.email,
    });
    return Response.json(result);
  }),
});

// Connection with the Knowledge Hub and the website (see tgc.ts).
http.route({ path: "/tgc/hello", method: "POST", handler: helloHttp });
http.route({ path: "/tgc/inbox", method: "POST", handler: inboxHttp });
http.route({ path: "/tgc/query", method: "POST", handler: queryHttp });

export default http;
