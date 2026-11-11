import {
  ActivityFeed,
  EntityManager,
  MetricTile,
  PageHeader,
  StatusPill,
  SummaryStrip,
  type FormField,
} from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { date, KES, num, titleCase } from "@/lib/format";
import { opt } from "@/lib/options";
import { useMutation, useQuery } from "convex/react";
import { FileSignature, Lock, ShieldAlert, Wallet } from "lucide-react";
import { Link } from "react-router";
import { useState } from "react";
import { toast } from "sonner";

const CONTRACT_TYPES = opt([
  "Client agreement",
  "Supplier agreement",
  "Venue agreement",
  "Sponsor agreement",
  "Speaker agreement",
  "Employment",
  "Partnership",
  "MOU",
  "NDA",
  "Licensing agreement",
]);

export default function Contracts() {
  const contracts = useQuery(api.records.list, { entity: "contracts" });
  const projects = useQuery(api.records.list, { entity: "projects" });
  const directory = useQuery(api.admin.directory);
  const access = useQuery(api.admin.myAccess);
  const canWrite = Boolean(access?.modules.contracts.write);
  const request = useMutation(api.workflows.requestApproval);
  const update = useMutation(api.records.update);

  const projectOptions = (projects ?? []).map((p) => ({
    value: p._id as string,
    label: `${p.code} · ${p.name}`,
  }));
  const ownerOptions = (directory ?? []).map((user) => ({
    value: user._id as string,
    label: user.name,
  }));
  const projectName = (id: unknown) =>
    projectOptions.find((p) => p.value === String(id ?? ""))?.label ??
    "Organisation-wide";

  const [now] = useState(() => Date.now());
  const expiring = (contracts ?? []).filter(
    (c) =>
      c.expiryDate &&
      Number(c.expiryDate) > now &&
      Number(c.expiryDate) < now + 1000 * 60 * 60 * 24 * 60,
  );
  const unsigned = (contracts ?? []).filter(
    (c) => !["signed", "executed"].includes(String(c.signatureStatus)),
  );
  const pendingApproval = (contracts ?? []).filter(
    (c) => c.approvalStatus === "pending" || c.approvalStatus === "review",
  );

  const fields: FormField[] = [
    {
      key: "ref",
      label: "Contract reference",
      required: true,
      placeholder: "CTR-008",
    },
    { key: "title", label: "Contract title", required: true },
    {
      key: "type",
      label: "Contract type",
      type: "select",
      required: true,
      options: CONTRACT_TYPES,
      defaultValue: "Supplier agreement",
    },
    {
      key: "parties",
      label: "Parties",
      type: "tags",
      required: true,
      help: "Separate parties with commas, beginning with The Gathering & Co.",
    },
    {
      key: "projectId",
      label: "Linked project",
      type: "select",
      options: projectOptions,
    },
    { key: "effectiveDate", label: "Effective date", type: "date" },
    { key: "expiryDate", label: "Expiry date", type: "date" },
    { key: "value", label: "Contract value (KES)", type: "number" },
    {
      key: "currency",
      label: "Currency",
      type: "select",
      options: opt(["KES", "USD", "EUR", "GBP"]),
      defaultValue: "KES",
    },
    {
      key: "renewalTerms",
      label: "Renewal terms",
      type: "textarea",
      full: true,
    },
    {
      key: "approvalStatus",
      label: "Approval status",
      type: "select",
      required: true,
      options: opt(["draft", "review", "pending", "approved", "rejected"]),
      defaultValue: "draft",
    },
    {
      key: "signatureStatus",
      label: "Signature status",
      type: "select",
      required: true,
      options: opt(["not_sent", "sent_for_signature", "signed", "declined"]),
      defaultValue: "not_sent",
    },
    {
      key: "confidentiality",
      label: "Confidentiality",
      type: "select",
      required: true,
      options: opt(["standard", "confidential", "restricted"]),
      defaultValue: "standard",
    },
    {
      key: "status",
      label: "Contract status",
      type: "select",
      required: true,
      options: opt([
        "draft",
        "review",
        "active",
        "executed",
        "expiring",
        "expired",
        "terminated",
      ]),
      defaultValue: "draft",
    },
    {
      key: "ownerId",
      label: "Contract owner",
      type: "select",
      options: ownerOptions,
    },
    { key: "notes", label: "Summary / notes", type: "textarea" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 16 · Contracts & Legal"
        title="Contracts and legal records"
        description="Contract register with parties, value, approvals, signature status and renewal dates. Generate controlled PDFs and collect electronic signatures from the control centre."
        actions={
          <Button asChild size="sm" variant="outline" className="gap-1.5">
            <Link to="/controls?tab=documents">
              <FileSignature className="size-3.5" /> Generate & sign
            </Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Contracts"
          value={num(contracts?.length)}
          detail={`${num((contracts ?? []).filter((c) => c.signatureStatus === "signed").length)} fully signed · ${num((contracts ?? []).filter((c) => c.status === "executed").length)} executed`}
          icon={<FileSignature className="size-4" />}
        />
        <MetricTile
          label="Contract value"
          value={KES(
            (contracts ?? []).reduce((s, c) => s + Number(c.value ?? 0), 0),
            true,
          )}
          detail="Recorded contract values, not paid amounts"
          icon={<Wallet className="size-4" />}
        />
        <MetricTile
          label="Expiring within 60 days"
          value={num(expiring.length)}
          detail="Renewal or close-out action needed"
          tone={expiring.length ? "warning" : "positive"}
          icon={<ShieldAlert className="size-4" />}
        />
        <MetricTile
          label="Awaiting approval"
          value={num(pendingApproval.length)}
          detail={`${num(unsigned.length)} records are not fully signed`}
          tone={
            pendingApproval.length || unsigned.length ? "warning" : "positive"
          }
          icon={<Lock className="size-4" />}
        />
      </div>

      <EntityManager
        entity="contracts"
        singular="Contract"
        plural="Contracts"
        rows={contracts}
        fields={fields}
        filters={[
          { field: "type", label: "Type", options: CONTRACT_TYPES },
          {
            field: "approvalStatus",
            label: "Approval",
            options: opt([
              "draft",
              "review",
              "pending",
              "approved",
              "rejected",
            ]),
          },
          {
            field: "signatureStatus",
            label: "Signature",
            options: opt([
              "not_sent",
              "sent_for_signature",
              "signed",
              "declined",
            ]),
          },
        ]}
        columns={[
          {
            key: "title",
            header: "Contract",
            render: (row) => (
              <div>
                <p className="font-medium">{row.title as string}</p>
                <p className="font-mono text-[11px] text-muted-foreground">
                  {row.ref as string} · {titleCase(row.type as string)}
                </p>
              </div>
            ),
          },
          {
            key: "parties",
            header: "Counterparty",
            render: (row) => {
              const parties = (row.parties ?? []) as string[];
              return parties.length > 1 ? parties.slice(1).join(", ") : "—";
            },
          },
          {
            key: "projectId",
            header: "Scope",
            hideOnMobile: true,
            render: (row) => projectName(row.projectId),
          },
          {
            key: "expiryDate",
            header: "Expires",
            hideOnMobile: true,
            render: (row) => date(row.expiryDate as number),
          },
          {
            key: "value",
            header: "Value",
            align: "right",
            render: (row) => KES(row.value as number, true),
          },
          {
            key: "signatureStatus",
            header: "Signature",
            render: (row) => (
              <StatusPill value={row.signatureStatus as string} />
            ),
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <StatusPill value={row.status as string} />,
          },
        ]}
        detailExtra={(row) => (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {canWrite &&
                !["signed", "executed"].includes(
                  String(row.signatureStatus),
                ) && (
                  <>
                    {!["approved", "review"].includes(
                      String(row.approvalStatus),
                    ) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          try {
                            await request({
                              recordType: "contracts",
                              recordId: row._id as string,
                              title: row.title as string,
                            });
                            toast.success("Approval requested");
                          } catch (err) {
                            toast.error(
                              err instanceof Error
                                ? err.message
                                : "Could not request approval",
                            );
                          }
                        }}
                      >
                        Request approval
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        try {
                          await update({
                            entity: "contracts",
                            id: row._id,
                            values: { signatureStatus: "sent_for_signature" },
                          });
                          toast.success("Marked as sent for signature");
                        } catch (err) {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Could not update contract",
                          );
                        }
                      }}
                    >
                      Mark sent for signature
                    </Button>
                  </>
                )}
              {["signed", "executed"].includes(String(row.signatureStatus)) && (
                <p className="text-[11.5px] text-muted-foreground">
                  Signed contract recorded. The executed copy should be stored
                  in the document library.
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="border border-border p-2">
                <p className="label-eyebrow text-muted-foreground">Effective</p>
                <p>{date(row.effectiveDate as number)}</p>
              </div>
              <div className="border border-border p-2">
                <p className="label-eyebrow text-muted-foreground">Expiry</p>
                <p>{date(row.expiryDate as number)}</p>
              </div>
              <div className="border border-border p-2">
                <p className="label-eyebrow text-muted-foreground">
                  Confidentiality
                </p>
                <p className="capitalize">
                  {(row.confidentiality as string) ?? "Standard"}
                </p>
              </div>
              <div className="border border-border p-2">
                <p className="label-eyebrow text-muted-foreground">Approval</p>
                <p className="capitalize">
                  {titleCase(row.approvalStatus as string)}
                </p>
              </div>
            </div>
            {row.renewalTerms && (
              <p className="text-[11px] leading-5">
                <span className="text-muted-foreground">Renewal:</span>{" "}
                {row.renewalTerms as string}
              </p>
            )}
            <div>
              <p className="label-eyebrow mb-2 text-muted-foreground">
                Contract activity
              </p>
              <ActivityFeed
                recordType="contracts"
                recordId={row._id as string}
              />
            </div>
          </div>
        )}
      />

      <SummaryStrip
        items={[
          {
            label: "Active / executed",
            value: num(
              (contracts ?? []).filter((c) =>
                ["active", "executed"].includes(String(c.status)),
              ).length,
            ),
          },
          {
            label: "Expired",
            value: num(
              (contracts ?? []).filter(
                (c) => c.expiryDate && Number(c.expiryDate) <= now,
              ).length,
            ),
          },
          {
            label: "Awaiting signature",
            value: num(
              (contracts ?? []).filter(
                (c) => c.signatureStatus === "sent_for_signature",
              ).length,
            ),
          },
          {
            label: "Confidential",
            value: num(
              (contracts ?? []).filter(
                (c) => c.confidentiality === "confidential",
              ).length,
            ),
          },
          {
            label: "Restricted",
            value: num(
              (contracts ?? []).filter(
                (c) => c.confidentiality === "restricted",
              ).length,
            ),
          },
        ]}
      />
    </div>
  );
}
