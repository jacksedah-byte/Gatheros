import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { useAuth } from "@/hooks/use-auth";
import { ArrowLeft, ArrowRight, CircleDot, Loader2, Lock, Mail, ShieldCheck, UserRound } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

interface AuthProps {
  redirectAfterAuth?: string;
}

function resolveRedirectAfterAuth(returnTo: string | null, fallback = "/dashboard") {
  if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) {
    return returnTo;
  }
  return fallback;
}

function Auth({ redirectAfterAuth }: AuthProps = {}) {
  const { isLoading: authLoading, isAuthenticated, signIn } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = resolveRedirectAfterAuth(searchParams.get("returnTo"), redirectAfterAuth);
  const [step, setStep] = useState<"signIn" | { email: string }>("signIn");
  const [otp, setOtp] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      navigate(redirect, { replace: true });
    }
  }, [authLoading, isAuthenticated, navigate, redirect]);

  const handleEmailSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const formData = new FormData(event.currentTarget);
      await signIn("email-otp", formData);
      setStep({ email: formData.get("email") as string });
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not send a verification code. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const formData = new FormData(event.currentTarget);
      await signIn("email-otp", formData);
      navigate(redirect, { replace: true });
    } catch {
      setError("That verification code is not valid. Check the code and try again.");
      setOtp("");
      setIsLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await signIn("anonymous");
      navigate(redirect, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Guest sign-in is not available right now.");
      setIsLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-[#F2F0EC] text-[#17161a] lg:grid-cols-[1.05fr_0.95fr]">
      {/* editorial panel */}
      <aside className="relative hidden overflow-hidden bg-[#0d0c0f] text-[#F2F0EC] lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(242,240,236,0.055)_1px,transparent_1px),linear-gradient(to_bottom,rgba(242,240,236,0.055)_1px,transparent_1px)] [background-size:76px_76px]" />
          <div className="absolute right-[-18%] bottom-[-12%] h-[520px] w-[520px] rounded-full bg-[#30203F] blur-[130px]" />
          <div className="absolute top-[8%] left-[-12%] h-[300px] w-[300px] rounded-full bg-[#76528F]/20 blur-[110px]" />
        </div>

        <div className="relative p-10">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center bg-[#B49A70] font-display text-[11px] font-bold text-[#17130d]">G/C</span>
            <span>
              <span className="font-display block text-[13px] leading-none font-semibold tracking-tight">GatherOS</span>
              <span className="mt-1 block text-[8px] tracking-[0.18em] text-[#F2F0EC]/45 uppercase">The Gathering &amp; Co.</span>
            </span>
          </Link>
        </div>

        <div className="relative px-10 pb-12">
          <div className="mb-8 flex items-center gap-3">
            <span className="h-px w-8 bg-[#B49A70]" />
            <span className="text-[9px] tracking-[0.24em] text-[#B49A70] uppercase">Internal operating system</span>
          </div>
          <h1 className="font-display max-w-[540px] text-[clamp(2.2rem,4vw,3.6rem)] leading-[0.98] font-semibold tracking-[-0.04em]">
            The room is
            <br />
            <span className="text-[#F2F0EC]/30">already</span>
            <br />
            in the system.
          </h1>
          <p className="mt-6 max-w-[420px] text-[12px] leading-6 text-[#F2F0EC]/50">
            Projects, events, properties, money, suppliers, guests and the history of every decision — connected in one operating record.
          </p>

          <div className="mt-10 grid max-w-[440px] grid-cols-2 gap-px border border-white/10 bg-white/10">
            {[
              "Role-based access",
              "Audit trail",
              "Real relational records",
              "Demonstration data labelled",
            ].map((item) => (
              <div key={item} className="flex items-center gap-2 bg-[#141317] px-3 py-3 text-[10px] text-[#F2F0EC]/65">
                <CircleDot className="size-2.5 text-[#B49A70]" /> {item}
              </div>
            ))}
          </div>
        </div>

        <div className="relative border-t border-white/8 px-10 py-4 text-[9px] tracking-wide text-[#F2F0EC]/30">
          Nairobi, Kenya · Africa/Nairobi · KES
        </div>
      </aside>

      {/* form panel */}
      <main className="flex min-h-screen flex-col">
        <div className="flex items-center justify-between px-5 py-4 lg:px-10">
          <Link to="/" className="flex items-center gap-1.5 text-[10px] text-[#17161a]/50 transition-colors hover:text-[#17161a]">
            <ArrowLeft className="size-3" /> Back to GatherOS
          </Link>
          <span className="hidden text-[9px] tracking-[0.16em] text-[#17161a]/35 uppercase sm:block">Authorised access only</span>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 py-8 lg:px-12">
          <div className="w-full max-w-[400px]">
            <div className="mb-8 lg:hidden">
              <Link to="/" className="flex items-center gap-2.5">
                <span className="flex size-8 items-center justify-center bg-[#B49A70] font-display text-[11px] font-bold text-[#17130d]">G/C</span>
                <span className="font-display text-[14px] font-semibold">GatherOS</span>
              </Link>
            </div>

            <div className="mb-7 flex items-center gap-2 text-[9px] tracking-[0.18em] text-[#76528F] uppercase">
              <Lock className="size-3" /> {step === "signIn" ? "Company sign-in" : "Verify your email"}
            </div>

            {step === "signIn" ? (
              <>
                <h2 className="font-display text-[clamp(1.8rem,3vw,2.3rem)] leading-[1.05] font-semibold tracking-[-0.035em]">
                  Enter the
                  <br />
                  workspace.
                </h2>
                <p className="mt-3 text-[12px] leading-6 text-[#17161a]/55">
                  Use your company email. We will send a six-digit code — no password to manage. New accounts are created on first verification.
                </p>

                <form onSubmit={handleEmailSubmit} className="mt-7 space-y-3">
                  <div>
                    <label htmlFor="email" className="mb-1.5 block text-[10px] font-semibold tracking-wide text-[#17161a]/70 uppercase">
                      Email address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#17161a]/30" />
                      <Input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@thegathering.co.ke"
                        required
                        disabled={isLoading}
                        className="h-11 rounded-none border-[#17161a]/15 bg-[#faf8f4] pl-9 text-[12px] focus-visible:border-[#76528F] focus-visible:ring-[#76528F]/15"
                      />
                    </div>
                  </div>
                  {error && (
                    <p className="border border-red-900/15 bg-red-900/5 px-3 py-2 text-[10px] leading-4 text-red-800" role="alert">
                      {error}
                    </p>
                  )}
                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="h-11 w-full gap-2 rounded-none bg-[#30203F] text-[10px] font-bold tracking-[0.12em] text-[#F2F0EC] uppercase hover:bg-[#3f2b52]"
                  >
                    {isLoading ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-3.5" />}
                    {isLoading ? "Sending code…" : "Send verification code"}
                  </Button>
                </form>

                <div className="my-6 flex items-center gap-3">
                  <span className="h-px flex-1 bg-[#17161a]/12" />
                  <span className="text-[9px] tracking-[0.16em] text-[#17161a]/35 uppercase">or evaluate</span>
                  <span className="h-px flex-1 bg-[#17161a]/12" />
                </div>

                <button
                  type="button"
                  onClick={handleGuestLogin}
                  disabled={isLoading}
                  className="group flex w-full items-center justify-between border border-[#17161a]/15 px-4 py-3 text-left transition-colors hover:border-[#76528F]/50 hover:bg-[#76528F]/4 disabled:opacity-60"
                >
                  <span className="flex items-center gap-3">
                    <UserRound className="size-4 text-[#76528F]" />
                    <span>
                      <span className="block text-[11px] font-medium">Continue as guest</span>
                      <span className="mt-0.5 block text-[9px] leading-4 text-[#17161a]/45">Open the demonstration workspace with an assigned operating role.</span>
                    </span>
                  </span>
                  <ArrowRight className="size-3.5 shrink-0 text-[#17161a]/30 transition-transform group-hover:translate-x-0.5" />
                </button>

                <p className="mt-6 text-[9px] leading-4 text-[#17161a]/40">
                  Access is limited to invited team members. Permissions are assigned server-side by role, and all record changes are attributed and retained in the audit trail.
                </p>
              </>
            ) : (
              <>
                <h2 className="font-display text-[clamp(1.8rem,3vw,2.3rem)] leading-[1.05] font-semibold tracking-[-0.035em]">
                  Check your inbox.
                </h2>
                <p className="mt-3 text-[12px] leading-6 text-[#17161a]/55">
                  We sent a six-digit code to <strong className="font-semibold text-[#17161a]">{step.email}</strong>. Enter it below to open GatherOS.
                </p>

                <form onSubmit={handleOtpSubmit} className="mt-7 space-y-4">
                  <input type="hidden" name="email" value={step.email} />
                  <input type="hidden" name="code" value={otp} />
                  <div>
                    <label className="mb-2 block text-[10px] font-semibold tracking-wide text-[#17161a]/70 uppercase">Verification code</label>
                    <InputOTP
                      value={otp}
                      onChange={setOtp}
                      maxLength={6}
                      disabled={isLoading}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && otp.length === 6 && !isLoading) {
                          const form = (event.target as HTMLElement).closest("form");
                          form?.requestSubmit();
                        }
                      }}
                    >
                      <InputOTPGroup>
                        {Array.from({ length: 6 }).map((_, index) => (
                          <InputOTPSlot key={index} index={index} />
                        ))}
                      </InputOTPGroup>
                    </InputOTP>
                  </div>
                  {error && (
                    <p className="border border-red-900/15 bg-red-900/5 px-3 py-2 text-[10px] leading-4 text-red-800" role="alert">
                      {error}
                    </p>
                  )}
                  <Button
                    type="submit"
                    disabled={isLoading || otp.length !== 6}
                    className="h-11 w-full gap-2 rounded-none bg-[#30203F] text-[10px] font-bold tracking-[0.12em] text-[#F2F0EC] uppercase hover:bg-[#3f2b52]"
                  >
                    {isLoading ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-3.5" />}
                    {isLoading ? "Verifying…" : "Verify and continue"}
                  </Button>
                </form>

                <div className="mt-5 text-[10px] text-[#17161a]/45">
                  <button type="button" onClick={() => { setStep("signIn"); setError(null); setOtp(""); }} className="underline underline-offset-2 hover:text-[#17161a]">
                    Use a different email or resend the code
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="border-t border-[#17161a]/10 px-5 py-4 text-[9px] leading-4 text-[#17161a]/35 lg:px-10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>GatherOS · The Gathering &amp; Co. · Internal operating system</span>
            <span className="flex items-center gap-1.5"><ShieldCheck className="size-3" /> Server-enforced access · Audit trail active</span>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function AuthPage(props: AuthProps) {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[#F2F0EC] text-[10px] tracking-[0.18em] text-[#17161a]/40 uppercase">Preparing sign-in…</div>}>
      <Auth {...props} />
    </Suspense>
  );
}
