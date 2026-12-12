import {
  DocumentLink,
  EntityManager,
  MetricTile,
  PageHeader,
  StatusPill,
  SummaryStrip,
  type FormField,
} from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import { date, num, titleCase } from "@/lib/format";
import { opt } from "@/lib/options";
import { HUB_URL } from "@/lib/systems";
import { useMutation, useQuery } from "convex/react";
import { BookOpen, ExternalLink, FileText, FolderOpen, Lock, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

const CATEGORIES = [
  "Governance",
  "Finance",
  "Projects",
  "Events",
  "People",
  "Procurement",
  "Risk",
  "Marketing",
  "Brand",
  "Client",
  "Reports",
  "SOP",
];

export default function Knowledge() {
  const documents = useQuery(api.records.list, { entity: "documents" });
  const sops = useQuery(api.records.list, { entity: "sops" });
  const access = useQuery(api.admin.myAccess);
  const systems = useQuery(api.systems.list);
  const hubUrl = systems?.peers.find((p) => p.name === "hub")?.url ?? HUB_URL;
  const canWrite = Boolean(access?.modules.knowledge.write);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Governance");
  const [folder, setFolder] = useState("General");
  const [confidential, setConfidential] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const generateUploadUrl = useMutation(api.admin.generateUploadUrl);
  const attachDocument = useMutation(api.admin.attachDocument);

  const upload = async () => {
    if (!file) {
      toast.error("Choose a file to upload");
      return;
    }
    setBusy(true);
    try {
      const url = await generateUploadUrl();
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!response.ok) throw new Error("Storage upload failed");
      const { storageId } = (await response.json()) as { storageId: string };
      await attachDocument({
        storageId: storageId as never,
        name: name.trim() || file.name,
        category,
        folder,
        confidential,
        size: file.size,
        mimeType: file.type || "application/octet-stream",
      });
      toast.success("Document uploaded and version 1 recorded");
      setOpen(false);
      setFile(null);
      setName("");
      setConfidential(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const fields: FormField[] = [
    { key: "name", label: "Document name", required: true, full: true },
    {
      key: "category",
      label: "Category",
      type: "select",
      required: true,
      options: opt(CATEGORIES),
    },
    { key: "folder", label: "Folder" },
    { key: "tags", label: "Tags", type: "tags" },
    {
      key: "externalUrl",
      label: "External document URL",
      help: "Use only for documents stored in an approved external system.",
    },
    {
      key: "approvalStatus",
      label: "Approval status",
      type: "select",
      required: true,
      options: opt(["draft", "review", "approved", "superseded"]),
      defaultValue: "draft",
    },
    {
      key: "version",
      label: "Version",
      type: "number",
      required: true,
      defaultValue: 1,
    },
    { key: "reviewDate", label: "Review date", type: "date" },
    { key: "expiryDate", label: "Expiry date", type: "date" },
    {
      key: "confidential",
      label: "Confidential",
      type: "checkbox",
      defaultValue: false,
      help: "Confidential documents are restricted on the server, not just hidden in the interface.",
    },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  const sopFields: FormField[] = [
    {
      key: "ref",
      label: "SOP reference",
      required: true,
      placeholder: "SOP-009",
    },
    { key: "title", label: "Title", required: true },
    { key: "department", label: "Department", required: true },
    {
      key: "version",
      label: "Version",
      type: "number",
      required: true,
      defaultValue: 1,
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt(["draft", "review", "approved", "retired"]),
      defaultValue: "draft",
    },
    { key: "ownerId", label: "Owner", type: "select", options: [] },
    { key: "approverId", label: "Approver", type: "select", options: [] },
    { key: "effectiveDate", label: "Effective date", type: "date" },
    { key: "reviewDate", label: "Review date", type: "date" },
    { key: "purpose", label: "Purpose", type: "textarea" },
    { key: "scope", label: "Scope", type: "textarea" },
    { key: "procedure", label: "Procedure", type: "textarea", full: true },
    { key: "relatedForms", label: "Related forms", type: "textarea" },
    { key: "changeHistory", label: "Change history", type: "textarea" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 19 · Knowledge & Document Management"
        title="Institutional knowledge"
        description="Controlled documents, versions and SOPs. Each upload creates a new version and an audit entry; confidential files are checked against your role."
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <Button variant="outline" size="sm" className="gap-1.5" asChild>
              <a href={hubUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="size-3.5" /> Open the Hub
              </a>
            </Button>
            {canWrite && (
              <Button size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
                <Upload className="size-3.5" /> Upload document
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Documents"
          value={num(documents?.length)}
          detail={`${num((documents ?? []).filter((d) => d.storageId).length)} stored files · ${num((documents ?? []).filter((d) => !d.storageId && d.externalUrl).length)} external links`}
          icon={<FileText className="size-4" />}
        />
        <MetricTile
          label="Confidential"
          value={num((documents ?? []).filter((d) => d.confidential).length)}
          detail="Restricted by role on the server"
          icon={<Lock className="size-4" />}
        />
        <MetricTile
          label="SOPs"
          value={num(sops?.length)}
          detail={`${num((sops ?? []).filter((s) => s.status === "approved").length)} approved and in force`}
          icon={<BookOpen className="size-4" />}
        />
        <MetricTile
          label="Review outstanding"
          value={num(
            (documents ?? []).filter(
              (d) => d.reviewDate && Number(d.reviewDate) < Date.now(),
            ).length,
          )}
          detail="Past their recorded review date"
          tone={
            (documents ?? []).some(
              (d) => d.reviewDate && Number(d.reviewDate) < Date.now(),
            )
              ? "warning"
              : "positive"
          }
        />
      </div>

      <Tabs defaultValue="documents">
        <TabsList className="h-8">
          <TabsTrigger value="documents" className="text-xs">
            Document library
          </TabsTrigger>
          <TabsTrigger value="sops" className="text-xs">
            SOPs
          </TabsTrigger>
        </TabsList>

        <TabsContent value="documents" className="mt-3">
          <EntityManager
            entity="documents"
            singular="Document"
            plural="Documents"
            rows={documents}
            fields={fields}
            hideCreate={!canWrite}
            filters={[
              {
                field: "category",
                label: "Category",
                options: opt(CATEGORIES),
              },
              {
                field: "approvalStatus",
                label: "Status",
                options: opt(["draft", "review", "approved", "superseded"]),
              },
            ]}
            columns={[
              {
                key: "name",
                header: "Document",
                render: (row) => (
                  <div className="flex items-center gap-2">
                    <FileText className="size-3.5 text-muted-foreground" />
                    <span className="font-medium">{row.name as string}</span>
                  </div>
                ),
              },
              { key: "category", header: "Category" },
              {
                key: "folder",
                header: "Folder",
                hideOnMobile: true,
                render: (row) => (row.folder as string) ?? "General",
              },
              {
                key: "version",
                header: "Version",
                align: "right",
                render: (row) => `v${row.version}`,
              },
              {
                key: "reviewDate",
                header: "Review",
                hideOnMobile: true,
                render: (row) => date(row.reviewDate as number),
              },
              {
                key: "approvalStatus",
                header: "Status",
                render: (row) => (
                  <StatusPill value={row.approvalStatus as string} />
                ),
              },
            ]}
            detailExtra={(row) => (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 border border-border p-2">
                  <div>
                    <p className="text-[11.5px] font-medium">
                      {row.name as string}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      v{row.version as number} ·{" "}
                      {(row.mimeType as string) ?? "unknown type"} ·{" "}
                      {row.size
                        ? `${Math.max(1, Math.round(Number(row.size) / 1024))} KB`
                        : "size not recorded"}
                    </p>
                  </div>
                  <DocumentLink documentId={row._id as string} />
                </div>
                {row.externalUrl && (
                  <a
                    href={row.externalUrl as string}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate text-[11.5px] text-[#1F5F8B] underline underline-offset-2"
                  >
                    {row.externalUrl as string}
                  </a>
                )}
                <div className="grid grid-cols-2 gap-2 text-[11.5px]">
                  <div className="border border-border p-2">
                    <p className="text-muted-foreground">Expiry</p>
                    <p>{date(row.expiryDate as number)}</p>
                  </div>
                  <div className="border border-border p-2">
                    <p className="text-muted-foreground">Confidential</p>
                    <p>{row.confidential ? "Yes — restricted" : "No"}</p>
                  </div>
                </div>
                <p className="text-[11px] leading-4 text-muted-foreground">
                  Each upload stores an immutable version record. Renaming or
                  changing status does not overwrite the stored file.
                </p>
              </div>
            )}
          />
        </TabsContent>

        <TabsContent value="sops" className="mt-3">
          <EntityManager
            entity="sops"
            singular="SOP"
            plural="SOPs"
            rows={sops}
            fields={sopFields}
            hideCreate={!canWrite}
            filters={[
              {
                field: "status",
                label: "Status",
                options: opt(["draft", "review", "approved", "retired"]),
              },
            ]}
            columns={[
              {
                key: "ref",
                header: "Ref",
                className: "w-20",
                render: (row) => (
                  <span className="font-mono text-[11.5px]">
                    {row.ref as string}
                  </span>
                ),
              },
              {
                key: "title",
                header: "SOP",
                render: (row) => (
                  <span className="font-medium">{row.title as string}</span>
                ),
              },
              { key: "department", header: "Department" },
              {
                key: "version",
                header: "Version",
                align: "right",
                render: (row) => `v${row.version}`,
              },
              {
                key: "effectiveDate",
                header: "Effective",
                hideOnMobile: true,
                render: (row) => date(row.effectiveDate as number),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
            ]}
            detailExtra={(row) => (
              <div className="space-y-2 text-[11px]">
                <p>
                  <span className="text-muted-foreground">Purpose:</span>{" "}
                  {(row.purpose as string) ?? "—"}
                </p>
                <p>
                  <span className="text-muted-foreground">Scope:</span>{" "}
                  {(row.scope as string) ?? "—"}
                </p>
                <div className="whitespace-pre-wrap border border-border p-2 text-[11.5px] leading-5">
                  {(row.procedure as string) ?? "No procedure recorded."}
                </div>
                <p className="text-[11.5px] text-muted-foreground">
                  Change history:{" "}
                  {(row.changeHistory as string) ?? "None recorded"}
                </p>
              </div>
            )}
          />
        </TabsContent>
      </Tabs>

      <SummaryStrip
        items={[
          {
            label: "Approved documents",
            value: num(
              (documents ?? []).filter((d) => d.approvalStatus === "approved")
                .length,
            ),
          },
          {
            label: "In review",
            value: num(
              (documents ?? []).filter((d) => d.approvalStatus === "review")
                .length,
            ),
          },
          {
            label: "Expiring within 90 days",
            value: num(
              (documents ?? []).filter(
                (d) =>
                  d.expiryDate &&
                  Number(d.expiryDate) > Date.now() &&
                  Number(d.expiryDate) < Date.now() + 1000 * 60 * 60 * 24 * 90,
              ).length,
            ),
          },
          {
            label: "Folders in use",
            value: num(
              new Set((documents ?? []).map((d) => d.folder).filter(Boolean))
                .size,
            ),
          },
          {
            label: "Approved SOPs",
            value: num(
              (sops ?? []).filter((s) => s.status === "approved").length,
            ),
          },
        ]}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm">Upload document</DialogTitle>
            <DialogDescription className="text-[11px]">
              Files are stored in Convex file storage with a version history and
              audit trail.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-[11px]">File</Label>
              <input
                ref={inputRef}
                type="file"
                className="hidden"
                onChange={(event) => {
                  const selected = event.target.files?.[0] ?? null;
                  setFile(selected);
                  if (selected && !name) setName(selected.name);
                }}
              />
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="flex w-full items-center gap-2 rounded-md border border-dashed border-border px-3 py-5 text-left text-[11px] hover:border-foreground/30"
              >
                <FolderOpen className="size-4 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">
                  {file ? file.name : "Choose a file from your device"}
                </span>
                {file && (
                  <span className="text-[11px] text-muted-foreground">
                    {Math.max(1, Math.round(file.size / 1024))} KB
                  </span>
                )}
              </button>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px]">Document name</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-8 text-xs"
                placeholder="e.g. Board pack — November 2026"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-[11px]">Category</Label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-8 w-full rounded-md border border-input bg-transparent px-2 text-xs"
                >
                  {CATEGORIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px]">Folder</Label>
                <Input
                  value={folder}
                  onChange={(e) => setFolder(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
            </div>
            <label className="flex items-start gap-2 text-[11px]">
              <Checkbox
                checked={confidential}
                onCheckedChange={(value) => setConfidential(Boolean(value))}
                className="mt-0.5"
              />
              <span>
                Mark as confidential
                <em className="mt-0.5 block not-italic text-[11px] text-muted-foreground">
                  Restricted on the server to knowledge writers and
                  administrators.
                </em>
              </span>
            </label>
            {file && (
              <p className="text-[11px] text-muted-foreground">
                {titleCase(file.type || "unknown")} · version 1 will be recorded
                automatically.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button size="sm" onClick={upload} disabled={busy || !file}>
              {busy ? "Uploading…" : "Upload document"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
