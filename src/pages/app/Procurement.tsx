import {
  EntityManager,
  FormDialog,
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
import { BUDGET_CATEGORIES, opt } from "@/lib/options";
import { useMutation, useQuery } from "convex/react";
import {
  CheckCircle2,
  ClipboardList,
  Plus,
  ShoppingCart,
  Truck,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export default function Procurement() {
  const requests = useQuery(api.records.list, {
    entity: "procurementRequests",
  });
  const orders = useQuery(api.records.list, { entity: "purchaseOrders" });
  const suppliers = useQuery(api.records.list, { entity: "suppliers" });
  const projects = useQuery(api.records.list, { entity: "projects" });
  const events = useQuery(api.records.list, { entity: "events" });
  const access = useQuery(api.admin.myAccess);
  const canWrite = Boolean(access?.modules.procurement.write);
  const create = useMutation(api.records.create);
  const update = useMutation(api.records.update);
  const createPO = useMutation(api.workflows.createPOFromRequest);

  const [poRequest, setPoRequest] = useState<{
    _id: string;
    ref?: string;
    estimatedCost?: number;
  } | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const projectOptions = (projects ?? []).map((p) => ({
    value: p._id as string,
    label: `${p.code} · ${p.name}`,
  }));
  const eventOptions = (events ?? []).map((e) => ({
    value: e._id as string,
    label: e.title as string,
  }));
  const supplierOptions = (suppliers ?? []).map((s) => ({
    value: s._id as string,
    label: s.name as string,
  }));
  const supplierName = (id: unknown) =>
    supplierOptions.find((s) => s.value === String(id ?? ""))?.label ?? "—";

  const requestFields: FormField[] = [
    {
      key: "ref",
      label: "Request number",
      required: true,
      defaultValue: `PR-${String((requests?.length ?? 0) + 1).padStart(3, "0")}`,
    },
    {
      key: "department",
      label: "Requesting department",
      defaultValue: "Production",
    },
    { key: "description", label: "Requirement", required: true, full: true },
    { key: "quantity", label: "Quantity", type: "number", defaultValue: 1 },
    {
      key: "estimatedCost",
      label: "Estimated cost (KES)",
      type: "number",
      required: true,
    },
    {
      key: "budgetCategory",
      label: "Budget category",
      type: "select",
      options: BUDGET_CATEGORIES,
    },
    {
      key: "projectId",
      label: "Project",
      type: "select",
      options: projectOptions,
    },
    { key: "eventId", label: "Event", type: "select", options: eventOptions },
    { key: "requiredDate", label: "Required by", type: "date" },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt([
        "requested",
        "budget_check",
        "approved",
        "quotes",
        "quoted",
        "selected",
        "rejected",
      ]),
      defaultValue: "requested",
    },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  const poFields: FormField[] = [
    {
      key: "ref",
      label: "PO reference",
      required: true,
      defaultValue: `PO-${String((orders?.length ?? 0) + 1).padStart(4, "0")}`,
    },
    {
      key: "supplierId",
      label: "Supplier",
      type: "select",
      required: true,
      options: supplierOptions,
    },
    {
      key: "projectId",
      label: "Project",
      type: "select",
      options: projectOptions,
    },
    { key: "eventId", label: "Event", type: "select", options: eventOptions },
    { key: "issueDate", label: "Issue date", type: "date", required: true },
    { key: "total", label: "Total (KES)", type: "number", required: true },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt([
        "draft",
        "issued",
        "partially_delivered",
        "delivered",
        "cancelled",
      ]),
      defaultValue: "draft",
    },
    { key: "deliveryDate", label: "Promised delivery", type: "date" },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 08 · Procurement"
        title="Procurement & purchasing"
        description="Purchase requests from budget check through quotation, approval, purchase order and delivery. Orders above the set threshold enter the approval queue."
        actions={
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => setRequestOpen(true)}
          >
            <Plus className="size-3.5" /> New purchase request
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Open requests"
          value={num(
            (requests ?? []).filter(
              (r) =>
                !["ordered", "delivered", "paid", "rejected"].includes(
                  String(r.status),
                ),
            ).length,
          )}
          detail={`${requests?.length ?? 0} requests on record`}
          icon={<ClipboardList className="size-4" />}
        />
        <MetricTile
          label="Awaiting quotations"
          value={num(
            (requests ?? []).filter((r) =>
              ["requested", "approved", "quotes"].includes(String(r.status)),
            ).length,
          )}
          detail="Require supplier comparison"
          icon={<ShoppingCart className="size-4" />}
        />
        <MetricTile
          label="Purchase orders"
          value={num(orders?.length)}
          detail={`${num((orders ?? []).filter((o) => o.status === "delivered").length)} delivered`}
          icon={<Truck className="size-4" />}
        />
        <MetricTile
          label="Committed value"
          value={KES(
            (orders ?? [])
              .filter((o) => !["cancelled"].includes(String(o.status)))
              .reduce((s, o) => s + Number(o.total ?? 0), 0),
            true,
          )}
          detail="Value of active and delivered purchase orders"
        />
      </div>

      <Tabs defaultValue="requests">
        <TabsList className="h-8">
          <TabsTrigger value="requests" className="text-xs">
            Requests
          </TabsTrigger>
          <TabsTrigger value="orders" className="text-xs">
            Purchase orders
          </TabsTrigger>
          <TabsTrigger value="process" className="text-xs">
            Process & controls
          </TabsTrigger>
        </TabsList>

        <TabsContent value="requests" className="mt-3">
          <EntityManager
            entity="procurementRequests"
            singular="Purchase request"
            plural="Purchase requests"
            rows={requests}
            fields={requestFields}
            hideCreate={!canWrite}
            filters={[
              {
                field: "status",
                label: "Status",
                options: opt([
                  "requested",
                  "budget_check",
                  "approved",
                  "quotes",
                  "quoted",
                  "selected",
                  "rejected",
                ]),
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
                key: "description",
                header: "Requirement",
                render: (row) => (
                  <span className="font-medium">
                    {row.description as string}
                  </span>
                ),
              },
              {
                key: "estimatedCost",
                header: "Estimate",
                align: "right",
                render: (row) => KES(row.estimatedCost as number),
              },
              { key: "budgetCategory", header: "Category", hideOnMobile: true },
              {
                key: "requiredDate",
                header: "Required",
                hideOnMobile: true,
                render: (row) => date(row.requiredDate as number),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
            ]}
            detailExtra={(row) => (
              <div className="space-y-2">
                <p className="text-[11px] text-muted-foreground">
                  Raise a purchase order from the selected supplier quotation.
                  Approval is requested automatically.
                </p>
                <div className="flex flex-wrap gap-2">
                  {canWrite &&
                    !["ordered", "delivered", "paid"].includes(
                      String(row.status),
                    ) && (
                      <Button
                        size="sm"
                        className="gap-1.5"
                        onClick={() => setPoRequest(row as never)}
                      >
                        <ShoppingCart className="size-3.5" /> Create purchase
                        order
                      </Button>
                    )}
                  {["requested", "quotes"].includes(String(row.status)) && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        try {
                          await update({
                            entity: "procurementRequests",
                            id: row._id,
                            values: { status: "approved" },
                          });
                          toast.success("Marked budget-checked and approved");
                        } catch (err) {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Could not update request",
                          );
                        }
                      }}
                    >
                      Record budget approval
                    </Button>
                  )}
                </div>
              </div>
            )}
          />
        </TabsContent>

        <TabsContent value="orders" className="mt-3">
          <EntityManager
            entity="purchaseOrders"
            singular="Purchase order"
            plural="Purchase orders"
            rows={orders}
            fields={poFields}
            hideCreate={!canWrite}
            columns={[
              {
                key: "ref",
                header: "PO",
                className: "w-24",
                render: (row) => (
                  <span className="font-mono text-[11.5px]">
                    {row.ref as string}
                  </span>
                ),
              },
              {
                key: "supplierId",
                header: "Supplier",
                render: (row) => supplierName(row.supplierId),
              },
              {
                key: "total",
                header: "Value",
                align: "right",
                render: (row) => KES(row.total as number),
              },
              {
                key: "issueDate",
                header: "Issued",
                hideOnMobile: true,
                render: (row) => date(row.issueDate as number),
              },
              {
                key: "deliveryDate",
                header: "Delivery",
                hideOnMobile: true,
                render: (row) => date(row.deliveryDate as number),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
              {
                key: "supplierResponse",
                header: "Supplier",
                hideOnMobile: true,
                render: (row) =>
                  row.supplierResponse === "confirmed" ? (
                    <StatusPill value="confirmed" label="Confirmed" />
                  ) : row.supplierResponse === "issue" ? (
                    <StatusPill value="overdue" label="Issue flagged" />
                  ) : (
                    <span className="text-[11px] text-muted-foreground">
                      Awaiting
                    </span>
                  ),
              },
            ]}
          />
        </TabsContent>

        <TabsContent value="process" className="mt-3 space-y-4">
          <Panel title="Procurement lifecycle">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {[
                "Purchase request",
                "Budget availability check",
                "Approval",
                "Supplier quotation request",
                "Quotation comparison",
                "Supplier selection",
                "Purchase order",
                "Delivery confirmation",
                "Invoice receipt",
                "Payment approval",
                "Supplier evaluation",
              ].map((step, index) => (
                <div key={step} className="border border-border p-2">
                  <p className="text-[11px] text-muted-foreground">
                    Step {String(index + 1).padStart(2, "0")}
                  </p>
                  <p className="text-[11px] font-medium">{step}</p>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Controls">
            <div className="space-y-2 text-[11px]">
              {[
                "Purchase order approval is requested automatically and cannot be approved by the person who raised it.",
                "Budget category and project/event attribution are recorded on every request.",
                "Supplier selection, delivery and invoice status are tracked against the same purchase order.",
                "No payment is recorded until it is verified and confirmed in Finance.",
              ].map((item) => (
                <p key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                  {item}
                </p>
              ))}
            </div>
          </Panel>
        </TabsContent>
      </Tabs>

      <SummaryStrip
        items={[
          {
            label: "Requests approved",
            value: num(
              (requests ?? []).filter((r) =>
                ["approved", "quoted", "selected"].includes(String(r.status)),
              ).length,
            ),
          },
          {
            label: "POs awaiting delivery",
            value: num(
              (orders ?? []).filter((o) =>
                ["issued", "partially_delivered"].includes(String(o.status)),
              ).length,
            ),
            tone: "warning",
          },
          {
            label: "Delivered",
            value: num(
              (orders ?? []).filter((o) => o.status === "delivered").length,
            ),
            tone: "positive",
          },
          {
            label: "Rejected requests",
            value: num(
              (requests ?? []).filter((r) => r.status === "rejected").length,
            ),
          },
          { label: "Suppliers available", value: num(suppliers?.length) },
        ]}
      />

      <FormDialog
        open={requestOpen}
        onOpenChange={setRequestOpen}
        title="New purchase request"
        fields={requestFields}
        wide
        submitLabel="Create request"
        onSubmit={async (values) => {
          await create({ entity: "procurementRequests", values });
          toast.success("Purchase request created");
        }}
      />

      <FormDialog
        open={Boolean(poRequest)}
        onOpenChange={(open) => !open && setPoRequest(null)}
        title={`Raise purchase order${poRequest ? ` · ${poRequest.ref}` : ""}`}
        description="Select the supplier whose quotation was accepted. The purchase order enters approval before issue."
        fields={[
          {
            key: "supplierId",
            label: "Selected supplier",
            type: "select",
            required: true,
            options: supplierOptions,
          },
          {
            key: "amount",
            label: "Confirmed amount (KES)",
            type: "number",
            required: true,
            defaultValue: poRequest?.estimatedCost ?? 0,
          },
        ]}
        submitLabel="Create and request approval"
        onSubmit={async (values) => {
          if (!poRequest) return;
          try {
            await createPO({
              requestId: poRequest._id as never,
              supplierId: values.supplierId,
              amount: Number(values.amount),
            });
            toast.success("Purchase order created and sent for approval");
            setPoRequest(null);
          } catch (err) {
            toast.error(
              err instanceof Error
                ? err.message
                : "Could not create purchase order",
            );
          }
        }}
      />
    </div>
  );
}
