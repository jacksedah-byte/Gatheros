import { api } from "@/convex/_generated/api";
import { useQuery } from "convex/react";

export type Branding = {
  appName: string;
  companyName: string;
  tagline: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  iconUrl: string | null;
  primaryLogoUrl: string | null;
  circularLogoUrl: string | null;
  reversedLogoUrl: string | null;
  favicon32Url: string | null;
  appleTouchUrl: string | null;
  icon192Url: string | null;
  icon512Url: string | null;
  maskable512Url: string | null;
  emailHeaderUrl: string | null;
  socialShareUrl: string | null;
  updatedAt: number | null;
};

export const DEFAULT_BRANDING: Branding = {
  appName: "GatherOS",
  companyName: "The Gathering & Co.",
  tagline: "Enterprise operations & event management",
  logoUrl: null,
  faviconUrl: null,
  iconUrl: null,
  primaryLogoUrl: null,
  circularLogoUrl: null,
  reversedLogoUrl: null,
  favicon32Url: null,
  appleTouchUrl: null,
  icon192Url: null,
  icon512Url: null,
  maskable512Url: null,
  emailHeaderUrl: null,
  socialShareUrl: null,
  updatedAt: null,
};

/**
 * Branding is public identity, so it is safe to read before sign-in on the
 * landing and authentication pages. Missing custom assets fall back to the
 * bundled company logo.
 */
export function useBranding(): Branding {
  const remote = useQuery(api.admin.publicBranding);
  return remote ? { ...DEFAULT_BRANDING, ...remote } : DEFAULT_BRANDING;
}
