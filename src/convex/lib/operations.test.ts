import { describe, expect, test } from "bun:test";
import {
  buildReadiness,
  formatBytes,
  normalizeOperationsPolicy,
  rateLimitWindow,
  retentionCutoff,
} from "./operations";

const READY_INPUT = {
  email: true,
  sms: true,
  whatsapp: true,
  queue: { queued: 0, failed: 0, notConfigured: 0 },
  backups: [{ createdAt: 1_700_000_000_000, status: "verified" }],
  openErrors: 0,
  criticalErrors: 0,
  activePortals: 2,
  expiredPortals: 0,
  policyConfigured: true,
  lastBackupAgeDays: 0,
  backupReminderDays: 7,
};

describe("operations readiness", () => {
  test("a fully configured workspace has no attention or blocked checks", () => {
    const checks = buildReadiness(READY_INPUT);
    expect(checks).toHaveLength(10);
    expect(checks.every((check) => check.status === "ready")).toBe(true);
  });

  test("missing providers and backup are attention, not silent", () => {
    const checks = buildReadiness({
      ...READY_INPUT,
      email: false,
      sms: false,
      whatsapp: false,
      backups: [],
      lastBackupAgeDays: null,
    });
    const byKey = Object.fromEntries(checks.map((check) => [check.key, check]));
    expect(byKey.email.status).toBe("attention");
    expect(byKey.sms.status).toBe("attention");
    expect(byKey.whatsapp.status).toBe("attention");
    expect(byKey.backup.status).toBe("attention");
  });

  test("an unverified snapshot needs attention", () => {
    const checks = buildReadiness({
      ...READY_INPUT,
      backups: [{ createdAt: 1_700_000_000_000, status: "created" }],
    });
    expect(checks.find((check) => check.key === "backup")?.status).toBe(
      "attention",
    );
  });

  test("critical errors and an unconfigured queue block go-live", () => {
    const checks = buildReadiness({
      ...READY_INPUT,
      queue: { queued: 3, failed: 1, notConfigured: 2 },
      criticalErrors: 1,
      openErrors: 1,
    });
    const byKey = Object.fromEntries(checks.map((check) => [check.key, check]));
    expect(byKey.queue.status).toBe("blocked");
    expect(byKey.errors.status).toBe("blocked");
  });
});

describe("operations policy", () => {
  test("defaults are used for missing values", () => {
    expect(normalizeOperationsPolicy(undefined)).toEqual({
      retentionDays: 90,
      errorRetentionDays: 30,
      backupReminderDays: 7,
      portalLinkDays: 30,
      portalViewLimit: 120,
      portalReplyLimit: 12,
      portalWindowMinutes: 10,
    });
  });

  test("values are clamped to safe bounds", () => {
    const policy = normalizeOperationsPolicy({
      retentionDays: 1,
      errorRetentionDays: 2,
      backupReminderDays: 500,
      portalLinkDays: 0,
      portalViewLimit: 5,
      portalReplyLimit: 1000,
      portalWindowMinutes: 0,
    });
    expect(policy.retentionDays).toBe(7);
    expect(policy.errorRetentionDays).toBe(7);
    expect(policy.backupReminderDays).toBe(90);
    expect(policy.portalLinkDays).toBe(1);
    expect(policy.portalViewLimit).toBe(10);
    expect(policy.portalReplyLimit).toBe(100);
    expect(policy.portalWindowMinutes).toBe(1);
  });
});

describe("operations time and display helpers", () => {
  test("retention cutoff subtracts whole days", () => {
    expect(retentionCutoff(10 * 86_400_000, 3)).toBe(7 * 86_400_000);
  });

  test("rate limit windows align to the start of the window", () => {
    expect(rateLimitWindow(0, 60_000)).toBe(0);
    expect(rateLimitWindow(59_999, 60_000)).toBe(0);
    expect(rateLimitWindow(60_000, 60_000)).toBe(60_000);
  });

  test("byte labels are human readable", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1_024)).toBe("1.0 KB");
    expect(formatBytes(5 * 1_024 * 1_024)).toBe("5.0 MB");
  });
});
