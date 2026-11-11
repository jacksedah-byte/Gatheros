import {
  EntityManager,
  MetricTile,
  PageHeader,
  Panel,
  StatusPill,
  SummaryStrip,
  type FormField,
} from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import { date, num } from "@/lib/format";
import { opt } from "@/lib/options";
import { useMutation, useQuery } from "convex/react";
import { Eye, Megaphone, MousePointerClick, PenLine } from "lucide-react";
import { toast } from "sonner";

export default function Marketing() {
  const campaigns = useQuery(api.records.list, { entity: "campaigns" });
  const content = useQuery(api.records.list, { entity: "marketingContent" });
  const events = useQuery(api.records.list, { entity: "events" });
  const access = useQuery(api.admin.myAccess);
  const canWrite = Boolean(access?.modules.marketing.write);
  const update = useMutation(api.records.update);

  const eventOptions = (events ?? []).map((e) => ({
    value: e._id as string,
    label: e.title as string,
  }));
  const campaignOptions = (campaigns ?? []).map((c) => ({
    value: c._id as string,
    label: c.name as string,
  }));
  const campaignName = (id: unknown) =>
    campaignOptions.find((c) => c.value === String(id ?? ""))?.label ??
    "No campaign";

  const metrics = (campaigns ?? []).reduce(
    (acc, campaign) => ({
      reach: acc.reach + Number(campaign.reach ?? 0),
      engagement: acc.engagement + Number(campaign.engagement ?? 0),
      conversions: acc.conversions + Number(campaign.conversions ?? 0),
      spend: acc.spend + Number(campaign.spend ?? 0),
    }),
    { reach: 0, engagement: 0, conversions: 0, spend: 0 },
  );

  const campaignFields: FormField[] = [
    { key: "name", label: "Campaign name", required: true, full: true },
    { key: "objective", label: "Objective", full: true },
    {
      key: "channel",
      label: "Primary channel",
      type: "select",
      options: opt([
        "multi_channel",
        "social",
        "email",
        "press",
        "events",
        "internal",
      ]),
    },
    {
      key: "eventId",
      label: "Linked event",
      type: "select",
      options: eventOptions,
    },
    { key: "startDate", label: "Start date", type: "date" },
    { key: "endDate", label: "End date", type: "date" },
    { key: "budget", label: "Budget (KES)", type: "number" },
    { key: "spend", label: "Spend to date (KES)", type: "number" },
    { key: "reach", label: "Reach", type: "number" },
    { key: "engagement", label: "Engagement", type: "number" },
    { key: "conversions", label: "Conversions", type: "number" },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt(["planning", "active", "paused", "completed"]),
      defaultValue: "planning",
    },
  ];

  const contentFields: FormField[] = [
    { key: "title", label: "Content title", required: true, full: true },
    {
      key: "channel",
      label: "Channel",
      required: true,
      type: "select",
      options: opt([
        "linkedin",
        "instagram",
        "x",
        "email",
        "journal",
        "press",
        "whatsapp",
      ]),
    },
    {
      key: "campaignId",
      label: "Campaign",
      type: "select",
      options: campaignOptions,
    },
    { key: "format", label: "Format" },
    {
      key: "approvalStatus",
      label: "Approval status",
      type: "select",
      required: true,
      options: opt(["draft", "review", "approved", "published"]),
      defaultValue: "draft",
    },
    { key: "publishAt", label: "Publication date", type: "date" },
    { key: "link", label: "Published link" },
    { key: "reach", label: "Reach", type: "number" },
    { key: "engagement", label: "Engagement", type: "number" },
    { key: "clicks", label: "Clicks", type: "number" },
    { key: "registrations", label: "Registrations attributed", type: "number" },
    { key: "draft", label: "Draft / notes", type: "textarea" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 13 · Marketing & Communications"
        title="Marketing operations"
        description="Campaigns, content approvals and performance. Nothing publishes without review, and metrics come from the platform that recorded them."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Recorded reach"
          value={num(metrics.reach)}
          detail="Across campaigns with recorded analytics"
          icon={<Eye className="size-4" />}
        />
        <MetricTile
          label="Engagement"
          value={num(metrics.engagement)}
          detail="Likes, comments, saves and shares recorded"
        />
        <MetricTile
          label="Conversions"
          value={num(metrics.conversions)}
          detail="Registrations or leads attributed by campaign"
          icon={<MousePointerClick className="size-4" />}
        />
        <MetricTile
          label="Awaiting review"
          value={num(
            (content ?? []).filter((c) => c.approvalStatus === "review").length,
          )}
          detail={`${num((content ?? []).filter((c) => c.approvalStatus === "published").length)} published pieces`}
          tone={
            (content ?? []).some((c) => c.approvalStatus === "review")
              ? "warning"
              : "positive"
          }
          icon={<PenLine className="size-4" />}
        />
      </div>

      <Tabs defaultValue="content">
        <TabsList className="h-8">
          <TabsTrigger value="content" className="text-xs">
            Content calendar
          </TabsTrigger>
          <TabsTrigger value="campaigns" className="text-xs">
            Campaigns
          </TabsTrigger>
        </TabsList>

        <TabsContent value="content" className="mt-3">
          <EntityManager
            entity="marketingContent"
            singular="Content item"
            plural="Content"
            rows={content}
            fields={contentFields}
            filters={[
              {
                field: "approvalStatus",
                label: "Status",
                options: opt(["draft", "review", "approved", "published"]),
              },
            ]}
            columns={[
              {
                key: "title",
                header: "Content",
                render: (row) => (
                  <span className="font-medium">{row.title as string}</span>
                ),
              },
              {
                key: "channel",
                header: "Channel",
                render: (row) => <StatusPill value={row.channel as string} />,
              },
              {
                key: "campaignId",
                header: "Campaign",
                hideOnMobile: true,
                render: (row) => campaignName(row.campaignId),
              },
              {
                key: "publishAt",
                header: "Publish",
                render: (row) => date(row.publishAt as number),
              },
              {
                key: "approvalStatus",
                header: "Status",
                render: (row) => (
                  <StatusPill value={row.approvalStatus as string} />
                ),
              },
              {
                key: "reach",
                header: "Reach",
                align: "right",
                hideOnMobile: true,
                render: (row) => num(row.reach as number),
              },
            ]}
            detailExtra={(row) => (
              <div className="flex flex-wrap gap-2">
                {canWrite && row.approvalStatus === "draft" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await update({
                          entity: "marketingContent",
                          id: row._id,
                          values: { approvalStatus: "review" },
                        });
                        toast.success("Sent for review");
                      } catch (err) {
                        toast.error(
                          err instanceof Error
                            ? err.message
                            : "Could not update content",
                        );
                      }
                    }}
                  >
                    Submit for review
                  </Button>
                )}
                {canWrite && row.approvalStatus === "review" && (
                  <Button
                    size="sm"
                    onClick={async () => {
                      try {
                        await update({
                          entity: "marketingContent",
                          id: row._id,
                          values: { approvalStatus: "approved" },
                        });
                        toast.success("Content approved");
                      } catch (err) {
                        toast.error(
                          err instanceof Error
                            ? err.message
                            : "Could not approve content",
                        );
                      }
                    }}
                  >
                    Approve content
                  </Button>
                )}
                {canWrite && row.approvalStatus === "approved" && (
                  <Button
                    size="sm"
                    onClick={async () => {
                      try {
                        await update({
                          entity: "marketingContent",
                          id: row._id,
                          values: {
                            approvalStatus: "published",
                            publishAt: Date.now(),
                          },
                        });
                        toast.success("Marked published");
                      } catch (err) {
                        toast.error(
                          err instanceof Error
                            ? err.message
                            : "Could not publish content",
                        );
                      }
                    }}
                  >
                    Mark published
                  </Button>
                )}
              </div>
            )}
          />
        </TabsContent>

        <TabsContent value="campaigns" className="mt-3 space-y-3">
          <EntityManager
            entity="campaigns"
            singular="Campaign"
            plural="Campaigns"
            rows={campaigns}
            fields={campaignFields}
            columns={[
              {
                key: "name",
                header: "Campaign",
                render: (row) => (
                  <span className="font-medium">{row.name as string}</span>
                ),
              },
              { key: "channel", header: "Channel", hideOnMobile: true },
              {
                key: "budget",
                header: "Budget",
                align: "right",
                render: (row) => `KES ${num(row.budget as number)}`,
              },
              {
                key: "reach",
                header: "Reach",
                align: "right",
                render: (row) => num(row.reach as number),
              },
              {
                key: "conversions",
                header: "Conversions",
                align: "right",
                hideOnMobile: true,
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
            ]}
          />
          <Panel title="Marketing calendar" bodyClassName="p-0">
            <div className="divide-y divide-border">
              {(content ?? [])
                .filter((c) => c.publishAt)
                .sort((a, b) => Number(a.publishAt) - Number(b.publishAt))
                .map((item) => (
                  <div
                    key={item._id as string}
                    className="flex items-center gap-2 px-3 py-2 text-[11px]"
                  >
                    <span className="w-20 text-[11.5px] text-muted-foreground">
                      {date(item.publishAt as number, "d MMM")}
                    </span>
                    <Megaphone className="size-3 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">
                      {item.title as string}
                    </span>
                    <StatusPill value={item.approvalStatus as string} />
                  </div>
                ))}
              {(content ?? []).filter((c) => c.publishAt).length === 0 && (
                <p className="px-3 py-6 text-center text-[11.5px] text-muted-foreground">
                  No scheduled content.
                </p>
              )}
            </div>
          </Panel>
        </TabsContent>
      </Tabs>

      <SummaryStrip
        items={[
          {
            label: "Campaigns active",
            value: num(
              (campaigns ?? []).filter((c) => c.status === "active").length,
            ),
          },
          { label: "Recorded spend", value: `KES ${num(metrics.spend)}` },
          {
            label: "Content published",
            value: num(
              (content ?? []).filter((c) => c.approvalStatus === "published")
                .length,
            ),
          },
          {
            label: "Drafts",
            value: num(
              (content ?? []).filter((c) => c.approvalStatus === "draft")
                .length,
            ),
          },
          {
            label: "Press pieces",
            value: num(
              (content ?? []).filter((c) => c.channel === "press").length,
            ),
          },
        ]}
      />
    </div>
  );
}
