import {
  ActivityFeed,
  DataTable,
  DetailSheet,
  EntityManager,
  FormDialog,
  MetricTile,
  PageHeader,
  Panel,
  StatusPill,
  SummaryStrip,
  type Column,
  type FormField,
} from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import { date, downloadCsv, KES, num, titleCase } from "@/lib/format";
import {
  BUDGET_CATEGORIES,
  EXPENSE_CATEGORIES,
  EXPENSE_STATUS,
  PAYMENT_METHODS,
  opt,
} from "@/lib/options";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  CircleDollarSign,
  Download,
  FilePlus2,
  Landmark,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";

type LineItem = { description: string; quantity: number; unitPrice: number };

export default function Finance() {
  const invoices = useQuery(api.records.list, { entity: "invoices" });
  const expenses = useQuery(api.records.list, { entity: "expenses" });
  const payments = useQuery(api.records.list, { entity: "payments" });
  const budgets = useQuery(api.records.list, { entity: "budgets" });
  const budgetLines = useQuery(api.records.list, { entity: "budgetLines" });
  const accounts = useQuery(api.records.list, { entity: "accounts" });
  const rates = useQuery(api.records.list, { entity: "exchangeRates" });
  const projects = useQuery(api.records.list, { entity: "projects" });
  const events = useQuery(api.records.list, { entity: "events" });
  const suppliers = useQuery(api.records.list, { entity: "suppliers" });
  const lookups = useQuery(api.overview.lookups);
  const settings = useQuery(api.admin.settings);
  const access = useQuery(api.admin.myAccess);
  const canWrite = Boolean(access?.modules.finance.write);
  const invoiceThreshold = Number(
    (
      settings?.find((row) => row.key === "approval_thresholds")?.value as
        | Record<string, number>
        | undefined
    )?.invoice ?? 0,
  );
  const update = useMutation(api.records.update);
  const create = useMutation(api.records.create);
  const issueInvoice = useMutation(api.workflows.issueInvoice);
  const recordPayment = useMutation(api.workflows.recordPayment);
  const requestApproval = useMutation(api.workflows.requestApproval);

  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetLineOpen, setBudgetLineOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Record<
    string,
    any
  > | null>(null);
  const [selectedBudget, setSelectedBudget] = useState<Record<
    string,
    any
  > | null>(null);
  const [paymentFor, setPaymentFor] = useState<Record<string, any> | null>(
    null,
  );
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab") ?? "overview";
  const activeTab = [
    "overview",
    "invoices",
    "expenses",
    "budgets",
    "receivables",
    "ledger",
  ].includes(requestedTab)
    ? requestedTab
    : "overview";
  const changeTab = (value: string) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set("tab", value);
        next.delete("new");
        return next;
      },
      { replace: true },
    );
  };

  useEffect(() => {
    if (searchParams.get("new") === "expense") setExpenseOpen(true);
  }, [searchParams]);

  const [invoiceLines, setInvoiceLines] = useState<LineItem[]>([
    { description: "", quantity: 1, unitPrice: 0 },
  ]);
  const [invoiceForm, setInvoiceForm] = useState({
    organisationId: "",
    projectId: "",
    eventId: "",
    issueDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10),
    taxRate: "",
    paymentTerms: "50% on signing, balance on completion",
    issueType: "client",
    notes: "",
  });

  useEffect(() => {
    const configured = settings?.find((row) => row.key === "company")?.value as
      | { defaultTaxRate?: number }
      | undefined;
    if (configured?.defaultTaxRate !== undefined) {
      setInvoiceForm((current) =>
        current.taxRate === ""
          ? { ...current, taxRate: String(configured.defaultTaxRate) }
          : current,
      );
    }
  }, [settings]);

  const orgOptions = (lookups?.organisations ?? []).map((o) => ({
    value: o._id,
    label: o.name,
  }));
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
  const orgName = (id: unknown) =>
    orgOptions.find((o) => o.value === String(id ?? ""))?.label ?? "—";
  const projectName = (id: unknown) =>
    projectOptions.find((p) => p.value === String(id ?? ""))?.label ??
    "Unassigned";

  const now = Date.now();
  const activeInvoices = (invoices ?? []).filter(
    (i) => !["draft", "cancelled", "credited"].includes(String(i.status)),
  );
  const receivables = (invoices ?? []).filter((i) =>
    ["issued", "partially_paid", "overdue"].includes(String(i.status)),
  );
  const outstanding = (invoice: Record<string, any>) =>
    Math.max(Number(invoice.total ?? 0) - Number(invoice.amountPaid ?? 0), 0);
  const totalInvoiced = activeInvoices.reduce(
    (s, i) => s + Number(i.subtotal ?? 0),
    0,
  );
  const totalCollected = activeInvoices.reduce(
    (s, i) => s + Number(i.amountPaid ?? 0),
    0,
  );
  const outstandingTotal = receivables.reduce((s, i) => s + outstanding(i), 0);
  const overdueTotal = receivables
    .filter((i) => Number(i.dueDate) < now)
    .reduce((s, i) => s + outstanding(i), 0);
  const approvedExpenses = (expenses ?? []).filter(
    (e) => e.status === "approved",
  );
  const pendingExpenses = (expenses ?? []).filter((e) =>
    ["submitted", "pending_approval"].includes(String(e.status)),
  );
  const netMovement =
    (payments ?? [])
      .filter((p) => p.status === "confirmed" && p.direction === "in")
      .reduce((s, p) => s + Number(p.amount), 0) -
    approvedExpenses.reduce((s, e) => s + Number(e.amount), 0);
  const ageing = useMemo(() => {
    const buckets = [
      { label: "Current", min: -99999, max: 0, total: 0 },
      { label: "1–30 days", min: 1, max: 30, total: 0 },
      { label: "31–60 days", min: 31, max: 60, total: 0 },
      { label: "60+ days", min: 61, max: 999999, total: 0 },
    ];
    for (const invoice of receivables) {
      const days = Math.floor((now - Number(invoice.dueDate)) / 86_400_000);
      const bucket = buckets.find((b) => days >= b.min && days <= b.max);
      if (bucket) bucket.total += outstanding(invoice);
    }
    return buckets;
  }, [receivables, now]);

  const invoiceTotal = invoiceLines.reduce(
    (s, line) => s + Number(line.quantity || 0) * Number(line.unitPrice || 0),
    0,
  );
  const invoiceTax =
    Math.round(invoiceTotal * (Number(invoiceForm.taxRate) / 100) * 100) / 100;

  const expenseFields: FormField[] = [
    {
      key: "ref",
      label: "Expense reference",
      required: true,
      defaultValue: `EXP-${String((expenses?.length ?? 0) + 1).padStart(3, "0")}`,
    },
    { key: "date", label: "Expense date", type: "date", required: true },
    {
      key: "supplierId",
      label: "Supplier",
      type: "select",
      options: supplierOptions,
    },
    {
      key: "category",
      label: "Budget category",
      type: "select",
      required: true,
      options: EXPENSE_CATEGORIES,
    },
    {
      key: "projectId",
      label: "Project",
      type: "select",
      options: projectOptions,
    },
    { key: "eventId", label: "Event", type: "select", options: eventOptions },
    { key: "description", label: "Description", required: true, full: true },
    { key: "amount", label: "Amount (KES)", type: "number", required: true },
    { key: "currency", label: "Currency", defaultValue: "KES" },
    { key: "taxAmount", label: "Tax amount", type: "number" },
    {
      key: "paymentMethod",
      label: "Payment method",
      type: "select",
      options: PAYMENT_METHODS,
    },
    { key: "submittedBy", label: "Submitted by" },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: EXPENSE_STATUS,
      defaultValue: "submitted",
      help: "New expenses enter as draft or submitted. Approved and rejected statuses are set through the Approvals queue, never by editing the expense.",
    },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  const budgetFields: FormField[] = [
    { key: "name", label: "Budget name", required: true, full: true },
    {
      key: "projectId",
      label: "Project",
      type: "select",
      options: projectOptions,
    },
    { key: "eventId", label: "Event", type: "select", options: eventOptions },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt(["draft", "approved", "revised"]),
      defaultValue: "draft",
    },
    {
      key: "revision",
      label: "Revision",
      type: "number",
      required: true,
      defaultValue: 1,
    },
    { key: "total", label: "Total (KES)", type: "number", required: true },
    { key: "currency", label: "Currency", defaultValue: "KES" },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  const budgetLineFields: FormField[] = [
    {
      key: "category",
      label: "Category",
      type: "select",
      required: true,
      options: BUDGET_CATEGORIES,
    },
    {
      key: "planned",
      label: "Planned amount (KES)",
      type: "number",
      required: true,
    },
    { key: "committed", label: "Committed", type: "number", defaultValue: 0 },
    { key: "actual", label: "Actual", type: "number", defaultValue: 0 },
    { key: "description", label: "Description", full: true },
  ];

  const accountFields: FormField[] = [
    { key: "code", label: "Account code", required: true },
    { key: "name", label: "Account name", required: true },
    {
      key: "type",
      label: "Type",
      type: "select",
      required: true,
      options: opt([
        "Asset",
        "Liability",
        "Equity",
        "Revenue",
        "Direct cost",
        "Operating expense",
        "Tax",
        "Other income",
        "Other expense",
      ]),
    },
    { key: "category", label: "Category" },
    { key: "active", label: "Active", type: "checkbox", defaultValue: true },
  ];

  const rateFields: FormField[] = [
    {
      key: "currency",
      label: "Currency code",
      required: true,
      placeholder: "USD",
    },
    { key: "rate", label: "Rate to KES", type: "number", required: true },
    { key: "asOf", label: "Rate date", type: "date", required: true },
  ];

  const invoiceColumns: Column[] = [
    {
      key: "number",
      header: "Invoice",
      render: (row) => (
        <span className="font-mono text-[11px] font-medium">
          {row.number as string}
        </span>
      ),
    },
    {
      key: "organisationId",
      header: "Client",
      render: (row) => orgName(row.organisationId),
    },
    {
      key: "projectId",
      header: "Project",
      hideOnMobile: true,
      render: (row) => projectName(row.projectId),
    },
    {
      key: "issueDate",
      header: "Issued",
      hideOnMobile: true,
      render: (row) => date(row.issueDate as number),
    },
    {
      key: "dueDate",
      header: "Due",
      render: (row) => (
        <span
          className={cn(
            Number(row.dueDate) < now &&
              !["paid", "cancelled", "draft"].includes(String(row.status)) &&
              "font-medium text-red-600",
          )}
        >
          {date(row.dueDate as number)}
        </span>
      ),
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      render: (row) => KES(Number(row.total)),
    },
    {
      key: "balance",
      header: "Balance",
      align: "right",
      render: (row) => (
        <span
          className={
            outstanding(row) > 0 ? "font-medium" : "text-muted-foreground"
          }
        >
          {KES(outstanding(row))}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusPill value={row.status as string} />,
    },
  ];

  const submitInvoice = async () => {
    const validLines = invoiceLines.filter(
      (line) =>
        line.description.trim() &&
        Number(line.quantity) > 0 &&
        Number(line.unitPrice) >= 0,
    );
    if (!invoiceForm.organisationId) {
      toast.error("Select a client before creating the invoice.");
      return;
    }
    if (!validLines.length) {
      toast.error("Add at least one line item with a description.");
      return;
    }
    try {
      await create({
        entity: "invoices",
        values: {
          number: `INV-${new Date().getFullYear()}-${String((invoices?.length ?? 0) + 1).padStart(3, "0")}`,
          organisationId: invoiceForm.organisationId,
          projectId: invoiceForm.projectId || undefined,
          eventId: invoiceForm.eventId || undefined,
          issueDate: new Date(`${invoiceForm.issueDate}T12:00:00`).getTime(),
          dueDate: new Date(`${invoiceForm.dueDate}T12:00:00`).getTime(),
          currency: "KES",
          lineItems: validLines.map((line) => ({
            description: line.description,
            quantity: Number(line.quantity),
            unitPrice: Number(line.unitPrice),
          })),
          taxRate: Number(invoiceForm.taxRate),
          amountPaid: 0,
          status: "draft",
          paymentTerms: invoiceForm.paymentTerms,
          issueType: invoiceForm.issueType,
          notes: invoiceForm.notes,
        },
      });
      toast.success("Invoice created as draft");
      setInvoiceOpen(false);
      setInvoiceLines([{ description: "", quantity: 1, unitPrice: 0 }]);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not create invoice",
      );
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 07 · Finance & Accounting"
        title="Financial operations"
        description="Project budgets, invoices, payments, expenses and approvals. Use it for management reporting; statutory accounts remain in your accounting platform."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => downloadCsv("gatheros-invoices", invoices ?? [])}
            >
              <Download className="size-3.5" /> Export invoices
            </Button>
            {canWrite && (
              <Button
                size="sm"
                className="gap-1.5"
                onClick={() => setInvoiceOpen(true)}
              >
                <FilePlus2 className="size-3.5" /> New invoice
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Revenue invoiced"
          value={KES(totalInvoiced, true)}
          detail={`${activeInvoices.length} issued invoices`}
          icon={<TrendingUp className="size-4" />}
        />
        <MetricTile
          label="Cash collected"
          value={KES(totalCollected, true)}
          detail={`${KES(outstandingTotal, true)} still outstanding`}
          tone="positive"
          icon={<Wallet className="size-4" />}
        />
        <MetricTile
          label="Overdue receivables"
          value={KES(overdueTotal, true)}
          detail={`${receivables.filter((i) => Number(i.dueDate) < now).length} invoices past due`}
          tone={overdueTotal ? "danger" : "positive"}
          icon={<TrendingDown className="size-4" />}
        />
        <MetricTile
          label="Net recorded movement"
          value={KES(netMovement, true)}
          detail="Confirmed receipts less approved expenditure — not a bank balance"
          tone={netMovement < 0 ? "danger" : "positive"}
        />
      </div>

      <Tabs value={activeTab} onValueChange={changeTab}>
        <TabsList className="h-8 flex-wrap">
          <TabsTrigger value="overview" className="text-xs">
            Overview
          </TabsTrigger>
          <TabsTrigger value="invoices" className="text-xs">
            Invoices
          </TabsTrigger>
          <TabsTrigger value="expenses" className="text-xs">
            Expenses
          </TabsTrigger>
          <TabsTrigger value="budgets" className="text-xs">
            Budgets
          </TabsTrigger>
          <TabsTrigger value="receivables" className="text-xs">
            Receivables
          </TabsTrigger>
          <TabsTrigger value="ledger" className="text-xs">
            Chart of accounts
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-3 space-y-4">
          <div className="grid gap-4 lg:grid-cols-12">
            <Panel
              className="lg:col-span-7"
              title="Receivables ageing"
              description="Based on invoice due dates and confirmed payments."
            >
              <div className="space-y-3">
                {ageing.map((bucket) => {
                  const max = Math.max(...ageing.map((b) => b.total), 1);
                  return (
                    <div key={bucket.label}>
                      <div className="flex justify-between text-[11px]">
                        <span>{bucket.label}</span>
                        <span className="tabular-nums">
                          {KES(bucket.total, true)}
                        </span>
                      </div>
                      <div className="mt-1 h-2 bg-muted">
                        <div
                          className={cn(
                            "h-full",
                            bucket.label === "Current"
                              ? "bg-[#1F5F8B]"
                              : bucket.label === "60+ days"
                                ? "bg-red-600"
                                : "bg-[#2F7D5F]",
                          )}
                          style={{
                            width: `${Math.round((bucket.total / max) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Panel>
            <Panel className="lg:col-span-5" title="Expense position">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="label-eyebrow text-muted-foreground">
                    Approved
                  </p>
                  <p className="font-display text-xl font-semibold">
                    {KES(
                      approvedExpenses.reduce(
                        (s, e) => s + Number(e.amount),
                        0,
                      ),
                      true,
                    )}
                  </p>
                  <p className="text-[11.5px] text-muted-foreground">
                    {approvedExpenses.length} records
                  </p>
                </div>
                <div>
                  <p className="label-eyebrow text-muted-foreground">
                    Awaiting approval
                  </p>
                  <p className="font-display text-xl font-semibold text-amber-700 dark:text-amber-400">
                    {KES(
                      pendingExpenses.reduce((s, e) => s + Number(e.amount), 0),
                      true,
                    )}
                  </p>
                  <p className="text-[11.5px] text-muted-foreground">
                    {pendingExpenses.length} records
                  </p>
                </div>
              </div>
              <div className="mt-3 border-t border-border pt-3">
                <p className="label-eyebrow mb-1.5 text-muted-foreground">
                  Budget performance
                </p>
                {(budgets ?? []).slice(0, 4).map((budget) => {
                  const lines = (budgetLines ?? []).filter(
                    (line) => line.budgetId === budget._id,
                  );
                  const actual = lines.reduce(
                    (s, l) => s + Number(l.actual),
                    0,
                  );
                  const utilisation = Number(budget.total)
                    ? Math.round((actual / Number(budget.total)) * 100)
                    : 0;
                  return (
                    <div key={budget._id as string} className="mb-1.5">
                      <div className="flex justify-between text-[11.5px]">
                        <span className="truncate">
                          {budget.name as string}
                        </span>
                        <span
                          className={cn(
                            "tabular-nums",
                            utilisation > 100 && "font-semibold text-red-600",
                          )}
                        >
                          {utilisation}%
                        </span>
                      </div>
                      <div className="mt-0.5 h-1 bg-muted">
                        <div
                          className={cn(
                            "h-full",
                            utilisation > 100 ? "bg-red-600" : "bg-[#1F5F8B]",
                          )}
                          style={{ width: `${Math.min(utilisation, 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                {(budgets ?? []).length === 0 && (
                  <p className="text-[11.5px] text-muted-foreground">
                    No budgets recorded.
                  </p>
                )}
              </div>
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Recent payments" bodyClassName="p-0">
              {(payments ?? []).slice(0, 8).map((payment) => (
                <div
                  key={payment._id as string}
                  className="flex items-center gap-2 border-b border-border px-3 py-2 text-[11px] last:border-0"
                >
                  <CircleDollarSign className="size-3.5 text-emerald-600" />
                  <span className="font-mono text-[11.5px]">
                    {(payment.reference as string) ?? "—"}
                  </span>
                  <span className="ml-auto tabular-nums">
                    {KES(Number(payment.amount))}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {date(payment.date as number)}
                  </span>
                  <StatusPill value={payment.status as string} />
                </div>
              ))}
              {(payments ?? []).length === 0 && (
                <p className="px-3 py-6 text-center text-[11.5px] text-muted-foreground">
                  No payments recorded.
                </p>
              )}
            </Panel>
            <Panel
              title="Approvals & controls"
              description="Segregation of duties is enforced on the server."
            >
              <div className="space-y-2 text-[11px]">
                <div className="flex items-center justify-between border-b border-border pb-1.5">
                  <span>Pending approvals</span>
                  <Link
                    to="/admin?tab=approvals"
                    className="font-medium text-[#1F5F8B] hover:underline"
                  >
                    Open queue →
                  </Link>
                </div>
                <p className="text-[11.5px] leading-4 text-muted-foreground">
                  No user can approve a request they raised. Financial controls
                  apply to expenses, purchase orders, invoices and contracts
                  according to the configured approval thresholds.
                </p>
                <p className="text-[11.5px] leading-4 text-muted-foreground">
                  In-kind contributions are recorded separately and never
                  treated as cash receipts. Foreign currency records retain
                  their transaction currency; exchange rates are maintained in
                  the ledger tab.
                </p>
              </div>
            </Panel>
          </div>
        </TabsContent>

        <TabsContent value="invoices" className="mt-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Draft invoices can be edited; issuing makes the receivable live
              and records the action.
            </p>
            {canWrite && (
              <Button
                size="sm"
                className="gap-1.5"
                onClick={() => setInvoiceOpen(true)}
              >
                <Plus className="size-3.5" /> New invoice
              </Button>
            )}
          </div>
          <div className="border border-border bg-card">
            <DataTable
              rows={invoices ?? []}
              columns={invoiceColumns}
              savedViewKey="finance-invoices"
              csvName="gatheros-invoices"
              onRowClick={(row) => setSelectedInvoice(row)}
              emptyTitle="No invoices"
              emptyDescription="Create a draft invoice, add line items and issue it when ready."
            />
          </div>
        </TabsContent>

        <TabsContent value="expenses" className="mt-3">
          <EntityManager
            entity="expenses"
            singular="Expense"
            plural="Expenses"
            rows={expenses}
            fields={expenseFields}
            hideCreate={!canWrite}
            filters={[
              { field: "status", label: "Status", options: EXPENSE_STATUS },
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
                header: "Description",
                render: (row) => (
                  <span className="font-medium">
                    {row.description as string}
                  </span>
                ),
              },
              { key: "category", header: "Category", hideOnMobile: true },
              {
                key: "projectId",
                header: "Project",
                hideOnMobile: true,
                render: (row) => projectName(row.projectId),
              },
              {
                key: "amount",
                header: "Amount",
                align: "right",
                render: (row) => KES(row.amount as number),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
            ]}
            detailExtra={(row) => (
              <div className="flex flex-wrap gap-2">
                {["draft", "submitted"].includes(String(row.status)) &&
                  canWrite && (
                    <Button
                      size="sm"
                      onClick={async () => {
                        try {
                          await requestApproval({
                            recordType: "expenses",
                            recordId: row._id,
                            title: `${row.ref} — ${row.description}`,
                            amount: Number(row.amount),
                          });
                          toast.success("Expense sent for approval");
                        } catch (err) {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Could not submit for approval",
                          );
                        }
                      }}
                    >
                      Send for approval
                    </Button>
                  )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setExpenseOpen(true)}
                >
                  New expense
                </Button>
              </div>
            )}
          />
        </TabsContent>

        <TabsContent value="budgets" className="mt-3 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Budgets hold planned, committed and actual cost lines. Changes to
              financial records are audited.
            </p>
            <div className="flex gap-2">
              {canWrite && (
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setBudgetOpen(true)}
                >
                  <Plus className="size-3.5" /> Budget
                </Button>
              )}
            </div>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {(budgets ?? []).map((budget) => {
              const lines = (budgetLines ?? []).filter(
                (line) => line.budgetId === budget._id,
              );
              const planned = lines.reduce((s, l) => s + Number(l.planned), 0);
              const committed = lines.reduce(
                (s, l) => s + Number(l.committed),
                0,
              );
              const actual = lines.reduce((s, l) => s + Number(l.actual), 0);
              return (
                <button
                  key={budget._id as string}
                  type="button"
                  onClick={() => setSelectedBudget(budget)}
                  className="border border-border bg-card p-3 text-left hover:border-[#1F5F8B]/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold">
                        {budget.name as string}
                      </p>
                      <p className="text-[11.5px] text-muted-foreground">
                        {projectName(budget.projectId)} · rev{" "}
                        {budget.revision as number}
                      </p>
                    </div>
                    <StatusPill value={budget.status as string} />
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-[11.5px]">
                    <div>
                      <p className="text-muted-foreground">Planned</p>
                      <p className="font-medium tabular-nums">
                        {KES(planned || Number(budget.total), true)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Committed</p>
                      <p className="font-medium tabular-nums">
                        {KES(committed, true)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Actual</p>
                      <p
                        className={cn(
                          "font-medium tabular-nums",
                          actual > Number(budget.total) && "text-red-600",
                        )}
                      >
                        {KES(actual, true)}
                      </p>
                    </div>
                  </div>
                  <div className={cn("mt-2 h-1.5 bg-muted")}>
                    <div
                      className={cn(
                        "h-full",
                        actual > Number(budget.total)
                          ? "bg-red-600"
                          : "bg-[#1F5F8B]",
                      )}
                      style={{
                        width: `${Math.min(100, Math.round((actual / Math.max(Number(budget.total), 1)) * 100))}%`,
                      }}
                    />
                  </div>
                </button>
              );
            })}
            {(budgets ?? []).length === 0 && (
              <p className="border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                No budgets recorded.
              </p>
            )}
          </div>
        </TabsContent>

        <TabsContent value="receivables" className="mt-3 space-y-4">
          <Panel
            title="Accounts receivable"
            description="Outstanding balances with recorded payment history."
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {receivables.map((invoice) => {
                const invoicePayments = (payments ?? []).filter(
                  (p) => p.invoiceId === invoice._id,
                );
                return (
                  <div key={invoice._id as string} className="px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-mono text-[11.5px] font-medium">
                        {invoice.number as string}
                      </span>
                      <span>{orgName(invoice.organisationId)}</span>
                      <span className="ml-auto tabular-nums">
                        {KES(outstanding(invoice))}
                      </span>
                      <span
                        className={cn(
                          "text-[11.5px]",
                          Number(invoice.dueDate) < now && "text-red-600",
                        )}
                      >
                        due {date(invoice.dueDate as number)}
                      </span>
                      <StatusPill value={invoice.status as string} />
                      {canWrite && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 text-[11.5px]"
                          onClick={() => {
                            setPaymentFor(invoice);
                            setPaymentAmount(String(outstanding(invoice)));
                            setPaymentReference("");
                          }}
                        >
                          Record payment
                        </Button>
                      )}
                    </div>
                    {invoicePayments.length > 0 && (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {invoicePayments
                          .map(
                            (p) =>
                              `${KES(Number(p.amount))} on ${date(p.date as number)} (${p.status as string})`,
                          )
                          .join(" · ")}
                      </p>
                    )}
                  </div>
                );
              })}
              {receivables.length === 0 && (
                <p className="px-3 py-8 text-center text-xs text-muted-foreground">
                  No outstanding receivables.
                </p>
              )}
            </div>
          </Panel>
          <Panel
            title="Accounts payable"
            description="Approved and submitted expenses awaiting settlement."
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {(expenses ?? [])
                .filter((e) =>
                  ["submitted", "approved", "pending_approval"].includes(
                    String(e.status),
                  ),
                )
                .map((expense) => (
                  <div
                    key={expense._id as string}
                    className="flex items-center gap-2 px-3 py-2 text-[11px]"
                  >
                    <span className="font-mono text-[11.5px]">
                      {expense.ref as string}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {expense.description as string}
                    </span>
                    <span className="tabular-nums">
                      {KES(expense.amount as number)}
                    </span>
                    <StatusPill value={expense.status as string} />
                  </div>
                ))}
              {(expenses ?? []).filter((e) =>
                ["submitted", "approved", "pending_approval"].includes(
                  String(e.status),
                ),
              ).length === 0 && (
                <p className="px-3 py-6 text-center text-[11.5px] text-muted-foreground">
                  No payable exposure recorded.
                </p>
              )}
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="ledger" className="mt-3 space-y-4">
          <div className="flex flex-wrap justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Configurable chart of accounts and exchange rates. Tax rates are
              not hard-coded.
            </p>
            <div className="flex gap-2">
              {canWrite && (
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  onClick={() => setRateOpen(true)}
                >
                  <Plus className="size-3.5" /> Exchange rate
                </Button>
              )}
              {canWrite && (
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setAccountOpen(true)}
                >
                  <Plus className="size-3.5" /> Account
                </Button>
              )}
            </div>
          </div>
          <div className="border border-border bg-card">
            <DataTable
              rows={accounts ?? []}
              savedViewKey="chart-of-accounts"
              columns={[
                { key: "code", header: "Code", className: "w-20 font-mono" },
                { key: "name", header: "Account" },
                { key: "type", header: "Type" },
                { key: "category", header: "Category", hideOnMobile: true },
                {
                  key: "active",
                  header: "Active",
                  render: (row) =>
                    row.active ? (
                      <StatusPill value="active" />
                    ) : (
                      <StatusPill value="archived" />
                    ),
                },
              ]}
              emptyTitle="No chart of accounts"
              emptyDescription="Add the account structure used for management reporting and exports."
            />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel
              title="Exchange rates"
              description="Maintained rates for foreign currency transactions."
              bodyClassName="p-0"
            >
              {(rates ?? []).map((rate) => (
                <div
                  key={rate._id as string}
                  className="flex items-center gap-2 border-b border-border px-3 py-2 text-[11px] last:border-0"
                >
                  <Landmark className="size-3.5 text-muted-foreground" />
                  <span className="font-medium">{rate.currency as string}</span>
                  <span className="ml-auto tabular-nums">
                    {Number(rate.rate).toLocaleString("en-KE")} KES
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {date(rate.asOf as number)}
                  </span>
                </div>
              ))}
              {(rates ?? []).length === 0 && (
                <p className="px-3 py-6 text-center text-[11.5px] text-muted-foreground">
                  No exchange rates recorded.
                </p>
              )}
            </Panel>
            <Panel title="Tax & statutory config">
              <div className="space-y-2 text-[11px]">
                <div className="flex justify-between border-b border-border pb-1.5">
                  <span>Default transaction currency</span>
                  <span className="font-medium">KES</span>
                </div>
                <div className="flex justify-between border-b border-border pb-1.5">
                  <span>Default VAT rate</span>
                  <span className="font-medium">Configured per invoice</span>
                </div>
                <div className="flex justify-between border-b border-border pb-1.5">
                  <span>eTIMS integration</span>
                  <StatusPill value="not_required" label="Not connected" />
                </div>
                <p className="text-[11.5px] leading-4 text-muted-foreground">
                  Tax rates and thresholds remain configurable and must be
                  maintained against current Kenyan requirements. Withholding
                  tax and VAT treatment can be recorded per transaction;
                  statutory filing remains in the accounting system.
                </p>
              </div>
            </Panel>
          </div>
        </TabsContent>
      </Tabs>

      <SummaryStrip
        items={[
          {
            label: "Draft invoices",
            value: num(
              (invoices ?? []).filter((i) => i.status === "draft").length,
            ),
          },
          {
            label: "Pending expenses",
            value: num(pendingExpenses.length),
            tone: "warning",
          },
          {
            label: "Approved budgets",
            value: num(
              (budgets ?? []).filter((b) => b.status === "approved").length,
            ),
          },
          { label: "Payments recorded", value: num(payments?.length) },
          {
            label: "Payable exposure",
            value: KES(
              (expenses ?? [])
                .filter((e) =>
                  ["submitted", "approved", "pending_approval"].includes(
                    String(e.status),
                  ),
                )
                .reduce((s, e) => s + Number(e.amount), 0),
              true,
            ),
          },
        ]}
      />

      <Dialog open={invoiceOpen} onOpenChange={setInvoiceOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="font-display">New invoice</DialogTitle>
            <DialogDescription>
              Line items, tax and totals are calculated on the server. The
              invoice begins as a draft.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Client *</Label>
              <select
                value={invoiceForm.organisationId}
                onChange={(e) =>
                  setInvoiceForm({
                    ...invoiceForm,
                    organisationId: e.target.value,
                  })
                }
                className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
              >
                <option value="">Select client…</option>
                {orgOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Project</Label>
              <select
                value={invoiceForm.projectId}
                onChange={(e) =>
                  setInvoiceForm({ ...invoiceForm, projectId: e.target.value })
                }
                className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
              >
                <option value="">Not linked</option>
                {projectOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Issue date</Label>
              <Input
                type="date"
                value={invoiceForm.issueDate}
                onChange={(e) =>
                  setInvoiceForm({ ...invoiceForm, issueDate: e.target.value })
                }
                className="h-9"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Due date</Label>
              <Input
                type="date"
                value={invoiceForm.dueDate}
                onChange={(e) =>
                  setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })
                }
                className="h-9"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Invoice type</Label>
              <select
                value={invoiceForm.issueType}
                onChange={(e) =>
                  setInvoiceForm({ ...invoiceForm, issueType: e.target.value })
                }
                className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
              >
                {["client", "sponsor", "ticket", "partnership", "other"].map(
                  (type) => (
                    <option key={type} value={type}>
                      {titleCase(type)}
                    </option>
                  ),
                )}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Tax rate (%)</Label>
              <Input
                type="number"
                value={invoiceForm.taxRate}
                onChange={(e) =>
                  setInvoiceForm({ ...invoiceForm, taxRate: e.target.value })
                }
                className="h-9"
              />
            </div>
          </div>
          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between">
              <Label className="text-xs">Line items *</Label>
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1 text-[11px]"
                onClick={() =>
                  setInvoiceLines([
                    ...invoiceLines,
                    { description: "", quantity: 1, unitPrice: 0 },
                  ])
                }
              >
                <Plus className="size-3" /> Add line
              </Button>
            </div>
            <div className="space-y-1.5">
              {invoiceLines.map((line, index) => (
                <div key={index} className="grid grid-cols-12 gap-1.5">
                  <Input
                    className="col-span-6 h-8 text-xs"
                    placeholder="Description"
                    value={line.description}
                    onChange={(e) =>
                      setInvoiceLines(
                        invoiceLines.map((l, i) =>
                          i === index
                            ? { ...l, description: e.target.value }
                            : l,
                        ),
                      )
                    }
                  />
                  <Input
                    className="col-span-2 h-8 text-xs"
                    type="number"
                    placeholder="Qty"
                    value={line.quantity}
                    onChange={(e) =>
                      setInvoiceLines(
                        invoiceLines.map((l, i) =>
                          i === index
                            ? { ...l, quantity: Number(e.target.value) }
                            : l,
                        ),
                      )
                    }
                  />
                  <Input
                    className="col-span-3 h-8 text-xs"
                    type="number"
                    placeholder="Unit price"
                    value={line.unitPrice}
                    onChange={(e) =>
                      setInvoiceLines(
                        invoiceLines.map((l, i) =>
                          i === index
                            ? { ...l, unitPrice: Number(e.target.value) }
                            : l,
                        ),
                      )
                    }
                  />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="col-span-1 h-8"
                    onClick={() =>
                      setInvoiceLines(
                        invoiceLines.length > 1
                          ? invoiceLines.filter((_, i) => i !== index)
                          : invoiceLines,
                      )
                    }
                    aria-label="Remove line"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ))}
            </div>
            <div className="mt-3 flex justify-end">
              <div className="w-56 space-y-1 border-t border-border pt-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="tabular-nums">{KES(invoiceTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax</span>
                  <span className="tabular-nums">{KES(invoiceTax)}</span>
                </div>
                <div className="flex justify-between border-t border-border pt-1 font-semibold">
                  <span>Total</span>
                  <span className="tabular-nums">
                    {KES(invoiceTotal + invoiceTax)}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setInvoiceOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitInvoice}>Create draft invoice</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <FormDialog
        open={expenseOpen}
        onOpenChange={setExpenseOpen}
        title="Record expense"
        fields={expenseFields}
        wide
        submitLabel="Record expense"
        onSubmit={async (values) => {
          await create({
            entity: "expenses",
            values: { ...values, date: values.date ?? Date.now() },
          });
          toast.success("Expense recorded");
        }}
      />

      <FormDialog
        open={budgetOpen}
        onOpenChange={setBudgetOpen}
        title="Create budget"
        fields={budgetFields}
        onSubmit={async (values) => {
          await create({ entity: "budgets", values });
          toast.success("Budget created");
        }}
      />
      <FormDialog
        open={budgetLineOpen}
        onOpenChange={setBudgetLineOpen}
        title={`Add budget line${selectedBudget ? ` · ${selectedBudget.name}` : ""}`}
        fields={budgetLineFields}
        onSubmit={async (values) => {
          await create({
            entity: "budgetLines",
            values: { ...values, budgetId: selectedBudget?._id },
          });
          toast.success("Budget line added");
        }}
      />
      <FormDialog
        open={accountOpen}
        onOpenChange={setAccountOpen}
        title="Add account"
        fields={accountFields}
        onSubmit={async (values) => {
          await create({ entity: "accounts", values });
          toast.success("Account added");
        }}
      />
      <FormDialog
        open={rateOpen}
        onOpenChange={setRateOpen}
        title="Add exchange rate"
        fields={rateFields}
        onSubmit={async (values) => {
          await create({
            entity: "exchangeRates",
            values: { ...values, asOf: values.asOf ?? Date.now() },
          });
          toast.success("Exchange rate recorded");
        }}
      />

      <DetailSheet
        open={Boolean(selectedInvoice)}
        onOpenChange={(open) => !open && setSelectedInvoice(null)}
        title={String(selectedInvoice?.number ?? "Invoice")}
        subtitle={
          selectedInvoice
            ? `${orgName(selectedInvoice.organisationId)} · ${titleCase(String(selectedInvoice.status))}`
            : ""
        }
        entity="invoices"
        record={selectedInvoice}
        fields={[
          {
            key: "organisationId",
            label: "Client",
            type: "select",
            options: orgOptions,
          },
          {
            key: "projectId",
            label: "Project",
            type: "select",
            options: projectOptions,
          },
          { key: "issueDate", label: "Issue date", type: "date" },
          { key: "dueDate", label: "Due date", type: "date" },
          { key: "paymentTerms", label: "Payment terms" },
          { key: "issueType", label: "Invoice type" },
          { key: "notes", label: "Notes", type: "textarea", full: true },
        ]}
        actions={
          selectedInvoice && canWrite ? (
            <>
              {selectedInvoice.status === "draft" &&
                invoiceThreshold > 0 &&
                Number(selectedInvoice.total) >= invoiceThreshold && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await requestApproval({
                          recordType: "invoices",
                          recordId: selectedInvoice._id,
                          title: `${selectedInvoice.number} — ${orgName(selectedInvoice.organisationId)}`,
                          amount: Number(selectedInvoice.total),
                        });
                        setSelectedInvoice({
                          ...selectedInvoice,
                          status: "pending_approval",
                        });
                        toast.success("Invoice sent for approval");
                      } catch (err) {
                        toast.error(
                          err instanceof Error
                            ? err.message
                            : "Could not submit invoice for approval",
                        );
                      }
                    }}
                  >
                    Request approval
                  </Button>
                )}
              {selectedInvoice.status === "draft" &&
                !(
                  invoiceThreshold > 0 &&
                  Number(selectedInvoice.total) >= invoiceThreshold
                ) && (
                  <Button
                    size="sm"
                    onClick={async () => {
                      try {
                        await issueInvoice({ invoiceId: selectedInvoice._id });
                        setSelectedInvoice({
                          ...selectedInvoice,
                          status: "issued",
                        });
                        toast.success("Invoice issued");
                      } catch (err) {
                        toast.error(
                          err instanceof Error
                            ? err.message
                            : "Could not issue invoice",
                        );
                      }
                    }}
                  >
                    Issue invoice
                  </Button>
                )}
              {["issued", "partially_paid", "overdue"].includes(
                String(selectedInvoice.status),
              ) &&
                outstanding(selectedInvoice) > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setPaymentFor(selectedInvoice);
                      setPaymentAmount(String(outstanding(selectedInvoice)));
                      setPaymentReference("");
                    }}
                  >
                    Record payment
                  </Button>
                )}
            </>
          ) : null
        }
      >
        <div>
          <div className="mb-3 grid grid-cols-3 gap-2 rounded border border-border bg-muted/30 p-2 text-[11px]">
            <span>
              Total
              <strong className="mt-0.5 block tabular-nums">
                {KES(selectedInvoice?.total ?? 0)}
              </strong>
            </span>
            <span>
              Paid
              <strong className="mt-0.5 block tabular-nums">
                {KES(selectedInvoice?.amountPaid ?? 0)}
              </strong>
            </span>
            <span>
              Balance
              <strong className="mt-0.5 block tabular-nums">
                {KES(selectedInvoice ? outstanding(selectedInvoice) : 0)}
              </strong>
            </span>
          </div>
          <p className="label-eyebrow mb-1 text-muted-foreground">Line items</p>
          <table className="w-full text-[11px]">
            <tbody>
              {(selectedInvoice?.lineItems ?? []).map(
                (line: LineItem, index: number) => (
                  <tr key={index} className="border-b border-border">
                    <td className="py-1.5">{line.description}</td>
                    <td className="py-1.5 text-right tabular-nums">
                      {line.quantity} × {KES(line.unitPrice)}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">
                      {KES(line.quantity * line.unitPrice)}
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
          <p className="mt-2 text-[11.5px] text-muted-foreground">
            Amounts are recalculated from line items. Payments are recorded
            through “Record payment” so every receipt has a payment record.
            eTIMS transmission is not connected; statutory invoicing remains
            with the accounting platform.
          </p>
        </div>
      </DetailSheet>

      <Dialog
        open={Boolean(selectedBudget)}
        onOpenChange={(open) => !open && setSelectedBudget(null)}
      >
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display">
              {selectedBudget?.name as string}
            </DialogTitle>
            <DialogDescription>
              Budget lines and cost performance.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-2">
            {canWrite && (
              <Button
                size="sm"
                className="gap-1.5"
                onClick={() => setBudgetLineOpen(true)}
              >
                <Plus className="size-3.5" /> Add line
              </Button>
            )}
            {selectedBudget?.status !== "approved" && canWrite && (
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  try {
                    await update({
                      entity: "budgets",
                      id: selectedBudget?._id,
                      values: { status: "approved", approvedAt: Date.now() },
                    });
                    setSelectedBudget({
                      ...selectedBudget,
                      status: "approved",
                    });
                    toast.success("Budget marked approved");
                  } catch (err) {
                    toast.error(
                      err instanceof Error
                        ? err.message
                        : "Could not approve budget",
                    );
                  }
                }}
              >
                Mark approved
              </Button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead className="border-b border-border text-left text-[11px] uppercase text-muted-foreground">
                <tr>
                  <th className="py-1.5">Category</th>
                  <th className="py-1.5 text-right">Planned</th>
                  <th className="py-1.5 text-right">Committed</th>
                  <th className="py-1.5 text-right">Actual</th>
                  <th className="py-1.5 text-right">Variance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(budgetLines ?? [])
                  .filter((line) => line.budgetId === selectedBudget?._id)
                  .map((line) => (
                    <tr key={line._id as string}>
                      <td className="py-1.5">{line.category as string}</td>
                      <td className="py-1.5 text-right tabular-nums">
                        {KES(Number(line.planned))}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">
                        {KES(Number(line.committed))}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">
                        {KES(Number(line.actual))}
                      </td>
                      <td
                        className={cn(
                          "py-1.5 text-right tabular-nums",
                          Number(line.planned) - Number(line.actual) < 0 &&
                            "text-red-600",
                        )}
                      >
                        {KES(Number(line.planned) - Number(line.actual))}
                      </td>
                    </tr>
                  ))}
                {(budgetLines ?? []).filter(
                  (line) => line.budgetId === selectedBudget?._id,
                ).length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-4 text-center text-muted-foreground"
                    >
                      No budget lines recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {selectedBudget && (
            <ActivityFeed recordType="budgets" recordId={selectedBudget._id} />
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(paymentFor)}
        onOpenChange={(open) => !open && setPaymentFor(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record confirmed payment</DialogTitle>
            <DialogDescription>
              Only record a payment once it has been verified. This creates a
              confirmed payment record and updates the receivable.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="rounded border border-border bg-muted/30 px-3 py-2 text-xs">
              <p className="font-medium">
                {paymentFor?.number as string} ·{" "}
                {orgName(paymentFor?.organisationId)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Outstanding {paymentFor ? KES(outstanding(paymentFor)) : "—"}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Amount (KES)</Label>
              <Input
                type="number"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Method</Label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method.value} value={method.value}>
                    {method.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Bank / payment reference</Label>
              <Input
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="Transaction reference"
              />
            </div>
            <p className="text-[11.5px] leading-4 text-muted-foreground">
              A confirmed payment is not a bank reconciliation. Reconcile
              against the bank statement in the accounting platform.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentFor(null)}>
              Cancel
            </Button>
            <Button
              disabled={paymentBusy || !paymentAmount}
              onClick={async () => {
                if (!paymentFor) return;
                setPaymentBusy(true);
                try {
                  await recordPayment({
                    invoiceId: paymentFor._id,
                    amount: Number(paymentAmount),
                    method: paymentMethod,
                    reference: paymentReference || undefined,
                  });
                  toast.success("Payment recorded");
                  setPaymentFor(null);
                  setSelectedInvoice(null);
                } catch (err) {
                  toast.error(
                    err instanceof Error
                      ? err.message
                      : "Could not record payment",
                  );
                } finally {
                  setPaymentBusy(false);
                }
              }}
            >
              {paymentBusy ? "Recording…" : "Confirm payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
