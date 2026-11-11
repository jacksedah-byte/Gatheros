export const DEFAULT_OPERATIONS_POLICY = {
  retentionDays: 90,
  errorRetentionDays: 30,
  backupReminderDays: 7,
  portalLinkDays: 30,
  portalViewLimit: 120,
  portalReplyLimit: 12,
  portalWindowMinutes: 10,
} as const;

export type OperationsPolicy = {
  retentionDays: number;
  errorRetentionDays: number;
  backupReminderDays: number;
  portalLinkDays: number;
  portalViewLimit: number;
  portalReplyLimit: number;
  portalWindowMinutes: number;
};

export type ReadinessStatus = "ready" | "attention" | "blocked";

export type ReadinessCheck = {
  key: string;
  label: string;
  status: ReadinessStatus;
  detail: string;
};

function boundedInt(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

export function normalizeOperationsPolicy(value: unknown): OperationsPolicy {
  const candidate = (value ?? {}) as Record<string, unknown>;
  return {
    retentionDays: boundedInt(
      candidate.retentionDays,
      DEFAULT_OPERATIONS_POLICY.retentionDays,
      7,
      3650,
    ),
    errorRetentionDays: boundedInt(
      candidate.errorRetentionDays,
      DEFAULT_OPERATIONS_POLICY.errorRetentionDays,
      7,
      365,
    ),
    backupReminderDays: boundedInt(
      candidate.backupReminderDays,
      DEFAULT_OPERATIONS_POLICY.backupReminderDays,
      1,
      90,
    ),
    portalLinkDays: boundedInt(
      candidate.portalLinkDays,
      DEFAULT_OPERATIONS_POLICY.portalLinkDays,
      1,
      365,
    ),
    portalViewLimit: boundedInt(
      candidate.portalViewLimit,
      DEFAULT_OPERATIONS_POLICY.portalViewLimit,
      10,
      1000,
    ),
    portalReplyLimit: boundedInt(
      candidate.portalReplyLimit,
      DEFAULT_OPERATIONS_POLICY.portalReplyLimit,
      2,
      100,
    ),
    portalWindowMinutes: boundedInt(
      candidate.portalWindowMinutes,
      DEFAULT_OPERATIONS_POLICY.portalWindowMinutes,
      1,
      60,
    ),
  };
}

export function retentionCutoff(now: number, days: number) {
  return now - Math.max(1, days) * 86_400_000;
}

export function rateLimitWindow(now: number, windowMs: number) {
  const width = Math.max(1_000, Math.round(windowMs));
  return Math.floor(now / width) * width;
}

export function buildReadiness(input: {
  email: boolean;
  sms: boolean;
  whatsapp: boolean;
  queue: { queued: number; failed: number; notConfigured: number };
  backups: { createdAt: number; status: string; error?: string }[];
  openErrors: number;
  criticalErrors: number;
  activePortals: number;
  expiredPortals: number;
  policyConfigured: boolean;
  lastBackupAgeDays: number | null;
  backupReminderDays: number;
}): ReadinessCheck[] {
  const checks: ReadinessCheck[] = [];
  checks.push(
    input.email
      ? {
          key: "email",
          label: "Email delivery",
          status: "ready",
          detail: "Resend credentials are present.",
        }
      : {
          key: "email",
          label: "Email delivery",
          status: "attention",
          detail:
            "Set RESEND_API_KEY and COMM_FROM_EMAIL to send invitations and notices.",
        },
  );
  checks.push(
    input.sms
      ? {
          key: "sms",
          label: "SMS delivery",
          status: "ready",
          detail: "Twilio SMS credentials are present.",
        }
      : {
          key: "sms",
          label: "SMS delivery",
          status: "attention",
          detail:
            "Set the Twilio credentials and TWILIO_FROM_NUMBER to enable SMS.",
        },
  );
  checks.push(
    input.whatsapp
      ? {
          key: "whatsapp",
          label: "WhatsApp delivery",
          status: "ready",
          detail: "Twilio WhatsApp credentials are present.",
        }
      : {
          key: "whatsapp",
          label: "WhatsApp delivery",
          status: "attention",
          detail: "Set WHATSAPP_FROM_NUMBER to enable WhatsApp messages.",
        },
  );

  const failingDelivery = input.queue.failed + input.queue.notConfigured;
  checks.push(
    failingDelivery === 0
      ? {
          key: "queue",
          label: "Delivery queue",
          status: "ready",
          detail: `${input.queue.queued} queued · no failed messages.`,
        }
      : {
          key: "queue",
          label: "Delivery queue",
          status: input.queue.notConfigured > 0 ? "blocked" : "attention",
          detail: `${input.queue.failed} failed · ${input.queue.notConfigured} waiting for provider configuration.`,
        },
  );

  const latestBackup = input.backups[0];
  checks.push(
    input.lastBackupAgeDays === null
      ? {
          key: "backup",
          label: "Logical backup",
          status: "attention",
          detail: "No application snapshot has been created yet.",
        }
      : input.lastBackupAgeDays > input.backupReminderDays
        ? {
            key: "backup",
            label: "Logical backup",
            status: "attention",
            detail: `Last snapshot ${input.lastBackupAgeDays} days ago; target is every ${input.backupReminderDays} days.`,
          }
        : latestBackup?.status === "failed"
          ? {
              key: "backup",
              label: "Logical backup",
              status: "blocked",
              detail: `The last snapshot failed verification${latestBackup.error ? `: ${latestBackup.error}` : "."}`,
            }
          : latestBackup?.status !== "verified"
            ? {
                key: "backup",
                label: "Logical backup",
                status: "attention",
                detail: `The last snapshot is ${latestBackup?.status ?? "created"} but has not been verified.`,
              }
            : {
                key: "backup",
                label: "Logical backup",
                status: "ready",
                detail: `Last snapshot ${input.lastBackupAgeDays} days ago and verified.`,
              },
  );

  checks.push(
    input.criticalErrors > 0
      ? {
          key: "errors",
          label: "Runtime errors",
          status: "blocked",
          detail: `${input.criticalErrors} critical error${input.criticalErrors === 1 ? "" : "s"} unresolved.`,
        }
      : input.openErrors > 0
        ? {
            key: "errors",
            label: "Runtime errors",
            status: "attention",
            detail: `${input.openErrors} open error${input.openErrors === 1 ? "" : "s"} to review.`,
          }
        : {
            key: "errors",
            label: "Runtime errors",
            status: "ready",
            detail: "No open runtime errors.",
          },
  );

  checks.push(
    input.expiredPortals > 0
      ? {
          key: "portals",
          label: "Portal links",
          status: "attention",
          detail: `${input.activePortals} active · ${input.expiredPortals} expired link${input.expiredPortals === 1 ? "" : "s"} still in the register.`,
        }
      : {
          key: "portals",
          label: "Portal links",
          status: "ready",
          detail: `${input.activePortals} active link${input.activePortals === 1 ? "" : "s"}.`,
        },
  );

  checks.push(
    input.policyConfigured
      ? {
          key: "retention",
          label: "Retention policy",
          status: "ready",
          detail: "Operational retention settings are explicitly configured.",
        }
      : {
          key: "retention",
          label: "Retention policy",
          status: "attention",
          detail:
            "Review and save the default retention policy before go-live.",
        },
  );

  checks.push({
    key: "audit",
    label: "Audit trail",
    status: "ready",
    detail:
      "Append-only audit history is retained; automatic deletion never targets audit entries.",
  });

  checks.push({
    key: "reconciliation",
    label: "Payment reconciliation",
    status: "ready",
    detail:
      "Invoice balances, payment references and receipt dates can be checked from the reconciliation tab.",
  });

  return checks;
}

export function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const exponent = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024)),
  );
  const value = bytes / 1024 ** exponent;
  return `${value.toFixed(exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}
