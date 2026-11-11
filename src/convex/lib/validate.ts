import type { GenericValidator } from "convex/values";

// The schema runs with schemaValidation off, so the generic record mutations
// are the only place a badly typed value can be stopped. This checks a write
// against the table's own validator before it reaches the database.

type Shape = GenericValidator & {
  kind: string;
  isOptional: "optional" | "required";
  fields?: Record<string, Shape>;
  element?: Shape;
  members?: Shape[];
  value?: unknown;
  tableName?: string;
};

export type IdCheck = (table: string, value: string) => boolean;

function describe(shape: Shape): string {
  switch (shape.kind) {
    case "float64":
    case "int64":
      return "a number";
    case "string":
      return "text";
    case "boolean":
      return "yes or no";
    case "array":
      return "a list";
    case "object":
    case "record":
      return "a structured value";
    case "id":
      return `a ${shape.tableName ?? "record"} reference`;
    case "literal":
      return `"${String(shape.value)}"`;
    case "union":
      return (shape.members ?? []).map(describe).join(" or ");
    default:
      return shape.kind;
  }
}

function matches(shape: Shape, value: unknown, isId: IdCheck): boolean {
  switch (shape.kind) {
    case "any":
      return true;
    case "null":
      return value === null;
    case "string":
      return typeof value === "string";
    case "boolean":
      return typeof value === "boolean";
    case "float64":
      return typeof value === "number" && Number.isFinite(value);
    case "int64":
      return typeof value === "bigint";
    case "bytes":
      return value instanceof ArrayBuffer;
    case "literal":
      return value === shape.value;
    case "id":
      return typeof value === "string" && isId(shape.tableName ?? "", value);
    case "array":
      return (
        Array.isArray(value) &&
        value.every((item) => matches(shape.element as Shape, item, isId))
      );
    case "object": {
      if (typeof value !== "object" || value === null || Array.isArray(value))
        return false;
      const row = value as Record<string, unknown>;
      for (const [key, field] of Object.entries(shape.fields ?? {})) {
        const item = row[key];
        if (item === undefined) {
          if (field.isOptional !== "optional") return false;
          continue;
        }
        if (!matches(field, item, isId)) return false;
      }
      return true;
    }
    case "record":
      return (
        typeof value === "object" && value !== null && !Array.isArray(value)
      );
    case "union":
      return (shape.members ?? []).some((member) =>
        matches(member, value, isId),
      );
    default:
      return true;
  }
}

function wantsNumber(shape: Shape): boolean {
  if (shape.kind === "float64") return true;
  return shape.kind === "union" && (shape.members ?? []).some(wantsNumber);
}

function acceptsString(shape: Shape): boolean {
  if (shape.kind === "string" || shape.kind === "any") return true;
  return shape.kind === "union" && (shape.members ?? []).some(acceptsString);
}

/**
 * Returns a cleaned copy of `values` and the list of fields that do not fit
 * the table. Blank optional fields are dropped (create) or unset (update), and
 * numeric text is read as a number where the column is numeric, which is how
 * CSV imports arrive. Fields the table does not declare are left alone.
 */
export function checkAgainstTable(
  table: GenericValidator,
  values: Record<string, unknown>,
  isId: IdCheck,
  mode: "create" | "update" = "create",
) {
  const fields = (table as Shape).fields ?? {};
  const cleaned: Record<string, unknown> = {};
  const problems: string[] = [];
  for (const [key, raw] of Object.entries(values)) {
    const shape = fields[key];
    if (!shape) {
      cleaned[key] = raw;
      continue;
    }
    let value = raw;
    const blank = value === null || (value === "" && !acceptsString(shape));
    if (blank && !matches(shape, value, isId)) {
      if (shape.isOptional !== "optional") {
        problems.push(`${key} is required`);
      } else if (mode === "update") {
        cleaned[key] = undefined;
      }
      continue;
    }
    if (
      typeof value === "string" &&
      wantsNumber(shape) &&
      !acceptsString(shape)
    ) {
      const parsed = Number(value.replace(/,/g, "").trim());
      if (value.trim() !== "" && Number.isFinite(parsed)) value = parsed;
    }
    if (value === undefined) {
      if (mode === "update" && shape.isOptional === "optional")
        cleaned[key] = undefined;
      continue;
    }
    if (!matches(shape, value, isId)) {
      problems.push(`${key} must be ${describe(shape)}`);
      continue;
    }
    cleaned[key] = value;
  }
  return { values: cleaned, problems };
}
