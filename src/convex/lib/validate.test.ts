import { describe, expect, test } from "bun:test";
import { v } from "convex/values";
import { checkAgainstTable } from "./validate";

const table = v.object({
  name: v.string(),
  budget: v.optional(v.number()),
  projectId: v.optional(v.id("projects")),
  status: v.union(v.literal("draft"), v.literal("issued")),
  tags: v.optional(v.array(v.string())),
  lineItems: v.optional(
    v.array(v.object({ description: v.string(), quantity: v.number() })),
  ),
  notes: v.optional(v.string()),
});

const isId = (tableName: string, value: string) =>
  tableName === "projects" && value.startsWith("p_");

describe("checkAgainstTable", () => {
  test("accepts a well-formed row", () => {
    const result = checkAgainstTable(
      table,
      {
        name: "Launch",
        budget: 1200,
        projectId: "p_1",
        status: "draft",
        tags: ["a"],
      },
      isId,
    );
    expect(result.problems).toEqual([]);
    expect(result.values.budget).toBe(1200);
  });

  test("rejects wrong types and names the field", () => {
    const result = checkAgainstTable(
      table,
      { name: 4, budget: "lots", status: "paid", tags: "a,b" },
      isId,
    );
    expect(result.problems).toHaveLength(4);
    expect(result.problems[1]).toContain("budget");
  });

  test("rejects NaN and references to the wrong table", () => {
    const result = checkAgainstTable(
      table,
      { name: "x", status: "draft", budget: Number.NaN, projectId: "e_9" },
      isId,
    );
    expect(result.problems).toEqual([
      "budget must be a number",
      "projectId must be a projects reference",
    ]);
  });

  test("reads numeric text as a number for numeric columns", () => {
    const result = checkAgainstTable(table, { budget: "1,250.50" }, isId);
    expect(result.problems).toEqual([]);
    expect(result.values.budget).toBe(1250.5);
  });

  test("drops blank optional fields on create and unsets them on update", () => {
    const created = checkAgainstTable(
      table,
      { budget: "", projectId: null },
      isId,
    );
    expect(created.problems).toEqual([]);
    expect("budget" in created.values).toBe(false);

    const updated = checkAgainstTable(
      table,
      { budget: "", projectId: null },
      isId,
      "update",
    );
    expect("budget" in updated.values).toBe(true);
    expect(updated.values.budget).toBeUndefined();
  });

  test("keeps empty text where the column is text", () => {
    const result = checkAgainstTable(table, { notes: "" }, isId);
    expect(result.values.notes).toBe("");
  });

  test("checks nested objects", () => {
    const result = checkAgainstTable(
      table,
      { lineItems: [{ description: "Stage", quantity: "two" }] },
      isId,
    );
    expect(result.problems).toEqual(["lineItems must be a list"]);
  });

  test("leaves undeclared fields alone", () => {
    const result = checkAgainstTable(
      table,
      { legacy: { anything: true } },
      isId,
    );
    expect(result.problems).toEqual([]);
    expect(result.values.legacy).toEqual({ anything: true });
  });
});
