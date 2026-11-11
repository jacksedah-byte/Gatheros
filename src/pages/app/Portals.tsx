import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  EmptyState,
  MetricTile,
  PageHeader,
  Panel,
  StatusPill,
} from "@/components/app/primitives";
import { api } from "@/convex/_generated/api";
import { date, dateTime, KES } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  AlertCircle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  Link2,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";

const CLIENT_SECTIONS = [
  {
    value: "project",
    label: "Project overview",
    detail: "Status, health and key dates",
  },
  {
    value: "milestones",
    label: "Milestones",
    detail: "Delivery milestones and progress",
  },
  {
    value: "invoices",
    label: "Invoices",
    detail: "Issued invoices and outstanding balances",
  },
  {
    value: "documents",
    label: "Documents",
    detail: "Generated documents and contracts",
  },
  {
    value: "messages",
    label: "Conversation",
    detail: "A shared project message thread",
  },
];

const SUPPLIER_SECTIONS = [
  {
    value: "orders",
    label: "Purchase orders",
    detail: "Orders, delivery dates and responses",
  },
  {
    value: "documents",
    label: "Documents",
    detail: "Shared documents linked to the supplier",
  },
  {
    value: "messages",
    label: "Conversation",
    detail: "A shared procurement message thread",
  },
];

function portalState(link: { live: boolean; status: string }) {
  return link.live
    ? "active"
    : link.status === "revoked"
      ? "revoked"
      : "expired";
}

export default function Portals() {
  const data = useQuery(api.portals.portalAdminData);
  const createLink = useMutation(api.portals.createPortalLink);
  const revokeLink = useMutation(api.portals.revokePortalLink);
  const extendLink = useMutation(api.portals.extendPortalLink);
  const invite = useMutation(api.portals.sendPortalInvite);
  const postMessage = useMutation(api.portals.postInternalPortalMessage);

  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get("link");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState(() => ({
    kind: "client" as "client" | "supplier",
    label: "",
    audienceName: "",
    audienceEmail: "",
    targetType: "project" as "project" | "event" | "organisation" | "supplier",
    targetId: "",
    sections: ["project", "milestones", "invoices", "documents", "messages"],
    expiresInDays: 30,
  }));

  if (!data) {
    return (
      <p className="text-xs text-muted-foreground">
        Loading stakeholder portals…
      </p>
    );
  }

  const filtered = data.links.filter((link) => {
    const haystack =
      `${link.label} ${link.targetLabel} ${link.audienceName ?? ""} ${link.audienceEmail ?? ""}`.toLowerCase();
    return !search.trim() || haystack.includes(search.trim().toLowerCase());
  });
  const selected =
    data.links.find((link) => link._id === selectedId) ??
    filtered[0] ??
    data.links[0] ??
    null;
  const active = data.links.filter((link) => link.live).length;
  const externalMessages = data.links.reduce(
    (sum, link) =>
      sum +
      link.messages.filter((entry) => entry.authorType === "external").length,
    0,
  );
  const pendingResponses = data.links.reduce(
    (sum, link) => sum + link.pendingResponses,
    0,
  );
  const views = data.links.reduce((sum, link) => sum + link.viewCount, 0);

  const resetForm = () =>
    setForm({
      kind: form.kind,
      label: "",
      audienceName: "",
      audienceEmail: "",
      targetType: form.kind === "client" ? "project" : "supplier",
      targetId: "",
      sections:
        form.kind === "client"
          ? ["project", "milestones", "invoices", "documents", "messages"]
          : ["orders", "documents", "messages"],
      expiresInDays: 30,
    });

  const selectLink = (id: string) => {
    setMessage("");
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set("link", id);
        return next;
      },
      { replace: true },
    );
  };

  const copyLink = async (token: string) => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/portal/${token}`,
      );
      toast.success("Portal link copied");
    } catch {
      toast.error("Could not copy the link. Select and copy it manually.");
    }
  };

  const targets =
    form.targetType === "project"
      ? data.lookups.projects
      : form.targetType === "event"
        ? data.lookups.events
        : form.targetType === "organisation"
          ? data.lookups.organisations
          : data.lookups.suppliers;

  const selectedTargetLabel = selected
    ? selected.projectId
      ? "Project portal"
      : selected.eventId
        ? "Event portal"
        : selected.organisationId
          ? "Organisation portal"
          : "Supplier portal"
    : "";

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Phase two · stakeholder collaboration"
        title="Stakeholder portals"
        description="Give clients and suppliers a secure, expiring view of only the work that concerns them. Every view, message and supplier response is recorded."
        actions={
          <StatusPill
            value={data.canManage ? "active" : "restricted"}
            label={
              data.canManage
                ? "Secure external sharing"
                : "Read-only portal register"
            }
          />
        }
      />

      <div className="panel-shadow relative overflow-hidden rounded-2xl border border-[#0B3D2E]/20 bg-[linear-gradient(120deg,#071B15_0%,#0B4A37_58%,#155F8D_130%)] p-5 text-white">
        <div className="pointer-events-none absolute -top-24 right-0 size-72 rounded-full bg-[#72DCB6]/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 size-64 rounded-full bg-[#155F8D]/25 blur-3xl" />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[10.5px] font-semibold tracking-[0.16em] text-[#A3EAD0] uppercase">
              The collaboration layer
            </p>
            <h2 className="font-display mt-2 max-w-2xl text-2xl leading-tight font-semibold tracking-[-0.035em]">
              The right view for the people outside the room.
            </h2>
            <p className="mt-2 max-w-2xl text-[12px] leading-5 text-white/65">
              No shared inboxes, no forwarded spreadsheets and no internal
              account to manage. Each link is scoped, time-limited and
              revocable.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[10.5px]">
            <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-white/75">
              Scoped data
            </span>
            <span className="rounded-full border border-[#8CE6C3]/25 bg-[#8CE6C3]/10 px-2.5 py-1 text-[#B8F1D9]">
              Expiring links
            </span>
            <span className="rounded-full border border-[#8CCFF2]/25 bg-[#155F8D]/25 px-2.5 py-1 text-[#C6E7F8]">
              Audited access
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Active portals"
          value={active}
          detail={`${data.links.length} links created · ${views} total views`}
          tone={active ? "positive" : "neutral"}
          icon={<Link2 className="size-4" />}
        />
        <MetricTile
          label="External messages"
          value={externalMessages}
          detail="Replies received through public portals"
          tone={externalMessages ? "accent" : "neutral"}
          icon={<MessageSquare className="size-4" />}
        />
        <MetricTile
          label="Supplier responses"
          value={pendingResponses}
          detail="Issued orders still awaiting confirmation"
          tone={pendingResponses ? "warning" : "positive"}
          icon={<Truck className="size-4" />}
        />
        <MetricTile
          label="Portal views"
          value={views}
          detail="Every opening is recorded in the access history"
          icon={<Eye className="size-4" />}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <div className="space-y-4">
          {data.canManage && (
            <Panel
              title="Create a secure portal"
              description="Choose who it is for and exactly what they can see."
            >
              <div className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-[11.5px]">Portal type</Label>
                    <select
                      value={form.kind}
                      onChange={(event) => {
                        const kind = event.target.value as
                          | "client"
                          | "supplier";
                        setForm((current) => ({
                          ...current,
                          kind,
                          targetType:
                            kind === "client" ? "project" : "supplier",
                          targetId: "",
                          sections:
                            kind === "client"
                              ? [
                                  "project",
                                  "milestones",
                                  "invoices",
                                  "documents",
                                  "messages",
                                ]
                              : ["orders", "documents", "messages"],
                        }));
                      }}
                      className="h-9 w-full rounded-lg border border-input bg-card px-2 text-xs"
                    >
                      <option value="client">Client portal</option>
                      <option value="supplier">Supplier portal</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11.5px]">Expires in</Label>
                    <select
                      value={form.expiresInDays}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          expiresInDays: Number(event.target.value),
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-input bg-card px-2 text-xs"
                    >
                      <option value={7}>7 days</option>
                      <option value={30}>30 days</option>
                      <option value={60}>60 days</option>
                      <option value={90}>90 days</option>
                      <option value={120}>120 days</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-[11.5px]">Portal label</Label>
                    <Input
                      value={form.label}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          label: event.target.value,
                        }))
                      }
                      className="h-9 text-xs"
                      placeholder={
                        form.kind === "client"
                          ? "Summit 2026 · client view"
                          : "SoundCraft AV · supplier view"
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11.5px]">Covers</Label>
                    {form.kind === "client" ? (
                      <div className="grid grid-cols-[110px_1fr] gap-1.5">
                        <select
                          value={form.targetType}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              targetType: event.target
                                .value as typeof current.targetType,
                              targetId: "",
                            }))
                          }
                          className="h-9 rounded-lg border border-input bg-card px-2 text-xs"
                        >
                          <option value="project">Project</option>
                          <option value="event">Event</option>
                          <option value="organisation">Client</option>
                        </select>
                        <select
                          value={form.targetId}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              targetId: event.target.value,
                            }))
                          }
                          className="h-9 w-full rounded-lg border border-input bg-card px-2 text-xs"
                        >
                          <option value="">Select…</option>
                          {targets.map((target) => (
                            <option key={target._id} value={target._id}>
                              {"label" in target ? target.label : target.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <select
                        value={form.targetId}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            targetId: event.target.value,
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-input bg-card px-2 text-xs"
                      >
                        <option value="">Choose supplier…</option>
                        {data.lookups.suppliers.map((supplier) => (
                          <option key={supplier._id} value={supplier._id}>
                            {supplier.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-[11.5px]">Contact name</Label>
                    <Input
                      value={form.audienceName}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          audienceName: event.target.value,
                        }))
                      }
                      className="h-9 text-xs"
                      placeholder="Wanjiku Kamau"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11.5px]">Contact email</Label>
                    <Input
                      value={form.audienceEmail}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          audienceEmail: event.target.value,
                        }))
                      }
                      className="h-9 text-xs"
                      placeholder="client@company.co.ke"
                      type="email"
                    />
                  </div>
                </div>

                <div>
                  <Label className="text-[11.5px]">Shared sections</Label>
                  <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                    {(form.kind === "client"
                      ? CLIENT_SECTIONS
                      : SUPPLIER_SECTIONS
                    ).map((section) => {
                      const checked = form.sections.includes(section.value);
                      return (
                        <button
                          key={section.value}
                          type="button"
                          onClick={() =>
                            setForm((current) => ({
                              ...current,
                              sections: checked
                                ? current.sections.filter(
                                    (value) => value !== section.value,
                                  )
                                : [...current.sections, section.value],
                            }))
                          }
                          className={cn(
                            "flex items-start gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors",
                            checked
                              ? "border-[#0B6B4F]/30 bg-[#0B6B4F]/5"
                              : "border-border bg-card hover:border-foreground/20",
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded border",
                              checked
                                ? "border-[#0B6B4F] bg-[#0B6B4F] text-white"
                                : "border-border",
                            )}
                          >
                            {checked && <CheckCircle2 className="size-2.5" />}
                          </span>
                          <span>
                            <span className="block text-[11px] font-medium">
                              {section.label}
                            </span>
                            <span className="block text-[10.5px] leading-4 text-muted-foreground">
                              {section.detail}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Button
                  size="sm"
                  className="w-full gap-1.5"
                  disabled={
                    busy !== null ||
                    !form.label.trim() ||
                    !form.targetId ||
                    form.sections.length === 0
                  }
                  onClick={async () => {
                    setBusy("create");
                    try {
                      const result = await createLink({
                        kind: form.kind,
                        label: form.label,
                        audienceName: form.audienceName || undefined,
                        audienceEmail: form.audienceEmail || undefined,
                        organisationId:
                          form.kind === "client" &&
                          form.targetType === "organisation"
                            ? (form.targetId as never)
                            : undefined,
                        projectId:
                          form.kind === "client" &&
                          form.targetType === "project"
                            ? (form.targetId as never)
                            : undefined,
                        eventId:
                          form.kind === "client" && form.targetType === "event"
                            ? (form.targetId as never)
                            : undefined,
                        supplierId:
                          form.kind === "supplier"
                            ? (form.targetId as never)
                            : undefined,
                        sections: form.sections,
                        expiresInDays: form.expiresInDays,
                      });
                      selectLink(result.id);
                      resetForm();
                      toast.success("Secure portal created");
                    } catch (error) {
                      toast.error(
                        error instanceof Error
                          ? error.message
                          : "Could not create the portal",
                      );
                    } finally {
                      setBusy(null);
                    }
                  }}
                >
                  <Plus className="size-3.5" />
                  {busy === "create" ? "Creating…" : "Create secure portal"}
                </Button>
              </div>
            </Panel>
          )}

          <Panel
            title="Portal register"
            description={`${data.links.length} links · ${active} active`}
            bodyClassName="p-0"
          >
            <div className="border-b border-border p-3">
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search portals, clients or suppliers…"
                className="h-8 text-xs"
              />
            </div>
            <div className="max-h-[620px] divide-y divide-border overflow-y-auto">
              {filtered.map((link) => (
                <button
                  key={link._id}
                  type="button"
                  onClick={() => selectLink(link._id)}
                  className={cn(
                    "block w-full px-3 py-3 text-left transition-colors hover:bg-secondary/30",
                    selected?._id === link._id && "bg-[#0B6B4F]/[0.055]",
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className={cn(
                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border",
                        link.kind === "client"
                          ? "border-[#155F8D]/20 bg-[#155F8D]/10 text-[#155F8D] dark:text-[#8CCFF2]"
                          : "border-[#0B6B4F]/20 bg-[#0B6B4F]/10 text-[#0B6B4F] dark:text-[#8CE6C3]",
                      )}
                    >
                      {link.kind === "client" ? (
                        <Building2 className="size-3.5" />
                      ) : (
                        <Truck className="size-3.5" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[12px] font-semibold">
                          {link.label}
                        </span>
                        <StatusPill value={portalState(link)} />
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                        {link.targetLabel}
                        {link.audienceName ? ` · ${link.audienceName}` : ""}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-[10.5px] text-muted-foreground">
                        <span className="flex items-center gap-0.5">
                          <Eye className="size-2.5" /> {link.viewCount}
                        </span>
                        <span className="flex items-center gap-0.5">
                          <MessageSquare className="size-2.5" />{" "}
                          {link.messages.length}
                        </span>
                        {link.kind === "supplier" &&
                          link.pendingResponses > 0 && (
                            <span className="flex items-center gap-0.5 text-amber-700 dark:text-amber-400">
                              <Clock className="size-2.5" />{" "}
                              {link.pendingResponses} awaiting
                            </span>
                          )}
                        <span className="ml-auto">
                          expires {date(link.expiresAt)}
                        </span>
                      </span>
                    </span>
                  </div>
                </button>
              ))}
              {filtered.length === 0 && (
                <div className="px-3 py-8">
                  <EmptyState
                    title={
                      data.links.length
                        ? "No matching portals"
                        : "No portals yet"
                    }
                    description={
                      data.links.length
                        ? "Try a different search."
                        : "Create a secure link when a client or supplier needs visibility."
                    }
                  />
                </div>
              )}
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          {!selected ? (
            <Panel>
              <EmptyState
                title="Select a portal"
                description="The conversation, access history and supplier responses appear here."
              />
            </Panel>
          ) : (
            <>
              <Panel
                title={selected.label}
                description={`${selectedTargetLabel} · ${selected.targetLabel}`}
                bodyClassName="p-0"
              >
                <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2.5">
                  <StatusPill value={portalState(selected)} />
                  <span className="text-[11px] text-muted-foreground">
                    Expires {date(selected.expiresAt)} · {selected.viewCount}{" "}
                    views
                  </span>
                  <div className="ml-auto flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 text-[10.5px]"
                      onClick={() => void copyLink(selected.token)}
                    >
                      <Copy className="size-3" /> Copy link
                    </Button>
                    {data.canManage && selected.audienceEmail && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 gap-1 text-[10.5px]"
                        disabled={busy !== null || !selected.live}
                        onClick={async () => {
                          setBusy(`invite:${selected._id}`);
                          try {
                            await invite({ id: selected._id });
                            toast.success("Invitation queued for delivery");
                          } catch (error) {
                            toast.error(
                              error instanceof Error
                                ? error.message
                                : "Could not queue invitation",
                            );
                          } finally {
                            setBusy(null);
                          }
                        }}
                      >
                        <Mail className="size-3" />{" "}
                        {busy === `invite:${selected._id}`
                          ? "Queueing…"
                          : "Invite"}
                      </Button>
                    )}
                    {data.canManage && selected.live && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 gap-1 text-[10.5px]"
                        disabled={busy !== null}
                        onClick={async () => {
                          setBusy(`extend:${selected._id}`);
                          try {
                            await extendLink({ id: selected._id, days: 30 });
                            toast.success("Portal extended by 30 days");
                          } catch (error) {
                            toast.error(
                              error instanceof Error
                                ? error.message
                                : "Could not extend portal",
                            );
                          } finally {
                            setBusy(null);
                          }
                        }}
                      >
                        <CalendarClock className="size-3" /> Extend
                      </Button>
                    )}
                    {data.canManage && selected.live && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 gap-1 border-red-600/25 text-[10.5px] text-red-700 hover:bg-red-50 dark:text-red-300"
                        disabled={busy !== null}
                        onClick={async () => {
                          if (
                            !window.confirm(
                              `Revoke ${selected.label}? The link will stop working immediately.`,
                            )
                          )
                            return;
                          setBusy(`revoke:${selected._id}`);
                          try {
                            await revokeLink({ id: selected._id });
                            toast.success("Portal revoked");
                          } catch (error) {
                            toast.error(
                              error instanceof Error
                                ? error.message
                                : "Could not revoke portal",
                            );
                          } finally {
                            setBusy(null);
                          }
                        }}
                      >
                        <AlertCircle className="size-3" /> Revoke
                      </Button>
                    )}
                  </div>
                </div>

                <div className="space-y-3 p-3">
                  <div className="flex flex-wrap gap-1.5">
                    {selected.sections.map((section) => (
                      <span
                        key={section}
                        className="rounded-full border border-border bg-secondary/40 px-2 py-0.5 text-[10.5px] text-muted-foreground"
                      >
                        {section.replace(/_/g, " ")}
                      </span>
                    ))}
                  </div>

                  {!selected.live && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/5 px-2.5 py-2 text-[11px] leading-4 text-amber-800 dark:text-amber-300">
                      <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                      This link is {portalState(selected)}. The external page
                      will not expose any records.
                    </div>
                  )}

                  <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/25 px-2.5 py-2">
                    <ShieldCheck className="size-3.5 shrink-0 text-[#0B6B4F] dark:text-[#8CE6C3]" />
                    <p className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-muted-foreground">
                      {window.location.origin}/portal/{selected.token}
                    </p>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 px-1.5 text-[10.5px]"
                      onClick={() => void copyLink(selected.token)}
                    >
                      Copy
                    </Button>
                  </div>
                </div>
              </Panel>

              {selected.kind === "supplier" && selected.orders.length > 0 && (
                <Panel
                  title="Purchase orders"
                  description="Supplier responses are written back to procurement."
                  bodyClassName="p-0"
                >
                  <div className="divide-y divide-border">
                    {selected.orders.map((order) => (
                      <div
                        key={order._id}
                        className="flex flex-wrap items-center gap-2 px-3 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-mono text-[11px] font-semibold">
                            {order.ref}
                          </p>
                          <p className="text-[10.5px] text-muted-foreground">
                            {KES(order.total, true)} · issued{" "}
                            {date(order.issueDate)}
                            {order.deliveryDate
                              ? ` · due ${date(order.deliveryDate)}`
                              : ""}
                          </p>
                          {order.supplierResponseNote && (
                            <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                              “{order.supplierResponseNote}”
                            </p>
                          )}
                        </div>
                        {order.supplierResponse === "confirmed" ? (
                          <span className="flex items-center gap-1 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="size-3" /> Confirmed
                          </span>
                        ) : order.supplierResponse === "issue" ? (
                          <span className="flex items-center gap-1 text-[10.5px] font-medium text-red-700 dark:text-red-400">
                            <AlertCircle className="size-3" /> Issue flagged
                          </span>
                        ) : (
                          <StatusPill
                            value="pending"
                            label="Awaiting response"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </Panel>
              )}

              <Panel
                title="Portal conversation"
                description="Internal updates and external replies stay on the same record."
                bodyClassName="p-0"
              >
                <div className="max-h-[360px] space-y-2.5 overflow-y-auto p-3">
                  {selected.messages.map((entry) => (
                    <div
                      key={entry._id}
                      className={cn(
                        "rounded-xl border px-3 py-2",
                        entry.authorType === "external"
                          ? "border-[#155F8D]/20 bg-[#155F8D]/[0.045]"
                          : "border-border bg-secondary/25",
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold">
                          {entry.authorName}
                        </span>
                        <span className="rounded-full border border-border px-1.5 py-0.5 text-[9.5px] uppercase tracking-wide text-muted-foreground">
                          {entry.authorType === "external"
                            ? "External"
                            : "Internal"}
                        </span>
                        <span className="ml-auto text-[10px] text-muted-foreground">
                          {dateTime(entry.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-line text-[11.5px] leading-5 text-foreground/80">
                        {entry.body}
                      </p>
                    </div>
                  ))}
                  {selected.messages.length === 0 && (
                    <EmptyState
                      title="No messages yet"
                      description="Post a project update or ask the client a question. They can reply from the portal."
                    />
                  )}
                </div>
                {data.canManage && selected.live && (
                  <div className="border-t border-border p-3">
                    <Textarea
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      rows={2}
                      className="text-xs"
                      placeholder="Post an update or ask a question…"
                    />
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-muted-foreground">
                        Visible to the portal contact. Recorded in the audit
                        trail.
                      </span>
                      <Button
                        size="sm"
                        className="gap-1"
                        disabled={busy !== null || message.trim().length < 2}
                        onClick={async () => {
                          setBusy("message");
                          try {
                            await postMessage({
                              linkId: selected._id,
                              body: message,
                            });
                            setMessage("");
                            toast.success("Update posted to the portal");
                          } catch (error) {
                            toast.error(
                              error instanceof Error
                                ? error.message
                                : "Could not post the message",
                            );
                          } finally {
                            setBusy(null);
                          }
                        }}
                      >
                        <MessageSquare className="size-3" />{" "}
                        {busy === "message" ? "Posting…" : "Post update"}
                      </Button>
                    </div>
                  </div>
                )}
              </Panel>

              <Panel
                title="Access history"
                description="Views, invitations, messages and supplier decisions."
                bodyClassName="p-0"
              >
                <div className="max-h-[250px] divide-y divide-border overflow-y-auto">
                  {selected.logs.map((entry) => (
                    <div
                      key={entry._id}
                      className="flex items-start gap-2 px-3 py-2"
                    >
                      <RefreshCw className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-medium capitalize">
                          {entry.action.replace(/_/g, " ")}
                        </p>
                        {entry.detail && (
                          <p className="text-[10.5px] text-muted-foreground">
                            {entry.detail}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {dateTime(entry.createdAt)}
                      </span>
                    </div>
                  ))}
                  {selected.logs.length === 0 && (
                    <p className="px-3 py-6 text-center text-[11px] text-muted-foreground">
                      No access recorded yet.
                    </p>
                  )}
                </div>
              </Panel>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
