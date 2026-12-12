import { useState } from "react";
import { Link } from "react-router";
import { useAction, useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dateTime } from "@/lib/format";
import { HUB_URL } from "@/lib/systems";
import { cn } from "@/lib/utils";
import {
  ArrowRight,
  ArrowLeftRight,
  CheckCircle2,
  CircleDashed,
  Copy,
  ExternalLink,
  Globe2,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";

type Platform = {
  id: string;
  label: string;
  purpose: string;
  wired: boolean;
  sends: string[];
  receives: string[];
  surfaces: { label: string; to: string }[];
  needs?: string;
};

type Peer = {
  name: string;
  label: string;
  url: string;
  connectedAt: number | null;
  lastSeenAt: number | null;
  wired: boolean;
};

const errorText = (e: unknown) =>
  e instanceof Error
    ? e.message.replace(/^.*Uncaught Error: /, "").split("\n")[0]
    : "Something went wrong";

/**
 * Administration, Connections tab: every platform that works with GatherOS, the sync controls
 * for each one, and the outside applications we could add.
 */
export function SystemsPanel() {
  const data = useQuery(api.systems.list);
  const register = useMutation(api.systems.register);
  const remove = useMutation(api.systems.remove);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);

  if (data === undefined) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="size-5 animate-spin text-primary" />
      </div>
    );
  }
  if (data === null) {
    return (
      <p className="text-[0.74rem] text-muted-foreground">
        Sign in to see the connected platforms.
      </p>
    );
  }

  const peerOf = (id: string) => data.peers.find((p) => p.name === id);
  const attached = data.peers.filter((p) => !data.platforms.some((k) => k.id === p.name));

  const add = () => {
    setBusy(true);
    register({ name, url })
      .then((r) => {
        toast.success(`Attached ${r.label}`);
        setName("");
        setUrl("");
      })
      .catch((e) => toast.error(errorText(e)))
      .finally(() => setBusy(false));
  };

  const copy = (text: string) =>
    navigator.clipboard.writeText(text).then(() => toast.success("Copied"));

  return (
    <div className="space-y-4">
      <div>
        <h3 className="border-b border-border pb-2 text-[0.62rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
          Our platforms
        </h3>
        <p className="mt-2 text-[0.68rem] leading-5 text-muted-foreground">
          GatherOS talks to the other platforms over one signed connection. Each message is kept
          in an outbox and retried until it arrives. Connect a platform here and its records stay
          in step with ours.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-secondary/30 px-2.5 py-2">
          <span className="text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            Our address
          </span>
          <code className="truncate font-mono text-[10.5px] text-foreground">
            {data.selfUrl || "not set on this deployment"}
          </code>
          <Button
            variant="outline"
            size="sm"
            className="h-6 gap-1 text-[10px]"
            onClick={() => copy(data.selfUrl)}
          >
            <Copy className="size-2.5" /> Copy
          </Button>
          <span
            className={cn(
              "ml-auto inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold",
              data.hasKey
                ? "border-[#1A8F52]/25 bg-[#1A8F52]/10 text-[#1A8F52]"
                : "border-amber-600/25 bg-amber-600/10 text-amber-700",
            )}
          >
            <KeyRound className="size-3" />
            {data.hasKey ? "Key created" : "No key yet"}
          </span>
          <span className="text-[10px] text-muted-foreground">
            {data.waiting ?? 0} waiting · {data.failed ?? 0} failed
          </span>
        </div>
        {!data.hasKey && (
          <p className="mt-1.5 text-[10.5px] leading-4 text-amber-700">
            Create the connection key in the panel below this one first. Both systems must use
            the same key.
          </p>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {data.platforms.map((platform) => (
          <PlatformCard
            key={platform.id}
            platform={platform}
            peer={peerOf(platform.id)}
            hasKey={data.hasKey}
            onRemove={(label) =>
              remove({ name: platform.id })
                .then(() => toast.success(`Removed ${label}`))
                .catch((e) => toast.error(errorText(e)))
            }
          />
        ))}
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <p className="flex items-center gap-1.5 text-[0.62rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
          <Plus className="size-3" /> Attach another platform we own
        </p>
        <p className="mt-1.5 text-[0.68rem] leading-5 text-muted-foreground">
          Give the platform the name it uses for itself and its connection address. GatherOS
          then queues and delivers messages addressed to that name. The platform must also list
          GatherOS in its own connection settings before it can send messages back.
        </p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name, e.g. academy"
            className="h-9 rounded-none text-[0.72rem] sm:w-40"
          />
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Its connection address, e.g. https://name-123.convex.site"
            className="h-9 flex-1 rounded-none text-[0.72rem]"
          />
          <Button
            disabled={busy || !name.trim() || !url.trim()}
            className="rounded-none bg-primary text-primary-foreground"
            onClick={add}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="mr-1.5 size-3.5" />}
            Attach
          </Button>
        </div>

        {attached.length > 0 && (
          <ul className="mt-3 divide-y divide-border border-t border-border">
            {attached.map((peer) => (
              <li key={peer.name} className="flex items-center gap-2 py-2">
                {peer.wired ? (
                  <CheckCircle2 className="size-3.5 text-[#1A8F52]" />
                ) : (
                  <XCircle className="size-3.5 text-amber-600" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-semibold text-foreground">{peer.label}</p>
                  <p className="truncate text-[10px] text-muted-foreground">{peer.url}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 text-[10.5px]"
                  onClick={() =>
                    remove({ name: peer.name })
                      .then(() => toast.success(`Removed ${peer.label}`))
                      .catch((e) => toast.error(errorText(e)))
                  }
                >
                  <Trash2 className="size-3" /> Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="border-b border-border pb-2 text-[0.62rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
          Applications we could add
        </h3>
        <p className="mt-2 text-[0.68rem] leading-5 text-muted-foreground">
          These are outside applications, not ours. Each one needs an account and an API key
          before we can switch it on. Say which you want first and we will wire it.
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {(data.apps ?? []).map((app) => (
            <section key={app.id} className="rounded-xl border border-dashed border-border bg-card p-4">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary/50 text-muted-foreground">
                  <Sparkles className="size-3.5" />
                </span>
                <div>
                  <p className="text-[13px] font-semibold text-foreground">{app.label}</p>
                  <p className="mt-0.5 text-[10.5px] leading-4 text-muted-foreground">
                    {app.purpose}
                  </p>
                </div>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <div>
                  <p className="flex items-center gap-1 text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                    <Send className="size-3" /> GatherOS sends
                  </p>
                  <ul className="mt-1 space-y-1 text-[10.5px] leading-4 text-muted-foreground">
                    {app.sends.map((item) => (
                      <li key={item} className="border-l border-border pl-1.5">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="flex items-center gap-1 text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                    <ArrowLeftRight className="size-3" /> It sends back
                  </p>
                  <ul className="mt-1 space-y-1 text-[10.5px] leading-4 text-muted-foreground">
                    {app.receives.map((item) => (
                      <li key={item} className="border-l border-border pl-1.5">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              {app.needs && (
                <p className="mt-3 border-l-2 border-amber-600/40 pl-2 text-[10.5px] leading-4 text-amber-700">
                  Needs: {app.needs}
                </p>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function PlatformCard({
  platform,
  peer,
  hasKey,
  onRemove,
}: {
  platform: Platform;
  peer?: Peer;
  hasKey: boolean;
  onRemove: (label: string) => void;
}) {
  const connect = useAction(api.tgc.connect);
  const push = useMutation(api.systems.push);
  const register = useMutation(api.systems.register);
  const [url, setUrl] = useState(
    peer?.url ?? (platform.id === "hub" ? HUB_URL : ""),
  );
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);

  const connected = Boolean(peer);
  const address = peer?.url ?? url;

  /** Introduces ourselves, then sends our records. */
  const sync = (withKey: boolean) => {
    if (!address.trim()) {
      toast.error("Enter the platform's connection address first.");
      return;
    }
    setBusy(true);
    const target = address.trim();
    let saved = false;
    // Save the address first, so it is kept even when the other system does not answer.
    register({ name: platform.id, url: target })
      .then(() => {
        saved = true;
        return connect({
          url: target,
          key: withKey && key.trim() ? key.trim() : undefined,
        });
      })
      .then(() => push({ name: platform.id }))
      .then((r) => {
        const parts = [`${r.queued} message${r.queued === 1 ? "" : "s"} queued`];
        if (r.people) parts.push(`${r.people} people`);
        if (r.events) parts.push(`${r.events} events`);
        toast.success(`${platform.label} synced: ${parts.join(", ")}`);
        setKey("");
      })
      .catch((e) =>
        toast.error(
          saved
            ? `${errorText(e)} The address is saved, so links to it still work.`
            : errorText(e),
        ),
      )
      .finally(() => setBusy(false));
  };

  return (
    <section
      className={cn(
        "rounded-xl border bg-card p-4",
        connected ? "border-primary/25" : "border-border",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <span
            className={cn(
              "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border",
              connected
                ? "border-primary/25 bg-primary/10 text-primary"
                : "border-border bg-secondary/50 text-muted-foreground",
            )}
          >
            <Globe2 className="size-3.5" />
          </span>
          <div>
            <p className="text-[13px] font-semibold text-foreground">{platform.label}</p>
            <p className="mt-0.5 text-[10.5px] leading-4 text-muted-foreground">
              {platform.purpose}
            </p>
          </div>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold",
            connected
              ? "border-[#1A8F52]/25 bg-[#1A8F52]/10 text-[#1A8F52]"
              : "border-border bg-secondary/50 text-muted-foreground",
          )}
        >
          {connected ? <CheckCircle2 className="size-3" /> : <CircleDashed className="size-3" />}
          {connected ? "Connected" : "Not connected"}
        </span>
      </div>

      {peer && (
        <p className="mt-2 truncate font-mono text-[10px] text-muted-foreground">
          {peer.url} ·{" "}
          {peer.lastSeenAt
            ? `last message ${dateTime(peer.lastSeenAt)}`
            : `added ${peer.connectedAt ? dateTime(peer.connectedAt) : "just now"}`}
        </p>
      )}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div>
          <p className="flex items-center gap-1 text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            <Send className="size-3" /> GatherOS sends
          </p>
          <ul className="mt-1 space-y-1 text-[10.5px] leading-4 text-muted-foreground">
            {platform.sends.map((item) => (
              <li key={item} className="border-l border-border pl-1.5">
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="flex items-center gap-1 text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            <ArrowLeftRight className="size-3" /> It sends back
          </p>
          <ul className="mt-1 space-y-1 text-[10.5px] leading-4 text-muted-foreground">
            {platform.receives.map((item) => (
              <li key={item} className="border-l border-border pl-1.5">
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-3 space-y-2 rounded-lg border border-border bg-secondary/30 p-2">
        {!connected && (
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={
              platform.id === "hub"
                ? HUB_URL
                : "Its address, e.g. https://hub.thegatheringandco.online"
            }
            className="h-8 rounded-none text-[11px]"
          />
        )}
        {!hasKey && (
          <Input
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="Its connection key, if it was created there"
            className="h-8 rounded-none text-[11px]"
          />
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            className="h-7 gap-1 bg-primary text-[10.5px] text-primary-foreground"
            disabled={busy}
            onClick={() => sync(true)}
          >
            {busy ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <RefreshCw className="size-3" />
            )}
            {connected ? "Sync now" : "Connect and sync"}
          </Button>
          {connected && (
            <Button
              variant="outline"
              size="sm"
              className="h-7 gap-1 text-[10.5px]"
              disabled={busy}
              onClick={() => onRemove(platform.label)}
            >
              <Trash2 className="size-3" /> Disconnect
            </Button>
          )}
          {peer && (
            <Button
              variant="outline"
              size="sm"
              className="h-7 gap-1 text-[10.5px]"
              asChild
            >
              <a href={peer.url} target="_blank" rel="noreferrer">
                <ExternalLink className="size-3" /> Open
              </a>
            </Button>
          )}
          <span className="text-[10px] text-muted-foreground">
            {connected
              ? "Repeats the handshake and sends the records again."
              : "Uses the shared key."}
          </span>
        </div>
        <p className="text-[10px] leading-4 text-muted-foreground">
          The address is saved even when the other system does not answer, so links to it keep
          working. It answers once it carries the same connection key and code.
        </p>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {platform.surfaces.map((surface) => (
          <Link
            key={surface.to + surface.label}
            to={surface.to}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/40 px-1.5 py-0.5 text-[10px] font-medium text-foreground hover:border-primary/30"
          >
            {surface.label} <ArrowRight className="size-2.5" />
          </Link>
        ))}
      </div>
    </section>
  );
}
