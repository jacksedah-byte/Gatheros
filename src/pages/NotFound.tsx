import { ArrowLeft, Compass } from "lucide-react";
import { Link } from "react-router";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F2F0EC] text-[#17161a]">
      <header className="flex h-14 items-center border-b border-[#17161a]/10 px-5 md:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center bg-[#B49A70] font-display text-[11px] font-bold text-[#17130d]">G/C</span>
          <span>
            <span className="font-display block text-[13px] leading-none font-semibold tracking-tight">GatherOS</span>
            <span className="mt-1 block text-[8px] tracking-[0.18em] text-[#17161a]/45 uppercase">The Gathering &amp; Co.</span>
          </span>
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-16">
        <div className="w-full max-w-[560px]">
          <div className="mb-6 flex items-center gap-2 text-[9px] tracking-[0.2em] text-[#76528F] uppercase">
            <Compass className="size-3.5" /> Path not found
          </div>
          <p className="font-mono text-[11px] text-[#17161a]/35">ERR / 404</p>
          <h1 className="font-display mt-2 text-[clamp(2.4rem,6vw,4.2rem)] leading-[0.98] font-semibold tracking-[-0.045em]">
            This record
            <br />
            <span className="text-[#17161a]/30">isn't here.</span>
          </h1>
          <p className="mt-5 max-w-[400px] text-[12px] leading-6 text-[#17161a]/55">
            The page may have moved, or the link may point to a record that has been archived. Return to the workspace overview or go back to the public site.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/dashboard" className="inline-flex h-10 items-center gap-2 bg-[#30203F] px-4 text-[10px] font-bold tracking-[0.12em] text-[#F2F0EC] uppercase transition-colors hover:bg-[#3f2b52]">
              <ArrowLeft className="size-3.5" /> Workspace overview
            </Link>
            <Link to="/" className="inline-flex h-10 items-center border border-[#17161a]/15 px-4 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors hover:border-[#76528F]/40">
              Public site
            </Link>
          </div>
        </div>
      </main>

      <footer className="border-t border-[#17161a]/10 px-5 py-4 text-[9px] tracking-wide text-[#17161a]/35 md:px-8">
        GatherOS · Internal operating system · Access controlled
      </footer>
    </div>
  );
}
