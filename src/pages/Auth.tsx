import { BrandMark } from "@/components/BrandMark";
import { Watermark } from "@/components/public/Watermark";
import { useBranding } from "@/hooks/use-branding";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/convex/_generated/api";
import { useMutation } from "convex/react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleDot,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

interface AuthProps {
  redirectAfterAuth?: string;
}

function resolveRedirectAfterAuth(
  returnTo: string | null,
  fallback = "/dashboard",
) {
  if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) {
    return returnTo;
  }
  return fallback;
}

function Auth({ redirectAfterAuth }: AuthProps = {}) {
  const { appName, companyName } = useBranding();
  const { isLoading: authLoading, isAuthenticated, signIn } = useAuth();
  const requestAccess = useMutation(api.access.requestAccess);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = resolveRedirectAfterAuth(
    searchParams.get("returnTo"),
    redirectAfterAuth,
  );
  const [step, setStep] = useState<"signIn" | { email: string }>("signIn");
  const [otp, setOtp] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const [requestName, setRequestName] = useState("");
  const [requestEmail, setRequestEmail] = useState("");
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestMessage, setRequestMessage] = useState<string | null>(null);
  const [deniedEmail, setDeniedEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      navigate(redirect, { replace: true });
    }
  }, [authLoading, isAuthenticated, navigate, redirect]);

  const handleEmailSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    setDeniedEmail(null);
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "");
    // The provider library needs an absolute redirect. Send the address of this
    // app so it never has to read SITE_URL on the server.
    formData.set("redirectTo", `${window.location.origin}${redirect}`);
    try {
      await signIn("email-otp", formData);
      setStep({ email });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "We could not send a verification code. Please try again.";
      setError(message);
      setDeniedEmail(email);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAccessRequest = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setRequestBusy(true);
    setError(null);
    try {
      const status = await requestAccess({
        email: requestEmail || deniedEmail || "",
        name: requestName || undefined,
      });
      setRequestMessage(
        status.status === "approved"
          ? "This email is already approved. Request a sign-in code above."
          : status.status === "active"
            ? "This email already has an active account. Request a sign-in code above."
            : "Request sent. A super administrator will review it and assign your role and access before a sign-in code is issued.",
      );
      setRequestOpen(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "We could not send the access request.",
      );
    } finally {
      setRequestBusy(false);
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
    } catch (err) {
      // Only say "invalid code" when the code really was the problem. Any
      // other failure is a server fault and must not blame the code.
      const reason = err instanceof Error ? err.message : "";
      const codeProblem =
        !reason ||
        /could not verify code|invalid|expired|matching `?email|too many/i.test(
          reason,
        );
      setError(
        codeProblem
          ? "That verification code is not valid or has expired. Request a new code and try again."
          : `Sign-in could not finish: ${reason}`,
      );
      setOtp("");
      setIsLoading(false);
    }
  };

  return (
    <div className="relative grid min-h-screen overflow-hidden bg-[#F4F9F6] text-[#0B211A] lg:grid-cols-[1.06fr_0.94fr]">
      <Watermark placement="sign_in" />
      <aside className="relative hidden overflow-hidden bg-[#061A14] text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="absolute inset-0 grid-veil" />
          <div className="absolute -top-32 left-[-12%] size-[520px] rounded-full bg-[#0E7A5C]/28 blur-[140px]" />
          <div className="absolute right-[-18%] bottom-[-12%] size-[540px] rounded-full bg-[#155F8D]/30 blur-[150px]" />
          <div className="absolute top-[38%] right-[12%] size-48 rounded-full bg-[#72DCB6]/10 blur-[80px]" />
        </div>

        <div className="relative flex h-20 items-center justify-between px-8 xl:px-12">
          <Link to="/" className="group flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-white/[0.07] ring-1 ring-white/10 transition-transform duration-300 group-hover:-rotate-3">
              <BrandMark className="size-7 rounded-lg" />
            </span>
            <span>
              <span className="font-display block text-[14px] leading-none font-semibold tracking-[-0.025em]">
                {appName}
              </span>
              <span className="mt-1.5 block text-[10.5px] tracking-[0.04em] text-white/55">
                {companyName}
              </span>
            </span>
          </Link>
        </div>

        <div className="relative px-8 pb-10 xl:px-12 xl:pb-14">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          >
            <h1 className="font-display max-w-[590px] text-[clamp(2.6rem,4.3vw,4.4rem)] leading-[0.94] font-semibold tracking-[-0.05em]">
              The work behind the event,
              <span className="mt-1 block text-gradient">in one place.</span>
            </h1>
            <p className="mt-6 max-w-[470px] text-[14.5px] leading-7 text-white/70">
              Projects, venues, money, suppliers, guests and approval history
              stay on the same record. Sign in to pick up where the team left
              off.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.85,
              delay: 0.16,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="mt-10 max-w-[520px] rounded-2xl border border-white/[0.09] bg-white/[0.045] p-4 backdrop-blur-sm"
          >
            <div className="flex items-center justify-between border-b border-white/[0.075] pb-3">
              <div className="flex items-center gap-2">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#72DCB6] opacity-40" />
                  <span className="relative inline-flex size-2 rounded-full bg-[#72DCB6]" />
                </span>
                <span className="text-[11px] font-semibold text-white/70">
                  Today's position
                </span>
              </div>
              <span className="rounded-full bg-[#8CE6C3]/10 px-2 py-0.5 text-[10.5px] font-semibold text-[#A3EAD0]">
                Live
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                { label: "Delivery", value: "On track" },
                { label: "Decisions", value: "03 open" },
                { label: "Audit", value: "Current" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5"
                >
                  <p className="text-[10.5px] text-white/55">{item.label}</p>
                  <p className="mt-1 text-[12px] font-semibold text-white/85">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>

          <div className="mt-7 grid max-w-[520px] grid-cols-2 gap-x-6 gap-y-3">
            {[
              "Role-based access",
              "Append-only audit trail",
              "Connected operational records",
              "Departmental accountability",
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-2 text-[12px] text-white/65"
              >
                <span className="flex size-4 items-center justify-center rounded-full bg-[#8CE6C3]/10">
                  <Check className="size-2.5 text-[#8CE6C3]" />
                </span>
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center justify-between border-t border-white/[0.075] px-8 py-4 text-[10.5px] text-white/45 xl:px-12">
          <span>Nairobi, Kenya</span>
          <span className="flex items-center gap-2">
            <CircleDot className="size-2.5 text-[#8CE6C3]/55" /> Server-enforced
            access
          </span>
        </div>
      </aside>

      <main className="relative flex min-h-screen flex-col">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_75%_5%,rgba(21,95,141,0.06),transparent_30rem)]"
          aria-hidden
        />
        <div className="relative flex items-center justify-between px-5 py-4 lg:px-10">
          <Link
            to="/"
            className="flex items-center gap-1.5 text-[12px] font-medium text-[#0B211A]/60 transition-colors hover:text-[#0B211A]"
          >
            <ArrowLeft className="size-3" /> Back to {appName}
          </Link>
          <span className="hidden text-[10.5px] text-[#0B211A]/50 sm:block">
            Authorised access only
          </span>
        </div>

        <div className="relative flex flex-1 items-center justify-center px-5 py-8 lg:px-12">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[460px]"
          >
            <div className="mb-7 lg:hidden">
              <Link to="/" className="flex items-center gap-3">
                <BrandMark className="size-9 rounded-xl" />
                <span>
                  <span className="font-display block text-[14px] font-semibold">
                    {appName}
                  </span>
                  <span className="mt-1 block text-[10.5px] text-[#0B211A]/55">
                    {companyName}
                  </span>
                </span>
              </Link>
            </div>

            <div className="panel-shadow rounded-[1.75rem] border border-[#0B211A]/8 bg-white/80 p-5 backdrop-blur-sm sm:p-8">
              {step === "signIn" ? (
                <>
                  <span className="flex size-10 items-center justify-center rounded-xl bg-[#155F8D]/[0.07] text-[#155F8D]">
                    <Lock className="size-4" />
                  </span>
                  <h2 className="font-display mt-5 text-[clamp(1.9rem,3.3vw,2.55rem)] leading-[1.02] font-semibold tracking-[-0.04em]">
                    Sign in
                  </h2>
                  <p className="mt-3 text-[13.5px] leading-6 text-[#0B211A]/65">
                    Use your company email. We&apos;ll send a six-digit code;
                    there is no password to manage. New accounts need approval
                    from a super administrator before a code is issued.
                  </p>

                  <form onSubmit={handleEmailSubmit} className="mt-6 space-y-4">
                    <div>
                      <label
                        htmlFor="email"
                        className="mb-2 block text-[12px] font-semibold text-[#0B211A]/75"
                      >
                        Email address
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#0B211A]/28" />
                        <Input
                          id="email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          placeholder="you@thegathering.co.ke"
                          required
                          disabled={isLoading}
                          className="h-12 rounded-xl border-[#0B211A]/10 bg-[#F7FBF8] pl-10 text-[12.5px] shadow-none placeholder:text-[#0B211A]/25 focus-visible:border-[#0B6B4F]/45 focus-visible:bg-white"
                        />
                      </div>
                    </div>
                    {error && (
                      <p
                        className="rounded-xl border border-red-900/10 bg-red-500/[0.055] px-3.5 py-2.5 text-[10.5px] leading-5 text-red-800"
                        role="alert"
                      >
                        {error}
                      </p>
                    )}
                    <Button
                      type="submit"
                      disabled={isLoading}
                      className="group h-12 w-full gap-2 rounded-xl border-[#0B6B4F]/50 bg-[linear-gradient(135deg,#0B6B4F,#0E7358)] text-[13px] font-semibold text-white shadow-[0_14px_30px_-18px_rgba(11,107,79,0.9)]"
                    >
                      {isLoading ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <ArrowRight className="size-3.5" />
                      )}
                      {isLoading ? "Sending code…" : "Send verification code"}
                    </Button>
                  </form>

                  <div className="mt-5 border-t border-[#0B211A]/8 pt-4">
                    {requestMessage ? (
                      <p className="rounded-xl border border-[#0B6B4F]/15 bg-[#0B6B4F]/[0.06] px-3.5 py-2.5 text-[11px] leading-5 text-[#0B6B4F]">
                        {requestMessage}
                      </p>
                    ) : requestOpen ? (
                      <form onSubmit={handleAccessRequest} className="space-y-3">
                        <div>
                          <p className="text-[12px] font-semibold text-[#0B211A]/80">
                            Request workspace access
                          </p>
                          <p className="mt-1 text-[11px] leading-5 text-[#0B211A]/55">
                            A super administrator will review the request and
                            assign your role before any sign-in code is sent.
                          </p>
                        </div>
                        <Input
                          value={requestName}
                          onChange={(event) => setRequestName(event.target.value)}
                          placeholder="Your full name"
                          className="h-10 rounded-xl border-[#0B211A]/10 bg-[#F7FBF8] text-[12px] shadow-none"
                        />
                        <Input
                          type="email"
                          required
                          value={requestEmail}
                          onChange={(event) => setRequestEmail(event.target.value)}
                          placeholder="you@company.com"
                          className="h-10 rounded-xl border-[#0B211A]/10 bg-[#F7FBF8] text-[12px] shadow-none"
                        />
                        <div className="flex gap-2">
                          <Button
                            type="submit"
                            size="sm"
                            disabled={requestBusy}
                            className="gap-1.5"
                          >
                            {requestBusy ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <UserPlus className="size-3.5" />
                            )}
                            {requestBusy ? "Sending…" : "Send request"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setRequestOpen(false)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setRequestEmail(deniedEmail ?? "");
                          setRequestOpen(true);
                          setError(null);
                        }}
                        className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#155F8D] underline underline-offset-4 transition-colors hover:text-[#0B6B4F]"
                      >
                        <UserPlus className="size-3.5" /> Need access? Request
                        approval
                      </button>
                    )}
                  </div>

                  <p className="mt-4 text-[11.5px] leading-5 text-[#0B211A]/55">
                    Permissions are assigned server-side by role. Every record
                    change is attributed in the audit trail.
                  </p>
                </>
              ) : (
                <>
                  <h2 className="font-display mt-5 text-[clamp(1.9rem,3.3vw,2.55rem)] leading-[1.02] font-semibold tracking-[-0.045em]">
                    Check your inbox.
                  </h2>
                  <p className="mt-3 text-[13.5px] leading-6 text-[#0B211A]/65">
                    We sent a six-digit code to{" "}
                    <strong className="font-semibold text-[#0B211A]">
                      {step.email}
                    </strong>
                    . Enter it below to open {appName}.
                  </p>

                  <form onSubmit={handleOtpSubmit} className="mt-6 space-y-4">
                    <input type="hidden" name="email" value={step.email} />
                    <input type="hidden" name="code" value={otp} />
                    <div>
                      <label className="mb-2 block text-[12px] font-semibold text-[#0B211A]/75">
                        Verification code
                      </label>
                      <InputOTP
                        value={otp}
                        onChange={setOtp}
                        maxLength={6}
                        disabled={isLoading}
                        containerClassName="gap-1 sm:gap-2"
                        onKeyDown={(event) => {
                          if (
                            event.key === "Enter" &&
                            otp.length === 6 &&
                            !isLoading
                          ) {
                            const form = (event.target as HTMLElement).closest(
                              "form",
                            );
                            form?.requestSubmit();
                          }
                        }}
                      >
                        <InputOTPGroup>
                          {Array.from({ length: 6 }).map((_, index) => (
                            <InputOTPSlot
                              key={index}
                              index={index}
                              className="h-12 w-9 rounded-xl border border-[#0B211A]/10 bg-[#F7FBF8] text-base font-semibold shadow-none first:rounded-l-xl last:rounded-r-xl data-[active=true]:border-[#0B6B4F]/45 data-[active=true]:bg-white sm:w-11"
                            />
                          ))}
                        </InputOTPGroup>
                      </InputOTP>
                    </div>
                    {error && (
                      <p
                        className="rounded-xl border border-red-900/10 bg-red-500/[0.055] px-3.5 py-2.5 text-[10.5px] leading-5 text-red-800"
                        role="alert"
                      >
                        {error}
                      </p>
                    )}
                    <Button
                      type="submit"
                      disabled={isLoading || otp.length !== 6}
                      className="h-12 w-full gap-2 rounded-xl border-[#0B6B4F]/50 bg-[linear-gradient(135deg,#0B6B4F,#0E7358)] text-[13px] font-semibold text-white shadow-[0_14px_30px_-18px_rgba(11,107,79,0.9)]"
                    >
                      {isLoading ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <ShieldCheck className="size-3.5" />
                      )}
                      {isLoading ? "Verifying…" : "Verify and continue"}
                    </Button>
                  </form>

                  <div className="mt-5 text-[11.5px] text-[#0B211A]/60">
                    <button
                      type="button"
                      onClick={() => {
                        setStep("signIn");
                        setError(null);
                        setOtp("");
                      }}
                      className="underline underline-offset-4 transition-colors hover:text-[#0B211A]"
                    >
                      Use a different email or resend the code
                    </button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>

        <div className="relative border-t border-[#0B211A]/7 px-5 py-4 text-[11.5px] leading-5 text-[#0B211A]/60 lg:px-10">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <span>
              © {new Date().getFullYear()} {companyName}. All rights reserved.
            </span>
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <a
                href="mailto:hello@thegatheringandco.online"
                className="inline-flex items-center gap-1.5 transition-colors hover:text-[#0B211A]"
              >
                <Mail className="size-3" /> hello@thegatheringandco.online
              </a>
              <a
                href="mailto:admin@thegatheringandco.online"
                className="inline-flex items-center gap-1.5 transition-colors hover:text-[#0B211A]"
              >
                <Mail className="size-3" /> admin@thegatheringandco.online
              </a>
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function AuthPage(props: AuthProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F4F9F6] text-[13px] text-[#0B211A]/55">
          Preparing sign-in…
        </div>
      }
    >
      <Auth {...props} />
    </Suspense>
  );
}
