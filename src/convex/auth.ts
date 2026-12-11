// Sign-in providers. Change this file only to add a provider.

import { convexAuth } from "@convex-dev/auth/server";
import { Anonymous } from "@convex-dev/auth/providers/Anonymous";
import { emailOtp } from "./auth/emailOtp";

// The provider library builds an absolute redirect from SITE_URL. SITE_URL is
// not always set on a deployment, so the app sends its own address and this
// callback answers from that, or from the deployment's own site address.
const authConfig = {
  providers: [emailOtp, Anonymous],
  callbacks: {
    redirect: async ({ redirectTo }: { redirectTo?: string }) => {
      const base = (
        process.env.SITE_URL ||
        process.env.CONVEX_SITE_URL ||
        "http://localhost:3000"
      ).replace(/\/+$/, "");
      if (!redirectTo) return base;
      if (/^https?:\/\//.test(redirectTo)) return redirectTo;
      if (redirectTo.startsWith("/")) return `${base}${redirectTo}`;
      return base;
    },
  },
};

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth(
  authConfig as unknown as Parameters<typeof convexAuth>[0],
);
