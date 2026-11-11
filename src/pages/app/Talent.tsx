import {
  EntityManager,
  MetricTile,
  PageHeader,
  StatusPill,
  SummaryStrip,
  type FormField,
} from "@/components/app/primitives";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import { KES, num } from "@/lib/format";
import { opt } from "@/lib/options";
import { useQuery } from "convex/react";
import { Mic2, Presentation, Star, Users } from "lucide-react";

export default function Talent() {
  const speakers = useQuery(api.records.list, { entity: "speakers" });
  const engagements = useQuery(api.records.list, { entity: "eventSpeakers" });
  const events = useQuery(api.records.list, { entity: "events" });

  const speakerOptions = (speakers ?? []).map((s) => ({
    value: s._id as string,
    label: s.name as string,
  }));
  const eventOptions = (events ?? []).map((e) => ({
    value: e._id as string,
    label: e.title as string,
  }));
  const speakerName = (id: unknown) =>
    speakerOptions.find((s) => s.value === String(id ?? ""))?.label ??
    "Speaker";
  const eventName = (id: unknown) =>
    eventOptions.find((e) => e.value === String(id ?? ""))?.label ?? "Event";

  const speakerFields: FormField[] = [
    { key: "name", label: "Full name", required: true },
    { key: "organisation", label: "Organisation" },
    { key: "position", label: "Position" },
    { key: "email", label: "Email", type: "email" },
    { key: "phone", label: "Phone" },
    { key: "location", label: "Location" },
    { key: "expertise", label: "Expertise", type: "tags" },
    { key: "topics", label: "Topics", full: true },
    { key: "fee", label: "Standard fee (KES)", type: "number" },
    {
      key: "travelRequirements",
      label: "Travel requirements",
      type: "textarea",
    },
    {
      key: "accommodation",
      label: "Accommodation requirements",
      type: "textarea",
    },
    {
      key: "consentStatus",
      label: "Consent & usage rights",
      type: "select",
      options: opt(["consent_recorded", "pending", "restricted"]),
    },
    { key: "presentationStatus", label: "Presentation status" },
    { key: "bio", label: "Biography", type: "textarea" },
  ];

  const engagementFields: FormField[] = [
    {
      key: "eventId",
      label: "Event",
      type: "select",
      required: true,
      options: eventOptions,
    },
    {
      key: "speakerId",
      label: "Speaker",
      type: "select",
      required: true,
      options: speakerOptions,
    },
    {
      key: "role",
      label: "Role",
      type: "select",
      required: true,
      options: opt(["speaker", "moderator", "panelist", "performer"]),
      defaultValue: "speaker",
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt(["identified", "invited", "confirmed", "declined"]),
      defaultValue: "invited",
    },
    { key: "fee", label: "Agreed fee (KES)", type: "number" },
    { key: "presentationStatus", label: "Presentation status" },
    { key: "briefSentAt", label: "Brief sent", type: "date" },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 10 · Speakers, Talent & Programme"
        title="Speaker & talent management"
        description="Speakers and talent with fees, confirmations, briefs and programme sessions on the same record."
        actions={
          <span className="text-[11.5px] text-muted-foreground">
            Consent and usage rights are recorded per speaker.
          </span>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Speakers"
          value={num(speakers?.length)}
          detail={`${num((speakers ?? []).filter((s) => s.consentStatus === "consent_recorded").length)} with recorded consent`}
          icon={<Mic2 className="size-4" />}
        />
        <MetricTile
          label="Confirmed engagements"
          value={num(
            (engagements ?? []).filter((e) => e.status === "confirmed").length,
          )}
          detail={`${engagements?.length ?? 0} total engagements`}
          icon={<Users className="size-4" />}
        />
        <MetricTile
          label="Awaiting confirmation"
          value={num(
            (engagements ?? []).filter((e) => e.status === "invited").length,
          )}
          detail="Invited but not confirmed"
          tone="warning"
        />
        <MetricTile
          label="Presentations submitted"
          value={num(
            (engagements ?? []).filter(
              (e) => e.presentationStatus === "submitted",
            ).length,
          )}
          detail={`${num((engagements ?? []).filter((e) => e.status === "confirmed" && e.presentationStatus !== "submitted").length)} confirmed speakers outstanding`}
          icon={<Presentation className="size-4" />}
        />
      </div>

      <Tabs defaultValue="speakers">
        <TabsList className="h-8">
          <TabsTrigger value="speakers" className="text-xs">
            Speakers
          </TabsTrigger>
          <TabsTrigger value="engagements" className="text-xs">
            Event engagements
          </TabsTrigger>
        </TabsList>

        <TabsContent value="speakers" className="mt-3">
          <EntityManager
            entity="speakers"
            singular="Speaker"
            plural="Speakers"
            rows={speakers}
            fields={speakerFields}
            columns={[
              {
                key: "name",
                header: "Speaker",
                render: (row) => (
                  <span className="font-medium">{row.name as string}</span>
                ),
              },
              { key: "organisation", header: "Organisation" },
              { key: "position", header: "Position", hideOnMobile: true },
              { key: "location", header: "Location", hideOnMobile: true },
              {
                key: "fee",
                header: "Fee",
                align: "right",
                render: (row) => KES(row.fee as number),
              },
              {
                key: "consentStatus",
                header: "Consent",
                render: (row) => (
                  <StatusPill value={row.consentStatus as string} />
                ),
              },
            ]}
            detailExtra={(row) => {
              const links = (engagements ?? []).filter(
                (e) => e.speakerId === row._id,
              );
              return (
                <div>
                  <p className="label-eyebrow mb-2 text-muted-foreground">
                    Engagement history
                  </p>
                  {links.map((link) => (
                    <div
                      key={link._id as string}
                      className="flex items-center gap-2 border-b border-border py-1.5 text-[11px] last:border-0"
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {eventName(link.eventId)}
                      </span>
                      <span className="text-[11.5px] text-muted-foreground">
                        {link.role as string}
                      </span>
                      <StatusPill value={link.status as string} />
                    </div>
                  ))}
                  {links.length === 0 && (
                    <p className="text-[11.5px] text-muted-foreground">
                      No event engagements recorded.
                    </p>
                  )}
                  <p className="mt-2 flex items-start gap-1.5 text-[11.5px] leading-4 text-muted-foreground">
                    <Star className="mt-0.5 size-3 shrink-0" /> Fee records are
                    for planning; payment happens through the finance workflow,
                    not this directory.
                  </p>
                </div>
              );
            }}
          />
        </TabsContent>

        <TabsContent value="engagements" className="mt-3">
          <EntityManager
            entity="eventSpeakers"
            singular="Engagement"
            plural="Engagements"
            rows={engagements}
            fields={engagementFields}
            filters={[
              {
                field: "status",
                label: "Status",
                options: opt([
                  "identified",
                  "invited",
                  "confirmed",
                  "declined",
                ]),
              },
            ]}
            columns={[
              {
                key: "speakerId",
                header: "Speaker",
                render: (row) => (
                  <span className="font-medium">
                    {speakerName(row.speakerId)}
                  </span>
                ),
              },
              {
                key: "eventId",
                header: "Event",
                render: (row) => eventName(row.eventId),
              },
              { key: "role", header: "Role" },
              {
                key: "fee",
                header: "Fee",
                align: "right",
                render: (row) => KES(row.fee as number),
              },
              {
                key: "presentationStatus",
                header: "Presentation",
                hideOnMobile: true,
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
            ]}
          />
        </TabsContent>
      </Tabs>

      <SummaryStrip
        items={[
          {
            label: "Speakers with topics",
            value: num(
              (speakers ?? []).filter((s) => Boolean(s.topics)).length,
            ),
          },
          {
            label: "Moderators",
            value: num(
              (engagements ?? []).filter((e) => e.role === "moderator").length,
            ),
          },
          {
            label: "Engagement fees",
            value: KES(
              (engagements ?? []).reduce((s, e) => s + Number(e.fee ?? 0), 0),
              true,
            ),
          },
          {
            label: "Briefs sent",
            value: num(
              (engagements ?? []).filter((e) => Boolean(e.briefSentAt)).length,
            ),
          },
          {
            label: "Declined",
            value: num(
              (engagements ?? []).filter((e) => e.status === "declined").length,
            ),
          },
        ]}
      />
    </div>
  );
}
