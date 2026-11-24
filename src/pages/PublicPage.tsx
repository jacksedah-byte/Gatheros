import { PublicPageRenderer } from "@/components/public/PublicPageRenderer";
import { api } from "@/convex/_generated/api";
import { useQuery } from "convex/react";
import { useNavigate, useParams } from "react-router";
import NotFound from "./NotFound";

export default function PublicPage() {
  const { slug } = useParams();
  const page = useQuery(api.studio.publicPage, { slug: slug ?? "" });
  const navigate = useNavigate();

  if (page === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF6F0]">
        <p className="animate-pulse text-[10px] font-semibold tracking-[0.18em] text-[#1F3954]/45 uppercase">
          Opening the page…
        </p>
      </div>
    );
  }
  if (!page) return <NotFound />;
  return (
    <PublicPageRenderer
      page={page as unknown as import("@/lib/studio-content").StudioPage}
      onCta={() => navigate("/auth?returnTo=/dashboard")}
    />
  );
}
