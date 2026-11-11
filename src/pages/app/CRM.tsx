import {
  EntityManager,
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
import { opt } from "@/lib/options";
import { useQuery } from "convex/react";
import { Building2, Contact, Download, UserRound } from "lucide-react";
import { useState } from "react";
import { downloadCsv } from "@/lib/format";
import { Link, useSearchParams } from "react-router";

export default function CRM() {
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState("organisations");
  const createOrganisation = searchParams.get("new") === "1";
  const orgs = useQuery(api.records.list, { entity: "organisations" });
  const contacts = useQuery(api.records.list, { entity: "contacts" });
  const directory = useQuery(api.admin.directory);
  const access = useQuery(api.admin.myAccess);
  const financeAllowed = Boolean(access?.modules.finance.read);

  const orgOptions = (orgs ?? []).map((o) => ({
    value: o._id as string,
    label: o.name as string,
  }));
  const ownerOptions = (directory ?? []).map((u) => ({
    value: u._id as string,
    label: u.name,
  }));

  const orgFields: FormField[] = [
    {
      key: "name",
      label: "Legal name",
      required: true,
      placeholder: "e.g. Safaricom PLC",
    },
    { key: "tradingName", label: "Trading name" },
    {
      key: "type",
      label: "Organisation type",
      type: "select",
      required: true,
      options: opt([
        "client",
        "prospect",
        "institution",
        "partner",
        "supplier",
        "sponsor",
      ]),
    },
    { key: "industry", label: "Industry" },
    {
      key: "accountStatus",
      label: "Account status",
      type: "select",
      required: true,
      options: opt(["active", "prospect", "dormant", "archived"]),
      defaultValue: "prospect",
    },
    {
      key: "classification",
      label: "Classification",
      type: "select",
      options: opt(["strategic", "key", "standard"]),
      defaultValue: "standard",
    },
    { key: "country", label: "Country", defaultValue: "Kenya" },
    { key: "county", label: "County / region" },
    { key: "website", label: "Website" },
    { key: "email", label: "General email", type: "email" },
    { key: "phone", label: "Telephone" },
    { key: "address", label: "Address", full: true },
    {
      key: "ownerId",
      label: "Relationship owner",
      type: "select",
      options: ownerOptions,
    },
    { key: "primaryContactName", label: "Primary contact (name)" },
    { key: "notes", label: "Relationship notes", type: "textarea" },
  ];

  const contactFields: FormField[] = [
    { key: "name", label: "Full name", required: true },
    {
      key: "organisationId",
      label: "Organisation",
      type: "select",
      options: orgOptions,
      required: true,
    },
    { key: "jobTitle", label: "Job title" },
    { key: "email", label: "Email", type: "email" },
    { key: "phone", label: "Phone" },
    {
      key: "preferredChannel",
      label: "Preferred channel",
      type: "select",
      options: opt(["email", "phone", "whatsapp", "in_person"]),
    },
    { key: "category", label: "Relationship category" },
    {
      key: "ownerId",
      label: "Contact owner",
      type: "select",
      options: ownerOptions,
    },
    {
      key: "consentStatus",
      label: "Consent / lawful basis",
      full: true,
      placeholder: "Record the lawful basis or consent status for this contact",
    },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  const activeClients = (orgs ?? []).filter(
    (o) => o.type === "client" && o.accountStatus === "active",
  ).length;
  const prospects = (orgs ?? []).filter(
    (o) => o.accountStatus === "prospect",
  ).length;
  const strategic = (orgs ?? []).filter(
    (o) => o.classification === "strategic",
  ).length;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 03 · Clients & CRM"
        title="Client relationships"
        description="One record for every client and contact, with projects, proposals, invoices and activity attached to it."
        actions={
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => downloadCsv("gatheros-organisations", orgs ?? [])}
          >
            <Download className="size-3.5" /> Export directory
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Active clients"
          value={num(activeClients)}
          detail={`${orgs?.length ?? 0} organisations on record`}
          icon={<Building2 className="size-4" />}
        />
        <MetricTile
          label="Prospects"
          value={num(prospects)}
          detail="Awaiting qualification or first engagement"
          icon={<UserRound className="size-4" />}
        />
        <MetricTile
          label="Strategic accounts"
          value={num(strategic)}
          detail="Accounts with strategic classification"
        />
        <MetricTile
          label="Contacts"
          value={num(contacts?.length)}
          detail="Named relationships with recorded owners"
          icon={<Contact className="size-4" />}
        />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-8">
          <TabsTrigger value="organisations" className="text-xs">
            Organisations
          </TabsTrigger>
          <TabsTrigger value="contacts" className="text-xs">
            Contacts
          </TabsTrigger>
        </TabsList>

        <TabsContent value="organisations" className="mt-3">
          <EntityManager
            entity="organisations"
            singular="Organisation"
            plural="Organisations"
            rows={orgs}
            fields={orgFields}
            initialCreateOpen={createOrganisation}
            filters={[
              {
                field: "accountStatus",
                label: "Status",
                options: opt(["active", "prospect", "dormant", "archived"]),
              },
              {
                field: "classification",
                label: "Class",
                options: opt(["strategic", "key", "standard"]),
              },
            ]}
            columns={[
              {
                key: "name",
                header: "Organisation",
                render: (row) => (
                  <span className="font-medium">{row.name}</span>
                ),
              },
              {
                key: "type",
                header: "Type",
                render: (row) => <StatusPill value={row.type} />,
              },
              { key: "industry", header: "Industry", hideOnMobile: true },
              {
                key: "primaryContactName",
                header: "Primary contact",
                hideOnMobile: true,
              },
              {
                key: "classification",
                header: "Class",
                hideOnMobile: true,
                render: (row) =>
                  row.classification ? titleCase(row.classification) : "—",
              },
              {
                key: "accountStatus",
                header: "Status",
                render: (row) => <StatusPill value={row.accountStatus} />,
              },
            ]}
            detailExtra={(row) => (
              <OrgRelationship
                orgId={row._id}
                financeAllowed={financeAllowed}
              />
            )}
            emptyTitle="No client organisations yet"
            emptyDescription="Create an organisation, then add contacts, projects and financial records against the same record."
          />
        </TabsContent>

        <TabsContent value="contacts" className="mt-3">
          <EntityManager
            entity="contacts"
            singular="Contact"
            plural="Contacts"
            rows={contacts}
            fields={contactFields}
            columns={[
              {
                key: "name",
                header: "Name",
                render: (row) => (
                  <span className="font-medium">{row.name}</span>
                ),
              },
              { key: "jobTitle", header: "Job title" },
              {
                key: "organisationId",
                header: "Organisation",
                render: (row) =>
                  orgOptions.find((o) => o.value === row.organisationId)
                    ?.label ?? "—",
              },
              { key: "email", header: "Email", hideOnMobile: true },
              { key: "category", header: "Category", hideOnMobile: true },
              {
                key: "consentStatus",
                header: "Consent basis",
                hideOnMobile: true,
              },
            ]}
            emptyTitle="No contacts yet"
            emptyDescription="Add a named contact and link them to an organisation. Record the lawful basis for holding their information."
          />
        </TabsContent>
      </Tabs>

      <SummaryStrip
        items={[
          { label: "Organisations", value: num(orgs?.length) },
          { label: "Contacts", value: num(contacts?.length) },
          {
            label: "Dormant accounts",
            value: num(
              (orgs ?? []).filter((o) => o.accountStatus === "dormant").length,
            ),
          },
          {
            label: "Missing primary contact",
            value: num(
              (orgs ?? []).filter((o) => !o.primaryContactName).length,
            ),
            tone: "warning",
          },
          {
            label: "Archived",
            value: num(
              (orgs ?? []).filter((o) => o.accountStatus === "archived").length,
            ),
          },
        ]}
      />
    </div>
  );
}

function OrgRelationship({
  orgId,
  financeAllowed,
}: {
  orgId: string;
  financeAllowed: boolean;
}) {
  const projects = useQuery(api.records.list, { entity: "projects" });
  const invoices = useQuery(
    api.records.list,
    financeAllowed ? { entity: "invoices" } : "skip",
  );
  const proposals = useQuery(api.records.list, { entity: "proposals" });
  const linkedProjects = (projects ?? []).filter(
    (p) => p.organisationId === orgId,
  );
  const linkedInvoices = (invoices ?? []).filter(
    (i) => i.organisationId === orgId,
  );
  const linkedProposals = (proposals ?? []).filter(
    (p) => p.organisationId === orgId,
  );
  const outstanding = linkedInvoices
    .filter((i) =>
      ["issued", "partially_paid", "overdue"].includes(String(i.status)),
    )
    .reduce(
      (s, i) => s + Math.max(Number(i.total) - Number(i.amountPaid), 0),
      0,
    );

  return (
    <div className="space-y-4">
      <div>
        <h3 className="label-eyebrow mb-2 text-muted-foreground">
          Relationship history
        </h3>
        <div className="grid grid-cols-3 divide-x divide-border border border-border bg-muted/20">
          <div className="p-2.5">
            <p className="text-[11.5px] text-muted-foreground">Projects</p>
            <p className="font-display text-base font-semibold">
              {linkedProjects.length}
            </p>
          </div>
          <div className="p-2.5">
            <p className="text-[11.5px] text-muted-foreground">Proposals</p>
            <p className="font-display text-base font-semibold">
              {linkedProposals.length}
            </p>
          </div>
          <div className="p-2.5">
            <p className="text-[11.5px] text-muted-foreground">Outstanding</p>
            <p className="font-display text-base font-semibold">
              {financeAllowed ? KES(outstanding, true) : "—"}
            </p>
          </div>
        </div>
      </div>
      <div className="space-y-1.5">
        {linkedProjects.slice(0, 6).map((project) => (
          <Link
            key={project._id as string}
            to={`/projects/${project._id}`}
            className="flex items-center justify-between gap-2 border border-border px-2.5 py-2 text-xs hover:bg-muted/60"
          >
            <span className="truncate font-medium">
              {project.name as string}
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <span className="text-[11.5px] text-muted-foreground">
                {date(project.endDate as number)}
              </span>
              <StatusPill value={project.status as string} />
            </span>
          </Link>
        ))}
        {linkedProjects.length === 0 && (
          <p className="text-xs text-muted-foreground">No linked projects.</p>
        )}
      </div>
      <div>
        <h3 className="label-eyebrow mb-2 text-muted-foreground">Proposals</h3>
        {linkedProposals.slice(0, 4).map((proposal) => (
          <div
            key={proposal._id as string}
            className="flex items-center justify-between border-b border-border py-1.5 text-xs"
          >
            <span className="truncate">{proposal.title as string}</span>
            <StatusPill value={proposal.status as string} />
          </div>
        ))}
        {linkedProposals.length === 0 && (
          <p className="text-xs text-muted-foreground">
            No proposals recorded.
          </p>
        )}
      </div>
      {financeAllowed && linkedInvoices.length > 0 && (
        <div>
          <h3 className="label-eyebrow mb-2 text-muted-foreground">Invoices</h3>
          {linkedInvoices.slice(0, 5).map((invoice) => (
            <div
              key={invoice._id as string}
              className="flex items-center justify-between border-b border-border py-1.5 text-xs"
            >
              <span>{invoice.number as string}</span>
              <span className="flex items-center gap-2">
                <span className="tabular-nums">
                  {KES(
                    Number(invoice.total) - Number(invoice.amountPaid),
                    true,
                  )}{" "}
                  due
                </span>
                <StatusPill value={invoice.status as string} />
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
