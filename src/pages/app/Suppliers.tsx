import {
  EntityManager,
  MetricTile,
  PageHeader,
  Panel,
  StatusPill,
  SummaryStrip,
  type FormField,
} from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import { date, KES, num } from "@/lib/format";
import { opt } from "@/lib/options";
import { cn } from "@/lib/utils";
import { useQuery } from "convex/react";
import { Accessibility, Building2, MapPin, Star, Truck } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";

export default function Suppliers() {
  const suppliers = useQuery(api.records.list, { entity: "suppliers" });
  const venues = useQuery(api.records.list, { entity: "venues" });
  const purchaseOrders = useQuery(api.records.list, {
    entity: "purchaseOrders",
  });
  const [compare, setCompare] = useState<string[]>([]);
  const [searchParams] = useSearchParams();
  const createSupplier = searchParams.get("new") === "1";

  const supplierFields: FormField[] = [
    { key: "name", label: "Supplier name", required: true, full: true },
    {
      key: "categories",
      label: "Service categories",
      type: "tags",
      required: true,
      help: "Separate multiple categories with commas.",
    },
    { key: "location", label: "Location" },
    { key: "contactName", label: "Contact person" },
    { key: "email", label: "Email", type: "email" },
    { key: "phone", label: "Phone" },
    {
      key: "rating",
      label: "Performance rating (1–5)",
      type: "number",
      step: "0.1",
    },
    {
      key: "complianceStatus",
      label: "Compliance status",
      type: "select",
      options: opt(["compliant", "review_due", "non_compliant"]),
    },
    {
      key: "certifications",
      label: "Certifications / insurance",
      type: "textarea",
    },
    { key: "rateCardNotes", label: "Rate card notes", type: "textarea" },
    { key: "paymentTerms", label: "Payment terms" },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt(["active", "inactive", "archived"]),
      defaultValue: "active",
    },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  const venueFields: FormField[] = [
    { key: "name", label: "Venue name", required: true, full: true },
    { key: "location", label: "Location" },
    { key: "contactName", label: "Contact person" },
    { key: "email", label: "Email", type: "email" },
    { key: "phone", label: "Phone" },
    { key: "capacity", label: "Capacity", type: "number" },
    { key: "rooms", label: "Rooms / configurations", type: "tags" },
    { key: "hireCost", label: "Hire cost (KES)", type: "number" },
    { key: "accessibility", label: "Accessibility", type: "textarea" },
    { key: "avInfrastructure", label: "AV infrastructure", type: "textarea" },
    { key: "power", label: "Power" },
    { key: "internet", label: "Internet" },
    { key: "parking", label: "Parking" },
    { key: "catering", label: "Catering" },
    { key: "accommodation", label: "Accommodation" },
    { key: "security", label: "Security" },
    { key: "depositTerms", label: "Deposit terms" },
    { key: "restrictions", label: "Restrictions", type: "textarea" },
    {
      key: "siteVisitNotes",
      label: "Site visit history / notes",
      type: "textarea",
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      options: opt(["approved", "review", "blocked"]),
      defaultValue: "approved",
    },
  ];

  const comparedVenues = (venues ?? []).filter((venue) =>
    compare.includes(venue._id as string),
  );
  const spend = (supplierId: string) =>
    (purchaseOrders ?? [])
      .filter((po) => po.supplierId === supplierId)
      .reduce((s, po) => s + Number(po.total ?? 0), 0);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 09 · Suppliers & Venues"
        title="Supply chain directory"
        description="One directory for suppliers and venues, used by procurement, events, production and finance."
        actions={
          <span className="text-[11.5px] text-muted-foreground">
            Payment details are restricted; no bank details are stored in this
            directory.
          </span>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Suppliers"
          value={num(suppliers?.length)}
          detail={`${num((suppliers ?? []).filter((s) => s.categories?.includes("AV and technical production")).length)} AV specialists`}
          icon={<Truck className="size-4" />}
        />
        <MetricTile
          label="Compliance outstanding"
          value={num(
            (suppliers ?? []).filter((s) => s.complianceStatus !== "Compliant")
              .length,
          )}
          detail="Supplier compliance review required"
          tone={
            (suppliers ?? []).some((s) => s.complianceStatus !== "Compliant")
              ? "warning"
              : "positive"
          }
        />
        <MetricTile
          label="Venues"
          value={num(venues?.length)}
          detail={`${num((venues ?? []).reduce((s, v) => s + Number(v.capacity ?? 0), 0))} combined capacity`}
          icon={<Building2 className="size-4" />}
        />
        <MetricTile
          label="Recorded PO value"
          value={KES(
            (purchaseOrders ?? []).reduce(
              (s, po) => s + Number(po.total ?? 0),
              0,
            ),
            true,
          )}
          detail="Across all purchase orders in the system"
        />
      </div>

      <Tabs defaultValue="suppliers">
        <TabsList className="h-8">
          <TabsTrigger value="suppliers" className="text-xs">
            Suppliers
          </TabsTrigger>
          <TabsTrigger value="venues" className="text-xs">
            Venues
          </TabsTrigger>
        </TabsList>

        <TabsContent value="suppliers" className="mt-3">
          <EntityManager
            entity="suppliers"
            singular="Supplier"
            plural="Suppliers"
            rows={suppliers}
            fields={supplierFields}
            initialCreateOpen={createSupplier}
            filters={[
              {
                field: "status",
                label: "Status",
                options: opt(["active", "inactive", "archived"]),
              },
            ]}
            columns={[
              {
                key: "name",
                header: "Supplier",
                render: (row) => (
                  <span className="font-medium">{row.name as string}</span>
                ),
              },
              {
                key: "categories",
                header: "Categories",
                render: (row) => (row.categories ?? []).join(", "),
              },
              { key: "location", header: "Location", hideOnMobile: true },
              {
                key: "rating",
                header: "Rating",
                render: (row) =>
                  row.rating ? (
                    <span className="flex items-center gap-1">
                      <Star className="size-3 fill-[#2F7D5F] text-[#2F7D5F]" />
                      {row.rating as number}
                    </span>
                  ) : (
                    "—"
                  ),
              },
              {
                key: "complianceStatus",
                header: "Compliance",
                render: (row) => (
                  <StatusPill value={row.complianceStatus as string} />
                ),
              },
              {
                key: "poValue",
                header: "PO value",
                align: "right",
                hideOnMobile: true,
                render: (row) => KES(spend(row._id as string), true),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
            ]}
            detailExtra={(row) => {
              const orders = (purchaseOrders ?? []).filter(
                (po) => po.supplierId === row._id,
              );
              return (
                <div>
                  <p className="label-eyebrow mb-2 text-muted-foreground">
                    Engagement history
                  </p>
                  <div className="mb-2 grid grid-cols-2 gap-2 text-[11px]">
                    <div className="border border-border p-2">
                      <span className="text-muted-foreground">
                        Purchase orders
                      </span>
                      <p className="font-medium">{orders.length}</p>
                    </div>
                    <div className="border border-border p-2">
                      <span className="text-muted-foreground">
                        Total committed
                      </span>
                      <p className="font-medium">
                        {KES(
                          orders.reduce((s, po) => s + Number(po.total), 0),
                          true,
                        )}
                      </p>
                    </div>
                  </div>
                  {orders.slice(0, 4).map((po) => (
                    <div
                      key={po._id as string}
                      className="flex items-center justify-between border-b border-border py-1 text-[11.5px] last:border-0"
                    >
                      <span className="font-mono">{po.ref as string}</span>
                      <span>{date(po.issueDate as number)}</span>
                      <StatusPill value={po.status as string} />
                    </div>
                  ))}
                  {orders.length === 0 && (
                    <p className="text-[11.5px] text-muted-foreground">
                      No purchase orders recorded.
                    </p>
                  )}
                </div>
              );
            }}
          />
        </TabsContent>

        <TabsContent value="venues" className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Select up to three venues for a side-by-side comparison.
            </p>
            {compare.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setCompare([])}>
                Clear comparison
              </Button>
            )}
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(venues ?? []).map((venue) => {
              const isCompared = compare.includes(venue._id as string);
              return (
                <button
                  key={venue._id as string}
                  type="button"
                  onClick={() =>
                    setCompare((prev) =>
                      isCompared
                        ? prev.filter((id) => id !== venue._id)
                        : prev.length >= 3
                          ? prev
                          : [...prev, venue._id as string],
                    )
                  }
                  className={cn(
                    "border bg-card p-3 text-left transition-colors",
                    isCompared
                      ? "border-[#1F5F8B] bg-[#1F5F8B]/4"
                      : "border-border hover:border-foreground/25",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold">
                      {venue.name as string}
                    </p>
                    {venue.capacity && (
                      <span className="text-[11px] text-muted-foreground">
                        {num(venue.capacity as number)} cap.
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 flex items-center gap-1 text-[11.5px] text-muted-foreground">
                    <MapPin className="size-3" />
                    {(venue.location as string) ?? "Location not recorded"}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
                    <span className="rounded border border-border px-1 py-0.5">
                      {KES(venue.hireCost as number, true)} hire
                    </span>
                    <span className="flex items-center gap-1 rounded border border-border px-1 py-0.5">
                      <Accessibility className="size-2.5" />
                      {venue.accessibility ? "Access noted" : "Access unknown"}
                    </span>
                  </div>
                  {Array.isArray(venue.rooms) && (
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      {(venue.rooms as string[]).join(" · ")}
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          {comparedVenues.length > 0 && (
            <Panel title="Venue comparison">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-[11px]">
                  <thead className="border-b border-border text-left text-[11px] uppercase text-muted-foreground">
                    <tr>
                      <th className="py-2">Attribute</th>
                      {comparedVenues.map((venue) => (
                        <th key={venue._id as string} className="py-2">
                          {venue.name as string}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {[
                      ["Capacity", (v: any) => num(v.capacity)],
                      ["Hire cost", (v: any) => KES(v.hireCost)],
                      [
                        "Accessibility",
                        (v: any) => v.accessibility ?? "Not recorded",
                      ],
                      ["AV", (v: any) => v.avInfrastructure ?? "Not recorded"],
                      ["Power", (v: any) => v.power ?? "Not recorded"],
                      ["Internet", (v: any) => v.internet ?? "Not recorded"],
                      ["Catering", (v: any) => v.catering ?? "Not recorded"],
                      [
                        "Accommodation",
                        (v: any) => v.accommodation ?? "Not recorded",
                      ],
                      [
                        "Restrictions",
                        (v: any) => v.restrictions ?? "Not recorded",
                      ],
                    ].map(([label, render]) => (
                      <tr key={label as string}>
                        <td className="py-1.5 font-medium">
                          {label as string}
                        </td>
                        {comparedVenues.map((venue) => (
                          <td
                            key={venue._id as string}
                            className="max-w-[240px] py-1.5 text-muted-foreground"
                          >
                            {(render as (v: any) => string)(venue)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          <EntityManager
            entity="venues"
            singular="Venue"
            plural="Venues"
            rows={venues}
            fields={venueFields}
            columns={[
              {
                key: "name",
                header: "Venue",
                render: (row) => (
                  <span className="font-medium">{row.name as string}</span>
                ),
              },
              { key: "location", header: "Location" },
              {
                key: "capacity",
                header: "Capacity",
                align: "right",
                render: (row) => num(row.capacity as number),
              },
              {
                key: "hireCost",
                header: "Hire cost",
                align: "right",
                hideOnMobile: true,
                render: (row) => KES(row.hireCost as number, true),
              },
              {
                key: "accessibility",
                header: "Accessibility",
                hideOnMobile: true,
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
            ]}
          />
        </TabsContent>
      </Tabs>

      <SummaryStrip
        items={[
          {
            label: "Active suppliers",
            value: num(
              (suppliers ?? []).filter((s) => s.status === "active").length,
            ),
          },
          {
            label: "Filed certifications",
            value: num(
              (suppliers ?? []).filter((s) => Boolean(s.certifications)).length,
            ),
          },
          {
            label: "Approved venues",
            value: num(
              (venues ?? []).filter((v) => v.status === "approved").length,
            ),
          },
          {
            label: "Venues with accessibility notes",
            value: num(
              (venues ?? []).filter((v) => Boolean(v.accessibility)).length,
            ),
          },
          {
            label: "Average supplier rating",
            value: (() => {
              const rated = (suppliers ?? []).filter((s) => s.rating);
              return rated.length
                ? (
                    rated.reduce((sum, s) => sum + Number(s.rating), 0) /
                    rated.length
                  ).toFixed(1)
                : "—";
            })(),
          },
        ]}
      />
    </div>
  );
}
