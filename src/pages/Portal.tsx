import { BrandMark } from "@/components/BrandMark";
import { Watermark } from "@/components/public/Watermark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import { date, dateTime, KES, titleCase } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Download,
  FileText,
  MessageSquare,
  Send,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { toast } from "sonner";

function StatusDot({ value }: { value: string }) {
  const tone = [
    "active",
    "approved",
    "paid",
    "complete",
    "completed",
    "confirmed",
    "delivered",
    "on_track",
  ].includes(value)
    ? "bg-emerald-500"
    : [
          "overdue",
          "at_risk",
          "blocked",
          "issue",
          "expired",
          "revoked",
          "declined",
        ].includes(value)
      ? "bg-red-500"
      : "bg-amber-500";
  return <span className={cn("inline-block size-1.5 rounded-full", tone)} />;
}

export default function Portal() {
  const { token = "" } = useParams();
  const portal = useQuery(api.portals.publicPortal, token ? { token } : "skip");
  const markViewed = useMutation(api.portals.markPortalViewed);
  const postReply = useMutation(api.portals.postPortalReply);
  const respondToOrder = useMutation(api.portals.respondToOrder);

  const [authorName, setAuthorName] = useState("");
  const [message, setMessage] = useState("");
  const [orderNotes, setOrderNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!token || portal?.state !== "active") return;
    void markViewed({ token }).catch(() => undefined);
  }, [token, portal?.state, markViewed]);

  if (!portal) {
    return (
      <div className="surface-glow flex min-h-screen items-center justify-center bg-[#F4F9F6] p-6">
        <div className="w-full max-w-md rounded-3xl border border-[#0B211A]/10 bg-white p-8 text-center">
          <BrandMark className="mx-auto size-10 rounded-xl" />
          <div className="mx-auto mt-5 size-5 animate-spin rounded-full border-2 border-[#0B6B4F]/20 border-t-[#0B6B4F]" />
          <p className="font-display mt-4 text-lg font-semibold text-[#0B211A]">
            Opening your secure portal…
          </p>
          <p className="mt-2 text-xs leading-5 text-[#0B211A]/55">
            Checking the link and loading only the records shared with you.
          </p>
        </div>
      </div>
    );
  }

  if (portal.state !== "active") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F9F6] p-6">
        <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-[#0B211A]/10 bg-white">
          <div className="bg-[#071B15] px-6 py-5">
            <div className="flex items-center gap-3">
              <BrandMark className="size-9 rounded-xl" />
              <div>
                <p className="font-display text-sm font-semibold text-white">
                  Secure stakeholder portal
                </p>
                <p className="text-[10px] uppercase tracking-[0.15em] text-white/45">
                  The Gathering & Co.
                </p>
              </div>
            </div>
          </div>
          <div className="p-7 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-700">
              <AlertCircle className="size-6" />
            </span>
            <p className="font-display mt-4 text-xl font-semibold tracking-tight text-[#0B211A]">
              {portal.state === "expired"
                ? "This portal link has expired"
                : portal.state === "revoked"
                  ? "This portal link was revoked"
                  : "This portal link is not valid"}
            </p>
            <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-[#0B211A]/55">
              For your protection, no records are shown. Ask the person who
              shared the link to issue a fresh, active portal link.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const outstanding = portal.invoices.reduce(
    (sum, invoice) => sum + Math.max(invoice.total - invoice.amountPaid, 0),
    0,
  );
  const paid = portal.invoices.reduce(
    (sum, invoice) => sum + invoice.amountPaid,
    0,
  );
  const invoiceTotal = portal.invoices.reduce(
    (sum, invoice) => sum + invoice.total,
    0,
  );
  const completedMilestones = portal.milestones.filter((milestone) =>
    ["complete", "completed", "done"].includes(milestone.status),
  ).length;
  const heading =
    portal.project?.name ??
    portal.event?.title ??
    portal.supplier?.name ??
    portal.organisation?.name ??
    portal.label;
  const section = (name: string) => portal.sections.includes(name);

  const senderName = authorName.trim() || portal.audienceName?.trim() || "";

  const sendReply = async () => {
    if (!senderName || message.trim().length < 2) return;
    setBusy("message");
    try {
      await postReply({ token, authorName: senderName, body: message });
      setMessage("");
      toast.success("Message sent");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not send your message",
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#F4F9F6] text-[#0B211A]">
      <Watermark placement="portal" />
      <header className="relative overflow-hidden bg-[#071B15] text-white">
        <div className="pointer-events-none absolute -top-24 left-1/3 size-80 rounded-full bg-[#0B6B4F]/30 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 bottom-0 size-80 rounded-full bg-[#155F8D]/20 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-5 py-4 sm:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-white/[0.07] ring-1 ring-white/10">
                <BrandMark className="size-7 rounded-lg" />
              </span>
              <div>
                <p className="font-display text-sm font-semibold tracking-tight">
                  {portal.companyName}
                </p>
                <p className="text-[10px] uppercase tracking-[0.16em] text-white/45">
                  {portal.kind === "client"
                    ? "Client portal"
                    : "Supplier portal"}
                </p>
              </div>
            </div>
            <span className="hidden items-center gap-1.5 rounded-full border border-[#8CE6C3]/20 bg-[#8CE6C3]/10 px-2.5 py-1 text-[10px] font-semibold text-[#B8F1D9] sm:flex">
              <ShieldCheck className="size-3" /> Secure link
            </span>
          </div>

          <div className="py-8 sm:py-10">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#8CE6C3]">
              {portal.label}
            </p>
            <h1 className="font-display mt-2 max-w-3xl text-3xl leading-[1.05] font-semibold tracking-[-0.04em] sm:text-4xl md:text-5xl">
              {heading}
            </h1>
            <p className="mt-3 max-w-2xl text-[12.5px] leading-6 text-white/60">
              {portal.kind === "client"
                ? "A live view of the delivery, documents and financial position shared with you. Post a question here and the team will see it immediately."
                : "Purchase orders, delivery dates and shared documents. Confirm an order or flag anything that needs attention without another email thread."}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-[10.5px] text-white/55">
              <span className="rounded-full border border-white/10 bg-white/[0.045] px-2.5 py-1">
                Private to {portal.audienceName ?? "your organisation"}
              </span>
              <span className="rounded-full border border-white/10 bg-white/[0.045] px-2.5 py-1">
                Expires {date(portal.expiresAt)}
              </span>
              <span className="rounded-full border border-white/10 bg-white/[0.045] px-2.5 py-1">
                No sign-in required
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-5 sm:px-8 sm:py-7">
        {portal.kind === "client" &&
          (portal.project || portal.event || portal.organisation) && (
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-2xl border border-[#0B211A]/10 bg-white p-4 md:col-span-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#0B6B4F]">
                      Delivery overview
                    </p>
                    <p className="font-display mt-1 text-lg font-semibold tracking-tight">
                      {portal.project
                        ? portal.project.code
                        : portal.event
                          ? portal.event.code
                          : "Client account"}
                    </p>
                  </div>
                  <span className="flex items-center gap-1.5 rounded-full border border-[#0B211A]/10 bg-[#F4F9F6] px-2.5 py-1 text-[10px] font-semibold">
                    <StatusDot
                      value={
                        portal.project?.status ??
                        portal.event?.status ??
                        portal.organisation?.industry ??
                        "active"
                      }
                    />
                    {titleCase(
                      portal.project?.status ??
                        portal.event?.status ??
                        "Active",
                    )}
                  </span>
                </div>
                <p className="mt-2 text-[12px] leading-5 text-[#0B211A]/60">
                  {portal.project?.description ??
                    portal.event?.description ??
                    `${portal.organisation?.name} · ${portal.organisation?.location ?? "Client account"}`}
                </p>
                <div className="mt-3 grid gap-2 text-[11px] sm:grid-cols-3">
                  <div className="rounded-xl border border-[#0B211A]/8 bg-[#F4F9F6]/70 px-3 py-2">
                    <p className="text-[9.5px] uppercase tracking-[0.1em] text-[#0B211A]/40">
                      Starts
                    </p>
                    <p className="mt-0.5 font-medium">
                      {date(
                        portal.project?.startDate ?? portal.event?.startDate,
                      )}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#0B211A]/8 bg-[#F4F9F6]/70 px-3 py-2">
                    <p className="text-[9.5px] uppercase tracking-[0.1em] text-[#0B211A]/40">
                      Ends
                    </p>
                    <p className="mt-0.5 font-medium">
                      {date(portal.project?.endDate ?? portal.event?.endDate)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#0B211A]/8 bg-[#F4F9F6]/70 px-3 py-2">
                    <p className="text-[9.5px] uppercase tracking-[0.1em] text-[#0B211A]/40">
                      {portal.project ? "Health" : "Venue"}
                    </p>
                    <p className="mt-0.5 font-medium">
                      {portal.project
                        ? titleCase(portal.project.health)
                        : (portal.event?.venue ?? "To be confirmed")}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
                <div className="rounded-2xl border border-[#0B211A]/10 bg-white p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0B211A]/40">
                    Milestones
                  </p>
                  <p className="font-display mt-1 text-2xl font-semibold tabular-nums">
                    {completedMilestones}
                    <span className="text-sm font-normal text-[#0B211A]/35">
                      /{portal.milestones.length}
                    </span>
                  </p>
                  <p className="text-[10.5px] text-[#0B211A]/50">
                    Completed against plan
                  </p>
                </div>
                <div className="rounded-2xl border border-[#0B211A]/10 bg-white p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0B211A]/40">
                    Invoices
                  </p>
                  <p className="font-display mt-1 text-2xl font-semibold tabular-nums">
                    {portal.invoices.length}
                  </p>
                  <p className="text-[10.5px] text-[#0B211A]/50">
                    {KES(outstanding, true)} outstanding
                  </p>
                </div>
              </div>
            </div>
          )}

        {portal.kind === "supplier" && portal.supplier && (
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-2xl border border-[#0B211A]/10 bg-white p-4 md:col-span-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#0B6B4F]">
                Supplier account
              </p>
              <p className="font-display mt-1 text-lg font-semibold">
                {portal.supplier.name}
              </p>
              <div className="mt-3 grid gap-2 text-[11px] sm:grid-cols-3">
                <div className="rounded-xl border border-[#0B211A]/8 bg-[#F4F9F6]/70 px-3 py-2">
                  <p className="text-[9.5px] uppercase tracking-[0.1em] text-[#0B211A]/40">
                    Location
                  </p>
                  <p className="mt-0.5 font-medium">
                    {portal.supplier.location ?? "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-[#0B211A]/8 bg-[#F4F9F6]/70 px-3 py-2">
                  <p className="text-[9.5px] uppercase tracking-[0.1em] text-[#0B211A]/40">
                    Contact
                  </p>
                  <p className="mt-0.5 font-medium">
                    {portal.supplier.contactName ?? "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-[#0B211A]/8 bg-[#F4F9F6]/70 px-3 py-2">
                  <p className="text-[9.5px] uppercase tracking-[0.1em] text-[#0B211A]/40">
                    Payment terms
                  </p>
                  <p className="mt-0.5 font-medium">
                    {portal.supplier.paymentTerms ?? "Per agreement"}
                  </p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
              <div className="rounded-2xl border border-[#0B211A]/10 bg-white p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0B211A]/40">
                  Open orders
                </p>
                <p className="font-display mt-1 text-2xl font-semibold tabular-nums">
                  {
                    portal.orders.filter(
                      (order) =>
                        !["delivered", "cancelled"].includes(order.status),
                    ).length
                  }
                </p>
                <p className="text-[10.5px] text-[#0B211A]/50">
                  Issued and in progress
                </p>
              </div>
              <div className="rounded-2xl border border-[#0B211A]/10 bg-white p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0B211A]/40">
                  Awaiting you
                </p>
                <p className="font-display mt-1 text-2xl font-semibold tabular-nums">
                  {
                    portal.orders.filter((order) => !order.supplierResponse)
                      .length
                  }
                </p>
                <p className="text-[10.5px] text-[#0B211A]/50">
                  Orders to confirm
                </p>
              </div>
            </div>
          </div>
        )}

        {section("milestones") && portal.milestones.length > 0 && (
          <section className="rounded-2xl border border-[#0B211A]/10 bg-white p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <CalendarDays className="size-4 text-[#0B6B4F]" />
              <h2 className="font-display text-sm font-semibold tracking-tight">
                Delivery milestones
              </h2>
            </div>
            <div className="mt-4 space-y-0">
              {portal.milestones.map((milestone, index) => {
                const done = ["complete", "completed", "done"].includes(
                  milestone.status,
                );
                return (
                  <div
                    key={`${milestone.title}-${milestone.dueDate}`}
                    className="relative flex gap-3 pb-4 last:pb-0"
                  >
                    {index < portal.milestones.length - 1 && (
                      <span className="absolute left-[7px] top-4 h-full w-px bg-[#0B211A]/10" />
                    )}
                    <span
                      className={cn(
                        "relative z-10 mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded-full border-2",
                        done
                          ? "border-[#0B6B4F] bg-[#0B6B4F]"
                          : "border-[#0B211A]/20 bg-white",
                      )}
                    >
                      {done && <CheckCircle2 className="size-2 text-white" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "text-[12px] font-medium",
                          done && "text-[#0B211A]/55",
                        )}
                      >
                        {milestone.title}
                      </p>
                      <p className="text-[10.5px] text-[#0B211A]/45">
                        {date(milestone.dueDate)} ·{" "}
                        {titleCase(milestone.status)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {section("orders") && (
          <section className="rounded-2xl border border-[#0B211A]/10 bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Truck className="size-4 text-[#0B6B4F]" />
                <h2 className="font-display text-sm font-semibold tracking-tight">
                  Purchase orders
                </h2>
              </div>
              <span className="text-[10.5px] text-[#0B211A]/45">
                {portal.orders.length} orders shared
              </span>
            </div>
            <div className="mt-3 space-y-2">
              {portal.orders.map((order) => (
                <div
                  key={order._id}
                  className="rounded-xl border border-[#0B211A]/10 p-3"
                >
                  <div className="flex flex-wrap items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[11.5px] font-semibold">
                        {order.ref}
                      </p>
                      <p className="text-[10.5px] text-[#0B211A]/50">
                        {KES(order.total, true)} · issued{" "}
                        {date(order.issueDate)}
                        {order.deliveryDate
                          ? ` · delivery ${date(order.deliveryDate)}`
                          : ""}
                      </p>
                    </div>
                    <span className="flex items-center gap-1.5 rounded-full border border-[#0B211A]/10 bg-[#F4F9F6] px-2 py-0.5 text-[10px] font-medium">
                      <StatusDot
                        value={order.supplierResponse ?? order.status}
                      />
                      {order.supplierResponse === "confirmed"
                        ? "Confirmed"
                        : order.supplierResponse === "issue"
                          ? "Issue flagged"
                          : titleCase(order.status)}
                    </span>
                  </div>
                  {order.supplierResponseNote && (
                    <p className="mt-2 rounded-lg bg-[#F4F9F6] px-2.5 py-2 text-[10.5px] leading-4 text-[#0B211A]/60">
                      “{order.supplierResponseNote}”
                    </p>
                  )}
                  {!order.supplierResponse &&
                    !["delivered", "cancelled"].includes(order.status) && (
                      <div className="mt-3 space-y-2 border-t border-[#0B211A]/8 pt-3">
                        <Input
                          value={orderNotes[order._id] ?? ""}
                          onChange={(event) =>
                            setOrderNotes((current) => ({
                              ...current,
                              [order._id]: event.target.value,
                            }))
                          }
                          placeholder="Delivery note, lead time or issue (optional for confirmation)"
                          className="h-9 border-[#0B211A]/12 bg-white text-xs"
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            className="gap-1 bg-[#0B6B4F] text-white hover:bg-[#095a43]"
                            disabled={busy !== null}
                            onClick={async () => {
                              setBusy(`order:${order._id}`);
                              try {
                                await respondToOrder({
                                  token,
                                  orderId: order._id,
                                  decision: "confirmed",
                                  note: orderNotes[order._id] || undefined,
                                });
                                toast.success(`${order.ref} confirmed`);
                              } catch (error) {
                                toast.error(
                                  error instanceof Error
                                    ? error.message
                                    : "Could not confirm the order",
                                );
                              } finally {
                                setBusy(null);
                              }
                            }}
                          >
                            <CheckCircle2 className="size-3.5" /> Confirm order
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 border-red-600/25 text-red-700 hover:bg-red-50"
                            disabled={
                              busy !== null ||
                              !(orderNotes[order._id] ?? "").trim()
                            }
                            onClick={async () => {
                              setBusy(`order:${order._id}`);
                              try {
                                await respondToOrder({
                                  token,
                                  orderId: order._id,
                                  decision: "issue",
                                  note: orderNotes[order._id],
                                });
                                toast.success("Issue sent to the buying team");
                              } catch (error) {
                                toast.error(
                                  error instanceof Error
                                    ? error.message
                                    : "Could not send the issue",
                                );
                              } finally {
                                setBusy(null);
                              }
                            }}
                          >
                            <AlertCircle className="size-3.5" /> Flag issue
                          </Button>
                        </div>
                      </div>
                    )}
                </div>
              ))}
              {portal.orders.length === 0 && (
                <p className="rounded-xl border border-dashed border-[#0B211A]/12 px-3 py-8 text-center text-[11.5px] text-[#0B211A]/45">
                  No purchase orders have been issued yet.
                </p>
              )}
            </div>
          </section>
        )}

        {section("invoices") && portal.invoices.length > 0 && (
          <section className="rounded-2xl border border-[#0B211A]/10 bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-[#0B6B4F]" />
                <h2 className="font-display text-sm font-semibold tracking-tight">
                  Invoices
                </h2>
              </div>
              <span className="text-[10.5px] text-[#0B211A]/45">
                {KES(paid, true)} paid · {KES(outstanding, true)} outstanding
              </span>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-[11px]">
                <thead>
                  <tr className="border-b border-[#0B211A]/10 text-[9.5px] uppercase tracking-[0.1em] text-[#0B211A]/40">
                    <th className="py-2 font-semibold">Invoice</th>
                    <th className="py-2 font-semibold">Issued</th>
                    <th className="py-2 font-semibold">Due</th>
                    <th className="py-2 text-right font-semibold">Total</th>
                    <th className="py-2 text-right font-semibold">
                      Outstanding
                    </th>
                    <th className="py-2 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0B211A]/6">
                  {portal.invoices.map((invoice) => (
                    <tr key={invoice.number}>
                      <td className="py-2.5 font-mono text-[10.5px] font-medium">
                        {invoice.number}
                      </td>
                      <td className="py-2.5 text-[#0B211A]/55">
                        {date(invoice.issueDate)}
                      </td>
                      <td className="py-2.5 text-[#0B211A]/55">
                        {date(invoice.dueDate)}
                      </td>
                      <td className="py-2.5 text-right tabular-nums">
                        {KES(invoice.total, true)}
                      </td>
                      <td className="py-2.5 text-right tabular-nums font-medium">
                        {KES(
                          Math.max(invoice.total - invoice.amountPaid, 0),
                          true,
                        )}
                      </td>
                      <td className="py-2.5 text-right">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0B211A]/10 bg-[#F4F9F6] px-2 py-0.5 text-[9.5px] font-medium">
                          <StatusDot value={invoice.status} />{" "}
                          {titleCase(invoice.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[9.5px] text-[#0B211A]/40">
              Invoices shown: {KES(invoiceTotal, true)} total. This portal is a
              delivery record, not a tax invoice or statement.
            </p>
          </section>
        )}

        {section("documents") && portal.documents.length > 0 && (
          <section className="rounded-2xl border border-[#0B211A]/10 bg-white p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <FileText className="size-4 text-[#0B6B4F]" />
              <h2 className="font-display text-sm font-semibold tracking-tight">
                Shared documents
              </h2>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {portal.documents.map((document) => (
                <div
                  key={`${document.name}-${document.createdAt}`}
                  className="flex items-center gap-3 rounded-xl border border-[#0B211A]/10 p-3"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#0B6B4F]/8 text-[#0B6B4F]">
                    <FileText className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] font-medium">
                      {document.name}
                    </p>
                    <p className="text-[10px] text-[#0B211A]/45">
                      {document.category} · {date(document.createdAt)}
                    </p>
                  </div>
                  {document.url ? (
                    <a
                      href={document.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex size-7 items-center justify-center rounded-lg border border-[#0B211A]/10 text-[#0B211A]/55 transition hover:bg-[#F4F9F6] hover:text-[#0B211A]"
                      aria-label={`Open ${document.name}`}
                    >
                      <Download className="size-3.5" />
                    </a>
                  ) : (
                    <span className="text-[10px] text-[#0B211A]/35">
                      Pending
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {section("messages") && (
          <section className="overflow-hidden rounded-2xl border border-[#0B211A]/10 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0B211A]/8 px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2">
                <MessageSquare className="size-4 text-[#0B6B4F]" />
                <h2 className="font-display text-sm font-semibold tracking-tight">
                  Conversation
                </h2>
              </div>
              <span className="text-[10.5px] text-[#0B211A]/45">
                Shared with the delivery team
              </span>
            </div>
            <div className="max-h-[420px] space-y-2.5 overflow-y-auto p-4 sm:p-5">
              {portal.messages.map((entry) => (
                <div
                  key={entry._id}
                  className={cn(
                    "max-w-[92%] rounded-2xl px-3.5 py-2.5",
                    entry.authorType === "external"
                      ? "ml-auto bg-[#0B6B4F] text-white"
                      : "border border-[#0B211A]/10 bg-[#F4F9F6] text-[#0B211A]",
                  )}
                >
                  <p
                    className={cn(
                      "text-[10px] font-semibold",
                      entry.authorType === "external"
                        ? "text-white/75"
                        : "text-[#0B211A]/55",
                    )}
                  >
                    {entry.authorName}
                  </p>
                  <p className="mt-0.5 whitespace-pre-line text-[11.5px] leading-5">
                    {entry.body}
                  </p>
                  <p
                    className={cn(
                      "mt-1 text-[9.5px]",
                      entry.authorType === "external"
                        ? "text-white/45"
                        : "text-[#0B211A]/35",
                    )}
                  >
                    {dateTime(entry.createdAt)}
                  </p>
                </div>
              ))}
              {portal.messages.length === 0 && (
                <div className="py-10 text-center">
                  <MessageSquare className="mx-auto size-6 text-[#0B211A]/15" />
                  <p className="mt-2 text-[11.5px] font-medium">
                    No messages yet.
                  </p>
                  <p className="text-[10.5px] text-[#0B211A]/45">
                    Ask a question or leave a delivery note below.
                  </p>
                </div>
              )}
            </div>
            <div className="border-t border-[#0B211A]/8 bg-[#FBFDFB] p-4 sm:p-5">
              <div className="grid gap-2 sm:grid-cols-[190px_1fr]">
                <div className="space-y-1.5">
                  <Label className="text-[10.5px] text-[#0B211A]/55">
                    Your name
                  </Label>
                  <Input
                    value={authorName || portal.audienceName || ""}
                    onChange={(event) => setAuthorName(event.target.value)}
                    placeholder="Your name"
                    className="h-9 border-[#0B211A]/12 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10.5px] text-[#0B211A]/55">
                    Message
                  </Label>
                  <Textarea
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    rows={2}
                    placeholder="Write a message to the team…"
                    className="text-xs"
                  />
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[9.5px] text-[#0B211A]/40">
                  <ShieldCheck className="size-3" /> Your message is linked to
                  this portal and audit history.
                </p>
                <Button
                  size="sm"
                  className="gap-1 bg-[#0B6B4F] text-white hover:bg-[#095a43]"
                  disabled={
                    busy !== null || !senderName || message.trim().length < 2
                  }
                  onClick={() => void sendReply()}
                >
                  <Send className="size-3" />{" "}
                  {busy === "message" ? "Sending…" : "Send message"}
                </Button>
              </div>
            </div>
          </section>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#0B211A]/8 bg-white/60 px-4 py-3 text-[10px] text-[#0B211A]/40">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="size-3" /> Scoped, expiring link · only the
            sections above are shared
          </span>
          <span>
            {portal.companyName} · Powered by {portal.appName}
          </span>
        </div>
      </main>

      <footer className="mx-auto max-w-6xl px-5 pb-6 text-[10px] text-[#0B211A]/35 sm:px-8">
        If you were not expecting this link, close the page and contact{" "}
        {portal.companyName}.
      </footer>
    </div>
  );
}
