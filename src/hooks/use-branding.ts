import { api } from "@/convex/_generated/api";
import { useQuery } from "convex/react";

export type Branding = {
  appName: string;
  companyName: string;
  tagline: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  iconUrl: string | null;
  updatedAt: number | null;
};

export const DEFAULT_BRANDING: Branding = {
  appName: "GatherOS",
  companyName: "The Gathering & Co.",
  tagline: "Enterprise operations & event management",
  logoUrl: null,
  faviconUrl: null,
  iconUrl: null,
  updatedAt: null,
};

/**
 * Branding is public identity, so it is safe to read before sign-in on the
 * landing and authentication pages. Missing custom assets fall back to the
 * bundled green/blue identities.
 */
export function useBranding(): Branding {
  const remote = useQuery(api.admin.publicBranding);
  return remote ? { ...DEFAULT_BRANDING, ...remote } : DEFAULT_BRANDING;
}
