import { BrandMark } from "@/components/BrandMark";
import { useBranding } from "@/hooks/use-branding";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Link } from "react-router";

export default function NotFound() {
  const { appName, companyName } = useBranding();
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#061A14] text-white">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute inset-0 grid-veil" />
        <div className="absolute -top-40 left-[15%] size-[520px] rounded-full bg-[#0E7A5C]/22 blur-[140px]" />
        <div className="absolute right-[-10%] bottom-[-20%] size-[520px] rounded-full bg-[#155F8D]/24 blur-[150px]" />
      </div>

      <header className="relative flex h-20 items-center justify-between border-b border-white/[0.075] px-5 md:px-8">
        <Link to="/" className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl bg-white/[0.07] ring-1 ring-white/10">
            <BrandMark className="size-7 rounded-lg" />
          </span>
          <span>
            <span className="font-display block text-[14px] leading-none font-semibold tracking-[-0.025em]">
              {appName}
            </span>
            <span className="mt-1.5 block text-[10.5px] text-white/55">
              {companyName}
            </span>
          </span>
        </Link>
        <Link
          to="/dashboard"
          className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/12 bg-white/[0.06] px-3.5 text-[12px] font-medium text-white/75 transition-colors hover:bg-white/[0.1] hover:text-white"
        >
          Workspace <ArrowUpRight className="size-3.5" />
        </Link>
      </header>

      <main className="relative flex flex-1 items-center justify-center px-5 py-16">
        <div className="w-full max-w-[760px]">
          <p
            aria-hidden
            className="font-display mt-5 bg-gradient-to-b from-white/18 to-white/[0.025] bg-clip-text text-[clamp(6rem,20vw,13rem)] leading-[0.72] font-semibold tracking-[-0.09em] text-transparent select-none"
          >
            404
          </p>

          <h1 className="font-display mt-7 text-[clamp(2.3rem,5vw,4rem)] leading-[0.98] font-semibold tracking-[-0.055em]">
            This record
            <span className="block text-gradient">isn&apos;t here.</span>
          </h1>
          <p className="mt-5 max-w-[500px] text-[14px] leading-7 text-white/70">
            The page may have moved, or the link may point to a record that has
            been archived. Go back to the workspace overview or return to the
            public site.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/dashboard"
              className="group inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-[13px] font-semibold text-[#082219] transition-all hover:-translate-y-0.5 hover:bg-[#F3FBF7]"
            >
              <ArrowLeft className="size-3.5" /> Workspace overview
            </Link>
            <Link
              to="/"
              className="inline-flex h-11 items-center rounded-xl border border-white/15 bg-white/[0.06] px-5 text-[13px] font-medium text-white/75 transition-all hover:-translate-y-0.5 hover:bg-white/[0.1] hover:text-white"
            >
              Public site
            </Link>
          </div>
        </div>
      </main>

      <footer className="relative border-t border-white/[0.075] px-5 py-4 text-[11.5px] text-white/55 md:px-8">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <span>
            © {new Date().getFullYear()} {companyName}. All rights reserved.
          </span>
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a
              href="mailto:hello@thegatheringandco.online"
              className="transition-colors hover:text-white"
            >
              hello@thegatheringandco.online
            </a>
            <a
              href="mailto:admin@thegatheringandco.online"
              className="transition-colors hover:text-white"
            >
              admin@thegatheringandco.online
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
