import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DataTable,
  MetricTile,
  Panel,
  StatusPill,
} from "@/components/app/primitives";
import { api } from "@/convex/_generated/api";
import { dateTime, downloadCsv, titleCase } from "@/lib/format";
import { useMutation, useQuery } from "convex/react";
import {
  AlertTriangle,
  Database,
  Download,
  FileUp,
  History,
  RotateCcw,
  ScanSearch,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

const ENTITY_OPTIONS = [
  "organisations",
  "contacts",
  "leads",
  "opportunities",
  "projects",
  "events",
  "suppliers",
  "venues",
  "contracts",
  "invoices",
  "expenses",
  "people",
  "assets",
  "documents",
];

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (quoted) {
      if (char === '"' && next === '"') {
        value += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        value += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(value.trim());
      value = "";
    } else if (char === "\n") {
      row.push(value.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      value = "";
    } else if (char !== "\r") {
      value += char;
    }
  }
  row.push(value.trim());
  if (row.some(Boolean)) rows.push(row);
  if (!rows.length) return [];
  const headers = rows[0].map((header) => header.replace(/^\uFEFF/, "").trim());
  return rows
    .slice(1)
    .map((values) =>
      Object.fromEntries(
        headers.map((header, index) => [header, values[index] ?? ""]),
      ),
    );
}

export function DataPanel({ canManage }: { canManage: boolean }) {
  const data = useQuery(api.controls.dataHealth);
  const scan = useMutation(api.controls.scanDuplicates);
  const resolveIssue = useMutation(api.controls.resolveIssue);
  const restore = useMutation(api.records.restore);
  const importRows = useMutation(api.records.importRows);
  const [entity, setEntity] = useState("organisations");
  const [exportEntity, setExportEntity] = useState("organisations");
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ row: number; message: string }[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const exportRows = useQuery(api.records.list, {
    entity: exportEntity,
    limit: 500,
  });

  if (!data)
    return (
      <p className="text-xs text-muted-foreground">Loading data controls…</p>
    );

  const openIssues = data.issues.filter((issue) => issue.status === "open");
  const activeTrash = data.trash.filter((entry) => !entry.restoredAt);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Duplicate groups"
          value={openIssues.length}
          detail="Open master-data issues"
          tone={openIssues.length ? "warning" : "positive"}
          icon={<AlertTriangle className="size-4" />}
        />
        <MetricTile
          label="Recycle bin"
          value={activeTrash.length}
          detail="Reversible records"
          tone={activeTrash.length ? "warning" : "positive"}
          icon={<RotateCcw className="size-4" />}
        />
        <MetricTile
          label="Versions captured"
          value={data.versions.length}
          detail="Most recent history entries"
          tone="accent"
          icon={<History className="size-4" />}
        />
        <MetricTile
          label="Import batch"
          value={rows.length}
          detail={fileName || "No file selected"}
          icon={<FileUp className="size-4" />}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Duplicate master data"
          description="Normalised names are compared across the core directories. Review and archive the duplicate record from its module."
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-[11.5px] text-muted-foreground">
              {openIssues.length} open groups
            </p>
            <Button
              size="sm"
              className="gap-1.5"
              disabled={!canManage || busy !== null}
              onClick={async () => {
                setBusy("scan");
                try {
                  const count = await scan();
                  toast.success(
                    `Scan complete · ${count} duplicate group${count === 1 ? "" : "s"} found`,
                  );
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : "Could not scan master data",
                  );
                } finally {
                  setBusy(null);
                }
              }}
            >
              <ScanSearch className="size-3.5" />{" "}
              {busy === "scan" ? "Scanning…" : "Scan now"}
            </Button>
          </div>
          <div className="max-h-[360px] divide-y divide-border overflow-y-auto border border-border">
            {openIssues.map((issue) => (
              <div key={issue._id} className="px-3 py-3">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold">{issue.label}</p>
                    <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                      {titleCase(issue.entity)} · {issue.recordIds.length}{" "}
                      records
                    </p>
                    <p className="mt-1 text-[10.5px] leading-4 text-muted-foreground">
                      {issue.detail}
                    </p>
                  </div>
                  <StatusPill value={issue.issueType} label="Duplicate" />
                </div>
                <div className="mt-2 flex gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-6 text-[10.5px]"
                    disabled={!canManage}
                    onClick={async () => {
                      try {
                        await resolveIssue({
                          id: issue._id,
                          status: "ignored",
                        });
                        toast.success("Issue ignored");
                      } catch (error) {
                        toast.error(
                          error instanceof Error
                            ? error.message
                            : "Could not update issue",
                        );
                      }
                    }}
                  >
                    Ignore
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 text-[10.5px]"
                    disabled={!canManage}
                    onClick={async () => {
                      try {
                        await resolveIssue({
                          id: issue._id,
                          status: "resolved",
                        });
                        toast.success("Issue resolved");
                      } catch (error) {
                        toast.error(
                          error instanceof Error
                            ? error.message
                            : "Could not update issue",
                        );
                      }
                    }}
                  >
                    Mark resolved
                  </Button>
                </div>
              </div>
            ))}
            {openIssues.length === 0 && (
              <p className="px-3 py-8 text-center text-xs text-muted-foreground">
                No open duplicates. Run a scan after importing data.
              </p>
            )}
          </div>
        </Panel>

        <Panel
          title="Import master data"
          description="Upload a CSV with a header row. Required fields are validated server-side and every row is versioned."
        >
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Record type</Label>
                <select
                  value={entity}
                  onChange={(event) => setEntity(event.target.value)}
                  className="h-9 w-full rounded-lg border border-input bg-card px-2 text-xs"
                >
                  {ENTITY_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {titleCase(option)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">CSV file</Label>
                <Input
                  ref={fileInput}
                  type="file"
                  accept=".csv,text/csv"
                  className="h-9 text-xs"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    if (file.size > 2 * 1024 * 1024) {
                      toast.error("CSV files must be 2 MB or smaller");
                      return;
                    }
                    const text = await file.text();
                    try {
                      const parsed = parseCsv(text);
                      setRows(parsed);
                      setFileName(file.name);
                      setErrors([]);
                      toast.success(`${parsed.length} rows ready to import`);
                    } catch {
                      toast.error("Could not parse this CSV");
                    }
                  }}
                />
              </div>
            </div>
            {rows.length > 0 && (
              <div className="rounded-lg border border-border bg-secondary/20 p-3">
                <p className="text-[11.5px] font-medium">{fileName}</p>
                <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                  {rows.length} rows · columns:{" "}
                  {Object.keys(rows[0] ?? {}).join(", ")}
                </p>
              </div>
            )}
            {errors.length > 0 && (
              <div className="max-h-32 overflow-y-auto rounded-lg border border-red-500/20 bg-red-500/5 p-2 text-[10.5px] text-red-800 dark:text-red-300">
                {errors.map((error) => (
                  <p key={`${error.row}-${error.message}`}>
                    Row {error.row}: {error.message}
                  </p>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                className="gap-1.5"
                disabled={!canManage || !rows.length || busy !== null}
                onClick={async () => {
                  setBusy("import");
                  setErrors([]);
                  try {
                    const result = await importRows({ entity, rows });
                    setErrors(result.errors);
                    toast.success(
                      `${result.created} imported${result.skipped ? ` · ${result.skipped} skipped` : ""}`,
                    );
                    if (result.created) {
                      setRows([]);
                      setFileName("");
                      if (fileInput.current) fileInput.current.value = "";
                    }
                  } catch (error) {
                    toast.error(
                      error instanceof Error
                        ? error.message
                        : "Could not import rows",
                    );
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                <FileUp className="size-3.5" />{" "}
                {busy === "import" ? "Importing…" : "Import rows"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                disabled={!exportRows?.length}
                onClick={() => {
                  downloadCsv(`gatheros-${exportEntity}`, exportRows ?? []);
                  toast.success("CSV exported");
                }}
              >
                <Download className="size-3.5" /> Export{" "}
                {titleCase(exportEntity)}
              </Button>
              <select
                value={exportEntity}
                onChange={(event) => setExportEntity(event.target.value)}
                className="h-8 rounded-lg border border-input bg-card px-2 text-xs"
              >
                {ENTITY_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {titleCase(option)}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-[10.5px] leading-4 text-muted-foreground">
              Tip: export an existing record type first to get a correctly
              shaped CSV template.
            </p>
          </div>
        </Panel>
      </div>

      <Panel
        title="Recycle bin"
        description="Deleted records retain their full snapshot and can be restored by an administrator."
        bodyClassName="p-0"
      >
        <div className="divide-y divide-border">
          {activeTrash.map((entry) => (
            <div
              key={entry._id}
              className="flex flex-wrap items-center gap-2 px-4 py-3 text-xs"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">{entry.label}</p>
                <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                  {titleCase(entry.entity)} · deleted{" "}
                  {dateTime(entry.deletedAt)} by{" "}
                  {entry.deletedByName ?? "system"}{" "}
                  {entry.reason ? `· ${entry.reason}` : ""}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="h-6 text-[10.5px]"
                disabled={!canManage}
                onClick={async () => {
                  try {
                    await restore({ trashId: entry._id });
                    toast.success("Record restored");
                  } catch (error) {
                    toast.error(
                      error instanceof Error
                        ? error.message
                        : "Could not restore record",
                    );
                  }
                }}
              >
                Restore
              </Button>
            </div>
          ))}
          {activeTrash.length === 0 && (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
              Recycle bin is empty.
            </p>
          )}
        </div>
      </Panel>

      <Panel
        title="Recent record history"
        description="Every create, update, archive and restore writes a version snapshot."
        bodyClassName="p-0"
      >
        <DataTable
          rows={data.versions.map((version) => ({ ...version }))}
          searchKeys={["entity", "recordId", "changeType", "changedByName"]}
          pageSize={8}
          emptyTitle="No versions captured"
          emptyDescription="Version history appears as records are created and changed."
          columns={[
            {
              key: "entity",
              header: "Entity",
              render: (row) => titleCase(row.entity as string),
            },
            {
              key: "recordId",
              header: "Record",
              hideOnMobile: true,
              render: (row) => (
                <span className="font-mono text-[10px]">
                  {String(row.recordId).slice(-8)}
                </span>
              ),
            },
            { key: "version", header: "Version", align: "right" },
            {
              key: "changeType",
              header: "Change",
              render: (row) => <StatusPill value={row.changeType as string} />,
            },
            { key: "changedByName", header: "Actor", hideOnMobile: true },
            {
              key: "createdAt",
              header: "When",
              hideOnMobile: true,
              render: (row) => dateTime(row.createdAt as number),
            },
          ]}
        />
      </Panel>

      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Database className="size-3" /> Imports validate required fields, coerce
        common numeric and date fields, and record a version for every row.
        Duplicate scanning is advisory; no records are merged automatically.
      </p>
    </div>
  );
}
