import { useQuery } from "convex/react";
import { Link } from "react-router";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { INTEGRATIONS, type Integration } from "@/lib/integrations";
import { cn } from "@/lib/utils";
import {
  CheckCircle2,
  CircleDashed,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  TriangleAlert,
} from "lucide-react";

type State = "on" | "off" | "check";

/**
 * Administration, Integrations tab. One card per service: what it does, the live
 * status, the exact variable names, and the numbered steps to switch it on.
 * The status comes from the deployment, so it cannot go stale on this screen.
 */
export function IntegrationsPanel() {
  const providers = useQuery(api.operations.providerStatus);
  const connection = useQuery(api.tgc.status);

  if (providers === undefined) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="size-5 animate-spin text-primary" />
      </div>
    );
  }

  const peers = connection?.peers ?? [];
  const stateOf = (id: string): State => {
    if (id === "convex") return connection?.selfUrl ? "on" : "off";
    if (id === "signin") return providers.siteUrl ? "on" : "off";
    if (id === "resend") return providers.email ? "on" : "off";
    if (id === "twilio-sms") return providers.sms ? "on" : "off";
    if (id === "whatsapp") return providers.whatsapp ? "on" : "off";
    return peers.some((p) => p.name === id) ? "on" : "off";
  };

  const valueOf = (id: string): string | null => {
    if (id === "convex") return connection?.selfUrl || null;
    if (id === "signin") return providers.siteUrl;
    if (id === "resend") return providers.emailFrom;
    const peer = peers.find((p) => p.name === id);
    return peer ? peer.url : null;
  };

  const on = INTEGRATIONS.filter((s) => stateOf(s.id) === "on").length;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-card p-4">
        <p className="text-[0.62rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
          Integrations
        </p>
        <p className="mt-1.5 text-[0.72rem] leading-5 text-muted-foreground">
          These are the services GatherOS runs on and sends through. Each card shows the live
          status on this deployment, the exact variable names it reads, and the steps to switch
          it on. Only a super administrator sees this screen.
        </p>
        <p className="mt-2 text-[0.7rem] font-semibold text-foreground">
          {on} of {INTEGRATIONS.length} switched on
        </p>
        <p className="mt-1 text-[0.68rem] leading-5 text-amber-700">
          Keys are set in the Convex dashboard, not on this screen: a key typed here would still
          be needed by the server, and the server reads only the values the deployment carries.
        </p>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        {INTEGRATIONS.map((service) => (
          <ServiceCard
            key={service.id}
            service={service}
            state={stateOf(service.id)}
            value={valueOf(service.id)}
            hasKey={Boolean(connection?.hasKey)}
          />
        ))}
      </div>
    </div>
  );
}

function ServiceCard({
  service,
  state,
  value,
  hasKey,
}: {
  service: Integration;
  state: State;
  value: string | null;
  hasKey: boolean;
}) {
  const copy = (text: string) =>
    navigator.clipboard.writeText(text).then(() => toast.success(`Copied ${text}`));

  const badge =
    state === "on"
      ? { text: "Switched on", tone: "border-[#1A8F52]/25 bg-[#1A8F52]/10 text-[#1A8F52]", icon: <CheckCircle2 className="size-3" /> }
      : state === "check"
        ? { text: "Check in Convex", tone: "border-amber-600/25 bg-amber-600/10 text-amber-700", icon: <TriangleAlert className="size-3" /> }
        : { text: "Not set", tone: "border-border bg-secondary/50 text-muted-foreground", icon: <CircleDashed className="size-3" /> };

  const external = service.setup.url.startsWith("http");

  return (
    <section
      className={cn(
        "rounded-xl border bg-card p-4",
        state === "on" ? "border-primary/25" : "border-border",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-foreground">{service.label}</p>
          <p className="mt-0.5 text-[10.5px] leading-4 text-muted-foreground">{service.purpose}</p>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold",
            badge.tone,
          )}
        >
          {badge.icon}
          {badge.text}
        </span>
      </div>

      {value && (
        <p className="mt-2 truncate font-mono text-[10px] text-muted-foreground">{value}</p>
      )}

      {service.vars.length > 0 && (
        <div className="mt-3">
          <p className="flex items-center gap-1 text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            <KeyRound className="size-3" /> Variables the deployment reads
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {service.vars.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => copy(name)}
                title="Copy the name"
                className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/40 px-1.5 py-0.5 font-mono text-[10px] text-foreground hover:border-primary/30"
              >
                {name} <Copy className="size-2.5 text-muted-foreground" />
              </button>
            ))}
          </div>
        </div>
      )}

      <ol className="mt-3 space-y-1.5">
        {service.steps.map((step, index) => (
          <li key={step} className="flex gap-2 text-[10.5px] leading-4 text-muted-foreground">
            <span className="mt-[1px] flex size-4 shrink-0 items-center justify-center rounded-full border border-border bg-secondary/50 text-[9px] font-semibold text-foreground">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      <p className="mt-3 border-l-2 border-amber-600/40 pl-2 text-[10.5px] leading-4 text-amber-700">
        Without it: {service.missing}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {external ? (
          <Button variant="outline" size="sm" className="h-7 gap-1 text-[10.5px]" asChild>
            <a href={service.setup.url} target="_blank" rel="noreferrer">
              {service.setup.label} <ExternalLink className="size-3" />
            </a>
          </Button>
        ) : (
          <Button variant="outline" size="sm" className="h-7 gap-1 text-[10.5px]" asChild>
            <Link to={service.setup.url}>
              {service.setup.label} <ExternalLink className="size-3" />
            </Link>
          </Button>
        )}
        {(service.id === "hub" || service.id === "website") && !hasKey && (
          <span className="text-[10px] text-amber-700">
            Create the connection key on the Connections tab first.
          </span>
        )}
      </div>
    </section>
  );
}
