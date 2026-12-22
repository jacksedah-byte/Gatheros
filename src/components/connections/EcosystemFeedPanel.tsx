import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { dateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AlertTriangle, ExternalLink, Info, Radio } from "lucide-react";

const FILTERS = [
  { id: "", label: "All systems" },
  { id: "social", label: "Social Studio" },
  { id: "vault", label: "IP & Systems Vault" },
  { id: "growth", label: "GATHER GROWTH" },
  { id: "people", label: "People" },
  { id: "hub", label: "Knowledge Hub" },
];

/** Administration › Connections: what is happening across the connected systems. */
export function EcosystemFeedPanel() {
  const [system, setSystem] = useState("");
  const rows = useQuery(api.ecosystem.feed, { system: system || undefined, limit: 80 });
  if (rows === null) return null;
  return (
    <section className="border border-border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-[#33CC7A]" />
          <h3 className="text-sm font-semibold">Ecosystem activity</h3>
          <span className="text-[0.68rem] text-muted-foreground">Reported by the connected systems, newest first</span>
        </div>
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setSystem(f.id)}
              className={cn(
                "rounded-full border px-2 py-0.5 text-[0.68rem]",
                system === f.id ? "border-[#1F3954] bg-[#1F3954] text-white" : "border-border text-muted-foreground hover:bg-muted",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </header>
      {rows === undefined ? (
        <p className="px-3 py-4 text-xs text-muted-foreground">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="px-3 py-4 text-xs text-muted-foreground">
          Nothing reported yet. Once Social Studio, the Vault, GATHER GROWTH or the People system is connected, their activity appears here.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r._id} className="flex items-start gap-2 px-3 py-2">
              {r.severity === "warning" ? (
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              ) : (
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 text-xs">
                  <span className="font-medium">{r.title}</span>
                  {r.url && (
                    <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-[#1F3954] underline-offset-2 hover:underline">
                      open <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                {r.details && <p className="text-[0.7rem] text-muted-foreground">{r.details}</p>}
                <p className="text-[0.65rem] text-muted-foreground">
                  {r.label} · {dateTime(r.at)}
                  {r.actor ? ` · ${r.actor}` : ""}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
