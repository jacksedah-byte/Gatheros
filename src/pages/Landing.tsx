import { PublicPageRenderer } from "@/components/public/PublicPageRenderer";
import { api } from "@/convex/_generated/api";
import { DEFAULT_LANDING_PAGE } from "@/lib/studio-content";
import { useMutation, useQuery } from "convex/react";
import { useEffect } from "react";
import { useNavigate } from "react-router";

/**
 * The public landing page is a published Studio page. The bundled defaults keep
 * the page useful on a fresh deployment; the idempotent seed then stores them so
 * every later change is made through Studio.
 */
export default function Landing() {
  const page = useQuery(api.studio.publicPage, { slug: "home" });
  const ensureSeed = useMutation(api.studio.ensureSeed);
  const navigate = useNavigate();

  useEffect(() => {
    void ensureSeed().catch(() => {
      // The published page remains readable if seeding is temporarily unavailable.
    });
  }, [ensureSeed]);

  return (
    <PublicPageRenderer
      page={(page as unknown as typeof DEFAULT_LANDING_PAGE) ?? DEFAULT_LANDING_PAGE}
      onCta={() => navigate("/auth?returnTo=/dashboard")}
    />
  );
}
