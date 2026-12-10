import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import { PageHeader, Panel } from "@/components/app/primitives";
import { MfaSelfService } from "@/components/security/MfaSelfService";
import { dateTime, titleCase } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowUpRight,
  Banknote,
  Bell,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleDot,
  FolderKanban,
  Inbox,
  Mail,
  MessageCircle,
  ShieldAlert,
  Smartphone,
  UserRound,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

function notificationIcon(type: string) {
  if (type.includes("approval")) return CheckCircle2;
  if (type.includes("task")) return CircleDot;
  if (type.includes("project")) return FolderKanban;
  if (type.includes("event")) return CalendarDays;
  if (type.includes("invoice") || type.includes("payment")) return Banknote;
  if (type.includes("system")) return Building2;
  if (
    type.includes("risk") ||
    type.includes("contract") ||
    type.includes("compliance")
  )
    return ShieldAlert;
  if (type.includes("access") || type.includes("department")) return UserRound;
  return Bell;
}

function notificationTone(type: string) {
  if (type.includes("approval"))
    return "border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-400";
  if (
    type.includes("task") ||
    type.includes("project") ||
    type.includes("event")
  )
    return "border-[#155F8D]/20 bg-[#155F8D]/10 text-[#155F8D] dark:text-[#8CCFF2]";
  if (
    type.includes("access") ||
    type.includes("department") ||
    type.includes("system")
  )
    return "border-[#0B6B4F]/20 bg-[#0B6B4F]/10 text-[#0B6B4F] dark:text-[#8CE6C3]";
  if (
    type.includes("risk") ||
    type.includes("contract") ||
    type.includes("compliance")
  )
    return "border-red-500/20 bg-red-500/[0.07] text-red-700 dark:text-red-400";
  return "border-border bg-secondary/60 text-muted-foreground";
}

export default function Notifications() {
  const notifications = useQuery(api.overview.notifications);
  const me = useQuery(api.overview.me);
  const positionRecord = useQuery(api.departments.myPosition);
  const access = useQuery(api.admin.myAccess);
  const preferences = useQuery(api.communications.myPreferences);
  const updatePreferences = useMutation(api.communications.updatePreferences);
  const markRead = useMutation(api.workflows.markNotificationRead);
  const markUnread = useMutation(api.workflows.markNotificationUnread);
  const markAll = useMutation(api.workflows.markAllNotificationsRead);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const rows = notifications ?? [];
  const unread = rows.filter((notification) => !notification.readAt);
  const attention = unread.filter(
    (notification) =>
      notification.priority === "high" || notification.priority === "critical",
  );
  const visible = filter === "unread" ? unread : rows;
  const position =
    positionRecord?.department?.title ??
    (positionRecord?.department
      ? `${titleCase(positionRecord.department.role)} · ${positionRecord.department.name}`
      : null) ??
    me?.department?.title ??
    (me?.department
      ? `${titleCase(me.department.role)} · ${me.department.name}`
      : null) ??
    access?.label ??
    "Team member";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Personal, position-based and approval updates. Each notice is tracked against your account, so your read state stays yours."
        actions={
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={unread.length === 0}
            onClick={async () => {
              await markAll();
              toast.success("All notifications marked as read.");
            }}
          >
            <CheckCircle2 className="size-3.5" /> Mark all read
          </Button>
        }
      />

      <section className="relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#061A14] p-6 text-white shadow-[0_30px_80px_-55px_rgba(5,40,28,0.9)] md:p-7">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="absolute inset-0 grid-veil opacity-50" />
          <div className="absolute -top-28 right-[-6%] size-72 rounded-full bg-[#155F8D]/25 blur-[90px]" />
          <div className="absolute bottom-[-55%] left-[18%] size-72 rounded-full bg-[#0E7A5C]/22 blur-[90px]" />
        </div>

        <div className="relative grid gap-7 lg:grid-cols-[1.35fr_0.65fr] lg:items-center">
          <div>
            <p className="flex items-center gap-2 text-[11.5px] font-semibold text-[#8CE6C3]">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#8CE6C3] opacity-40" />
                <span className="relative inline-flex size-2 rounded-full bg-[#8CE6C3]" />
              </span>
              Your position
            </p>
            <h2 className="font-display mt-3 text-[clamp(1.65rem,3vw,2.35rem)] leading-[1.02] font-semibold tracking-[-0.045em]">
              {position}
            </h2>
            <p className="mt-3 max-w-[620px] text-[13.5px] leading-6 text-white/68">
              {me?.department
                ? `${me.department.name} · ${titleCase(me.department.role)}. Notifications for this position appear here as soon as a record changes.`
                : "No departmental allocation is recorded yet. You will still receive personal assignments and access updates."}
            </p>
            {positionRecord?.ownedSystems.length ? (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-white/50">
                  Systems you own
                </span>
                {positionRecord.ownedSystems.slice(0, 3).map((system) => (
                  <span
                    key={system.id}
                    className="rounded-full border border-white/12 bg-white/[0.06] px-2.5 py-0.5 text-[10.5px] text-white/70"
                  >
                    {system.name}
                  </span>
                ))}
                {positionRecord.ownedSystems.length > 3 && (
                  <span className="text-[10.5px] text-white/45">
                    +{positionRecord.ownedSystems.length - 3} more
                  </span>
                )}
              </div>
            ) : null}
            {positionRecord?.department?.canManage &&
              access?.modules.cms.read && (
                <Link
                  to="/cms?tab=departments"
                  className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#A3EAD0] transition-colors hover:text-white"
                >
                  Open department record <ArrowUpRight className="size-3.5" />
                </Link>
              )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "Unread", value: unread.length },
              { label: "Needs action", value: attention.length },
              { label: "Total", value: rows.length },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-4 text-center"
              >
                <p className="font-display text-[26px] leading-none font-semibold text-white">
                  {stat.value}
                </p>
                <p className="mt-2 text-[10.5px] leading-4 text-white/55">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_0.5fr] xl:items-start">
        <div className="overflow-hidden rounded-2xl border border-border/80 bg-card panel-shadow">
          <div className="flex flex-col gap-3 border-b border-border/70 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
            <Tabs
              value={filter}
              onValueChange={(value) => setFilter(value as "all" | "unread")}
            >
              <TabsList>
                <TabsTrigger value="all" className="gap-1.5">
                  All{" "}
                  <span className="text-[10px] text-muted-foreground">
                    {rows.length}
                  </span>
                </TabsTrigger>
                <TabsTrigger value="unread" className="gap-1.5">
                  Unread{" "}
                  <span className="text-[10px] text-muted-foreground">
                    {unread.length}
                  </span>
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <p className="text-[11.5px] text-muted-foreground">
              {visible.length === 0
                ? "Nothing in this view"
                : `${visible.length} update${visible.length === 1 ? "" : "s"}`}
            </p>
          </div>

          {visible.length > 0 ? (
            <div className="divide-y divide-border/70">
              {visible.map((notification) => {
                const Icon = notificationIcon(notification.type);
                return (
                  <article
                    key={notification._id}
                    className={cn(
                      "relative flex gap-3.5 px-4 py-5 sm:px-5",
                      !notification.readAt && "bg-[#1F5F8B]/[0.035]",
                    )}
                  >
                    {!notification.readAt && (
                      <span className="absolute inset-y-4 left-0 w-0.5 rounded-full bg-[#1F5F8B]" />
                    )}
                    <span
                      className={cn(
                        "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border",
                        notificationTone(notification.type),
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                        <h3
                          className={cn(
                            "text-[13px] leading-5",
                            !notification.readAt
                              ? "font-semibold"
                              : "font-medium",
                          )}
                        >
                          {notification.title}
                        </h3>
                        <span className="text-[10.5px] whitespace-nowrap text-muted-foreground">
                          {dateTime(notification.createdAt)}
                        </span>
                      </div>
                      {notification.body && (
                        <p className="mt-1 max-w-2xl text-[12px] leading-5 text-muted-foreground">
                          {notification.body}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-medium",
                            notification.priority === "critical"
                              ? "border-red-500/20 bg-red-500/[0.07] text-red-700 dark:text-red-400"
                              : notification.priority === "high"
                                ? "border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                                : "border-border bg-secondary/50 text-muted-foreground",
                          )}
                        >
                          <span
                            className={cn(
                              "size-1.5 rounded-full",
                              notification.priority === "critical"
                                ? "bg-red-600"
                                : notification.priority === "high"
                                  ? "bg-amber-500"
                                  : "bg-[#2F7D5F]",
                            )}
                          />
                          {notification.priority === "critical"
                            ? "Critical"
                            : notification.priority === "high"
                              ? "Needs attention"
                              : titleCase(notification.type)}
                        </span>

                        {notification.link && (
                          <Link
                            to={notification.link}
                            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#155F8D] transition-colors hover:text-[#0B6B4F] dark:text-[#8CCFF2] dark:hover:text-[#8CE6C3]"
                          >
                            Open record <ArrowUpRight className="size-3" />
                          </Link>
                        )}

                        <Button
                          variant="ghost"
                          size="sm"
                          className="ml-auto h-7 gap-1.5 px-2 text-[11px] text-muted-foreground"
                          onClick={() =>
                            notification.readAt
                              ? void markUnread({ id: notification._id })
                              : void markRead({ id: notification._id })
                          }
                        >
                          {notification.readAt ? (
                            <>
                              <Inbox className="size-3" /> Mark unread
                            </>
                          ) : (
                            <>
                              <Check className="size-3" /> Mark read
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <span className="flex size-11 items-center justify-center rounded-2xl border border-border bg-secondary/50 text-muted-foreground">
                <Bell className="size-5" />
              </span>
              <p className="font-display mt-4 text-[15px] font-semibold">
                {filter === "unread"
                  ? "You are up to date."
                  : "No notifications yet."}
              </p>
              <p className="mt-1 max-w-sm text-[12px] leading-5 text-muted-foreground">
                {filter === "unread"
                  ? "Every notification in your record has been read."
                  : "Assignments, approvals and position changes will appear here."}
              </p>
              {filter === "unread" && rows.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={() => setFilter("all")}
                >
                  View all notifications
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Panel
            title="Delivery preferences"
            description="Choose how high-priority notices can reach you outside the app."
          >
            <div className="space-y-1">
              {[
                {
                  key: "email" as const,
                  label: "Email",
                  detail: "Delivery to your account email",
                  icon: Mail,
                  disabled: false,
                },
                {
                  key: "sms" as const,
                  label: "SMS",
                  detail: "Requires a phone number on your profile",
                  icon: Smartphone,
                  disabled: !me?.user?.phone,
                },
                {
                  key: "whatsapp" as const,
                  label: "WhatsApp",
                  detail: "Requires a phone number on your profile",
                  icon: MessageCircle,
                  disabled: !me?.user?.phone,
                },
              ].map((channel) => {
                const Icon = channel.icon;
                return (
                  <div
                    key={channel.key}
                    className="flex items-center gap-3 border-b border-border/60 py-2.5 last:border-0"
                  >
                    <span className="flex size-8 items-center justify-center rounded-lg bg-secondary/60 text-muted-foreground">
                      <Icon className="size-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium">{channel.label}</p>
                      <p className="text-[10.5px] text-muted-foreground">
                        {channel.detail}
                      </p>
                    </div>
                    <Switch
                      checked={Boolean(preferences?.[channel.key])}
                      disabled={
                        !preferences ||
                        channel.disabled ||
                        access?.role === "reviewer"
                      }
                      onCheckedChange={async (checked) => {
                        if (!preferences) return;
                        try {
                          await updatePreferences({
                            email: preferences.email,
                            sms: preferences.sms,
                            whatsapp: preferences.whatsapp,
                            highPriorityOnly: preferences.highPriorityOnly,
                            [channel.key]: checked,
                          });
                          toast.success(`${channel.label} preference updated`);
                        } catch (error) {
                          toast.error(
                            error instanceof Error
                              ? error.message
                              : "Could not update preference",
                          );
                        }
                      }}
                    />
                  </div>
                );
              })}
              <div className="flex items-center gap-3 py-2.5">
                <span className="flex size-8 items-center justify-center rounded-lg bg-secondary/60 text-muted-foreground">
                  <Bell className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium">High-priority only</p>
                  <p className="text-[10.5px] text-muted-foreground">
                    Send external messages only for high and critical notices
                  </p>
                </div>
                <Switch
                  checked={Boolean(preferences?.highPriorityOnly)}
                  disabled={!preferences}
                  onCheckedChange={async (checked) => {
                    if (!preferences) return;
                    try {
                      await updatePreferences({
                        email: preferences.email,
                        sms: preferences.sms,
                        whatsapp: preferences.whatsapp,
                        highPriorityOnly: checked,
                      });
                      toast.success("Delivery preference updated");
                    } catch (error) {
                      toast.error(
                        error instanceof Error
                          ? error.message
                          : "Could not update preference",
                      );
                    }
                  }}
                />
              </div>
              <div className="flex items-center gap-3 border-t border-border/60 py-2.5">
                <span className="flex size-8 items-center justify-center rounded-lg bg-secondary/60 text-muted-foreground"><Bell className="size-3.5" /></span>
                <div className="min-w-0 flex-1"><p className="text-xs font-medium">In-app notifications</p><p className="text-[10.5px] text-muted-foreground">The bell, notification centre and home page</p></div>
                <Switch checked={preferences?.inApp ?? true} disabled={!preferences} onCheckedChange={async (checked) => { if (!preferences) return; try { await updatePreferences({ email: preferences.email, sms: preferences.sms, whatsapp: preferences.whatsapp, highPriorityOnly: preferences.highPriorityOnly, inApp: checked, dailyDigest: preferences.dailyDigest ?? false }); toast.success("In-app preference updated"); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update preference"); } }} />
              </div>
              <div className="flex items-center gap-3 border-t border-border/60 py-2.5">
                <span className="flex size-8 items-center justify-center rounded-lg bg-secondary/60 text-muted-foreground"><Mail className="size-3.5" /></span>
                <div className="min-w-0 flex-1"><p className="text-xs font-medium">Daily digest</p><p className="text-[10.5px] text-muted-foreground">A single summary email instead of individual alerts</p></div>
                <Switch checked={preferences?.dailyDigest ?? false} disabled={!preferences} onCheckedChange={async (checked) => { if (!preferences) return; try { await updatePreferences({ email: preferences.email, sms: preferences.sms, whatsapp: preferences.whatsapp, highPriorityOnly: preferences.highPriorityOnly, inApp: preferences.inApp ?? true, dailyDigest: checked }); toast.success("Digest preference updated"); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update preference"); } }} />
              </div>
            </div>
            <p className="mt-3 text-[10.5px] leading-4 text-muted-foreground">
              External delivery is queued and processed by the communications service.
              The digest is prepared from the notices you can already see.
            </p>
          </Panel>

          <Panel
            title="Account security"
            description="Protect approvals and administrative actions with an authenticator."
          >
            <MfaSelfService />
          </Panel>

          <Panel
            title="What appears here"
            description="Only updates tied to you or your position."
          >
            <ul className="space-y-3">
              {[
                "Department head, lead and member appointments",
                "Projects, events and tasks assigned to you",
                "Approvals waiting on your decision",
                "Invoice, contract, licence and compliance deadlines",
                "Access role changes and system ownership",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-[12px] leading-5 text-muted-foreground"
                >
                  <span className="mt-1 flex size-4 shrink-0 items-center justify-center rounded-full bg-[#0B6B4F]/10 text-[#0B6B4F] dark:text-[#8CE6C3]">
                    <Check className="size-2.5" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-5 rounded-xl border border-border/70 bg-secondary/35 px-3.5 py-3 text-[11.5px] leading-5 text-muted-foreground">
              Read state is stored per person. A notice sent to several people
              can be read by one person without clearing it for everyone else.
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
