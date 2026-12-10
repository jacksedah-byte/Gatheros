import { StudioBlocks } from "@/components/public/PublicPageRenderer";
import { Panel } from "@/components/app/primitives";
import { api } from "@/convex/_generated/api";
import { useQuery } from "convex/react";
import { useParams } from "react-router";
import { useNavigate } from "react-router";

const STYLE = {
  "--brand-navy": "#1F3954",
  "--brand-green": "#33CC7A",
  "--brand-deep": "#172C42",
  "--brand-paper": "#FAF6F0",
  "--brand-sand": "#EFE7DC",
} as React.CSSProperties;

export default function InternalPage() {
  const { slug } = useParams();
  const page = useQuery(api.studio.internalPage, { slug: slug ?? "" });
  const navigate = useNavigate();

  if (page === undefined) {
    return <div className="h-72 animate-pulse rounded-2xl border border-border bg-card" />;
  }
  if (!page) {
    return (
      <Panel title="Page unavailable">
        <p className="text-[12px] text-muted-foreground">
          This guide is not published, or your role does not have access to it.
        </p>
      </Panel>
    );
  }
  return (
    <div style={STYLE} className="overflow-hidden rounded-2xl border border-border bg-[var(--brand-paper)]">
      <StudioBlocks
        page={page as unknown as import("@/lib/studio-content").StudioPage}
        onCta={() => navigate("/dashboard")}
      />
    </div>
  );
}
