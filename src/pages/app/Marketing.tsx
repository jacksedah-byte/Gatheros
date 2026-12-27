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
import { useQuery } from "convex/react";
import { ExternalLink, Eye, Megaphone, MousePointerClick, PenLine } from "lucide-react";

const SOCIAL_STUDIO = "https://studio.thegatheringandco.online";

export default function Marketing() {
  const campaigns = useQuery(api.records.list, { entity: "campaigns" });
  const content = useQuery(api.records.list, { entity: "marketingContent" });
  const events = useQuery(api.records.list, { entity: "events" });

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
        eyebrow="Module 13 · Social & communications"
        title="Social & communications"
        description="Social Studio is the company's social media system. Posts and campaigns are planned, approved and published there; this page shows what Social Studio sends to GatherOS, so departments can see it next to events and projects."
        actions={
          <Button asChild size="sm">
            <a href={SOCIAL_STUDIO} target="_blank" rel="noreferrer">
              Open Social Studio <ExternalLink className="ml-1 size-3.5" />
            </a>
          </Button>
        }
      />
      <Panel title="How this works">
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          Social Studio runs on its own at studio.thegatheringandco.online. When a post goes live, a post is scheduled or a
          campaign changes, Social Studio sends the update here and it appears below. To write, change, approve or publish
          anything, open Social Studio. Events from GatherOS are sent the other way, so the social team can plan coverage.
        </p>
      </Panel>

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
            readOnly
            emptyTitle="Nothing from Social Studio yet"
            emptyDescription="Posts appear here when Social Studio schedules or publishes them."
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
                {row.link ? (
                  <Button asChild size="sm" variant="outline">
                    <a href={String(row.link)} target="_blank" rel="noreferrer">View the post <ExternalLink className="ml-1 size-3.5" /></a>
                  </Button>
                ) : null}
                <Button asChild size="sm" variant="outline">
                  <a href={`${SOCIAL_STUDIO}/content`} target="_blank" rel="noreferrer">Open in Social Studio <ExternalLink className="ml-1 size-3.5" /></a>
                </Button>
              </div>
            )}
          />
        </TabsContent>

        <TabsContent value="campaigns" className="mt-3 space-y-3">
          <EntityManager
            entity="campaigns"
            readOnly
            emptyTitle="No campaigns from Social Studio yet"
            emptyDescription="Campaigns appear here when they are created or change status in Social Studio."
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
