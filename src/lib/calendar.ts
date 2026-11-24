/**
 * The shared calendar's rules: what an item is, and who may see it. The same file is used by
 * the Knowledge Hub and GatherOS, so both systems apply exactly the same rules.
 *
 * Who sees what:
 *  - Everyone sees their own items, items assigned to them, their department's items and
 *    items for everyone.
 *  - The leadership team also sees items for leadership, every department's work items and
 *    the founder's items the founder has shared with leadership or everyone.
 *  - The founder (super administrator) sees everyone's work items and can open anyone's
 *    calendar. Entries someone keeps private show to the founder only as "Busy".
 */

export type Tier = "founder" | "leadership" | "member";
export type Audience = "private" | "founder" | "leadership" | "department" | "everyone";

export type CalItem = {
  id: string;
  source: "hub" | "os";
  kind: string;
  title: string;
  start: number;
  end?: number | null;
  allDay: boolean;
  href: string;
  ownerEmail?: string | null;
  ownerName?: string | null;
  assignees: string[];
  department?: string | null;
  audience: Audience;
  priority?: "high" | "normal";
  done?: boolean;
  overdue?: boolean;
  detail?: string | null;
  busy?: boolean;
  editable?: boolean;
};

export type CalViewer = { email: string; tier: Tier; departments: string[] };

export type CalScope = { kind: "me" } | { kind: "person"; email: string; departments?: string[] } | { kind: "department"; name: string } | { kind: "all" };

export const AUDIENCE_LABEL: Record<Audience, string> = {
  private: "Only me",
  founder: "Me and the founder",
  leadership: "Leadership team",
  department: "My department",
  everyone: "Everyone",
};

const norm = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();

/** "Operations" matches "Operations & Event Production"; "Finance" matches "Finance". */
export function sameDept(a?: string | null, b?: string | null) {
  if (!a || !b) return false;
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  return x === y || x.startsWith(y) || y.startsWith(x) || x.split(" ")[0] === y.split(" ")[0];
}

const lower = (s?: string | null) => (s ?? "").trim().toLowerCase();

function isMine(item: CalItem, email: string) {
  const e = lower(email);
  return Boolean(e) && (lower(item.ownerEmail) === e || item.assignees.some((a) => lower(a) === e));
}

/** Whether the viewer sees the item in full, only as "Busy", or not at all. */
export function visibility(item: CalItem, viewer: CalViewer): "full" | "busy" | null {
  if (isMine(item, viewer.email)) return "full";
  const inDept = viewer.departments.some((d) => sameDept(d, item.department));
  switch (item.audience) {
    case "private":
      return viewer.tier === "founder" ? "busy" : null;
    case "founder":
      return viewer.tier === "founder" ? "full" : null;
    case "leadership":
      return viewer.tier === "founder" || viewer.tier === "leadership" ? "full" : null;
    case "department":
      if (viewer.tier === "founder" || viewer.tier === "leadership") return "full";
      return inDept || !item.department ? "full" : null;
    case "everyone":
      return "full";
  }
}

/** Whether an item belongs on a given person's calendar. */
export function involves(item: CalItem, email: string, departments: string[]) {
  if (isMine(item, email)) return true;
  if (item.audience === "everyone") return !item.department || departments.some((d) => sameDept(d, item.department));
  if (item.audience === "department") return departments.some((d) => sameDept(d, item.department));
  return false;
}

/** The items for a scope, as the viewer may see them. */
export function forScope(items: CalItem[], viewer: CalViewer, scope: CalScope): CalItem[] {
  const out: CalItem[] = [];
  for (const item of items) {
    const seen = visibility(item, viewer);
    if (!seen) continue;
    let keep = false;
    if (scope.kind === "me") keep = involves(item, viewer.email, viewer.departments) || (viewer.tier !== "member" && item.audience === "leadership" && !item.ownerEmail);
    else if (scope.kind === "person") keep = involves(item, scope.email, scope.departments ?? []);
    else if (scope.kind === "department") keep = sameDept(item.department, scope.name);
    else keep = viewer.tier !== "member" || involves(item, viewer.email, viewer.departments);
    if (!keep) continue;
    out.push(seen === "busy" ? { ...item, title: "Busy", detail: null, href: "", kind: "Busy", busy: true, editable: false } : item);
  }
  return out.sort((a, b) => a.start - b.start);
}

/**
 * Whether the viewer may open another person's calendar. The founder and the leadership team can
 * open anyone's (they still only see what the rules above allow, so a leader opening the founder's
 * calendar sees only what the founder shared); everyone else sees only their own.
 */
export function mayViewPerson(viewer: CalViewer, personEmail: string) {
  return lower(personEmail) === lower(viewer.email) || viewer.tier !== "member";
}

export const DAY = 86_400_000;
