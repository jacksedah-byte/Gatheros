import { v } from "convex/values";
import { ConvexError } from "convex/values";
import { mutation, query } from "./_generated/server";
import { can, requireAccess, requireViewer } from "./lib/access";
import { logAudit, notify } from "./lib/audit";

const HOUR = 3_600_000;

export const overview = query({
  args: { eventId: v.optional(v.id("events")) },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "events", "read");
    const events = (await ctx.db.query("events").collect()).sort(
      (a, b) => a.startDate - b.startDate,
    );
    const shifts = (await ctx.db.query("volunteerShifts").collect())
      .filter((shift) => !args.eventId || shift.eventId === args.eventId)
      .sort((a, b) => a.start - b.start);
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
    const mySignups = signups.filter((row) => row.userId === viewer.userId);
    return {
      events: events.map((event) => ({
        _id: event._id,
        title: event.title,
        startDate: event.startDate,
        endDate: event.endDate,
        status: event.status,
      })),
      shifts,
      signups,
      mySignups,
      canManage: can(viewer.role, "events", "write"),
      me: { id: viewer.userId, name: viewer.name, email: viewer.user.email ?? null },
      hours: signups.reduce((total, row) => total + Number(row.hours ?? 0), 0),
    };
  },
});

export const createShift = mutation({
  args: {
    eventId: v.id("events"),
    title: v.string(),
    start: v.number(),
    end: v.number(),
    location: v.optional(v.string()),
    capacity: v.optional(v.number()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "events", "write");
    const event = await ctx.db.get(args.eventId);
    if (!event) throw new ConvexError("Event not found.");
    if (!args.title.trim()) throw new ConvexError("Give the shift a name.");
    if (args.end <= args.start) throw new ConvexError("The shift end must be after its start.");
    if (args.start < event.startDate - 2 * 24 * HOUR || args.end > event.endDate + 2 * 24 * HOUR) {
      throw new ConvexError("Shifts must sit within two days of the event.");
    }
    const shiftId = await ctx.db.insert("volunteerShifts", {
      eventId: args.eventId,
      title: args.title.trim(),
      start: args.start,
      end: args.end,
      location: args.location?.trim() || undefined,
      capacity: args.capacity && args.capacity > 0 ? args.capacity : undefined,
      notes: args.notes?.trim() || undefined,
      status: "open",
      createdAt: Date.now(),
      createdBy: viewer.userId,
    });
    await logAudit(ctx, {
      action: "volunteer_shift_created",
      entity: "volunteerShifts",
      entityId: shiftId,
      summary: `${viewer.name} created the shift “${args.title.trim()}” for ${event.title}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return shiftId;
  },
});

export const signUp = mutation({
  args: { shiftId: v.id("volunteerShifts") },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const shift = await ctx.db.get(args.shiftId);
    if (!shift || shift.status !== "open") throw new ConvexError("This shift is not open.");
    const existing = await ctx.db
      .query("volunteerSignups")
      .withIndex("by_shift", (q) => q.eq("shiftId", args.shiftId))
      .collect();
    if (existing.some((row) => row.userId === viewer.userId && row.status !== "cancelled")) {
      throw new ConvexError("You are already signed up for this shift.");
    }
    if (shift.capacity && existing.filter((row) => row.status !== "cancelled").length >= shift.capacity) {
      throw new ConvexError("This shift is full.");
    }
    const id = await ctx.db.insert("volunteerSignups", {
      shiftId: args.shiftId,
      userId: viewer.userId,
      name: viewer.name,
      email: viewer.user.email ?? undefined,
      status: "signed_up",
      createdAt: Date.now(),
    });
    await logAudit(ctx, {
      action: "volunteer_shift_joined",
      entity: "volunteerSignups",
      entityId: id,
      summary: `${viewer.name} signed up for “${shift.title}”.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return id;
  },
});

export const checkIn = mutation({
  args: { signupId: v.id("volunteerSignups") },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const signup = await ctx.db.get(args.signupId);
    if (!signup) throw new ConvexError("Sign-up not found.");
    if (signup.userId !== viewer.userId && !can(viewer.role, "events", "write")) {
      throw new ConvexError("Only the volunteer or an event manager can check this person in.");
    }
    if (signup.checkedInAt) throw new ConvexError("This person is already checked in.");
    const shift = await ctx.db.get(signup.shiftId);
    if (!shift) throw new ConvexError("Shift not found.");
    const now = Date.now();
    if (now < shift.start - 12 * HOUR || now > shift.end + 12 * HOUR) {
      throw new ConvexError("Check-in opens within 12 hours of the shift.");
    }
    await ctx.db.patch(args.signupId, { status: "checked_in", checkedInAt: now });
    await logAudit(ctx, {
      action: "volunteer_check_in",
      entity: "volunteerSignups",
      entityId: args.signupId,
      summary: `${signup.name} checked in for “${shift.title}”.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return now;
  },
});

export const checkOut = mutation({
  args: { signupId: v.id("volunteerSignups") },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const signup = await ctx.db.get(args.signupId);
    if (!signup) throw new ConvexError("Sign-up not found.");
    if (signup.userId !== viewer.userId && !can(viewer.role, "events", "write")) {
      throw new ConvexError("Only the volunteer or an event manager can check this person out.");
    }
    if (!signup.checkedInAt) throw new ConvexError("Check in before checking out.");
    if (signup.checkedOutAt) throw new ConvexError("This shift is already closed.");
    const now = Date.now();
    const hours = Math.max(0, Math.round(((now - signup.checkedInAt) / HOUR) * 100) / 100);
    await ctx.db.patch(args.signupId, {
      status: "completed",
      checkedOutAt: now,
      hours,
    });
    await logAudit(ctx, {
      action: "volunteer_check_out",
      entity: "volunteerSignups",
      entityId: args.signupId,
      summary: `${signup.name} checked out with ${hours.toFixed(2)} hours logged.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return hours;
  },
});

export const sendThanks = mutation({
  args: { eventId: v.id("events") },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "events", "write");
    const event = await ctx.db.get(args.eventId);
    if (!event) throw new ConvexError("Event not found.");
    const shifts = await ctx.db
      .query("volunteerShifts")
      .withIndex("by_event", (q) => q.eq("eventId", args.eventId))
      .collect();
    let sent = 0;
    for (const shift of shifts) {
      const signups = await ctx.db
        .query("volunteerSignups")
        .withIndex("by_shift", (q) => q.eq("shiftId", shift._id))
        .collect();
      for (const signup of signups) {
        if (signup.status !== "completed" || signup.certificateSentAt) continue;
        if (signup.email) {
          await ctx.db.insert("outboxMessages", {
            channel: "email",
            to: signup.email,
            subject: `Thank you for being part of ${event.title}`,
            body: `Thank you for your time on ${event.title}. Your recorded hours: ${signup.hours ?? 0}. We are grateful you were part of the team.\n\nThe Gathering & Co.`,
            status: "queued",
            templateKey: "volunteer_thanks",
            attempts: 0,
            createdAt: Date.now(),
          });
        }
        if (signup.userId) {
          await notify(ctx, {
            userId: signup.userId,
            type: "volunteer_thanks",
            title: `Thank you for ${event.title}`,
            body: "Your hours are logged. A thank-you note is on its way.",
            link: `/events/${event._id}`,
            priority: "normal",
          });
        }
        await ctx.db.patch(signup._id, { certificateSentAt: Date.now() });
        sent += 1;
      }
    }
    await logAudit(ctx, {
      action: "volunteer_thanks_sent",
      entity: "events",
      entityId: args.eventId,
      summary: `${viewer.name} triggered thank-you notes for ${sent} volunteer${sent === 1 ? "" : "s"} on ${event.title}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return { sent };
  },
});
