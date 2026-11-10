import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval(
  "approval SLA escalation",
  { hours: 1 },
  internal.workflows.escalateApprovals,
  {},
);

export default crons;
