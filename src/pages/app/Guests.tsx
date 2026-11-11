import {
  DataTable,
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
import { dateTime, KES, num, titleCase } from "@/lib/format";
import { PAYMENT_STATUS, REGISTRATION_STATUS, opt } from "@/lib/options";
import { useMutation, useQuery } from "convex/react";
import { CheckCircle2, Plus, ScanLine, Ticket, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";

export default function Guests() {
  const [searchParams] = useSearchParams();
  const events = useQuery(api.records.list, { entity: "events" });
  const tiers = useQuery(api.records.list, { entity: "ticketTiers" });
  const registrations = useQuery(api.records.list, { entity: "registrations" });
  const access = useQuery(api.admin.myAccess);
  const canWrite = Boolean(access?.modules.guests.write);
  const create = useMutation(api.records.create);
  const checkIn = useMutation(api.workflows.checkIn);
  const [eventId, setEventId] = useState(searchParams.get("event") ?? "");
  const [createOpen, setCreateOpen] = useState(false);
  const [tierOpen, setTierOpen] = useState(false);

  useEffect(() => {
    const param = searchParams.get("event");
    if (param) setEventId(param);
  }, [searchParams]);

  const eventOptions = (events ?? []).map((e) => ({
    value: e._id as string,
    label: e.title as string,
  }));
  const eventName = (id: unknown) =>
    eventOptions.find((e) => e.value === String(id ?? ""))?.label ?? "Event";
  const tierOptions = (tiers ?? [])
    .filter((tier) => !eventId || tier.eventId === eventId)
    .map((tier) => ({
      value: tier._id as string,
      label: `${tier.name} · ${KES(tier.price as number)}`,
    }));
  const visible = (registrations ?? []).filter(
    (r) => !eventId || r.eventId === eventId,
  );
  const checkedIn = visible.filter((r) => r.checkInAt);

  const fields: FormField[] = [
    {
      key: "eventId",
      label: "Event",
      type: "select",
      required: true,
      options: eventOptions,
    },
    { key: "guestName", label: "Guest name", required: true },
    { key: "email", label: "Email", type: "email" },
    { key: "phone", label: "Phone" },
    { key: "organisation", label: "Organisation" },
    {
      key: "ticketTierId",
      label: "Ticket tier",
      type: "select",
      options: tierOptions,
    },
    {
      key: "ticketCategory",
      label: "Ticket category",
      type: "select",
      options: opt(["free", "paid", "vip", "comp"]),
      defaultValue: "paid",
    },
    {
      key: "status",
      label: "Registration status",
      type: "select",
      required: true,
      options: REGISTRATION_STATUS,
      defaultValue: "registered",
    },
    {
      key: "paymentStatus",
      label: "Payment status",
      type: "select",
      required: true,
      options: PAYMENT_STATUS,
      defaultValue: "pending",
      help: "Only mark paid when verified against a payment record.",
    },
    { key: "dietary", label: "Dietary requirements" },
    { key: "accessibility", label: "Accessibility requirements" },
    {
      key: "customAnswers",
      label: "Custom registration answers",
      type: "textarea",
    },
  ];

  const tierFields: FormField[] = [
    {
      key: "eventId",
      label: "Event",
      type: "select",
      required: true,
      options: eventOptions,
    },
    { key: "name", label: "Tier name", required: true },
    {
      key: "category",
      label: "Category",
      type: "select",
      required: true,
      options: opt(["free", "paid", "vip", "comp"]),
      defaultValue: "paid",
    },
    {
      key: "price",
      label: "Price (KES)",
      type: "number",
      required: true,
      defaultValue: 0,
    },
    { key: "quota", label: "Quota", type: "number", required: true },
    {
      key: "sold",
      label: "Sold",
      type: "number",
      required: true,
      defaultValue: 0,
    },
    { key: "earlyBirdPrice", label: "Early bird price", type: "number" },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 12 · Guests, Registration & Ticketing"
        title="Guest operations"
        description="Registration, tickets, approvals and check-in on one record. Payment status changes only when someone records the payment."
        actions={
          canWrite ? (
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-3.5" /> Register guest
            </Button>
          ) : (
            <StatusPill value="restricted" label="Read-only access" />
          )
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] text-muted-foreground">Event filter</span>
        <select
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
          className="h-8 min-w-[240px] rounded-md border border-input bg-transparent px-2 text-xs"
        >
          <option value="">All events</option>
          {eventOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {eventId && (
          <span className="text-[11.5px] text-muted-foreground">
            Showing registration for {eventName(eventId)}
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Registered"
          value={num(visible.length)}
          detail={`${num(visible.filter((r) => r.status === "waitlisted").length)} waitlisted`}
          icon={<Users className="size-4" />}
        />
        <MetricTile
          label="Checked in"
          value={num(checkedIn.length)}
          detail={`${visible.length ? Math.round((checkedIn.length / visible.length) * 100) : 0}% of registrations`}
          tone="positive"
          icon={<ScanLine className="size-4" />}
        />
        <MetricTile
          label="Payment pending"
          value={num(
            visible.filter((r) => r.paymentStatus === "pending").length,
          )}
          detail="Must be verified before check-in"
          tone={
            visible.some((r) => r.paymentStatus === "pending")
              ? "warning"
              : "positive"
          }
          icon={<Ticket className="size-4" />}
        />
        <MetricTile
          label="Ticket inventory"
          value={num(
            (tiers ?? []).reduce((s, t) => s + Number(t.quota ?? 0), 0),
          )}
          detail={`${num((tiers ?? []).reduce((s, t) => s + Number(t.sold ?? 0), 0))} sold across configured tiers`}
        />
      </div>

      <Tabs defaultValue="register">
        <TabsList className="h-8">
          <TabsTrigger value="register" className="text-xs">
            Guest register
          </TabsTrigger>
          <TabsTrigger value="tickets" className="text-xs">
            Ticket tiers
          </TabsTrigger>
        </TabsList>

        <TabsContent value="register" className="mt-3">
          <div className="border border-border bg-card">
            <DataTable
              rows={visible}
              savedViewKey="guest-register"
              csvName="gatheros-registrations"
              emptyTitle="No registrations"
              emptyDescription="Register a guest manually, or connect a public registration form that writes to this register."
              toolbar={
                <span className="text-[11.5px] text-muted-foreground">
                  QR generation: each registration reference can be encoded by
                  the check-in client.
                </span>
              }
              columns={[
                {
                  key: "guestName",
                  header: "Guest",
                  render: (row) => (
                    <div>
                      <p className="font-medium">{row.guestName as string}</p>
                      <p className="text-[11.5px] text-muted-foreground">
                        {(row.organisation as string) ?? "—"}
                      </p>
                    </div>
                  ),
                },
                {
                  key: "eventId",
                  header: "Event",
                  hideOnMobile: true,
                  render: (row) => eventName(row.eventId),
                },
                {
                  key: "ticketCategory",
                  header: "Ticket",
                  render: (row) => titleCase(row.ticketCategory as string),
                },
                {
                  key: "paymentStatus",
                  header: "Payment",
                  render: (row) => (
                    <StatusPill value={row.paymentStatus as string} />
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (row) => <StatusPill value={row.status as string} />,
                },
                {
                  key: "checkInAt",
                  header: "Check-in",
                  render: (row) =>
                    row.checkInAt ? (
                      <span className="flex items-center gap-1 text-[11.5px] text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="size-3" />{" "}
                        {dateTime(row.checkInAt as number)}
                      </span>
                    ) : canWrite &&
                      ["registered", "approved"].includes(
                        String(row.status),
                      ) ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-6 text-[11.5px]"
                        onClick={async (event) => {
                          event.stopPropagation();
                          try {
                            await checkIn({ registrationId: row._id });
                            toast.success(`${row.guestName} checked in`);
                          } catch (err) {
                            toast.error(
                              err instanceof Error
                                ? err.message
                                : "Check-in failed",
                            );
                          }
                        }}
                      >
                        Check in
                      </Button>
                    ) : (
                      <span className="text-[11.5px] text-muted-foreground">
                        Not checked in
                      </span>
                    ),
                },
              ]}
            />
          </div>
          <Panel className="mt-3" title="Check-in controls">
            <div className="grid gap-2 text-[11.5px] leading-4 text-muted-foreground sm:grid-cols-2">
              <p>
                Duplicate check-ins are blocked on the server using the recorded
                check-in timestamp.
              </p>
              <p>
                Guests with pending payment cannot be checked in until a
                confirmed payment is recorded.
              </p>
              <p>
                Manual check-in remains available if QR scanning is unavailable
                at the venue.
              </p>
              <p>
                Check-in events are written to the guest record and the audit
                log with the operator's identity.
              </p>
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="tickets" className="mt-3 space-y-3">
          <div className="flex justify-between">
            <p className="text-xs text-muted-foreground">
              Ticket inventory and pricing. Paid sales require a verified
              payment record.
            </p>
            {canWrite && (
              <Button
                size="sm"
                className="gap-1.5"
                onClick={() => setTierOpen(true)}
              >
                <Plus className="size-3.5" /> Ticket tier
              </Button>
            )}
          </div>
          <div className="border border-border bg-card">
            <DataTable
              rows={tiers ?? []}
              savedViewKey="ticket-tiers"
              columns={[
                {
                  key: "name",
                  header: "Tier",
                  render: (row) => (
                    <span className="font-medium">{row.name as string}</span>
                  ),
                },
                {
                  key: "eventId",
                  header: "Event",
                  render: (row) => eventName(row.eventId),
                },
                { key: "category", header: "Category" },
                {
                  key: "price",
                  header: "Price",
                  align: "right",
                  render: (row) => KES(row.price as number),
                },
                { key: "quota", header: "Quota", align: "right" },
                { key: "sold", header: "Sold", align: "right" },
                {
                  key: "remaining",
                  header: "Remaining",
                  align: "right",
                  render: (row) =>
                    Math.max(Number(row.quota) - Number(row.sold), 0),
                },
              ]}
              emptyTitle="No ticket tiers"
              emptyDescription="Configure ticket categories and quotas before opening registration."
            />
          </div>
        </TabsContent>
      </Tabs>

      <SummaryStrip
        items={[
          {
            label: "VIP / complimentary",
            value: num(
              visible.filter((r) =>
                ["vip", "comp"].includes(String(r.ticketCategory)),
              ).length,
            ),
          },
          {
            label: "Dietary requests",
            value: num(visible.filter((r) => Boolean(r.dietary)).length),
          },
          {
            label: "Accessibility requests",
            value: num(visible.filter((r) => Boolean(r.accessibility)).length),
          },
          {
            label: "No-shows (closed events)",
            value: num(
              visible.filter((r) => !r.checkInAt && r.status !== "cancelled")
                .length,
            ),
          },
          {
            label: "Recorded ticket revenue",
            value: KES(
              (tiers ?? []).reduce(
                (s, t) => s + Number(t.price ?? 0) * Number(t.sold ?? 0),
                0,
              ),
              true,
            ),
          },
        ]}
      />

      {canWrite && (
        <FormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          title="Register guest"
          description="Registration does not mark a payment as received. Confirm payment separately before check-in."
          fields={fields}
          initialValues={{ eventId }}
          wide
          onSubmit={async (values) => {
            await create({
              entity: "registrations",
              values: {
                ...values,
                ref: `REG-${String((registrations?.length ?? 0) + 1).padStart(4, "0")}`,
              },
            });
            toast.success("Guest registered");
          }}
        />
      )}

      {canWrite && (
        <FormDialog
          open={tierOpen}
          onOpenChange={setTierOpen}
          title="Add ticket tier"
          fields={tierFields}
          initialValues={{ eventId }}
          onSubmit={async (values) => {
            await create({ entity: "ticketTiers", values });
            toast.success("Ticket tier added");
          }}
        />
      )}
    </div>
  );
}
