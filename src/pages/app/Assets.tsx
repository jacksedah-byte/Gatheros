import {
  EntityManager,
  MetricTile,
  PageHeader,
  StatusPill,
  SummaryStrip,
  type FormField,
} from "@/components/app/primitives";
import { api } from "@/convex/_generated/api";
import { date, KES, num } from "@/lib/format";
import { opt } from "@/lib/options";
import { useQuery } from "convex/react";
import { Camera, Package, Wrench } from "lucide-react";

export default function Assets() {
  const assets = useQuery(api.records.list, { entity: "assets" });

  const fields: FormField[] = [
    { key: "ref", label: "Asset ID", required: true, placeholder: "AST-009" },
    { key: "name", label: "Asset name", required: true },
    {
      key: "category",
      label: "Category",
      type: "select",
      required: true,
      options: opt([
        "camera",
        "audio",
        "av",
        "lighting",
        "computer",
        "furniture",
        "office_equipment",
        "event_equipment",
        "branded_materials",
        "other",
      ]),
    },
    { key: "serial", label: "Serial number" },
    { key: "purchaseDate", label: "Purchase date", type: "date" },
    { key: "purchaseCost", label: "Purchase cost (KES)", type: "number" },
    {
      key: "condition",
      label: "Condition",
      type: "select",
      options: opt(["new", "good", "fair", "needs_repair", "retired"]),
    },
    { key: "location", label: "Location" },
    { key: "assignedTo", label: "Assigned to" },
    { key: "maintenanceSchedule", label: "Maintenance schedule" },
    { key: "warrantyUntil", label: "Warranty until", type: "date" },
    { key: "insurance", label: "Insurance" },
    {
      key: "availability",
      label: "Availability",
      type: "select",
      required: true,
      options: opt([
        "available",
        "assigned",
        "reserved",
        "maintenance",
        "retired",
      ]),
      defaultValue: "available",
    },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 15 · Assets & Inventory"
        title="Company assets"
        description="Equipment, technology, furniture and branded kit, with owners, condition, location, maintenance and availability."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Assets on register"
          value={num(assets?.length)}
          detail="All tracked physical assets"
          icon={<Package className="size-4" />}
        />
        <MetricTile
          label="Available"
          value={num(
            (assets ?? []).filter((a) => a.availability === "available").length,
          )}
          detail="Available for allocation"
          tone="positive"
        />
        <MetricTile
          label="Assigned"
          value={num(
            (assets ?? []).filter((a) => a.availability === "assigned").length,
          )}
          detail="Currently with a team member or project"
          icon={<Camera className="size-4" />}
        />
        <MetricTile
          label="Maintenance"
          value={num(
            (assets ?? []).filter((a) => a.availability === "maintenance")
              .length,
          )}
          detail="Out of service or under repair"
          tone="warning"
          icon={<Wrench className="size-4" />}
        />
      </div>

      <EntityManager
        entity="assets"
        singular="Asset"
        plural="Assets"
        rows={assets}
        fields={fields}
        filters={[
          {
            field: "availability",
            label: "Availability",
            options: opt([
              "available",
              "assigned",
              "reserved",
              "maintenance",
              "retired",
            ]),
          },
        ]}
        columns={[
          {
            key: "ref",
            header: "Asset ID",
            className: "w-24",
            render: (row) => (
              <span className="font-mono text-[11.5px]">
                {row.ref as string}
              </span>
            ),
          },
          {
            key: "name",
            header: "Asset",
            render: (row) => (
              <span className="font-medium">{row.name as string}</span>
            ),
          },
          { key: "category", header: "Category" },
          { key: "assignedTo", header: "Assigned to", hideOnMobile: true },
          { key: "condition", header: "Condition", hideOnMobile: true },
          {
            key: "purchaseCost",
            header: "Value",
            align: "right",
            hideOnMobile: true,
            render: (row) => KES(row.purchaseCost as number, true),
          },
          {
            key: "availability",
            header: "Availability",
            render: (row) => <StatusPill value={row.availability as string} />,
          },
        ]}
        detailExtra={(row) => (
          <div className="grid grid-cols-2 gap-3 text-[11px]">
            <div>
              <p className="label-eyebrow text-muted-foreground">Warranty</p>
              <p>{date(row.warrantyUntil as number)}</p>
            </div>
            <div>
              <p className="label-eyebrow text-muted-foreground">Maintenance</p>
              <p>{(row.maintenanceSchedule as string) ?? "Not scheduled"}</p>
            </div>
            <div>
              <p className="label-eyebrow text-muted-foreground">Location</p>
              <p>{(row.location as string) ?? "—"}</p>
            </div>
            <div>
              <p className="label-eyebrow text-muted-foreground">Insurance</p>
              <p>{(row.insurance as string) ?? "—"}</p>
            </div>
          </div>
        )}
      />

      <SummaryStrip
        items={[
          {
            label: "Total asset value",
            value: KES(
              (assets ?? []).reduce(
                (s, a) => s + Number(a.purchaseCost ?? 0),
                0,
              ),
              true,
            ),
          },
          {
            label: "Cameras",
            value: num(
              (assets ?? []).filter((a) => a.category === "camera").length,
            ),
          },
          {
            label: "Audio & AV",
            value: num(
              (assets ?? []).filter((a) =>
                ["audio", "av"].includes(String(a.category)),
              ).length,
            ),
          },
          {
            label: "Needs repair",
            value: num(
              (assets ?? []).filter((a) =>
                ["needs_repair", "needs repair"].includes(String(a.condition)),
              ).length,
            ),
            tone: "warning",
          },
          {
            label: "Retired",
            value: num(
              (assets ?? []).filter((a) => a.availability === "retired").length,
            ),
          },
        ]}
      />
    </div>
  );
}
