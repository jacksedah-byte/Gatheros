import {
  FormDialog,
  KeyValue,
  MetricTile,
  PageHeader,
  Panel,
  StatusPill,
  SummaryStrip,
  type FormField,
} from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { date, KES, num, titleCase } from "@/lib/format";
import { OWNERSHIP, opt } from "@/lib/options";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  AlertTriangle,
  CalendarClock,
  Pencil,
  Plus,
  Shapes,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

export default function Properties() {
  const navigate = useNavigate();
  const properties = useQuery(api.records.list, { entity: "eventProperties" });
  const editions = useQuery(api.records.list, { entity: "eventEditions" });
  const lookups = useQuery(api.overview.lookups);
  const directory = useQuery(api.admin.directory);
  const access = useQuery(api.admin.myAccess);
  const canWrite = Boolean(access?.modules.properties.write);
  const canCreateEvent = Boolean(access?.modules.events.write);
  const create = useMutation(api.records.create);
  const update = useMutation(api.records.update);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editionOpen, setEditionOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const peopleOptions = (directory ?? []).map((u) => ({
    value: u._id as string,
    label: u.name,
  }));
  const venueOptions = (lookups?.venues ?? []).map((v) => ({
    value: v._id,
    label: v.name,
  }));
  const selected =
    (properties ?? []).find((p) => p._id === selectedId) ??
    (properties ?? [])[0] ??
    null;
  const propertyEditions = (editions ?? [])
    .filter((e) => e.propertyId === selected?._id)
    .sort((a, b) => Number(b.year) - Number(a.year));
  const now = Date.now();
  const expiring = (properties ?? []).filter(
    (p) => p.licenceExpiry && Number(p.licenceExpiry) < now + 60 * 86_400_000,
  );
  const totalRevenue = (editions ?? []).reduce(
    (s, e) => s + Number(e.revenue ?? 0),
    0,
  );

  const fields: FormField[] = [
    {
      key: "code",
      label: "Property code",
      required: true,
      placeholder: "PROP-005",
    },
    { key: "name", label: "Property name", required: true },
    {
      key: "category",
      label: "Category",
      type: "select",
      options: opt([
        "Speaker series",
        "Summit",
        "Dinner salon",
        "Institutional forum",
        "Awards",
        "Exhibition",
        "Festival",
        "Experimental",
      ]),
    },
    {
      key: "ownership",
      label: "Ownership classification",
      type: "select",
      required: true,
      options: OWNERSHIP,
    },
    { key: "ipOwner", label: "Intellectual property owner" },
    { key: "operatingEntity", label: "Operating entity" },
    { key: "licensingStatus", label: "Licensing status" },
    { key: "licenceHolder", label: "Licence holder" },
    { key: "licenceStart", label: "Licence start", type: "date" },
    { key: "licenceExpiry", label: "Licence expiry", type: "date" },
    {
      key: "managerId",
      label: "Property manager",
      type: "select",
      options: peopleOptions,
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt(["active", "paused", "archived"]),
      defaultValue: "active",
    },
    { key: "description", label: "Description", type: "textarea" },
    { key: "renewalConditions", label: "Renewal conditions", type: "textarea" },
    {
      key: "brandGuidelines",
      label: "Brand guidelines reference",
      type: "textarea",
    },
    { key: "commercialModel", label: "Commercial model", type: "textarea" },
    {
      key: "revenueStreams",
      label: "Revenue streams (comma separated)",
      type: "tags",
    },
  ];

  const editionFields: FormField[] = [
    {
      key: "label",
      label: "Edition label",
      required: true,
      placeholder: "Edition 05",
    },
    {
      key: "year",
      label: "Year",
      type: "number",
      required: true,
      defaultValue: new Date().getFullYear(),
    },
    { key: "date", label: "Edition date", type: "date" },
    { key: "venueId", label: "Venue", type: "select", options: venueOptions },
    { key: "budget", label: "Edition budget (KES)", type: "number" },
    { key: "attendance", label: "Attendance", type: "number" },
    { key: "revenue", label: "Revenue (KES)", type: "number" },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt(["planning", "delivered", "closed", "cancelled"]),
      defaultValue: "planning",
    },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 06 · Event properties & IP"
        title="Event properties"
        description="Owned, licensed and co-owned event properties, with editions, licence obligations and their own financial results."
        actions={
          canWrite ? (
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-3.5" /> New property
            </Button>
          ) : null
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Properties"
          value={num(properties?.length)}
          detail={`${num((properties ?? []).filter((p) => p.ownership === "company_owned").length)} company-owned`}
          icon={<Shapes className="size-4" />}
        />
        <MetricTile
          label="Licensing attention"
          value={num(expiring.length)}
          detail="Licences expiring or renewing within 60 days"
          tone={expiring.length ? "warning" : "positive"}
          icon={<ShieldCheck className="size-4" />}
        />
        <MetricTile
          label="Editions recorded"
          value={num(editions?.length)}
          detail={`${num((editions ?? []).filter((e) => Number(e.year) === new Date().getFullYear()).length)} in ${new Date().getFullYear()}`}
          icon={<CalendarClock className="size-4" />}
        />
        <MetricTile
          label="Edition revenue"
          value={KES(totalRevenue, true)}
          detail="Sum of recorded edition revenue (not audited)"
        />
      </div>

      {expiring.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border border-amber-600/30 bg-amber-500/8 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-300">
          <AlertTriangle className="size-3.5" />
          <span className="font-medium">Licence action required:</span>
          {expiring.map((p) => (
            <span key={p._id}>
              {p.name as string} — {date(p.licenceExpiry as number)}
            </span>
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-4">
          {(properties ?? []).map((property) => {
            const isSelected = selected?._id === property._id;
            const editionCount = (editions ?? []).filter(
              (e) => e.propertyId === property._id,
            ).length;
            return (
              <button
                key={property._id as string}
                type="button"
                onClick={() => setSelectedId(property._id as string)}
                className={cn(
                  "w-full border bg-card p-3 text-left transition-colors",
                  isSelected
                    ? "border-[#1F5F8B] bg-[#1F5F8B]/4"
                    : "border-border hover:border-foreground/25",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold">
                      {property.name as string}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                      {(property.category as string) ?? "Uncategorised"} ·{" "}
                      {editionCount} edition{editionCount === 1 ? "" : "s"}
                    </p>
                  </div>
                  <StatusPill value={property.status as string} />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="rounded border border-border px-1.5 py-0.5 text-[11px] uppercase tracking-wide text-muted-foreground">
                    {titleCase(property.ownership as string)}
                  </span>
                  {property.licenceExpiry &&
                    Number(property.licenceExpiry) < now + 60 * 86_400_000 && (
                      <StatusPill
                        value="expiring"
                        label={`Licence ${date(property.licenceExpiry as number)}`}
                      />
                    )}
                </div>
              </button>
            );
          })}
          {(properties ?? []).length === 0 && (
            <p className="border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              No event properties registered.
            </p>
          )}
        </div>

        <div className="space-y-4 lg:col-span-8">
          {selected ? (
            <>
              <Panel
                title={selected.name as string}
                description={`${selected.code as string} · ${titleCase(selected.ownership as string)}`}
                actions={
                  <div className="flex gap-2">
                    {canWrite && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5"
                        onClick={() => setEditOpen(true)}
                      >
                        <Pencil className="size-3.5" /> Edit
                      </Button>
                    )}
                    {canWrite && (
                      <Button
                        size="sm"
                        className="gap-1.5"
                        onClick={() => setEditionOpen(true)}
                      >
                        <Plus className="size-3.5" /> Edition
                      </Button>
                    )}
                  </div>
                }
              >
                <p className="text-xs leading-5 text-muted-foreground">
                  {(selected.description as string) ??
                    "No description recorded."}
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <KeyValue
                    label="IP owner"
                    value={(selected.ipOwner as string) ?? "Not recorded"}
                  />
                  <KeyValue
                    label="Operating entity"
                    value={
                      (selected.operatingEntity as string) ?? "Not recorded"
                    }
                  />
                  <KeyValue
                    label="Licensing status"
                    value={
                      (selected.licensingStatus as string) ?? "Not recorded"
                    }
                  />
                  <KeyValue
                    label="Licence holder"
                    value={(selected.licenceHolder as string) ?? "—"}
                  />
                  <KeyValue
                    label="Licence window"
                    value={`${date(selected.licenceStart as number)} → ${date(selected.licenceExpiry as number)}`}
                  />
                  <KeyValue
                    label="Manager"
                    value={
                      peopleOptions.find((p) => p.value === selected.managerId)
                        ?.label ?? "Unassigned"
                    }
                  />
                </div>
                <div className="mt-4 grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
                  <KeyValue
                    label="Renewal conditions"
                    value={
                      <span className="leading-5">
                        {(selected.renewalConditions as string) ?? "—"}
                      </span>
                    }
                  />
                  <KeyValue
                    label="Brand guidelines"
                    value={
                      <span className="leading-5">
                        {(selected.brandGuidelines as string) ?? "—"}
                      </span>
                    }
                  />
                  <KeyValue
                    label="Commercial model"
                    value={
                      <span className="leading-5">
                        {(selected.commercialModel as string) ?? "—"}
                      </span>
                    }
                  />
                  <KeyValue
                    label="Revenue streams"
                    value={
                      Array.isArray(selected.revenueStreams)
                        ? (selected.revenueStreams as string[]).join(", ")
                        : "—"
                    }
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
                  {canCreateEvent && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate("/events?new=1")}
                    >
                      Create linked event
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => navigate("/contracts")}
                  >
                    Licence agreements
                  </Button>
                </div>
              </Panel>

              <Panel
                title="Editions"
                description="Each edition maintains its own budget, attendance, revenue and event record."
                bodyClassName="p-0"
              >
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-xs">
                    <thead className="border-b border-border text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2">Edition</th>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Venue</th>
                        <th className="px-3 py-2 text-right">Budget</th>
                        <th className="px-3 py-2 text-right">Attendance</th>
                        <th className="px-3 py-2 text-right">Revenue</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {propertyEditions.map((edition) => (
                        <tr key={edition._id as string}>
                          <td className="px-3 py-2 font-medium">
                            {edition.label as string}
                          </td>
                          <td className="px-3 py-2">
                            {date(edition.date as number)}
                          </td>
                          <td className="px-3 py-2">
                            {venueOptions.find(
                              (v) => v.value === edition.venueId,
                            )?.label ?? "—"}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {KES(edition.budget as number, true)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {num(edition.attendance as number)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {KES(edition.revenue as number, true)}
                          </td>
                          <td className="px-3 py-2">
                            <StatusPill value={edition.status as string} />
                          </td>
                        </tr>
                      ))}
                      {propertyEditions.length === 0 && (
                        <tr>
                          <td
                            colSpan={7}
                            className="px-3 py-8 text-center text-muted-foreground"
                          >
                            No editions recorded.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Panel>

              <Panel title="Licence compliance checklist">
                <div className="space-y-2 text-[11px]">
                  {[
                    {
                      label: "Licence documentation attached",
                      ok: false,
                      detail:
                        "Upload the executed licence in Knowledge & Documents and link it from Contracts.",
                    },
                    {
                      label: "Reporting deadline recorded",
                      ok: Boolean(selected.licenceExpiry),
                      detail: selected.licenceExpiry
                        ? `Licence expiry ${date(selected.licenceExpiry as number)}`
                        : "No licence expiry recorded.",
                    },
                    {
                      label: "Brand usage restrictions recorded",
                      ok: Boolean(selected.brandGuidelines),
                      detail:
                        (selected.brandGuidelines as string) ??
                        "Record brand usage restrictions.",
                    },
                    {
                      label: "Renewal conditions recorded",
                      ok: Boolean(selected.renewalConditions),
                      detail:
                        (selected.renewalConditions as string) ??
                        "Record renewal conditions.",
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex items-start gap-2 border-b border-border pb-1.5 last:border-0"
                    >
                      <span
                        className={cn(
                          "mt-1 size-1.5 rounded-full",
                          item.ok ? "bg-emerald-600" : "bg-amber-500",
                        )}
                      />
                      <div>
                        <p className="font-medium">{item.label}</p>
                        <p className="text-[11.5px] leading-4 text-muted-foreground">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                  <p className="text-[11.5px] leading-4 text-muted-foreground">
                    This checklist reflects recorded fields, not a legal
                    opinion. Licence obligations must be confirmed against the
                    executed agreement.
                  </p>
                </div>
              </Panel>
            </>
          ) : (
            <Panel title="Select a property">
              <p className="text-xs text-muted-foreground">
                Choose a property to view its licensing position and editions.
              </p>
            </Panel>
          )}
        </div>
      </div>

      <SummaryStrip
        items={[
          {
            label: "Company-owned",
            value: num(
              (properties ?? []).filter((p) => p.ownership === "company_owned")
                .length,
            ),
          },
          {
            label: "Licensed in",
            value: num(
              (properties ?? []).filter((p) =>
                String(p.ownership).includes("licensed"),
              ).length,
            ),
          },
          {
            label: "Co-owned",
            value: num(
              (properties ?? []).filter((p) =>
                ["co_owned", "co_produced"].includes(String(p.ownership)),
              ).length,
            ),
          },
          {
            label: "Recorded attendance",
            value: num(
              (editions ?? []).reduce(
                (s, e) => s + Number(e.attendance ?? 0),
                0,
              ),
            ),
          },
          { label: "Edition revenue", value: KES(totalRevenue, true) },
        ]}
      />

      {canWrite && (
        <FormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          title="Register event property"
          fields={fields}
          wide
          submitLabel="Register property"
          onSubmit={async (values) => {
            await create({ entity: "eventProperties", values });
            toast.success("Event property registered");
          }}
        />
      )}
      {canWrite && (
        <FormDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          title="Edit event property"
          fields={fields}
          initialValues={selected ?? {}}
          wide
          onSubmit={async (values) => {
            await update({
              entity: "eventProperties",
              id: selected?._id as string,
              values,
            });
            toast.success("Property updated");
          }}
        />
      )}
      {canWrite && (
        <FormDialog
          open={editionOpen}
          onOpenChange={setEditionOpen}
          title={`New edition${selected ? ` · ${selected.name}` : ""}`}
          fields={editionFields}
          onSubmit={async (values) => {
            await create({
              entity: "eventEditions",
              values: { ...values, propertyId: selected?._id },
            });
            toast.success("Edition created");
          }}
        />
      )}
    </div>
  );
}
