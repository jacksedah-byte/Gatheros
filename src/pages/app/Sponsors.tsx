import {
  EntityManager,
  MetricTile,
  PageHeader,
  StatusPill,
  SummaryStrip,
  type FormField,
} from "@/components/app/primitives";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import { date, KES, num, titleCase } from "@/lib/format";
import { SPONSOR_STAGES, opt } from "@/lib/options";
import { useMutation, useQuery } from "convex/react";
import { Handshake, HeartHandshake, Megaphone, Target } from "lucide-react";
import { toast } from "sonner";
import { useSearchParams } from "react-router";

export default function Sponsors() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab") ?? "sponsors";
  const activeTab = [
    "sponsors",
    "commitments",
    "packages",
    "partners",
  ].includes(requestedTab)
    ? requestedTab
    : "sponsors";
  const sponsors = useQuery(api.records.list, { entity: "sponsors" });
  const sponsorships = useQuery(api.records.list, { entity: "sponsorships" });
  const packages = useQuery(api.records.list, {
    entity: "sponsorshipPackages",
  });
  const partners = useQuery(api.records.list, { entity: "partners" });
  const events = useQuery(api.records.list, { entity: "events" });
  const properties = useQuery(api.records.list, { entity: "eventProperties" });
  const lookups = useQuery(api.overview.lookups);
  const directory = useQuery(api.admin.directory);
  const access = useQuery(api.admin.myAccess);
  const canWrite = Boolean(access?.modules.sponsors.write);
  const setDeliverable = useMutation(api.workflows.setDeliverableStatus);

  const sponsorOptions = (sponsors ?? []).map((s) => ({
    value: s._id as string,
    label: s.name as string,
  }));
  const eventOptions = (events ?? []).map((e) => ({
    value: e._id as string,
    label: e.title as string,
  }));
  const propertyOptions = (properties ?? []).map((p) => ({
    value: p._id as string,
    label: p.name as string,
  }));
  const packageOptions = (packages ?? []).map((p) => ({
    value: p._id as string,
    label: `${p.name} · ${KES(p.price as number, true)}`,
  }));
  const orgOptions = (lookups?.organisations ?? []).map((o) => ({
    value: o._id,
    label: o.name,
  }));
  const sponsorName = (id: unknown) =>
    sponsorOptions.find((s) => s.value === String(id ?? ""))?.label ??
    "Sponsor";

  const cashCommitments = (sponsorships ?? [])
    .filter((s) => s.contributionType === "cash")
    .reduce((s, sp) => s + Number(sp.amount ?? 0), 0);
  const inKind = (sponsorships ?? [])
    .filter((s) => s.contributionType !== "cash")
    .reduce((s, sp) => s + Number(sp.amount ?? 0), 0);
  const received = (sponsorships ?? []).reduce(
    (s, sp) => s + Number(sp.paidAmount ?? 0),
    0,
  );
  const outstandingBenefits = (sponsorships ?? []).flatMap((s) =>
    (s.deliverables ?? []).filter((d: any) => d.status !== "delivered"),
  );

  const sponsorFields: FormField[] = [
    { key: "name", label: "Sponsor name", required: true, full: true },
    {
      key: "organisationId",
      label: "Linked organisation",
      type: "select",
      options: orgOptions,
    },
    {
      key: "category",
      label: "Sponsor category",
      type: "select",
      options: opt([
        "Title Partner",
        "Platinum",
        "Gold",
        "Silver",
        "Bronze",
        "Supporting Partner",
        "In-kind Partner",
      ]),
    },
    { key: "contactName", label: "Contact person" },
    { key: "email", label: "Email", type: "email" },
    { key: "phone", label: "Phone" },
    {
      key: "stage",
      label: "Stage",
      type: "select",
      required: true,
      options: SPONSOR_STAGES,
      defaultValue: "prospect",
    },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  const sponsorshipFields: FormField[] = [
    {
      key: "sponsorId",
      label: "Sponsor",
      type: "select",
      required: true,
      options: sponsorOptions,
    },
    { key: "eventId", label: "Event", type: "select", options: eventOptions },
    {
      key: "propertyId",
      label: "Property",
      type: "select",
      options: propertyOptions,
    },
    {
      key: "packageId",
      label: "Package",
      type: "select",
      options: packageOptions,
    },
    {
      key: "contributionType",
      label: "Contribution type",
      type: "select",
      required: true,
      options: opt(["cash", "in_kind"]),
      defaultValue: "cash",
    },
    {
      key: "amount",
      label: "Commitment value (KES)",
      type: "number",
      required: true,
    },
    {
      key: "paidAmount",
      label: "Cash received (KES)",
      type: "number",
      required: true,
      defaultValue: 0,
      help: "In-kind contributions must keep this at zero.",
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt([
        "prospect",
        "negotiated",
        "agreed",
        "paid",
        "fulfilled",
        "cancelled",
      ]),
      defaultValue: "agreed",
    },
    { key: "agreementDate", label: "Agreement date", type: "date" },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  const packageFields: FormField[] = [
    { key: "name", label: "Package name", required: true },
    {
      key: "tier",
      label: "Tier",
      type: "select",
      required: true,
      options: opt([
        "Title",
        "Platinum",
        "Gold",
        "Silver",
        "Bronze",
        "Supporting",
        "In-kind",
      ]),
    },
    { key: "price", label: "Price (KES)", type: "number", required: true },
    {
      key: "benefits",
      label: "Benefits",
      type: "tags",
      required: true,
      full: true,
    },
    { key: "eventId", label: "Event", type: "select", options: eventOptions },
    {
      key: "propertyId",
      label: "Property",
      type: "select",
      options: propertyOptions,
    },
    { key: "active", label: "Active", type: "checkbox", defaultValue: true },
  ];

  const partnerFields: FormField[] = [
    { key: "name", label: "Partner name", required: true },
    {
      key: "type",
      label: "Partner type",
      type: "select",
      required: true,
      options: opt([
        "Government institution",
        "Development organisation",
        "Foundation",
        "University",
        "Corporate partner",
        "Civil society",
        "Media organisation",
        "Technology partner",
        "Community organisation",
      ]),
    },
    { key: "mouStatus", label: "MOU status" },
    {
      key: "relationshipOwnerId",
      label: "Relationship owner",
      type: "select",
      options: (directory ?? []).map((user) => ({
        value: user._id as string,
        label: user.name,
      })),
    },
    { key: "startDate", label: "Relationship start", type: "date" },
    { key: "renewalDate", label: "Renewal date", type: "date" },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt(["active", "paused", "ended"]),
      defaultValue: "active",
    },
    { key: "obligations", label: "Obligations", type: "textarea" },
    { key: "outcomes", label: "Outcomes", type: "textarea" },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 11 · Sponsors & Partnerships"
        title="Sponsorship and partnership value"
        description="Sponsor pipeline, packages and benefit delivery. In-kind support is tracked but never counted as cash."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Cash commitments"
          value={KES(cashCommitments, true)}
          detail={`${KES(received, true)} recorded as received`}
          icon={<Target className="size-4" />}
        />
        <MetricTile
          label="In-kind commitments"
          value={KES(inKind, true)}
          detail="Not recognised as cash receipts"
          tone="accent"
          icon={<HeartHandshake className="size-4" />}
        />
        <MetricTile
          label="Active sponsors"
          value={num(
            new Set(
              (sponsorships ?? [])
                .filter((s) => ["agreed", "paid"].includes(String(s.status)))
                .map((s) => s.sponsorId),
            ).size,
          )}
          detail={`${(sponsors ?? []).filter((s) => ["prospect", "approach", "negotiation"].includes(String(s.stage))).length} prospects in progress`}
          icon={<Handshake className="size-4" />}
        />
        <MetricTile
          label="Benefits outstanding"
          value={num(outstandingBenefits.length)}
          detail="Promised or in progress deliverables"
          tone={outstandingBenefits.length ? "warning" : "positive"}
        />
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          setSearchParams(
            (previous) => {
              const next = new URLSearchParams(previous);
              next.set("tab", value);
              return next;
            },
            { replace: true },
          );
        }}
      >
        <TabsList className="h-8 flex-wrap">
          <TabsTrigger value="sponsors" className="text-xs">
            Sponsors
          </TabsTrigger>
          <TabsTrigger value="commitments" className="text-xs">
            Commitments & fulfilment
          </TabsTrigger>
          <TabsTrigger value="packages" className="text-xs">
            Packages
          </TabsTrigger>
          <TabsTrigger value="partners" className="text-xs">
            Partnerships
          </TabsTrigger>
        </TabsList>

        <TabsContent value="sponsors" className="mt-3">
          <EntityManager
            entity="sponsors"
            singular="Sponsor"
            plural="Sponsors"
            rows={sponsors}
            fields={sponsorFields}
            filters={[
              { field: "stage", label: "Stage", options: SPONSOR_STAGES },
            ]}
            columns={[
              {
                key: "name",
                header: "Sponsor",
                render: (row) => (
                  <span className="font-medium">{row.name as string}</span>
                ),
              },
              { key: "category", header: "Category" },
              { key: "contactName", header: "Contact", hideOnMobile: true },
              {
                key: "stage",
                header: "Stage",
                render: (row) => <StatusPill value={row.stage as string} />,
              },
            ]}
            detailExtra={(row) => {
              const links = (sponsorships ?? []).filter(
                (s) => s.sponsorId === row._id,
              );
              return (
                <div>
                  <p className="label-eyebrow mb-2 text-muted-foreground">
                    Sponsorship commitments
                  </p>
                  {links.map((link) => (
                    <div
                      key={link._id as string}
                      className="border-b border-border py-1.5 text-[11px] last:border-0"
                    >
                      <div className="flex items-center gap-2">
                        <span>
                          {titleCase(link.contributionType as string)}
                        </span>
                        <span className="ml-auto tabular-nums">
                          {KES(link.amount as number, true)}
                        </span>
                        <StatusPill value={link.status as string} />
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {link.agreementDate
                          ? `Agreed ${date(link.agreementDate as number)}`
                          : "No agreement date"}
                      </p>
                    </div>
                  ))}
                  {links.length === 0 && (
                    <p className="text-[11.5px] text-muted-foreground">
                      No commitments recorded.
                    </p>
                  )}
                </div>
              );
            }}
          />
        </TabsContent>

        <TabsContent value="commitments" className="mt-3">
          <EntityManager
            entity="sponsorships"
            singular="Sponsorship"
            plural="Commitments"
            rows={sponsorships}
            fields={sponsorshipFields}
            columns={[
              {
                key: "sponsorId",
                header: "Sponsor",
                render: (row) => (
                  <span className="font-medium">
                    {sponsorName(row.sponsorId)}
                  </span>
                ),
              },
              {
                key: "contributionType",
                header: "Type",
                render: (row) => (
                  <StatusPill value={row.contributionType as string} />
                ),
              },
              {
                key: "amount",
                header: "Commitment",
                align: "right",
                render: (row) => KES(row.amount as number),
              },
              {
                key: "paidAmount",
                header: "Cash received",
                align: "right",
                hideOnMobile: true,
                render: (row) => KES(row.paidAmount as number),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
            ]}
            detailExtra={(row) => (
              <div>
                <p className="label-eyebrow mb-2 text-muted-foreground">
                  Benefit fulfilment
                </p>
                <div className="grid gap-1 sm:grid-cols-2">
                  {(row.deliverables ?? []).map(
                    (deliverable: any, index: number) => (
                      <div
                        key={`${deliverable.benefit}-${index}`}
                        className="flex items-center justify-between gap-2 border border-border px-2 py-1 text-[11.5px]"
                      >
                        <span className="truncate">{deliverable.benefit}</span>
                        <select
                          value={deliverable.status}
                          onChange={async (event) => {
                            try {
                              await setDeliverable({
                                sponsorshipId: row._id,
                                index,
                                status: event.target.value as
                                  | "promised"
                                  | "in_progress"
                                  | "delivered",
                              });
                              toast.success("Fulfilment updated");
                            } catch (err) {
                              toast.error(
                                err instanceof Error
                                  ? err.message
                                  : "Could not update deliverable",
                              );
                            }
                          }}
                          className="h-5 rounded border border-border bg-transparent px-1 text-[11px] disabled:opacity-60"
                          aria-label={`Status for ${deliverable.benefit}`}
                          disabled={!canWrite}
                        >
                          {["promised", "in_progress", "delivered"].map((s) => (
                            <option key={s} value={s}>
                              {titleCase(s)}
                            </option>
                          ))}
                        </select>
                      </div>
                    ),
                  )}
                  {(row.deliverables ?? []).length === 0 && (
                    <p className="text-[11.5px] text-muted-foreground">
                      No benefits recorded on this commitment.
                    </p>
                  )}
                </div>
              </div>
            )}
          />
        </TabsContent>

        <TabsContent value="packages" className="mt-3 space-y-3">
          <div className="flex justify-between">
            <p className="text-xs text-muted-foreground">
              Tiers are configurable and are not permanently fixed. Each package
              records its promised benefits.
            </p>
          </div>
          <EntityManager
            entity="sponsorshipPackages"
            singular="Package"
            plural="Packages"
            rows={packages}
            fields={packageFields}
            columns={[
              {
                key: "name",
                header: "Package",
                render: (row) => (
                  <span className="font-medium">{row.name as string}</span>
                ),
              },
              { key: "tier", header: "Tier" },
              {
                key: "price",
                header: "Price",
                align: "right",
                render: (row) => KES(row.price as number),
              },
              {
                key: "benefits",
                header: "Benefits",
                render: (row) => `${(row.benefits ?? []).length} benefits`,
              },
              {
                key: "active",
                header: "Active",
                render: (row) => (
                  <StatusPill value={row.active ? "active" : "archived"} />
                ),
              },
            ]}
          />
        </TabsContent>

        <TabsContent value="partners" className="mt-3 space-y-3">
          <p className="text-xs text-muted-foreground">
            MOUs, obligations and renewal dates for institutional and commercial
            partners.
          </p>
          <EntityManager
            entity="partners"
            singular="Partner"
            plural="Partners"
            rows={partners}
            fields={partnerFields}
            columns={[
              {
                key: "name",
                header: "Partner",
                render: (row) => (
                  <span className="font-medium">{row.name as string}</span>
                ),
              },
              { key: "type", header: "Type" },
              { key: "mouStatus", header: "MOU", hideOnMobile: true },
              {
                key: "renewalDate",
                header: "Renewal",
                hideOnMobile: true,
                render: (row) => date(row.renewalDate as number),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
            ]}
            detailExtra={(row) => (
              <div className="space-y-2 text-[11px]">
                <div>
                  <p className="label-eyebrow text-muted-foreground">
                    Obligations
                  </p>
                  <p className="mt-0.5 leading-5">
                    {(row.obligations as string) ?? "Not recorded"}
                  </p>
                </div>
                <div>
                  <p className="label-eyebrow text-muted-foreground">
                    Outcomes
                  </p>
                  <p className="mt-0.5 leading-5">
                    {(row.outcomes as string) ?? "Not recorded"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Megaphone className="size-3 text-muted-foreground" /> MOU:{" "}
                  {(row.mouStatus as string) ?? "Not required"}
                </div>
              </div>
            )}
          />
        </TabsContent>
      </Tabs>

      <SummaryStrip
        items={[
          {
            label: "Prospect sponsors",
            value: num(
              (sponsors ?? []).filter((s) =>
                ["prospect", "approach"].includes(String(s.stage)),
              ).length,
            ),
          },
          {
            label: "Negotiations",
            value: num(
              (sponsors ?? []).filter((s) => s.stage === "negotiation").length,
            ),
            tone: "warning",
          },
          { label: "Packages configured", value: num(packages?.length) },
          { label: "Partnerships", value: num(partners?.length) },
          {
            label: "Total benefits promised",
            value: num(
              (sponsorships ?? []).reduce(
                (s, sp) => s + (sp.deliverables?.length ?? 0),
                0,
              ),
            ),
          },
        ]}
      />
    </div>
  );
}
