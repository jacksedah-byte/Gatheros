import { BrandMark } from "@/components/BrandMark";
import { useBranding } from "@/hooks/use-branding";
import { ArrowLeft, Compass } from "lucide-react";
import { Link } from "react-router";

export default function NotFound() {
  const { appName, companyName } = useBranding();
  return (
    <div className="flex min-h-screen flex-col bg-[#F2F6F3] text-[#10201B]">
      <header className="flex h-14 items-center border-b border-[#10201B]/10 px-5 md:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <BrandMark className="size-8 rounded-none" />
          <span>
            <span className="font-display block text-[13px] leading-none font-semibold tracking-tight">{appName}</span>
            <span className="mt-1 block text-[8px] tracking-[0.18em] text-[#10201B]/45 uppercase">{companyName}</span>
          </span>
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-16">
        <div className="w-full max-w-[560px]">
          <div className="mb-6 flex items-center gap-2 text-[9px] tracking-[0.2em] text-[#1F5F8B] uppercase">
            <Compass className="size-3.5" /> Path not found
          </div>
          <p className="font-mono text-[11px] text-[#10201B]/35">ERR / 404</p>
          <h1 className="font-display mt-2 text-[clamp(2.4rem,6vw,4.2rem)] leading-[0.98] font-semibold tracking-[-0.045em]">
            This record
            <br />
            <span className="text-[#10201B]/30">isn't here.</span>
          </h1>
          <p className="mt-5 max-w-[400px] text-[12px] leading-6 text-[#10201B]/55">
            The page may have moved, or the link may point to a record that has been archived. Return to the workspace overview or go back to the public site.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/dashboard" className="inline-flex h-10 items-center gap-2 bg-[#145C46] px-4 text-[10px] font-bold tracking-[0.12em] text-[#F2F6F3] uppercase transition-colors hover:bg-[#1A7257]">
              <ArrowLeft className="size-3.5" /> Workspace overview
            </Link>
            <Link to="/" className="inline-flex h-10 items-center border border-[#10201B]/15 px-4 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors hover:border-[#1F5F8B]/40">
              Public site
            </Link>
          </div>
        </div>
      </main>

      <footer className="border-t border-[#10201B]/10 px-5 py-4 text-[9px] tracking-wide text-[#10201B]/35 md:px-8">
        {appName} · Internal operating system · Access controlled
      </footer>
    </div>
  );
}
