import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  DataTable,
  MetricTile,
  Panel,
  StatusPill,
} from "@/components/app/primitives";
import { api } from "@/convex/_generated/api";
import { dateTime, titleCase } from "@/lib/format";
import { useAction, useMutation, useQuery } from "convex/react";
import { Mail, MessageCircle, Send, Smartphone, RotateCw } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type TemplateDraft = {
  id?: string;
  name: string;
  key: string;
  channel: string;
  subject: string;
  body: string;
  active: boolean;
};

const EMPTY_TEMPLATE: TemplateDraft = {
  name: "",
  key: "",
  channel: "email",
  subject: "",
  body: "",
  active: true,
};

export function CommunicationsPanel({ canManage }: { canManage: boolean }) {
  const data = useQuery(api.communications.adminData);
  const providerStatus = useAction(api.communicationsNode.providerStatus);
  const sendPending = useAction(api.communicationsNode.sendPending);
  const saveTemplate = useMutation(api.communications.saveTemplate);
  const toggleTemplate = useMutation(api.communications.toggleTemplate);
  const queueMessage = useMutation(api.communications.queueMessage);
  const retryMessage = useMutation(api.communications.retryMessage);
  const [providers, setProviders] = useState<{
    email: boolean;
    sms: boolean;
    whatsapp: boolean;
  } | null>(null);
  const [template, setTemplate] = useState<TemplateDraft>(EMPTY_TEMPLATE);
  const [busy, setBusy] = useState<string | null>(null);
  const [manual, setManual] = useState({
    channel: "email",
    to: "",
    subject: "",
    body: "",
  });

  useEffect(() => {
    if (!canManage) return;
    void providerStatus({})
      .then(setProviders)
      .catch(() => setProviders(null));
  }, [canManage, providerStatus]);

  if (!data)
    return (
      <p className="text-xs text-muted-foreground">Loading communications…</p>
    );

  const queued = data.outbox.filter(
    (message) => message.status === "queued",
  ).length;
  const sent = data.outbox.filter(
    (message) => message.status === "sent",
  ).length;
  const failed = data.outbox.filter((message) =>
    ["failed", "not_configured"].includes(message.status),
  ).length;
  const editTemplate = (row: (typeof data.templates)[number]) => {
    setTemplate({
      id: row._id,
      name: row.name,
      key: row.key,
      channel: row.channel,
      subject: row.subject ?? "",
      body: row.body,
      active: row.active,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Queued messages"
          value={queued}
          detail="High-priority delivery queue"
          tone={queued ? "warning" : "positive"}
          icon={<Mail className="size-4" />}
        />
        <MetricTile
          label="Delivered"
          value={sent}
          detail="Provider-confirmed sends"
          tone="positive"
          icon={<Send className="size-4" />}
        />
        <MetricTile
          label="Needs attention"
          value={failed}
          detail="Failed or provider not configured"
          tone={failed ? "danger" : "positive"}
          icon={<RotateCw className="size-4" />}
        />
        <MetricTile
          label="Templates"
          value={data.templates.length}
          detail={`${data.templates.filter((item) => item.active).length} active`}
          tone="accent"
          icon={<MessageCircle className="size-4" />}
        />
      </div>

      <div className="grid gap-2 rounded-2xl border border-border bg-card p-4 text-xs sm:grid-cols-3">
        <div className="flex items-center gap-2">
          <Mail className="size-4 text-[#155F8D]" />
          <span>
            Email: {providers?.email ? "provider connected" : "not configured"}
          </span>
          <StatusPill value={providers?.email ? "active" : "paused"} />
        </div>
        <div className="flex items-center gap-2">
          <Smartphone className="size-4 text-[#155F8D]" />
          <span>
            SMS: {providers?.sms ? "provider connected" : "not configured"}
          </span>
          <StatusPill value={providers?.sms ? "active" : "paused"} />
        </div>
        <div className="flex items-center gap-2">
          <MessageCircle className="size-4 text-[#155F8D]" />
          <span>
            WhatsApp:{" "}
            {providers?.whatsapp ? "provider connected" : "not configured"}
          </span>
          <StatusPill value={providers?.whatsapp ? "active" : "paused"} />
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        <Panel
          title={template.id ? "Edit message template" : "New message template"}
          description="Templates are used for operational notices. High-priority notifications are queued automatically."
          actions={
            template.id ? (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-[11px]"
                onClick={() => setTemplate(EMPTY_TEMPLATE)}
              >
                New template
              </Button>
            ) : undefined
          }
        >
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Template name</Label>
                <Input
                  value={template.name}
                  onChange={(event) =>
                    setTemplate((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  className="h-9 text-xs"
                  placeholder="Approval reminder"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Template key</Label>
                <Input
                  value={template.key}
                  onChange={(event) =>
                    setTemplate((current) => ({
                      ...current,
                      key: event.target.value,
                    }))
                  }
                  className="h-9 font-mono text-xs"
                  placeholder="approval_reminder"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Channel</Label>
                <select
                  value={template.channel}
                  onChange={(event) =>
                    setTemplate((current) => ({
                      ...current,
                      channel: event.target.value,
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-input bg-card px-2 text-xs"
                >
                  {data.channels.map((channel) => (
                    <option key={channel} value={channel}>
                      {titleCase(channel)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Active</Label>
                <label className="flex h-9 items-center gap-2 rounded-lg border border-input px-2 text-xs">
                  <input
                    type="checkbox"
                    checked={template.active}
                    onChange={(event) =>
                      setTemplate((current) => ({
                        ...current,
                        active: event.target.checked,
                      }))
                    }
                  />
                  Enabled for use
                </label>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-[11.5px]">Subject</Label>
                <Input
                  value={template.subject}
                  onChange={(event) =>
                    setTemplate((current) => ({
                      ...current,
                      subject: event.target.value,
                    }))
                  }
                  className="h-9 text-xs"
                  placeholder="Approval required: {{title}}"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-[11.5px]">Body</Label>
                <Textarea
                  value={template.body}
                  onChange={(event) =>
                    setTemplate((current) => ({
                      ...current,
                      body: event.target.value,
                    }))
                  }
                  rows={5}
                  className="text-xs"
                  placeholder="Hello {{name}}, a decision is waiting for you..."
                />
                <p className="text-[10.5px] leading-4 text-muted-foreground">
                  Use placeholders such as {"{{name}}"}, {"{{title}}"} or{" "}
                  {"{{link}}"}. Delivery is queued; the provider is called when
                  you run the queue.
                </p>
              </div>
            </div>
            <Button
              size="sm"
              disabled={
                !canManage ||
                busy !== null ||
                !template.name.trim() ||
                !template.body.trim()
              }
              onClick={async () => {
                setBusy("template");
                try {
                  await saveTemplate({
                    id: template.id as never,
                    name: template.name,
                    key: template.key || template.name,
                    channel: template.channel,
                    subject: template.subject || undefined,
                    body: template.body,
                    active: template.active,
                  });
                  toast.success("Template saved");
                  setTemplate(EMPTY_TEMPLATE);
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : "Could not save template",
                  );
                } finally {
                  setBusy(null);
                }
              }}
            >
              {busy === "template"
                ? "Saving…"
                : template.id
                  ? "Save template"
                  : "Create template"}
            </Button>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel
            title="Templates"
            description="Operational message patterns."
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {data.templates.map((row) => (
                <button
                  key={row._id}
                  type="button"
                  onClick={() => editTemplate(row)}
                  className="block w-full px-4 py-3 text-left transition hover:bg-secondary/30"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold">{row.name}</p>
                      <p className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">
                        {row.key} · {row.channel}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <StatusPill value={row.active ? "active" : "paused"} />
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 text-[10.5px]"
                        disabled={!canManage}
                        onClick={async (event) => {
                          event.stopPropagation();
                          try {
                            await toggleTemplate({ id: row._id as never });
                            toast.success(
                              row.active
                                ? "Template paused"
                                : "Template enabled",
                            );
                          } catch (error) {
                            toast.error(
                              error instanceof Error
                                ? error.message
                                : "Could not toggle template",
                            );
                          }
                        }}
                      >
                        {row.active ? "Pause" : "Enable"}
                      </Button>
                    </div>
                  </div>
                </button>
              ))}
              {data.templates.length === 0 && (
                <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                  No templates yet.
                </p>
              )}
            </div>
          </Panel>

          <Panel
            title="Manual message"
            description="Send an operational message without leaving the audit trail."
          >
            <div className="space-y-2">
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  value={manual.channel}
                  onChange={(event) =>
                    setManual((current) => ({
                      ...current,
                      channel: event.target.value,
                    }))
                  }
                  className="h-9 rounded-lg border border-input bg-card px-2 text-xs"
                >
                  {data.channels.map((channel) => (
                    <option key={channel} value={channel}>
                      {titleCase(channel)}
                    </option>
                  ))}
                </select>
                <Input
                  value={manual.to}
                  onChange={(event) =>
                    setManual((current) => ({
                      ...current,
                      to: event.target.value,
                    }))
                  }
                  className="h-9 text-xs"
                  placeholder={
                    manual.channel === "email" ? "Email address" : "+254…"
                  }
                />
              </div>
              <Input
                value={manual.subject}
                onChange={(event) =>
                  setManual((current) => ({
                    ...current,
                    subject: event.target.value,
                  }))
                }
                className="h-9 text-xs"
                placeholder="Subject (email)"
              />
              <Textarea
                value={manual.body}
                onChange={(event) =>
                  setManual((current) => ({
                    ...current,
                    body: event.target.value,
                  }))
                }
                rows={3}
                className="text-xs"
                placeholder="Message body"
              />
              <Button
                size="sm"
                className="gap-1.5"
                disabled={
                  !canManage ||
                  !manual.to.trim() ||
                  !manual.body.trim() ||
                  busy !== null
                }
                onClick={async () => {
                  setBusy("manual");
                  try {
                    await queueMessage({
                      channel: manual.channel,
                      to: manual.to,
                      subject: manual.subject || undefined,
                      body: manual.body,
                    });
                    toast.success("Message queued");
                    setManual((current) => ({
                      ...current,
                      to: "",
                      subject: "",
                      body: "",
                    }));
                  } catch (error) {
                    toast.error(
                      error instanceof Error
                        ? error.message
                        : "Could not queue message",
                    );
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                <Send className="size-3.5" /> Queue message
              </Button>
            </div>
          </Panel>
        </div>
      </div>

      <Panel
        title="Delivery outbox"
        description="Nothing is sent silently. Queued high-priority notifications are processed here."
        actions={
          <Button
            size="sm"
            className="gap-1.5"
            disabled={!canManage || busy !== null}
            onClick={async () => {
              setBusy("send");
              try {
                const result = await sendPending({ limit: 12 });
                if (result.notConfigured) {
                  toast.error(
                    "Provider not configured. Set the email or Twilio keys in the Keys tab.",
                  );
                } else {
                  toast.success(
                    `${result.sent} sent · ${result.failed} failed · ${result.processed} processed`,
                  );
                }
                const next = await providerStatus({});
                setProviders(next);
              } catch (error) {
                toast.error(
                  error instanceof Error
                    ? error.message
                    : "Could not send queued messages",
                );
              } finally {
                setBusy(null);
              }
            }}
          >
            <Send className="size-3.5" />{" "}
            {busy === "send" ? "Sending…" : "Send queued now"}
          </Button>
        }
        bodyClassName="p-0"
      >
        <DataTable
          rows={data.outbox.map((message) => ({ ...message }))}
          searchKeys={["to", "subject", "channel", "status", "error"]}
          pageSize={10}
          emptyTitle="Outbox is empty"
          emptyDescription="High-priority notifications and manual messages appear here with delivery evidence."
          columns={[
            {
              key: "channel",
              header: "Channel",
              render: (row) => <StatusPill value={row.channel as string} />,
            },
            {
              key: "to",
              header: "Recipient",
              render: (row) => (
                <div>
                  <p>{(row.to as string) ?? "—"}</p>
                  <p className="max-w-[280px] truncate text-[10.5px] text-muted-foreground">
                    {(row.subject as string) ?? (row.body as string)}
                  </p>
                </div>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (row) => (
                <StatusPill
                  value={row.status as string}
                  label={titleCase(row.status as string)}
                />
              ),
            },
            {
              key: "attempts",
              header: "Tries",
              align: "right",
              hideOnMobile: true,
            },
            {
              key: "createdAt",
              header: "Queued",
              hideOnMobile: true,
              render: (row) => dateTime(row.createdAt as number),
            },
            {
              key: "action",
              header: "",
              render: (row) =>
                ["failed", "not_configured"].includes(String(row.status)) &&
                canManage ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-6 text-[10.5px]"
                    onClick={async () => {
                      try {
                        await retryMessage({ id: row._id as never });
                        toast.success("Message queued for retry");
                      } catch (error) {
                        toast.error(
                          error instanceof Error
                            ? error.message
                            : "Could not retry",
                        );
                      }
                    }}
                  >
                    Retry
                  </Button>
                ) : row.error ? (
                  <span
                    className="block max-w-[220px] truncate text-[10px] text-red-700"
                    title={String(row.error)}
                  >
                    {String(row.error)}
                  </span>
                ) : null,
            },
          ]}
        />
      </Panel>

      <Panel
        title="Team delivery preferences"
        description="People control which channels may reach them. Email is enabled by default for high-priority notices."
        bodyClassName="p-0"
      >
        <div className="divide-y divide-border">
          {data.users.map((user) => (
            <div
              key={user._id}
              className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-xs"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">{user.name}</p>
                <p className="text-[10.5px] text-muted-foreground">
                  {user.email ?? "No email"}{" "}
                  {user.phone ? `· ${user.phone}` : ""}
                </p>
              </div>
              <span className="text-[10.5px] text-muted-foreground">
                Email {user.preference?.email === false ? "off" : "on"} · SMS{" "}
                {user.preference?.sms ? "on" : "off"} · WhatsApp{" "}
                {user.preference?.whatsapp ? "on" : "off"}
              </span>
            </div>
          ))}
        </div>
      </Panel>

      {!providers?.email && (
        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-[11.5px] leading-5 text-amber-900 dark:text-amber-300">
          Email delivery is not configured. Add{" "}
          <code className="font-mono">RESEND_API_KEY</code> and{" "}
          <code className="font-mono">COMM_FROM_EMAIL</code> in the Keys tab.
          SMS/WhatsApp use <code className="font-mono">TWILIO_ACCOUNT_SID</code>
          , <code className="font-mono">TWILIO_AUTH_TOKEN</code> and the
          relevant sender number. Messages remain safely queued until a provider
          is connected.
        </div>
      )}
    </div>
  );
}
