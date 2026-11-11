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
import { Copy, FileSignature, FileText, Send, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const ENTITY_OPTIONS = [
  { value: "contracts", label: "Contract" },
  { value: "purchaseOrders", label: "Purchase order" },
  { value: "invoices", label: "Invoice" },
  { value: "sponsorships", label: "Sponsorship" },
  { value: "events", label: "Event" },
  { value: "projects", label: "Project" },
];

type TemplateDraft = {
  id?: string;
  name: string;
  kind: string;
  description: string;
  subject: string;
  body: string;
  active: boolean;
};

const EMPTY_TEMPLATE: TemplateDraft = {
  name: "",
  kind: "contract",
  description: "",
  subject: "Agreement — {{ title }}",
  body: "This agreement is made on {{ today }} between The Gathering & Co. and {{ parties }}.\n\nAgreement value: {{ value }}\n\n1. Scope\n{{ scope }}\n\n2. Obligations\nThe parties will perform their obligations with reasonable care and skill.\n\n3. Term\nThis agreement takes effect on {{ effectiveDate }} and expires on {{ expiryDate }}.\n\n4. Confidentiality\nEach party will protect the other party's confidential information.\n\nSigned for and on behalf of the parties.",
  active: true,
};

function GeneratedLink({ id }: { id: string }) {
  const url = useQuery(api.documents.generatedUrl, { id: id as never });
  if (!url)
    return (
      <span className="text-[10.5px] text-muted-foreground">
        Preparing link…
      </span>
    );
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="text-[10.5px] font-semibold text-[#155F8D] underline-offset-2 hover:underline"
    >
      Open PDF
    </a>
  );
}

export function DocumentsPanel({ canManage }: { canManage: boolean }) {
  const data = useQuery(api.documents.adminData);
  const saveTemplate = useMutation(api.documents.saveTemplate);
  const createSignature = useMutation(api.documents.createSignatureRequest);
  const generate = useAction(api.documentsNode.generate);
  const queueMessage = useMutation(api.communications.queueMessage);

  const [template, setTemplate] = useState<TemplateDraft>(EMPTY_TEMPLATE);
  const [templateId, setTemplateId] = useState("");
  const [entity, setEntity] = useState("contracts");
  const [recordId, setRecordId] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [signature, setSignature] = useState({
    documentId: "",
    title: "",
    signerName: "",
    signerEmail: "",
    expiresInDays: "7",
  });
  const [signingLink, setSigningLink] = useState<string | null>(null);

  const records = useQuery(
    api.records.list,
    templateId && data ? { entity, limit: 200 } : "skip",
  );
  const documents = data?.generated ?? [];
  const signatures = data?.signatures ?? [];

  if (!data)
    return (
      <p className="text-xs text-muted-foreground">
        Loading document controls…
      </p>
    );

  const editTemplate = (row: (typeof data.templates)[number]) => {
    setTemplate({
      id: row._id,
      name: row.name,
      kind: row.kind,
      description: row.description ?? "",
      subject: row.subject,
      body: row.body,
      active: row.active,
    });
    setTemplateId(row._id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Templates"
          value={data.templates.length}
          detail={`${data.templates.filter((row) => row.active).length} active`}
          tone="accent"
          icon={<FileText className="size-4" />}
        />
        <MetricTile
          label="Generated PDFs"
          value={documents.length}
          detail="Versioned and stored"
          icon={<Sparkles className="size-4" />}
        />
        <MetricTile
          label="Signature requests"
          value={signatures.length}
          detail={`${signatures.filter((row) => row.status === "signed").length} signed`}
          tone="accent"
          icon={<FileSignature className="size-4" />}
        />
        <MetricTile
          label="Awaiting signature"
          value={
            signatures.filter((row) => ["sent", "viewed"].includes(row.status))
              .length
          }
          detail="Links expire automatically"
          tone="warning"
          icon={<Send className="size-4" />}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <Panel
          title={
            template.id ? "Edit document template" : "New document template"
          }
          description="Placeholders are filled from the selected record and then rendered into a branded PDF."
          actions={
            template.id ? (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-[11px]"
                onClick={() => {
                  setTemplate(EMPTY_TEMPLATE);
                  setTemplateId("");
                }}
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
                  placeholder="Standard services agreement"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Document type</Label>
                <select
                  value={template.kind}
                  onChange={(event) =>
                    setTemplate((current) => ({
                      ...current,
                      kind: event.target.value,
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-input bg-card px-2 text-xs"
                >
                  {[
                    "contract",
                    "sponsor_agreement",
                    "purchase_order",
                    "invoice",
                    "call_sheet",
                    "brief",
                    "letter",
                  ].map((kind) => (
                    <option key={kind} value={kind}>
                      {titleCase(kind)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-[11.5px]">Description</Label>
                <Input
                  value={template.description}
                  onChange={(event) =>
                    setTemplate((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  className="h-9 text-xs"
                  placeholder="When to use this template"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-[11.5px]">Document subject</Label>
                <Input
                  value={template.subject}
                  onChange={(event) =>
                    setTemplate((current) => ({
                      ...current,
                      subject: event.target.value,
                    }))
                  }
                  className="h-9 text-xs"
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
                  rows={10}
                  className="min-h-[220px] font-mono text-[11px]"
                />
                <p className="text-[10.5px] leading-4 text-muted-foreground">
                  Placeholders use{" "}
                  <code className="font-mono">{"{{field}}"}</code> from the
                  linked record, plus{" "}
                  <code className="font-mono">{"{{today}}"}</code>,{" "}
                  <code className="font-mono">{"{{generated_by}}"}</code> and{" "}
                  <code className="font-mono">{"{{document_type}}"}</code>.
                </p>
              </div>
              <label className="flex items-center gap-2 text-[11.5px]">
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
                Template active
              </label>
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
                  const id = await saveTemplate({
                    id: template.id as never,
                    name: template.name,
                    kind: template.kind,
                    description: template.description || undefined,
                    subject: template.subject,
                    body: template.body,
                    active: template.active,
                  });
                  setTemplateId(String(id));
                  toast.success("Document template saved");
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
            description="Select a template to generate a controlled document."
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
                      <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                        {titleCase(row.kind)} · v{row.version}
                      </p>
                    </div>
                    <StatusPill value={row.active ? "active" : "paused"} />
                  </div>
                </button>
              ))}
              {data.templates.length === 0 && (
                <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                  No templates yet. Create the first controlled document
                  template.
                </p>
              )}
            </div>
          </Panel>

          <Panel
            title="Generate document"
            description="The generated PDF is stored with a record link and version."
          >
            <div className="space-y-2">
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  value={templateId}
                  onChange={(event) => setTemplateId(event.target.value)}
                  className="h-9 rounded-lg border border-input bg-card px-2 text-xs"
                >
                  <option value="">Select template…</option>
                  {data.templates
                    .filter((row) => row.active)
                    .map((row) => (
                      <option key={row._id} value={row._id}>
                        {row.name}
                      </option>
                    ))}
                </select>
                <select
                  value={entity}
                  onChange={(event) => {
                    setEntity(event.target.value);
                    setRecordId("");
                  }}
                  className="h-9 rounded-lg border border-input bg-card px-2 text-xs"
                >
                  {ENTITY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <select
                value={recordId}
                onChange={(event) => setRecordId(event.target.value)}
                className="h-9 w-full rounded-lg border border-input bg-card px-2 text-xs"
              >
                <option value="">No linked record (blank placeholders)</option>
                {(records ?? []).map((row: Record<string, unknown>) => (
                  <option key={String(row._id)} value={String(row._id)}>
                    {String(
                      row.name ?? row.title ?? row.ref ?? row.number ?? row._id,
                    )}
                  </option>
                ))}
              </select>
              <Input
                value={documentName}
                onChange={(event) => setDocumentName(event.target.value)}
                className="h-9 text-xs"
                placeholder="Optional document name"
              />
              <Button
                size="sm"
                disabled={!canManage || !templateId || busy !== null}
                onClick={async () => {
                  setBusy("generate");
                  try {
                    const result = await generate({
                      templateId: templateId as never,
                      recordType: recordId ? entity : undefined,
                      recordId: recordId || undefined,
                      documentName: documentName || undefined,
                    });
                    toast.success(`${result.name} generated`);
                    setDocumentName("");
                  } catch (error) {
                    toast.error(
                      error instanceof Error
                        ? error.message
                        : "Could not generate document",
                    );
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                {busy === "generate" ? "Generating PDF…" : "Generate PDF"}
              </Button>
            </div>
          </Panel>
        </div>
      </div>

      <Panel
        title="Generated documents"
        description="Signed and unsigned PDFs remain versioned and downloadable."
        bodyClassName="p-0"
      >
        <DataTable
          rows={documents.map((row) => ({ ...row }))}
          searchKeys={["name", "recordType", "recordId"]}
          pageSize={8}
          emptyTitle="No generated documents"
          emptyDescription="Generate a PDF from a template to start the signature workflow."
          columns={[
            {
              key: "name",
              header: "Document",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.name as string}</p>
                  <p className="text-[10.5px] text-muted-foreground">
                    {titleCase(row.recordType as string)} · v
                    {row.version as number}
                  </p>
                </div>
              ),
            },
            {
              key: "createdAt",
              header: "Generated",
              hideOnMobile: true,
              render: (row) => dateTime(row.createdAt as number),
            },
            {
              key: "file",
              header: "File",
              render: (row) => <GeneratedLink id={row._id as string} />,
            },
            {
              key: "action",
              header: "",
              render: (row) => (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 text-[10.5px]"
                  disabled={!canManage}
                  onClick={() => {
                    setSignature((current) => ({
                      ...current,
                      documentId: row._id as string,
                      title: String(row.name),
                    }));
                    document
                      .getElementById("signature-form")
                      ?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }}
                >
                  Request signature
                </Button>
              ),
            },
          ]}
        />
      </Panel>

      <div id="signature-form" className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Request a signature"
          description="Creates a secure, expiring signing link with typed-signature evidence."
        >
          <div className="space-y-2">
            <Input
              value={signature.title}
              onChange={(event) =>
                setSignature((current) => ({
                  ...current,
                  title: event.target.value,
                }))
              }
              className="h-9 text-xs"
              placeholder="Document title"
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <Input
                value={signature.signerName}
                onChange={(event) =>
                  setSignature((current) => ({
                    ...current,
                    signerName: event.target.value,
                  }))
                }
                className="h-9 text-xs"
                placeholder="Signer full name"
              />
              <Input
                value={signature.signerEmail}
                onChange={(event) =>
                  setSignature((current) => ({
                    ...current,
                    signerEmail: event.target.value,
                  }))
                }
                className="h-9 text-xs"
                placeholder="Signer email"
              />
            </div>
            <div className="flex items-end gap-2">
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Expires in days</Label>
                <Input
                  type="number"
                  min={1}
                  max={30}
                  value={signature.expiresInDays}
                  onChange={(event) =>
                    setSignature((current) => ({
                      ...current,
                      expiresInDays: event.target.value,
                    }))
                  }
                  className="h-9 w-24 text-xs"
                />
              </div>
              <Button
                size="sm"
                disabled={
                  !canManage ||
                  !signature.documentId ||
                  !signature.title.trim() ||
                  !signature.signerName.trim() ||
                  !signature.signerEmail.trim() ||
                  busy !== null
                }
                onClick={async () => {
                  setBusy("signature");
                  try {
                    const result = await createSignature({
                      documentId: signature.documentId as never,
                      title: signature.title,
                      signerName: signature.signerName,
                      signerEmail: signature.signerEmail,
                      expiresInDays: Number(signature.expiresInDays || 7),
                    });
                    const link = `${window.location.origin}/sign/${result.token}`;
                    setSigningLink(link);
                    try {
                      await queueMessage({
                        channel: "email",
                        to: signature.signerEmail,
                        subject: `Signature requested: ${signature.title}`,
                        body: `You have been asked to sign ${signature.title}.\n\nOpen the secure signing page:\n${link}\n\nThe link expires in ${signature.expiresInDays || 7} days.`,
                      });
                      toast.success("Signature requested and email queued");
                    } catch {
                      toast.success(
                        "Signature requested. Copy the signing link below.",
                      );
                    }
                    setSignature({
                      documentId: "",
                      title: "",
                      signerName: "",
                      signerEmail: "",
                      expiresInDays: "7",
                    });
                  } catch (error) {
                    toast.error(
                      error instanceof Error
                        ? error.message
                        : "Could not request signature",
                    );
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                {busy === "signature" ? "Creating…" : "Create signing link"}
              </Button>
            </div>
            {signingLink && (
              <div className="rounded-lg border border-[#155F8D]/20 bg-[#155F8D]/5 p-3">
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-[#155F8D] dark:text-[#8CCFF2]">
                  Secure signing link
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <code className="min-w-0 flex-1 truncate text-[10.5px]">
                    {signingLink}
                  </code>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-6 gap-1 text-[10.5px]"
                    onClick={async () => {
                      await navigator.clipboard.writeText(signingLink);
                      toast.success("Link copied");
                    }}
                  >
                    <Copy className="size-3" /> Copy
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Panel>

        <Panel
          title="Signature evidence"
          description="Signer identity, timestamp, typed signature and evidence hash."
          bodyClassName="p-0"
        >
          <div className="max-h-[380px] divide-y divide-border overflow-y-auto">
            {signatures.map((request) => (
              <div key={request._id} className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold">{request.title}</p>
                    <p className="text-[10.5px] text-muted-foreground">
                      {request.signerName} · {request.signerEmail}
                    </p>
                  </div>
                  <StatusPill value={request.status} />
                </div>
                {request.status === "signed" && (
                  <p className="mt-1.5 text-[10.5px] leading-4 text-muted-foreground">
                    Signed by {request.signatureName} at{" "}
                    {dateTime(request.signedAt)} · evidence{" "}
                    {request.evidenceHash?.slice(0, 16)}
                  </p>
                )}
                {request.status !== "signed" && (
                  <p className="mt-1.5 text-[10.5px] text-muted-foreground">
                    Expires {dateTime(request.expiresAt)}
                  </p>
                )}
              </div>
            ))}
            {signatures.length === 0 && (
              <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                No signature requests yet.
              </p>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
