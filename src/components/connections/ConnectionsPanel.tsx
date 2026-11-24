import { useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dateTime as formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CheckCircle2, Copy, KeyRound, Link2, Loader2, RefreshCw, XCircle } from "lucide-react";

/** Administration: the connection with GatherOS and the website. */
export function ConnectionsPanel() {
  const status = useQuery(api.tgc.status);
  const reveal = useMutation(api.tgc.revealKey);
  const connect = useAction(api.tgc.connect);
  const retry = useMutation(api.tgc.retryFailed);
  const [key, setKey] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState(false);
  if (status === undefined) return <div className="flex justify-center py-12"><Loader2 className="size-5 animate-spin text-primary" /></div>;
  if (status === null) return <p className="text-[0.74rem] text-muted-foreground">Only the super administrator can manage connections.</p>;
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast.success("Copied"));
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
      <section className="space-y-5">
        <div className="border border-border bg-card p-4">
          <p className="text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">GatherOS's connection address</p>
          <div className="mt-2 flex items-center gap-2"><code className="flex-1 truncate bg-muted/50 px-2 py-1.5 font-mono text-[0.7rem]">{status.selfUrl}</code><Button variant="outline" size="sm" className="rounded-none" onClick={() => copy(status.selfUrl)}><Copy className="size-3.5" /></Button></div>
          <p className="text-[0.62rem] font-semibold uppercase tracking-[0.12em] mt-4 text-muted-foreground">Connection key</p>
          {key ? (
            <div className="mt-2 flex items-center gap-2"><code className="flex-1 truncate bg-muted/50 px-2 py-1.5 font-mono text-[0.66rem]">{key}</code><Button variant="outline" size="sm" className="rounded-none" onClick={() => copy(key)}><Copy className="size-3.5" /></Button></div>
          ) : (
            <Button variant="outline" className="mt-2 rounded-none border-primary text-primary" onClick={() => reveal({ create: true }).then((k) => setKey(k))}><KeyRound className="mr-1.5 size-3.5" /> {status.hasKey ? "Show the key" : "Create the key"}</Button>
          )}
          <p className="mt-3 text-[0.66rem] leading-5 text-muted-foreground">To connect the Knowledge Hub or the website: open its connection settings, paste GatherOS's address and the key, and choose Connect. Treat the key like a password.</p>
        </div>
        <div className="border border-border bg-card p-4">
          <p className="text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Connect to another system from here</p>
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Its connection address, e.g. https://name-123.convex.site" className="mt-2 h-9 rounded-none text-[0.72rem]" />
          {!status.hasKey && <Input value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Connection key (if it was created in the other system)" className="mt-2 h-9 rounded-none text-[0.72rem]" />}
          <Button disabled={busy || !url} className="mt-2 rounded-none bg-primary text-primary-foreground" onClick={() => { setBusy(true); connect({ url, key: paste || undefined }).then((r) => toast.success(`Connected: ${r.connected.join(", ")}`)).catch((e) => toast.error(e instanceof Error ? e.message.replace(/^.*Uncaught Error: /, "").split("\n")[0] : "Couldn't connect")).finally(() => setBusy(false)); }}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="mr-1.5 size-3.5" />} Connect
          </Button>
        </div>
      </section>
      <section>
        <h3 className="text-[0.62rem] font-semibold uppercase tracking-[0.12em] border-b border-border pb-2 text-muted-foreground">Connected systems</h3>
        <ul className="mt-2 space-y-2">
          {status.peers.length === 0 ? <li className="text-[0.72rem] text-muted-foreground">Nothing connected yet.</li> : status.peers.map((p) => (
            <li key={p.name} className="flex items-center gap-3 border border-border bg-card px-3 py-2">
              <CheckCircle2 className="size-4 text-[#1A8F52]" />
              <div className="min-w-0 flex-1"><p className="text-[0.76rem] font-semibold text-foreground">{p.label}</p><p className="truncate text-[0.62rem] text-muted-foreground">{p.url} · {p.lastSeenAt ? `last message ${formatDateTime(p.lastSeenAt)}` : `connected ${p.connectedAt ? formatDateTime(p.connectedAt) : ""}`}</p></div>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex items-center justify-between border-b border-border pb-2">
          <h3 className="text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Messages · {status.waiting} waiting · {status.failed} failed</h3>
          {status.failed > 0 && <Button variant="outline" size="sm" className="h-7 rounded-none text-[0.64rem]" onClick={() => retry().then((n) => toast.success(`Retrying ${n}`))}><RefreshCw className="mr-1 size-3" /> Retry failed</Button>}
        </div>
        <ul className="mt-2 max-h-96 divide-y divide-border overflow-y-auto text-[0.68rem]">
          {[...status.outbox.map((m) => ({ ...m, dir: "out" as const, at: m.createdAt, peer: m.to })), ...status.inbox.map((m) => ({ id: m.id, type: m.type, status: m.status, lastError: m.error, dir: "in" as const, at: m.receivedAt, peer: m.from, attempts: 0 }))].sort((a, b) => b.at - a.at).slice(0, 60).map((m) => (
            <li key={`${m.dir}-${m.id}`} className="flex items-start gap-2 py-1.5">
              {m.status === "failed" ? <XCircle className="mt-0.5 size-3.5 text-red-700" /> : m.status === "pending" ? <Loader2 className="mt-0.5 size-3.5 text-amber-600" /> : <CheckCircle2 className="mt-0.5 size-3.5 text-[#1A8F52]" />}
              <span className="min-w-0 flex-1"><span className="font-semibold text-foreground">{m.dir === "out" ? `→ ${m.peer}` : `← ${m.peer}`}</span> {m.type}<span className={cn("block text-[0.6rem]", m.lastError ? "text-red-700" : "text-muted-foreground")}>{formatDateTime(m.at)}{m.lastError ? ` · ${m.lastError}` : ""}</span></span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
