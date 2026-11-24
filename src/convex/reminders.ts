import { internalMutation } from "./_generated/server";
import { notify } from "./lib/audit";

const HOUR = 3_600_000;
const DEFAULT_OFFSETS = [168, 24, 2];

function parseOffsets(value?: string) {
  const parsed = (value ?? "")
    .split(",")
    .map((entry) => Number(entry.trim()))
    .filter((entry) => Number.isFinite(entry) && entry > 0 && entry <= 24 * 30);
  return parsed.length ? [...new Set(parsed)].sort((a, b) => a - b) : DEFAULT_OFFSETS;
}

/**
 * Event reminders run every half hour. For each upcoming event, only the most
 * recent reminder milestone is sent, so opening the workspace after a gap does
 * not produce a burst of stale messages. Delivery is idempotent per event and
 * offset, and uses the existing email outbox.
 */
export const sendEventReminders = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const events = await ctx.db
      .query("events")
      .withIndex("by_start", (q) =>
        q.gte("startDate", now).lte("startDate", now + 8 * 24 * HOUR),
      )
      .collect();
    let sent = 0;
    for (const event of events) {
      if (event.status === "cancelled" || event.remindersEnabled === false) continue;
      const offsets = parseOffsets(event.reminderOffsets);
      const due = offsets
        .filter((offset) => now >= event.startDate - offset * HOUR && now < event.startDate)
        .sort((a, b) => a - b)[0];
      if (!due) continue;
      const already = await ctx.db
        .query("eventReminderLog")
        .withIndex("by_event", (q) => q.eq("eventId", event._id))
        .collect();
      if (already.some((log) => log.offsetHours === due)) continue;

      const [registrations, shifts, manager, producer] = await Promise.all([
        ctx.db
          .query("registrations")
          .withIndex("by_event", (q) => q.eq("eventId", event._id))
          .collect(),
        ctx.db
          .query("volunteerShifts")
          .withIndex("by_event", (q) => q.eq("eventId", event._id))
          .collect(),
        event.managerId ? ctx.db.get(event.managerId) : null,
        event.producerId ? ctx.db.get(event.producerId) : null,
      ]);
      const signups = (
        await Promise.all(
          shifts.map((shift) =>
            ctx.db
              .query("volunteerSignups")
              .withIndex("by_shift", (q) => q.eq("shiftId", shift._id))
              .collect(),
          ),
        )
      ).flat();
      const crewIds = new Set<string>();
      for (const user of [manager, producer]) {
        if (user?._id) crewIds.add(user._id);
      }
      for (const signup of signups) {
        if (signup.userId) crewIds.add(signup.userId);
      }
      const registrationEmails = new Set(
        registrations
          .filter((row) => row.email && row.status !== "cancelled")
          .map((row) => row.email!.toLowerCase()),
      );
      const label =
        due >= 24
          ? `${Math.round(due / 24)} day${due >= 48 ? "s" : ""}`
          : `${due} hour${due === 1 ? "" : "s"}`;
      const title = `${event.title} starts in ${label}`;
      const body = `A reminder for ${event.title}. Check the run sheet, guest list and your assigned tasks.`;

      for (const userId of crewIds) {
        await notify(ctx, {
          userId: userId as never,
          type: "event_reminder",
          title,
          body,
          link: `/events/${event._id}`,
          priority: due <= 2 ? "critical" : "high",
        });
      }
      for (const email of registrationEmails) {
        await ctx.db.insert("outboxMessages", {
          channel: "email",
          to: email,
          subject: title,
          body: `${body}\n\nOpen the event: /events/${event._id}`,
          status: "queued",
          templateKey: "event_reminder",
          attempts: 0,
          createdAt: now,
        });
      }
      const recipients = crewIds.size + registrationEmails.size;
      if (recipients === 0) continue;
      await ctx.db.insert("eventReminderLog", {
        eventId: event._id,
        offsetHours: due,
        sentAt: now,
        recipients,
        createdAt: now,
      });
      sent += recipients;
    }
    return { sent };
  },
});
