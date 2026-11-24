import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { BookOpen, CalendarDays, ExternalLink, Loader2, PenLine } from "lucide-react";

type Result = Awaited<ReturnType<ReturnType<typeof useAction<typeof api.departmentHub.documents>>>>;

/** On a department's page: its documents in the Knowledge Hub and who still owes acknowledgements. */
export function HubDepartmentPanel({ departmentId }: { departmentId: string }) {
  const load = useAction(api.departmentHub.documents);
  const [state, setState] = useState<{ id: string; data: Result | null } | null>(null);
  useEffect(() => {
    let live = true;
    load({ departmentId: departmentId as Id<"departments"> }).then((data) => live && setState({ id: departmentId, data })).catch(() => live && setState({ id: departmentId, data: null }));
    return () => { live = false; };
  }, [load, departmentId]);
  const data = state?.id === departmentId ? state.data : undefined;
  if (data === undefined) return <div className="flex items-center gap-2 rounded-md border border-border p-4 text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" /> Loading the department's Knowledge Hub documents…</div>;
  if (data === null) return null;
  const owed = data.documents.filter((d) => d.outstanding.length > 0);
  const own = data.documents.filter((d) => !owed.includes(d) || d.category !== "policies");
  const nameOf = (email: string) => data.members.find((m) => m.email === email)?.name ?? email;
  return (
    <div className="space-y-3 rounded-md border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">From the Knowledge Hub</p>
          <p className="text-sm font-semibold text-foreground">{data.department}: documents and policies</p>
          {!data.connected && <p className="text-[0.68rem] text-amber-700">The Hub isn't connected yet; showing documents it has announced. Connect it in Administration › Connections.</p>}
        </div>
        <Link to="/calendar" className="inline-flex items-center gap-1 text-xs font-semibold text-primary"><CalendarDays className="size-3.5" /> Department calendar</Link>
      </div>
      {owed.length > 0 && (
        <div>
          <p className="mb-1 flex items-center gap-1 text-xs font-semibold text-red-700"><PenLine className="size-3.5" /> Still to read and acknowledge</p>
          <ul className="space-y-1">
            {owed.map((d) => (
              <li key={d.ref} className="rounded border border-red-200 bg-red-50 px-2 py-1.5 text-xs">
                <a href={d.url} target="_blank" rel="noreferrer" className="font-semibold text-foreground hover:underline">{d.title}</a> <span className="text-muted-foreground">({d.ref})</span>
                <span className="block text-[0.68rem] text-red-800">{d.outstanding.map(nameOf).join(", ")}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <p className="mb-1 flex items-center gap-1 text-xs font-semibold text-foreground"><BookOpen className="size-3.5" /> The department's documents ({own.length})</p>
        {own.length === 0 ? <p className="text-xs text-muted-foreground">No documents are assigned to this department in the Hub yet.</p> : (
          <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded border border-border">
            {own.map((d) => (
              <li key={d.ref} className="flex items-center gap-2 px-2 py-1.5 text-xs">
                <span className="w-24 shrink-0 font-mono text-[0.62rem] text-muted-foreground">{d.ref}</span>
                <span className="min-w-0 flex-1 truncate">{d.title}</span>
                <span className="shrink-0 text-[0.62rem] text-muted-foreground">{d.status.replace(/_/g, " ")}{d.reviewDate ? ` · review ${d.reviewDate}` : ""}</span>
                <a href={d.url} target="_blank" rel="noreferrer" aria-label={`Open ${d.title} in the Hub`}><ExternalLink className="size-3.5 text-primary" /></a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
