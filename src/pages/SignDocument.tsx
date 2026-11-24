import { BrandMark } from "@/components/BrandMark";
import { Watermark } from "@/components/public/Watermark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/convex/_generated/api";
import { dateTime } from "@/lib/format";
import { useMutation, useQuery } from "convex/react";
import {
  CheckCircle2,
  Download,
  FileText,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { toast } from "sonner";

export default function SignDocument() {
  const { token = "" } = useParams();
  const data = useQuery(api.documents.signingData, token ? { token } : "skip");
  const markViewed = useMutation(api.documents.markViewed);
  const sign = useMutation(api.documents.signDocument);
  const decline = useMutation(api.documents.declineDocument);
  const [name, setName] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [declined, setDeclined] = useState(false);

  useEffect(() => {
    if (!token) return;
    void markViewed({ token }).catch(() => undefined);
  }, [token, markViewed]);

  if (!data) {
    return (
      <div className="surface-glow flex min-h-screen items-center justify-center bg-background p-6">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 text-center">
          <BrandMark className="mx-auto size-10 rounded-xl" />
          <p className="font-display mt-5 text-lg font-semibold">
            This signing link is not available.
          </p>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            The link may be wrong, expired or revoked. Ask the sender for a
            fresh signing link.
          </p>
        </div>
      </div>
    );
  }

  const signed = data.status === "signed";
  const expired = data.status === "expired";
  const isDeclined = data.status === "declined" || declined;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f5f2e9] text-[#122820]">
      <Watermark placement="signing" />
      <div className="relative z-10 mx-auto flex min-h-screen max-w-5xl flex-col px-5 py-6 sm:px-8">
        <header className="flex items-center justify-between border-b border-[#122820]/10 pb-5">
          <div className="flex items-center gap-3">
            <BrandMark className="size-9 rounded-xl" />
            <div>
              <p className="font-display text-sm font-semibold tracking-tight">
                {data.companyName}
              </p>
              <p className="text-[10px] uppercase tracking-[0.15em] text-[#122820]/45">
                Internal signing record
              </p>
            </div>
          </div>
          <span className="hidden rounded-full border border-[#122820]/10 bg-white/60 px-3 py-1 text-[10px] font-semibold sm:inline-flex">
            {data.appName} · protected link
          </span>
        </header>

        <main className="grid flex-1 gap-6 py-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-start">
          <div className="space-y-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0B6B4F]">
                Signature request
              </p>
              <h1 className="font-display mt-2 text-3xl font-semibold leading-tight tracking-[-0.035em] sm:text-4xl">
                {data.title}
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[#122820]/65">
                {signed
                  ? "This document has been executed. The signing evidence below is retained against the document record."
                  : "Review the document, then confirm your identity and sign electronically. This link is personal to the named signer."}
              </p>
            </div>

            <div className="rounded-2xl border border-[#122820]/10 bg-white p-5 shadow-[0_20px_50px_-35px_rgba(18,40,32,0.35)]">
              <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#0B6B4F]/10 text-[#0B6B4F]">
                  <FileText className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{data.documentName}</p>
                  <p className="mt-1 text-[11.5px] text-[#122820]/55">
                    Requested for {data.signerName} · {data.signerEmail}
                  </p>
                  {data.documentUrl ? (
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="mt-3 gap-1.5 border-[#122820]/15 bg-white text-[#122820] hover:bg-[#f5f2e9]"
                    >
                      <a
                        href={data.documentUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Download className="size-3.5" /> Open document
                      </a>
                    </Button>
                  ) : (
                    <p className="mt-3 text-xs text-[#122820]/50">
                      The document file is being prepared.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="grid gap-2 text-[11.5px] text-[#122820]/60 sm:grid-cols-3">
              <p className="rounded-xl border border-[#122820]/10 bg-white/50 px-3 py-2">
                Link expires {dateTime(data.expiresAt)}
              </p>
              <p className="rounded-xl border border-[#122820]/10 bg-white/50 px-3 py-2">
                One-time signer link
              </p>
              <p className="rounded-xl border border-[#122820]/10 bg-white/50 px-3 py-2">
                Evidence retained
              </p>
            </div>
          </div>

          <section className="rounded-2xl border border-[#122820]/10 bg-white p-5 shadow-[0_20px_50px_-35px_rgba(18,40,32,0.35)] sm:p-6">
            {signed ? (
              <div className="space-y-5">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-[#0B6B4F]/10 text-[#0B6B4F]">
                  <CheckCircle2 className="size-6" />
                </div>
                <div>
                  <p className="font-display text-xl font-semibold tracking-tight">
                    Document signed
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[#122820]/60">
                    Signed by {data.signatureName} on {dateTime(data.signedAt)}.
                  </p>
                </div>
                <div className="space-y-2 rounded-xl border border-[#122820]/10 bg-[#f5f2e9]/60 p-3 text-[11.5px] text-[#122820]/65">
                  <p className="flex justify-between gap-3">
                    <span>Signer</span>
                    <span className="font-medium text-[#122820]">
                      {data.signerName}
                    </span>
                  </p>
                  <p className="flex justify-between gap-3">
                    <span>Email</span>
                    <span className="font-medium text-[#122820]">
                      {data.signerEmail}
                    </span>
                  </p>
                  <p className="flex justify-between gap-3">
                    <span>Executed</span>
                    <span className="font-medium text-[#122820]">
                      {dateTime(data.signedAt)}
                    </span>
                  </p>
                </div>
                <p className="flex items-start gap-2 text-[10.5px] leading-4 text-[#122820]/45">
                  <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />A
                  signature request is evidence of intent, not a substitute for
                  legal advice. Retain the signed PDF and this record together.
                </p>
              </div>
            ) : expired || isDeclined ? (
              <div className="space-y-4">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-red-500/10 text-red-700">
                  <XCircle className="size-6" />
                </div>
                <div>
                  <p className="font-display text-xl font-semibold tracking-tight">
                    {expired
                      ? "This signing link has expired"
                      : "Signing declined"}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[#122820]/60">
                    {expired
                      ? "Ask the sender to issue a fresh signature request."
                      : "The sender has been notified. Ask them to issue a new link if this was a mistake."}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="font-display text-xl font-semibold tracking-tight">
                    Sign this document
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[#122820]/60">
                    Type your full legal name. This becomes your electronic
                    signature and is recorded with a timestamp and evidence
                    hash.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] text-[#122820]/65">
                    Full legal name
                  </Label>
                  <Input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder={data.signerName}
                    className="h-10 border-[#122820]/15 bg-white text-sm"
                  />
                </div>
                <label className="flex items-start gap-2 text-[11.5px] leading-5 text-[#122820]/60">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(event) => setConfirmed(event.target.checked)}
                    className="mt-1"
                  />
                  <span>
                    I confirm that I am {data.signerName}, I have reviewed the
                    document, and I intend to sign it electronically.
                  </span>
                </label>
                <Button
                  className="w-full bg-[#0B6B4F] text-white hover:bg-[#095a43]"
                  disabled={!name.trim() || !confirmed || busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await sign({
                        token,
                        signatureName: name.trim(),
                        statement:
                          "I confirm that I have reviewed this document and intend to sign it electronically.",
                        signerAgent: navigator.userAgent.slice(0, 300),
                      });
                      toast.success("Document signed");
                    } catch (error) {
                      toast.error(
                        error instanceof Error
                          ? error.message
                          : "Could not sign document",
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {busy ? "Signing…" : "Sign document"}
                </Button>
                <Button
                  variant="ghost"
                  className="w-full text-[#122820]/55 hover:bg-[#122820]/5"
                  disabled={busy}
                  onClick={async () => {
                    if (!window.confirm("Decline this signature request?"))
                      return;
                    setBusy(true);
                    try {
                      await decline({ token, reason: "Declined by signer" });
                      setDeclined(true);
                      toast.success("Signature declined");
                    } catch (error) {
                      toast.error(
                        error instanceof Error
                          ? error.message
                          : "Could not decline",
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Decline to sign
                </Button>
                <p className="flex items-start gap-2 text-[10.5px] leading-4 text-[#122820]/45">
                  <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
                  This is a simple electronic signature record. It is not a
                  qualified electronic signature (QES).
                </p>
              </div>
            )}
          </section>
        </main>

        <footer className="border-t border-[#122820]/10 py-4 text-[10.5px] text-[#122820]/40">
          {data.companyName} · Document execution record retained in{" "}
          {data.appName}.
        </footer>
      </div>
    </div>
  );
}
