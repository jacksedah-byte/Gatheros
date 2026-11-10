import { EntityManager, MetricTile, PageHeader, StatusPill, SummaryStrip, type FormField } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { date, num } from "@/lib/format";
import { opt } from "@/lib/options";
import { useMutation, useQuery } from "convex/react";
import { Eye, Globe2, LayoutTemplate, PenTool } from "lucide-react";
import { toast } from "sonner";

export default function CMS() {
  const entries = useQuery(api.records.list, { entity: "cmsEntries" });
  const projects = useQuery(api.records.list, { entity: "projects" });
  const properties = useQuery(api.records.list, { entity: "eventProperties" });
  const access = useQuery(api.admin.myAccess);
  const canWrite = Boolean(access?.modules.cms.write);
  const update = useMutation(api.records.update);

  const projectOptions = (projects ?? []).map((p) => ({ value: p._id as string, label: `${p.code} · ${p.name}` }));
  const propertyOptions = (properties ?? []).map((p) => ({ value: p._id as string, label: p.name as string }));

  const fields: FormField[] = [
    { key: "title", label: "Title", required: true, full: true },
    { key: "type", label: "Content type", type: "select", required: true, options: opt(["page", "project", "property", "event", "insight", "team", "partner", "legal"]), defaultValue: "page" },
    { key: "slug", label: "URL slug", required: true, placeholder: "e.g. about-us" },
    { key: "status", label: "Publication status", type: "select", required: true, options: opt(["draft", "review", "scheduled", "published", "archived"]), defaultValue: "draft" },
    { key: "summary", label: "Summary", type: "textarea" },
    { key: "body", label: "Body content", type: "textarea", full: true, help: "Plain text or markdown-style content. A rich-text editor is not included in this build." },
    { key: "seoTitle", label: "SEO title" },
    { key: "seoDescription", label: "SEO description", type: "textarea" },
    { key: "linkedProjectId", label: "Linked project", type: "select", options: projectOptions },
    { key: "linkedPropertyId", label: "Linked property", type: "select", options: propertyOptions },
    { key: "publishedAt", label: "Publication date", type: "date" },
  ];

  const published = (entries ?? []).filter((e) => e.status === "published");
  const drafts = (entries ?? []).filter((e) => e.status === "draft");

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 20 · Website CMS"
        title="Website content"
        description="Content records for the public site, linked to the same projects, properties and events as the operations system. Publishing here records status; it is not wired to an external public website in this build."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile label="Content records" value={num(entries?.length)} detail={`${num(published.length)} published · ${num(drafts.length)} draft`} icon={<LayoutTemplate className="size-4" />} />
        <MetricTile label="Published" value={num(published.length)} detail="Status recorded as live" tone="positive" icon={<Globe2 className="size-4" />} />
        <MetricTile label="In review" value={num((entries ?? []).filter((e) => e.status === "review").length)} detail="Awaiting approval" tone="warning" icon={<PenTool className="size-4" />} />
        <MetricTile label="SEO complete" value={num((entries ?? []).filter((e) => e.seoTitle && e.seoDescription).length)} detail={`${num((entries ?? []).filter((e) => !e.seoTitle || !e.seoDescription).length)} missing metadata`} icon={<Eye className="size-4" />} />
      </div>

      <EntityManager
        entity="cmsEntries"
        singular="Content entry"
        plural="Website content"
        rows={entries}
        fields={fields}
        filters={[{ field: "status", label: "Status", options: opt(["draft", "review", "scheduled", "published", "archived"]) }]}
        columns={[
          { key: "title", header: "Title", render: (row) => (<div><p className="font-medium">{row.title as string}</p><p className="font-mono text-[9px] text-muted-foreground">/{row.slug as string}</p></div>) },
          { key: "type", header: "Type" },
          { key: "status", header: "Status", render: (row) => <StatusPill value={row.status as string} /> },
          { key: "publishedAt", header: "Published", hideOnMobile: true, render: (row) => date(row.publishedAt as number) },
          { key: "seoTitle", header: "SEO", hideOnMobile: true, render: (row) => row.seoTitle ? <span className="text-[10px] text-emerald-700 dark:text-emerald-400">Complete</span> : <span className="text-[10px] text-muted-foreground">Missing</span> },
        ]}
        detailExtra={(row) => (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {canWrite && row.status === "draft" && (
                <Button size="sm" variant="outline" onClick={async () => { try { await update({ entity: "cmsEntries", id: row._id, values: { status: "review" } }); toast.success("Sent for review"); } catch (err) { toast.error(err instanceof Error ? err.message : "Update failed"); } }}>
                  Submit for review
                </Button>
              )}
              {canWrite && row.status === "review" && (
                <Button size="sm" onClick={async () => { try { await update({ entity: "cmsEntries", id: row._id, values: { status: "published", publishedAt: Date.now() } }); toast.success("Marked published"); } catch (err) { toast.error(err instanceof Error ? err.message : "Update failed"); } }}>
                  Publish
                </Button>
              )}
              {canWrite && row.status === "published" && (
                <Button size="sm" variant="outline" onClick={async () => { try { await update({ entity: "cmsEntries", id: row._id, values: { status: "archived" } }); toast.success("Archived"); } catch (err) { toast.error(err instanceof Error ? err.message : "Update failed"); } }}>
                  Archive
                </Button>
              )}
            </div>
            <div className="border border-border p-2">
              <p className="label-eyebrow mb-1 text-muted-foreground">Summary</p>
              <p className="text-[11px] leading-5">{row.summary as string ?? "No summary recorded."}</p>
            </div>
            <div>
              <p className="label-eyebrow mb-1 text-muted-foreground">SEO</p>
              <p className="text-[10px]"><span className="text-muted-foreground">Title:</span> {row.seoTitle as string ?? "Missing"}</p>
              <p className="text-[10px]"><span className="text-muted-foreground">Description:</span> {row.seoDescription as string ?? "Missing"}</p>
              <p className="mt-1 font-mono text-[9px] text-muted-foreground">Public path: /{row.slug as string}</p>
            </div>
          </div>
        )}
      />

      <SummaryStrip
        items={[
          { label: "Pages", value: num((entries ?? []).filter((e) => e.type === "page").length) },
          { label: "Project pages", value: num((entries ?? []).filter((e) => e.type === "project").length) },
          { label: "Property pages", value: num((entries ?? []).filter((e) => e.type === "property").length) },
          { label: "Scheduled", value: num((entries ?? []).filter((e) => e.status === "scheduled").length) },
          { label: "Archived", value: num((entries ?? []).filter((e) => e.status === "archived").length) },
        ]}
      />
    </div>
  );
}
