import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusPill } from "@/components/app/primitives";
import { api } from "@/convex/_generated/api";
import { dateTime } from "@/lib/format";
import { useAction, useQuery } from "convex/react";
import { KeyRound, ShieldCheck } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export function MfaSelfService() {
  const status = useQuery(api.securityInternal.status);
  const begin = useAction(api.security.beginEnrollment);
  const confirm = useAction(api.security.confirmEnrollment);
  const verify = useAction(api.security.verify);
  const [setup, setSetup] = useState<{
    secret: string;
    otpauth: string;
  } | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!setup?.otpauth) return;
    void QRCode.toDataURL(setup.otpauth, {
      margin: 1,
      width: 190,
      color: { dark: "#103F2F", light: "#FFFFFF" },
    }).then(setQr);
  }, [setup]);

  if (!status)
    return (
      <p className="text-xs text-muted-foreground">Loading security status…</p>
    );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-secondary/25 px-3 py-2.5">
        <ShieldCheck className="size-4 text-[#0B6B4F] dark:text-[#8CE6C3]" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold">
            {status.enrolled
              ? "Authenticator enrolled"
              : "Protect your account"}
          </p>
          <p className="text-[10.5px] text-muted-foreground">
            {status.activeSession
              ? `Verified until ${dateTime(status.sessionExpiresAt)}`
              : status.requireMfaForPrivileged
                ? "Verification is required for privileged actions."
                : "Optional until privileged enforcement is enabled."}
          </p>
        </div>
        <StatusPill
          value={
            status.activeSession
              ? "active"
              : status.enrolled
                ? "pending"
                : "not_required"
          }
        />
      </div>

      {!status.enrolled && !setup && (
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const result = await begin({});
              if (result.alreadyEnrolled)
                toast.success("Authenticator already enrolled");
              else if (result.secret && result.otpauth)
                setSetup({ secret: result.secret, otpauth: result.otpauth });
            } catch (error) {
              toast.error(
                error instanceof Error
                  ? error.message
                  : "Could not start setup",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <KeyRound className="size-3.5" /> Set up authenticator
        </Button>
      )}

      {setup && !status.enrolled && (
        <div className="space-y-3 rounded-xl border border-border p-3">
          {qr && (
            <img
              src={qr}
              alt="Authenticator QR code"
              className="mx-auto size-36 rounded-lg border border-border bg-white p-1"
            />
          )}
          <code className="block overflow-x-auto rounded-lg border border-border bg-secondary/40 px-2 py-1.5 font-mono text-[10.5px]">
            {setup.secret}
          </code>
          <div className="flex items-end gap-2">
            <div className="space-y-1">
              <Label className="text-[10.5px]">Six-digit code</Label>
              <Input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                inputMode="numeric"
                maxLength={6}
                className="h-8 w-28 font-mono tracking-[0.2em]"
              />
            </div>
            <Button
              size="sm"
              disabled={code.length !== 6 || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await confirm({ code });
                  toast.success("Authenticator enrolled");
                  setSetup(null);
                  setCode("");
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : "Could not verify code",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              Confirm
            </Button>
          </div>
        </div>
      )}

      {status.enrolled && !status.activeSession && (
        <div className="flex items-end gap-2">
          <div className="space-y-1">
            <Label className="text-[10.5px]">Authenticator code</Label>
            <Input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              inputMode="numeric"
              maxLength={6}
              className="h-8 w-28 font-mono tracking-[0.2em]"
              placeholder="000000"
            />
          </div>
          <Button
            size="sm"
            disabled={code.length !== 6 || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await verify({ code });
                toast.success("Identity verified for 30 minutes");
                setCode("");
              } catch (error) {
                toast.error(
                  error instanceof Error
                    ? error.message
                    : "Could not verify code",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            Verify
          </Button>
        </div>
      )}

      <p className="text-[10.5px] leading-4 text-muted-foreground">
        Use any TOTP authenticator app. Recovery support is handled by a super
        administrator.
      </p>
    </div>
  );
}
