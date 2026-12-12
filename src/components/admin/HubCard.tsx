import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/convex/_generated/api";
import { HUB_URL } from "@/lib/systems";
import { cn } from "@/lib/utils";
import { useAction, useMutation, useQuery } from "convex/react";
import {
  ArrowUpRight,
  CheckCircle2,
  CircleDashed,
  ExternalLink,
  KeyRound,
  Library,
  Loader2,
  RefreshCw,
  Save,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const errorText = (error: unknown) =>
  error instanceof Error
    ? error.message.replace(/^.*Uncaught Error: /, "").split("\n")[0]
    : "That action did not go through.";

/**
 * The one place to attach the Knowledge Hub. It saves the address, makes the
 * handshake and sends our records, so an administrator does not have to know
 * which of the other tabs holds which control.
 */
export function HubCard() {
  const data = useQuery(api.systems.list);
  const register = useMutation(api.systems.register);
  const push = useMutation(api.systems.push);
  const connect = useAction(api.tgc.connect);

  const hubPeer = data?.peers.find((peer) => peer.name === "hub");
  const [url, setUrl] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState<"save" | "sync" | null>(null);

  const address = hubPeer?.url ?? url;
  const connected = Boolean(hubPeer);

  const save = async () => {
    if (!url.trim()) {
      toast.error("Type the Hub's address first.");
      return;
    }
    setBusy("save");
    try {
      await register({ name: "hub", url: url.trim() });
      toast.success("Hub address saved. Links to the Hub now open this address.");
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(null);
    }
  };

  const sync = async () => {
    if (!address.trim()) {
      toast.error("Type the Hub's address first.");
      return;
    }
    setBusy("sync");
    let saved = false;
    try {
      await register({ name: "hub", url: address.trim() });
      saved = true;
      await connect({ url: address.trim(), key: key.trim() || undefined });
      const result = await push({ name: "hub" });
      toast.success(
        `Hub synced: ${result.queued} message${result.queued === 1 ? "" : "s"} queued${
          result.people ? `, ${result.people} people` : ""
        }`,
      );
      setKey("");
    } catch (error) {
      toast.error(
        saved
          ? `${errorText(error)} The address is saved, so Hub links still work.`
          : errorText(error),
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-border/80 bg-card panel-shadow">
      <div className="flex flex-col gap-3 border-b border-border/70 bg-gradient-to-r from-[#155F8D]/10 via-card to-card px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl border border-[#155F8D]/20 bg-[#155F8D]/10 text-[#155F8D] dark:text-[#8CCFF2]">
            <Library className="size-4" />
          </span>
          <div>
            <h2 className="font-display text-[14px] font-semibold tracking-[-0.01em]">
              Knowledge Hub
            </h2>
            <p className="mt-1 max-w-xl text-[12px] leading-5 text-muted-foreground">
              Policies, templates, role packs and documents live in the Hub. Attach it here once
              and GatherOS keeps people, deals and projects in step with it.
            </p>
          </div>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-semibold",
            connected
              ? "border-emerald-600/25 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
              : "border-border bg-secondary/60 text-muted-foreground",
          )}
        >
          {connected ? <CheckCircle2 className="size-3" /> : <CircleDashed className="size-3" />}
          {connected ? "Connected" : "Not connected"}
        </span>
      </div>

      <div className="space-y-3 px-4 py-3.5">
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
          <Input
            value={url || hubPeer?.url || HUB_URL}
            onChange={(event) => setUrl(event.target.value)}
            placeholder={HUB_URL}
            className="h-9 font-mono text-[11.5px]"
            aria-label="Knowledge Hub address"
          />
          <Button
            size="sm"
            variant="outline"
            className="h-9 gap-1.5 text-[11.5px]"
            disabled={busy !== null}
            onClick={() => void save()}
          >
            {busy === "save" ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Save className="size-3.5" />
            )}
            Save address
          </Button>
          <Button
            size="sm"
            className="h-9 gap-1.5 text-[11.5px]"
            disabled={busy !== null}
            onClick={() => void sync()}
          >
            {busy === "sync" ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <RefreshCw className="size-3.5" />
            )}
            {connected ? "Sync now" : "Connect and sync"}
          </Button>
        </div>

        {!data?.hasKey && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-5 text-amber-900 dark:text-amber-200">
            <KeyRound className="size-3.5" />
            <span>
              Create the connection key first, then paste the same key into the Hub's connection
              settings.
            </span>
          </div>
        )}

        {!data?.hasKey && (
          <Input
            value={key}
            onChange={(event) => setKey(event.target.value)}
            placeholder="The Hub's connection key, if it was created there"
            className="h-9 text-[11.5px]"
            aria-label="Knowledge Hub connection key"
          />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" variant="outline" className="h-8 gap-1.5 text-[11.5px]">
            <a href={address || HUB_URL} target="_blank" rel="noreferrer">
              <ExternalLink className="size-3.5" /> Open the Hub
            </a>
          </Button>
          <a
            href="/calendar"
            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#155F8D] hover:text-[#0B6B4F] dark:text-[#8CCFF2]"
          >
            Hub items on the calendar <ArrowUpRight className="size-3" />
          </a>
          <span className="text-[10.5px] text-muted-foreground">
            {hubPeer?.lastSeenAt
              ? `Last message ${new Date(hubPeer.lastSeenAt).toLocaleString()}`
              : "No message yet"}
            {data ? ` · ${data.waiting ?? 0} waiting · ${data.failed ?? 0} failed` : ""}
          </span>
        </div>
      </div>
    </section>
  );
}
