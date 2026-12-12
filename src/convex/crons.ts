import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval(
  "approval SLA escalation",
  { hours: 1 },
  internal.workflows.escalateApprovals,
  {},
);

crons.interval(
  "delivery queue",
  { minutes: 5 },
  internal.communicationsNode.sendQueued,
  { limit: 20 },
);

crons.interval(
  "operational retention cleanup",
  { hours: 24 },
  internal.operations.runRetentionCron,
  {},
);

crons.interval(
  "backup reminder",
  { hours: 24 },
  internal.operations.checkBackupReminder,
  {},
);

// Messages to the Knowledge Hub and the website that are due for another try.
// Close accounts when their leave date has passed.
crons.daily(
  "close leavers",
  { hourUTC: 3, minuteUTC: 15 },
  internal.admin.deactivateLeavers,
  {},
);

crons.interval(
  "deliver to connected systems", { minutes: 5 }, internal.tgc.retryDue, {});

// Registrant and crew reminders at the intervals recorded on each event.
crons.interval("event reminders", { minutes: 30 }, internal.reminders.sendEventReminders, {});

export default crons;
