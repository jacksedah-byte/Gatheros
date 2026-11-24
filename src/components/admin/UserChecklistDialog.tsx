import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/convex/_generated/api";
import { dateTime, titleCase } from "@/lib/format";
import { useMutation, useQuery } from "convex/react";
import { Check, ExternalLink, Loader2, Plus } from "lucide-react";
import { Link } from "react-router";
import { useState } from "react";
import { toast } from "sonner";

function ChecklistGroup({
  title,
  kind,
  items,
  onSeed,
  seeding,
  onToggle,
}: {
  title: string;
  kind: "onboarding" | "offboarding";
  items: Array<{ _id: string; label: string; status: string; href?: string; completedAt?: number }>;
  onSeed: (kind: "onboarding" | "offboarding") => void;
  seeding: string | null;
  onToggle: (itemId: string, done: boolean) => void;
}) {
  return (
    <div className="rounded-xl border border-border">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/30 px-3 py-2.5">
        <div>
          <p className="text-[11.5px] font-semibold">{title}</p>
          <p className="text-[9.5px] text-muted-foreground">
            {items.filter((item) => item.status === "done").length}/{items.length} complete
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="h-7 gap-1 px-2 text-[10px]"
          disabled={seeding !== null || items.length > 0}
          onClick={() => onSeed(kind)}
        >
          {seeding === kind ? <Loader2 className="size-3 animate-spin" /> : <Plus className="size-3" />}
          Create
        </Button>
      </div>
      <div className="divide-y divide-border/70">
        {items.map((item) => (
          <div key={item._id} className="flex items-start gap-2 px-3 py-2.5">
            <button
              type="button"
              aria-label={`${item.status === "done" ? "Reopen" : "Complete"} ${item.label}`}
              className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border ${
                item.status === "done"
                  ? "border-[var(--brand-green)] bg-[var(--brand-green)] text-[var(--brand-deep)]"
                  : "border-border hover:border-[var(--brand-green)]"
              }`}
              onClick={() => onToggle(item._id, item.status !== "done")}
            >
              {item.status === "done" && <Check className="size-2.5" strokeWidth={3} />}
            </button>
            <div className="min-w-0 flex-1">
              <p className={`text-[10.5px] font-medium ${item.status === "done" ? "text-muted-foreground line-through" : ""}`}>
                {item.label}
              </p>
              <p className="text-[9px] text-muted-foreground">
                {item.completedAt ? `Completed ${dateTime(item.completedAt)}` : "Open"}
              </p>
            </div>
            {item.href && (
              <Link
                to={item.href}
                className="mt-0.5 text-muted-foreground hover:text-foreground"
                aria-label={`Open ${item.label}`}
              >
                <ExternalLink className="size-3" />
              </Link>
            )}
          </div>
        ))}
        {items.length === 0 && (
          <p className="px-3 py-6 text-center text-[10.5px] text-muted-foreground">
            No {kind} checklist yet.
          </p>
        )}
      </div>
    </div>
  );
}

export function UserChecklistDialog({
  userId,
  onClose,
}: {
  userId: string | null;
  onClose: () => void;
}) {
  const checklist = useQuery(
    api.studio.userChecklist,
    userId ? { userId: userId as never } : "skip",
  );
  const seed = useMutation(api.studio.seedUserChecklist);
  const toggle = useMutation(api.studio.toggleUserChecklistItem);
  const [seeding, setSeeding] = useState<string | null>(null);

  const items = checklist?.items ?? [];
  const onboarding = items.filter((item) => (item.kind ?? "onboarding") === "onboarding");
  const offboarding = items.filter((item) => item.kind === "offboarding");

  const onSeed = async (kind: "onboarding" | "offboarding") => {
    if (!userId) return;
    setSeeding(kind);
    try {
      await seed({ userId: userId as never, kind });
      toast.success(`${titleCase(kind)} checklist created`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the checklist");
    } finally {
      setSeeding(null);
    }
  };

  const onToggle = async (itemId: string, done: boolean) => {
    try {
      await toggle({ itemId: itemId as never, done });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update the checklist");
    }
  };

  return (
    <Dialog open={Boolean(userId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{checklist?.name ?? "Team member"} · checklist</DialogTitle>
          <DialogDescription>
            Role-based onboarding and offboarding steps. Completing an item changes the person&apos;s checklist only.
          </DialogDescription>
        </DialogHeader>
        {checklist && (
          <div className="mb-1 flex flex-wrap items-center gap-2 text-[10.5px] text-muted-foreground">
            <span>{checklist.email}</span>
            {checklist.role && <span>· {titleCase(checklist.role)}</span>}
            <span>
              · {checklist.documentsOutstanding} document
              {checklist.documentsOutstanding === 1 ? "" : "s"} outstanding
            </span>
          </div>
        )}
        <div className="grid gap-3 md:grid-cols-2">
          <ChecklistGroup
            title="Onboarding"
            kind="onboarding"
            items={onboarding}
            onSeed={(kind) => void onSeed(kind)}
            seeding={seeding}
            onToggle={(id, done) => void onToggle(id, done)}
          />
          <ChecklistGroup
            title="Offboarding"
            kind="offboarding"
            items={offboarding}
            onSeed={(kind) => void onSeed(kind)}
            seeding={seeding}
            onToggle={(id, done) => void onToggle(id, done)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
