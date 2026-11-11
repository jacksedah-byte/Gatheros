import {
  DetailSheet,
  EntityManager,
  FormDialog,
  MetricTile,
  PageHeader,
  StatusPill,
  SummaryStrip,
  type FormField,
} from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import { date, KES, num, titleCase } from "@/lib/format";
import {
  BD_STAGES,
  LEAD_SOURCES,
  LEAD_STATUS,
  PRIORITY,
  PROPOSAL_STATUS,
  QUALIFICATION,
  opt,
} from "@/lib/options";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowRight,
  GripVertical,
  Plus,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

const STAGES = [
  "new_enquiry",
  "initial_review",
  "qualified",
  "discovery",
  "concept",
  "proposal_prep",
  "proposal_submitted",
  "negotiation",
  "contract_pending",
  "won",
  "lost",
  "on_hold",
];

export default function BusinessDevelopment() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("pipeline");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<Record<string, any> | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const opportunities = useQuery(api.records.list, { entity: "opportunities" });
  const leads = useQuery(api.records.list, { entity: "leads" });
  const proposals = useQuery(api.records.list, { entity: "proposals" });
  const tenders = useQuery(api.records.list, { entity: "tenders" });
  const orgs = useQuery(api.records.list, { entity: "organisations" });
  const directory = useQuery(api.admin.directory);
  const access = useQuery(api.admin.myAccess);
  const canWrite = Boolean(access?.modules.bd.write);
  const update = useMutation(api.records.update);
  const create = useMutation(api.records.create);
  const convert = useMutation(api.workflows.convertOpportunity);

  const orgOptions = (orgs ?? []).map((o) => ({
    value: o._id as string,
    label: o.name as string,
  }));
  const ownerOptions = (directory ?? []).map((u) => ({
    value: u._id as string,
    label: u.name,
  }));
  const orgName = (id: unknown) =>
    orgOptions.find((o) => o.value === String(id ?? ""))?.label ?? "Unassigned";

  const opportunityFields: FormField[] = [
    {
      key: "title",
      label: "Opportunity title",
      required: true,
      full: true,
      placeholder: "e.g. Summit partnership and production",
    },
    {
      key: "organisationId",
      label: "Client / organisation",
      type: "select",
      options: orgOptions,
      required: true,
    },
    {
      key: "stage",
      label: "Pipeline stage",
      type: "select",
      options: BD_STAGES,
      required: true,
      defaultValue: "new_enquiry",
    },
    {
      key: "value",
      label: "Estimated value (KES)",
      type: "number",
      required: true,
    },
    {
      key: "probability",
      label: "Probability (%)",
      type: "number",
      defaultValue: 25,
    },
    { key: "expectedCloseDate", label: "Expected close", type: "date" },
    {
      key: "serviceCategory",
      label: "Service category",
      type: "select",
      options: opt([
        "Client event",
        "Consultancy",
        "Company-owned event",
        "Campaign",
        "Institutional partnership",
        "Other",
      ]),
    },
    {
      key: "ownerId",
      label: "Relationship owner",
      type: "select",
      options: ownerOptions,
    },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  const leadFields: FormField[] = [
    { key: "organisationName", label: "Organisation", required: true },
    { key: "contactName", label: "Contact person" },
    { key: "email", label: "Email", type: "email" },
    { key: "phone", label: "Phone" },
    { key: "industry", label: "Industry" },
    { key: "opportunityType", label: "Opportunity type" },
    { key: "value", label: "Potential value (KES)", type: "number" },
    { key: "currency", label: "Currency", defaultValue: "KES" },
    {
      key: "source",
      label: "Source",
      type: "select",
      options: LEAD_SOURCES,
      required: true,
      defaultValue: "website_enquiry",
    },
    {
      key: "priority",
      label: "Priority",
      type: "select",
      options: PRIORITY,
      required: true,
      defaultValue: "medium",
    },
    {
      key: "qualification",
      label: "Qualification",
      type: "select",
      options: QUALIFICATION,
      required: true,
      defaultValue: "qualifying",
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      options: LEAD_STATUS,
      required: true,
      defaultValue: "open",
    },
    { key: "receivedAt", label: "Date received", type: "date" },
    { key: "followUpAt", label: "Next follow-up", type: "date" },
    {
      key: "ownerId",
      label: "Relationship owner",
      type: "select",
      options: ownerOptions,
    },
    { key: "description", label: "Description", type: "textarea" },
    { key: "nextAction", label: "Next action", type: "textarea" },
  ];

  const proposalFields: FormField[] = [
    { key: "title", label: "Proposal title", required: true, full: true },
    {
      key: "organisationId",
      label: "Client",
      type: "select",
      options: orgOptions,
      required: true,
    },
    {
      key: "opportunityId",
      label: "Linked opportunity",
      type: "select",
      options: (opportunities ?? []).map((o) => ({
        value: o._id as string,
        label: o.title as string,
      })),
    },
    {
      key: "type",
      label: "Proposal type",
      type: "select",
      options: opt([
        "Event production",
        "Consultancy",
        "Partnership",
        "Sponsorship",
        "Retainer",
      ]),
    },
    { key: "price", label: "Proposed value (KES)", type: "number" },
    { key: "currency", label: "Currency", defaultValue: "KES" },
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
      options: PROPOSAL_STATUS,
      required: true,
      defaultValue: "draft",
    },
    { key: "scope", label: "Scope", type: "textarea" },
    { key: "deliverables", label: "Deliverables", type: "textarea" },
    { key: "assumptions", label: "Assumptions", type: "textarea" },
    { key: "exclusions", label: "Exclusions", type: "textarea" },
    { key: "submittedAt", label: "Submission date", type: "date" },
  ];

  const tenderFields: FormField[] = [
    { key: "title", label: "Tender title", required: true, full: true },
    { key: "issuer", label: "Issuing organisation", required: true },
    { key: "reference", label: "Reference number" },
    { key: "publishedAt", label: "Publication date", type: "date" },
    { key: "deadline", label: "Submission deadline", type: "date" },
    {
      key: "bidManagerId",
      label: "Bid manager",
      type: "select",
      options: ownerOptions,
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt([
        "watching",
        "preparing",
        "submitted",
        "shortlisted",
        "won",
        "lost",
      ]),
      defaultValue: "watching",
    },
    { key: "eligibility", label: "Eligibility requirements", type: "textarea" },
    {
      key: "mandatoryDocuments",
      label: "Mandatory documents",
      type: "textarea",
    },
    {
      key: "financialRequirements",
      label: "Financial requirements",
      type: "textarea",
    },
    { key: "outcome", label: "Outcome", type: "textarea" },
    { key: "lessons", label: "Lessons learned", type: "textarea" },
  ];

  const active = (opportunities ?? []).filter(
    (o) => !["won", "lost"].includes(String(o.stage)),
  );
  const pipelineValue = active.reduce((s, o) => s + Number(o.value ?? 0), 0);
  const weighted = active.reduce(
    (s, o) => s + (Number(o.value ?? 0) * Number(o.probability ?? 0)) / 100,
    0,
  );
  const won = (opportunities ?? []).filter((o) => o.stage === "won");
  const decided = (opportunities ?? []).filter((o) =>
    ["won", "lost"].includes(String(o.stage)),
  ).length;
  const winRate = decided ? (won.length / decided) * 100 : 0;

  const grouped = useMemo(() => {
    const map: Record<string, Record<string, any>[]> = {};
    for (const stage of STAGES) map[stage] = [];
    for (const opp of opportunities ?? []) {
      const stage = String(opp.stage ?? "new_enquiry");
      if (!map[stage]) map[stage] = [];
      map[stage].push(opp);
    }
    return map;
  }, [opportunities]);

  const move = async (opportunityId: string, stage: string) => {
    try {
      await update({
        entity: "opportunities",
        id: opportunityId,
        values: { stage, ...(stage === "won" ? { probability: 100 } : {}) },
      });
      toast.success(`Moved to ${titleCase(stage)}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update stage",
      );
    }
  };

  const selectedFields: FormField[] = [
    {
      key: "organisationId",
      label: "Organisation",
      type: "select",
      options: orgOptions,
    },
    { key: "stage", label: "Stage", type: "select", options: BD_STAGES },
    { key: "value", label: "Value", type: "number" },
    { key: "probability", label: "Probability", type: "number" },
    { key: "expectedCloseDate", label: "Expected close", type: "date" },
    { key: "serviceCategory", label: "Service category" },
    { key: "ownerId", label: "Owner", type: "select", options: ownerOptions },
    { key: "notes", label: "Notes", type: "textarea", full: true },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 02 · Business Development"
        title="Commercial pipeline"
        description="Leads, opportunities, proposals and tenders in one pipeline. A won opportunity becomes a project with its checklist and budget."
        actions={
          canWrite ? (
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => {
                setTab("pipeline");
                setCreateOpen(true);
              }}
            >
              <Plus className="size-3.5" /> New opportunity
            </Button>
          ) : null
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Open pipeline"
          value={KES(pipelineValue, true)}
          detail={`${active.length} active opportunities`}
          tone="accent"
          icon={<TrendingUp className="size-4" />}
        />
        <MetricTile
          label="Weighted forecast"
          value={KES(weighted, true)}
          detail="Value × recorded probability"
          icon={<Target className="size-4" />}
        />
        <MetricTile
          label="Won opportunities"
          value={num(won.length)}
          detail="Converted to projects or closed won"
          tone="positive"
          icon={<Trophy className="size-4" />}
        />
        <MetricTile
          label="Open leads"
          value={num((leads ?? []).filter((l) => l.status === "open").length)}
          detail={`${(leads ?? []).length} leads captured across all sources`}
        />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-8">
          <TabsTrigger value="pipeline" className="text-xs">
            Pipeline
          </TabsTrigger>
          <TabsTrigger value="leads" className="text-xs">
            Leads
          </TabsTrigger>
          <TabsTrigger value="proposals" className="text-xs">
            Proposals
          </TabsTrigger>
          <TabsTrigger value="tenders" className="text-xs">
            Tenders & RFPs
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pipeline" className="mt-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Drag a card between stages, or use the stage control for keyboard
              access. Every move is audited.
            </p>
            {canWrite && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setCreateOpen(true)}
              >
                <Plus className="size-3.5" /> New opportunity
              </Button>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto pb-3">
            {STAGES.map((stage) => {
              const items = grouped[stage] ?? [];
              const total = items.reduce((s, o) => s + Number(o.value ?? 0), 0);
              return (
                <div
                  key={stage}
                  className="w-[232px] shrink-0 border border-border bg-card"
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => {
                    if (dragging && canWrite) {
                      void move(dragging, stage);
                      setDragging(null);
                    }
                  }}
                >
                  <div className="border-b border-border px-2.5 py-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-semibold">
                        {titleCase(stage)}
                      </p>
                      <span className="text-[11.5px] text-muted-foreground">
                        {items.length}
                      </span>
                    </div>
                    <p className="text-[11.5px] tabular-nums text-muted-foreground">
                      {KES(total, true)}
                    </p>
                  </div>
                  <div className="scrollbar-thin max-h-[440px] min-h-[80px] space-y-1.5 overflow-y-auto p-1.5">
                    {items.map((opp) => (
                      <div
                        key={opp._id as string}
                        draggable={canWrite}
                        onDragStart={() => setDragging(opp._id as string)}
                        onDragEnd={() => setDragging(null)}
                        className={cn(
                          "cursor-grab border border-border bg-background p-2 active:cursor-grabbing",
                          dragging === opp._id && "opacity-50",
                        )}
                        onClick={() => setSelected(opp)}
                      >
                        <div className="flex items-start gap-1">
                          <GripVertical className="mt-0.5 size-3 shrink-0 text-muted-foreground/40" />
                          <p className="min-w-0 text-[11px] leading-4 font-medium">
                            {opp.title as string}
                          </p>
                        </div>
                        <p className="mt-1 truncate text-[11.5px] text-muted-foreground">
                          {orgName(opp.organisationId)}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between">
                          <span className="text-[11.5px] font-medium tabular-nums">
                            {KES(Number(opp.value ?? 0), true)}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {opp.probability as number}% ·{" "}
                            {date(opp.expectedCloseDate as number, "d MMM")}
                          </span>
                        </div>
                        <select
                          value={opp.stage as string}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            void move(opp._id as string, e.target.value)
                          }
                          disabled={!canWrite}
                          className="mt-1.5 h-6 w-full rounded border border-border bg-transparent px-1 text-[11px]"
                          aria-label={`Stage for ${opp.title}`}
                        >
                          {STAGES.map((s) => (
                            <option key={s} value={s}>
                              {titleCase(s)}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                    {items.length === 0 && (
                      <p className="px-1 py-4 text-center text-[11.5px] text-muted-foreground">
                        No opportunities
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="leads" className="mt-3">
          <EntityManager
            entity="leads"
            singular="Lead"
            plural="Leads"
            rows={leads}
            fields={leadFields}
            filters={[
              { field: "status", label: "Status", options: LEAD_STATUS },
              {
                field: "qualification",
                label: "Qualification",
                options: QUALIFICATION,
              },
            ]}
            columns={[
              {
                key: "organisationName",
                header: "Organisation",
                render: (row) => (
                  <span className="font-medium">{row.organisationName}</span>
                ),
              },
              { key: "contactName", header: "Contact" },
              {
                key: "source",
                header: "Source",
                hideOnMobile: true,
                render: (row) => titleCase(row.source as string),
              },
              {
                key: "value",
                header: "Potential value",
                align: "right",
                render: (row) => KES(Number(row.value ?? 0), true),
              },
              {
                key: "qualification",
                header: "Qualification",
                render: (row) => (
                  <StatusPill value={row.qualification as string} />
                ),
              },
              {
                key: "priority",
                header: "Priority",
                render: (row) => <StatusPill value={row.priority as string} />,
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
            ]}
          />
        </TabsContent>

        <TabsContent value="proposals" className="mt-3">
          <EntityManager
            entity="proposals"
            singular="Proposal"
            plural="Proposals"
            rows={proposals}
            fields={proposalFields}
            detailFields={[
              ...proposalFields,
              { key: "ref", label: "Reference" },
              { key: "decisionAt", label: "Decision date", type: "date" },
            ]}
            columns={[
              {
                key: "title",
                header: "Proposal",
                render: (row) => (
                  <span className="font-medium">{row.title}</span>
                ),
              },
              {
                key: "organisationId",
                header: "Client",
                render: (row) => orgName(row.organisationId),
              },
              {
                key: "version",
                header: "Version",
                render: (row) => `v${row.version}`,
              },
              {
                key: "price",
                header: "Value",
                align: "right",
                render: (row) => KES(Number(row.price ?? 0), true),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
              {
                key: "submittedAt",
                header: "Submitted",
                hideOnMobile: true,
                render: (row) => date(row.submittedAt as number),
              },
            ]}
            detailExtra={(row) => (
              <ProposalActions
                proposal={row}
                canWrite={canWrite}
                onConverted={(projectId) => navigate(`/projects/${projectId}`)}
              />
            )}
          />
        </TabsContent>

        <TabsContent value="tenders" className="mt-3">
          <EntityManager
            entity="tenders"
            singular="Tender"
            plural="Tenders"
            rows={tenders}
            fields={tenderFields}
            columns={[
              {
                key: "title",
                header: "Tender",
                render: (row) => (
                  <span className="font-medium">{row.title}</span>
                ),
              },
              { key: "issuer", header: "Issuer" },
              {
                key: "deadline",
                header: "Deadline",
                render: (row) => date(row.deadline as number),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
              { key: "outcome", header: "Outcome", hideOnMobile: true },
            ]}
          />
        </TabsContent>
      </Tabs>

      {canWrite && (
        <FormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          title="New opportunity"
          description="Capture the commercial opportunity. It will appear in the pipeline immediately."
          fields={opportunityFields}
          wide
          submitLabel="Add to pipeline"
          onSubmit={async (values) => {
            await create({ entity: "opportunities", values });
            toast.success("Opportunity added to the pipeline");
          }}
        />
      )}

      <DetailSheet
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
        title={String(selected?.title ?? "Opportunity")}
        subtitle={`${orgName(selected?.organisationId)} · ${titleCase(String(selected?.stage ?? ""))}`}
        entity="opportunities"
        record={selected}
        fields={selectedFields}
        actions={
          selected &&
          canWrite && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  void move(selected._id as string, selected.stage as string);
                  setSelected(null);
                }}
              >
                Keep stage
              </Button>
              {!selected.projectId && selected.stage !== "lost" && (
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={async () => {
                    try {
                      const projectId = await convert({
                        opportunityId: selected._id,
                      });
                      setSelected(null);
                      toast.success("Opportunity converted to project");
                      navigate(`/projects/${projectId}`);
                    } catch (err) {
                      toast.error(
                        err instanceof Error
                          ? err.message
                          : "Conversion failed",
                      );
                    }
                  }}
                >
                  Convert to project <ArrowRight className="size-3.5" />
                </Button>
              )}
              {selected.projectId && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate(`/projects/${selected.projectId}`)}
                >
                  Open project
                </Button>
              )}
            </>
          )
        }
      />

      <SummaryStrip
        items={[
          {
            label: "Proposals in review",
            value: num(
              (proposals ?? []).filter((p) =>
                ["internal_review", "submitted"].includes(String(p.status)),
              ).length,
            ),
            tone: "warning",
          },
          {
            label: "Tenders active",
            value: num(
              (tenders ?? []).filter(
                (t) => !["won", "lost"].includes(String(t.status)),
              ).length,
            ),
          },
          {
            label: "Lost opportunities",
            value: num(
              (opportunities ?? []).filter((o) => o.stage === "lost").length,
            ),
          },
          { label: "Win rate", value: `${Math.round(winRate)}%` },
          {
            label: "Leads converted",
            value: num(
              (leads ?? []).filter((l) => l.status === "converted").length,
            ),
          },
        ]}
      />
    </div>
  );
}

function ProposalActions({
  proposal,
  canWrite,
  onConverted,
}: {
  proposal: Record<string, any>;
  canWrite: boolean;
  onConverted: (projectId: string) => void;
}) {
  const convertProposal = useMutation(api.workflows.proposalToProject);
  const requestApproval = useMutation(api.workflows.requestApproval);
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      {canWrite && ["approved", "won"].includes(String(proposal.status)) && (
        <Button
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const id = await convertProposal({ proposalId: proposal._id });
              toast.success("Proposal converted to project");
              onConverted(id);
            } catch (err) {
              toast.error(
                err instanceof Error
                  ? err.message
                  : "Could not convert proposal",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          Convert to project
        </Button>
      )}
      {canWrite && proposal.status === "draft" && (
        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            try {
              await requestApproval({
                recordType: "proposals",
                recordId: proposal._id as string,
                title: proposal.title as string,
                amount:
                  Number(proposal.value) > 0
                    ? Number(proposal.value)
                    : undefined,
              });
              toast.success(
                "Proposal submitted for internal review and approval",
              );
            } catch (err) {
              toast.error(
                err instanceof Error
                  ? err.message
                  : "Could not submit proposal for review",
              );
            }
          }}
        >
          Submit for review
        </Button>
      )}
    </div>
  );
}
