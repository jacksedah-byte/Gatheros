import { describe, expect, test } from "bun:test";
import { forScope, visibility, type CalItem, type CalViewer } from "./calendar";

const item = (over: Partial<CalItem>): CalItem => ({ id: Math.random().toString(), source: "hub", kind: "Task", title: "x", start: 1, allDay: true, href: "", assignees: [], audience: "department", ...over });
const founder: CalViewer = { email: "jack@tgc.org", tier: "founder", departments: ["Executive"] };
const lead: CalViewer = { email: "marvin@tgc.org", tier: "leadership", departments: ["Operations"] };
const member: CalViewer = { email: "amina@tgc.org", tier: "member", departments: ["Operations"] };
const other: CalViewer = { email: "zed@tgc.org", tier: "member", departments: ["Finance"] };

describe("calendar visibility", () => {
  test("private entries: owner only, founder sees Busy", () => {
    const i = item({ audience: "private", ownerEmail: "marvin@tgc.org" });
    expect(visibility(i, lead)).toBe("full");
    expect(visibility(i, founder)).toBe("busy");
    expect(visibility(i, member)).toBeNull();
  });
  test("founder-only entries are hidden from leadership", () => {
    const i = item({ audience: "founder", ownerEmail: "jack@tgc.org" });
    expect(visibility(i, founder)).toBe("full");
    expect(visibility(i, lead)).toBeNull();
  });
  test("what the founder shares with leadership", () => {
    const i = item({ audience: "leadership", ownerEmail: "jack@tgc.org" });
    expect(visibility(i, lead)).toBe("full");
    expect(visibility(i, member)).toBeNull();
  });
  test("department items: own department and leadership", () => {
    const i = item({ audience: "department", department: "Operations & Event Production" });
    expect(visibility(i, member)).toBe("full");
    expect(visibility(i, other)).toBeNull();
    expect(visibility(i, lead)).toBe("full");
  });
  test("assigned items always show to the assignee", () => {
    const i = item({ audience: "founder", ownerEmail: "jack@tgc.org", assignees: ["zed@tgc.org"] });
    expect(visibility(i, other)).toBe("full");
  });
  test("a person's calendar shows their items only, as the viewer may see them", () => {
    const items = [item({ ownerEmail: "amina@tgc.org", audience: "leadership" }), item({ ownerEmail: "zed@tgc.org", audience: "leadership" }), item({ ownerEmail: "amina@tgc.org", audience: "private" })];
    const seen = forScope(items, founder, { kind: "person", email: "amina@tgc.org", departments: ["Operations"] });
    expect(seen.length).toBe(2);
    expect(seen.filter((i) => i.busy).length).toBe(1);
  });
});
