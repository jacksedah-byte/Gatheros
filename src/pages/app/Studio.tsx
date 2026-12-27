import { PageHeader, Panel, StatusPill } from "@/components/app/primitives";
import { PublicPageRenderer } from "@/components/public/PublicPageRenderer";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import {
  BRAND,
  DEFAULT_ORG,
  DEFAULT_THEME,
  DEFAULT_WATERMARK,
  STUDIO_BLOCK_LIBRARY,
  newBlock,
  type StudioBlock,
  type StudioPage,
  type StudioTheme,
  type WatermarkSettings,
} from "@/lib/studio-content";
import { dateTime, titleCase } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  Copy,
  Eye,
  Globe2,
  History,
  Image as ImageIcon,
  LayoutTemplate,
  Loader2,
  Palette,
  Plus,
  RefreshCcw,
  Save,
  Search,
  Settings2,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

type PageDoc = StudioPage & { _id: string; _creationTime: number; publishedVersion?: number };

const SLOTS = [
  ["primary_logo", "Primary logo", "/logo.png", "The main horizontal or stacked logo."],
  ["circular_logo", "Circular logo", "/logo.png", "Used for watermarks and compact marks."],
  ["reversed_logo", "Reversed logo", "/logo.png", "For dark backgrounds."],
  ["favicon_32", "Favicon 32", "/favicon-32.png", "The browser tab icon."],
  ["apple_touch_180", "Apple touch 180", "/apple-touch-icon.png", "iPhone and iPad home screen."],
  ["icon_192", "App icon 192", "/icon-192.png", "Installable app icon."],
  ["icon_512", "App icon 512", "/icon-512.png", "Installable app icon."],
  ["icon_maskable_512", "Maskable icon 512", "/icon-maskable-512.png", "Android adaptive icon."],
  ["email_header", "Email header", "/logo.png", "Used at the top of email templates."],
  ["social_share", "Social share (OG)", "", "Link previews and social cards."],
] as const;

const HELP_KEYS = [
  ["dashboard", "Home"],
  ["calendar", "Calendar"],
  ["crm", "Clients & CRM"],
  ["business-development", "Business Development"],
  ["projects", "Projects"],
  ["events", "Events & Production"],
  ["properties", "Event Properties"],
  ["talent", "Speakers & Talent"],
  ["finance", "Finance"],
  ["procurement", "Procurement"],
  ["suppliers", "Suppliers & Venues"],
  ["guests", "Guests & Registration"],
  ["marketing", "Social & comms"],
  ["portals", "Stakeholder portals"],
  ["people", "People & Workforce"],
  ["assets", "Assets & Inventory"],
  ["contracts", "Contracts & Legal"],
  ["risk", "Risk & Compliance"],
  ["mne", "Monitoring & Evaluation"],
  ["knowledge", "Knowledge & Documents"],
  ["cms", "CMS & Departments"],
  ["reports", "Reports"],
  ["intelligence", "Intelligence"],
  ["assistant", "Assistant"],
  ["notifications", "Notifications"],
  ["admin", "Administration"],
  ["studio", "Page builder"],
] as const;

function parseItems(value: string): Array<Record<string, string>> {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [title, body, meta] = line.split("|").map((part) => part.trim());
      return {
        title: title ?? "",
        ...(body ? { body } : {}),
        ...(meta ? { meta } : {}),
      };
    });
}

function formatItems(items?: Array<Record<string, string>>) {
  return (items ?? [])
    .map((item) => [item.title, item.body, item.meta].filter(Boolean).join(" | "))
    .join("\n");
}


export default function Studio() {
  const overview = useQuery(api.studio.studioOverview);
  const [tab, setTab] = useState("pages");

  if (overview === undefined) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
        <div className="h-96 animate-pulse rounded-2xl bg-secondary" />
      </div>
    );
  }

  const setting = <T,>(key: string, fallback: T): T =>
    (overview.settings.find((entry) => entry.key === key)?.value as T | undefined) ??
    fallback;
  const theme = setting<StudioTheme>("studio_theme", DEFAULT_THEME);
  const watermark = setting<WatermarkSettings>("studio_watermark", DEFAULT_WATERMARK);
  const org = setting("studio_org", DEFAULT_ORG);
  const nav = setting("studio_nav", { labels: {}, hidden: [], order: [], roleHidden: {} as Record<string, string[]> });
  const help = setting<Record<string, string>>("studio_help", {});
  const welcome = setting("studio_welcome", { title: "", body: "", steps: [] });
  const announcement = setting("studio_announcement", {
    active: false,
    message: "",
    link: "",
    roles: [] as string[],
    departments: [] as string[],
    startsAt: null as number | null,
    endsAt: null as number | null,
  });
  const footer = setting("studio_footer", {
    contactEmail: org.contactEmail,
    contactPhone: "",
    address: "Nairobi, Kenya",
    instagram: "",
    linkedin: "",
    note: "",
  });
  const options = setting("studio_options", {
    statuses: [] as string[],
    categories: [] as string[],
    types: [] as string[],
    departments: [] as string[],
  });
  const emailTemplates = setting<Record<string, unknown>>("studio_email_templates", {});

  return (
    <div className="space-y-5">
      <PageHeader
        title="Page builder"
        description="The Super Administrator's control room for the brand, public pages, theme, organisation wording and the public face of GatherOS."
        actions={
          <>
            <StatusPill value="published" label="Super Administrator" />
            <Button size="sm" variant="outline" asChild>
              <Link to="/" target="_blank">
                <Eye className="mr-1.5 size-3.5" /> View public site
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Public pages", overview.pages.filter((page) => page.kind !== "internal").length, "Draft and published"],
          ["Published", overview.pages.filter((page) => page.status === "published").length, "Visible to the intended audience"],
          ["Brand assets", overview.assets.length, "Current uploads across all slots"],
          ["Studio changes", overview.changes.length, "Audited edits, newest first"],
        ].map(([label, value, detail]) => (
          <div key={String(label)} className="rounded-2xl border border-border/80 bg-card p-4 panel-shadow">
            <p className="text-[10.5px] font-semibold text-muted-foreground">{label}</p>
            <p className="font-display mt-2 text-2xl font-semibold">{value}</p>
            <p className="mt-1 text-[10.5px] text-muted-foreground">{detail}</p>
          </div>
        ))}
      </div>

      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList className="h-auto flex-wrap justify-start gap-1 bg-secondary/50 p-1">
          <TabsTrigger value="pages" className="gap-1.5 text-[11.5px]"><LayoutTemplate className="size-3.5" /> Pages</TabsTrigger>
          <TabsTrigger value="brand" className="gap-1.5 text-[11.5px]"><ImageIcon className="size-3.5" /> Brand assets</TabsTrigger>
          <TabsTrigger value="watermark" className="gap-1.5 text-[11.5px]"><Globe2 className="size-3.5" /> Watermark</TabsTrigger>
          <TabsTrigger value="theme" className="gap-1.5 text-[11.5px]"><Palette className="size-3.5" /> Theme</TabsTrigger>
          <TabsTrigger value="content" className="gap-1.5 text-[11.5px]"><Settings2 className="size-3.5" /> OS content</TabsTrigger>
          <TabsTrigger value="media" className="gap-1.5 text-[11.5px]"><ImageIcon className="size-3.5" /> Media</TabsTrigger>
          <TabsTrigger value="org" className="gap-1.5 text-[11.5px]"><Users className="size-3.5" /> Organisation</TabsTrigger>
          <TabsTrigger value="history" className="gap-1.5 text-[11.5px]"><History className="size-3.5" /> Change history</TabsTrigger>
        </TabsList>

        <TabsContent value="pages">
          <PagesPanel pages={overview.pages as PageDoc[]} />
        </TabsContent>
        <TabsContent value="brand">
          <BrandPanel
            assets={overview.assets}
            assetUrls={overview.assetUrls}
            media={overview.media}
          />
        </TabsContent>
        <TabsContent value="watermark">
          <WatermarkPanel initial={watermark} />
        </TabsContent>
        <TabsContent value="theme">
          <ThemePanel initial={theme} />
        </TabsContent>
        <TabsContent value="content">
          <ContentPanel
            help={help}
            nav={nav}
            welcome={welcome}
            announcement={announcement}
            options={options}
            emailTemplates={emailTemplates}
          />
        </TabsContent>
        <TabsContent value="media">
          <MediaPanel media={overview.media} />
        </TabsContent>
        <TabsContent value="org">
          <OrganisationPanel initialOrg={org} initialFooter={footer} />
        </TabsContent>
        <TabsContent value="history">
          <HistoryPanel changes={overview.changes} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ───────────────────────────── Pages ───────────────────────────── */

function PagesPanel({ pages }: { pages: PageDoc[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(pages[0]?._id ?? null);
  const [createOpen, setCreateOpen] = useState(false);
  const createPage = useMutation(api.studio.createPage);
  const duplicatePage = useMutation(api.studio.duplicatePage);
  const archivePage = useMutation(api.studio.archivePage);
  const selected = pages.find((page) => page._id === selectedId) ?? pages[0] ?? null;

  const create = async (form: {
    title: string;
    slug: string;
    kind: "public" | "internal";
    seoTitle: string;
    seoDescription: string;
    showInNav: boolean;
    showInFooter: boolean;
  }) => {
    try {
      const id = await createPage({
        title: form.title,
        slug: form.slug,
        kind: form.kind,
        seoTitle: form.seoTitle,
        seoDescription: form.seoDescription,
        showInNav: form.showInNav,
        showInFooter: form.showInFooter,
        visibility: form.kind === "internal" ? "signed_in" : "public",
        roles: [],
        sections: [
          {
            ...newBlock("hero"),
            eyebrow: form.kind === "internal" ? "Internal guide" : "The Gathering & Co.",
            title: form.title,
            body: form.seoDescription || "Add a short introduction.",
            actions: [],
          },
        ],
      });
      setSelectedId(id as string);
      setCreateOpen(false);
      toast.success("Draft page created");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the page");
    }
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[300px_1fr]">
      <Panel
        title="Pages"
        description="Public pages and internal guides."
        actions={
          <Button size="sm" className="h-8 gap-1.5 text-[11px]" onClick={() => setCreateOpen(true)}>
            <Plus className="size-3.5" /> New
          </Button>
        }
        bodyClassName="p-2"
      >
        <div className="max-h-[720px] space-y-1 overflow-y-auto">
          {pages.map((page) => (
            <button
              key={page._id}
              type="button"
              onClick={() => setSelectedId(page._id)}
              className={cn(
                "w-full rounded-xl border px-3 py-3 text-left transition-colors",
                selected?._id === page._id
                  ? "border-primary/20 bg-primary/[0.06]"
                  : "border-transparent hover:bg-secondary/50",
              )}
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold">{page.title}</p>
                  <p className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">/{page.slug}</p>
                </div>
                <StatusPill value={page.status} />
              </div>
              <p className="mt-2 text-[10px] text-muted-foreground">
                {page.kind === "internal" ? "Internal page" : page.kind === "landing" ? "Home page" : "Public page"} · v{page.version}
              </p>
            </button>
          ))}
        </div>
      </Panel>

      {selected ? (
        <PageEditor
          key={selected._id}
          page={selected}
          onDuplicate={async () => {
            try {
              const id = await duplicatePage({ pageId: selected._id as never });
              setSelectedId(id as string);
              toast.success("Page duplicated");
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Could not duplicate");
            }
          }}
          onArchive={async () => {
            try {
              await archivePage({ pageId: selected._id as never });
              toast.success("Page archived");
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Could not archive");
            }
          }}
        />
      ) : (
        <Panel><p className="py-16 text-center text-xs text-muted-foreground">Create a page to begin.</p></Panel>
      )}
      <CreatePageDialog open={createOpen} onOpenChange={setCreateOpen} onCreate={create} />
    </div>
  );
}

function PageEditor({
  page,
  onDuplicate,
  onArchive,
}: {
  page: PageDoc;
  onDuplicate: () => void;
  onArchive: () => void;
}) {
  const updatePage = useMutation(api.studio.updatePage);
  const publishPage = useMutation(api.studio.publishPage);
  const [draft, setDraft] = useState<StudioPage>({
    title: page.title,
    slug: page.slug,
    kind: page.kind,
    status: page.status,
    seoTitle: page.seoTitle ?? "",
    seoDescription: page.seoDescription ?? "",
    showInNav: page.showInNav,
    showInFooter: page.showInFooter,
    visibility: page.visibility,
    roles: page.roles,
    sections: page.sections,
    version: page.version,
    updatedAt: page.updatedAt,
  });
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(page.sections[0]?.id ?? null);
  const [preview, setPreview] = useState(false);
  const [history, setHistory] = useState(false);
  const [busy, setBusy] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const block = draft.sections.find((section) => section.id === selectedBlockId) ?? null;

  const update = (patch: Partial<StudioPage>) => setDraft((value) => ({ ...value, ...patch }));
  const updateBlock = (patch: Partial<StudioBlock>) =>
    setDraft((value) => ({
      ...value,
      sections: value.sections.map((section) =>
        section.id === selectedBlockId ? { ...section, ...patch } : section,
      ),
    }));
  const moveBlock = (id: string, offset: number) => {
    const index = draft.sections.findIndex((section) => section.id === id);
    const target = index + offset;
    if (index < 0 || target < 0 || target >= draft.sections.length) return;
    const next = [...draft.sections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    update({ sections: next });
  };
  const removeBlock = (id: string) => {
    update({ sections: draft.sections.filter((section) => section.id !== id) });
    if (selectedBlockId === id) setSelectedBlockId(null);
  };
  const duplicateBlock = (id: string) => {
    const source = draft.sections.find((section) => section.id === id);
    if (!source) return;
    const copy = {
      ...source,
      id: `${source.type}-${Date.now().toString(36)}`,
      items: source.items ? [...source.items] : [],
      actions: source.actions ? [...source.actions] : [],
    };
    const index = draft.sections.findIndex((section) => section.id === id);
    const next = [...draft.sections];
    next.splice(index + 1, 0, copy);
    update({ sections: next });
    setSelectedBlockId(copy.id);
  };
  const save = async () => {
    setBusy(true);
    try {
      await updatePage({
        pageId: page._id as never,
        title: draft.title,
        slug: draft.slug,
        seoTitle: draft.seoTitle,
        seoDescription: draft.seoDescription,
        showInNav: draft.showInNav,
        showInFooter: draft.showInFooter,
        visibility: draft.visibility as "public" | "signed_in",
        roles: draft.roles,
        sections: draft.sections,
      });
      toast.success("Draft saved");
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const publish = async () => {
    const saved = await save();
    if (!saved) return;
    setBusy(true);
    try {
      await publishPage({ pageId: page._id as never });
      update({ status: "published" });
      toast.success("Published to the public site");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not publish");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel
      title={page.kind === "landing" ? "Home page" : titleCase(page.kind) + " page"}
      description={`Version ${page.version} · last saved ${dateTime(page.updatedAt)}`}
      actions={
        <>
          <Button size="sm" variant="outline" className="h-8 gap-1.5 text-[11px]" onClick={() => setHistory(true)}>
            <History className="size-3.5" /> History
          </Button>
          <Button size="sm" variant="outline" className="h-8 gap-1.5 text-[11px]" onClick={() => setPreview(true)}>
            <Eye className="size-3.5" /> Preview
          </Button>
          {page.kind !== "landing" && (
            <Button size="sm" variant="ghost" className="h-8 gap-1.5 text-[11px]" onClick={onDuplicate}>
              <Copy className="size-3.5" /> Duplicate
            </Button>
          )}
          {page.kind !== "landing" && (
            <Button size="sm" variant="ghost" className="h-8 gap-1.5 text-[11px] text-destructive" onClick={onArchive}>
              <Trash2 className="size-3.5" /> Archive
            </Button>
          )}
          <Button size="sm" variant="outline" className="h-8 gap-1.5 text-[11px]" onClick={() => void save()} disabled={busy}>
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />} Save
          </Button>
          <Button size="sm" className="h-8 gap-1.5 text-[11px]" onClick={() => void publish()} disabled={busy}>
            <Check className="size-3.5" /> Publish
          </Button>
        </>
      }
      bodyClassName="p-0"
    >
      <div className="grid gap-0 xl:grid-cols-[1fr_340px]">
        <div className="border-b border-border p-4 xl:border-r xl:border-b-0">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Page title">
              <Input value={draft.title} onChange={(event) => update({ title: event.target.value })} />
            </Field>
            <Field label="URL slug">
              <Input value={draft.slug} disabled={page.kind === "landing"} onChange={(event) => update({ slug: event.target.value })} />
            </Field>
            <Field label="SEO title" className="sm:col-span-2">
              <Input value={draft.seoTitle} onChange={(event) => update({ seoTitle: event.target.value })} />
            </Field>
            <Field label="SEO description" className="sm:col-span-2">
              <Textarea rows={2} value={draft.seoDescription} onChange={(event) => update({ seoDescription: event.target.value })} />
            </Field>
            <Field label="Visibility">
              <Select value={draft.visibility} onValueChange={(value) => update({ visibility: value as StudioPage["visibility"] })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="public">Anyone on the website</SelectItem>
                  <SelectItem value="signed_in">Signed-in team only</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <div className="flex items-end gap-5 pb-1">
              <label className="flex items-center gap-2 text-[11px] font-medium">
                <Switch checked={draft.showInNav} onCheckedChange={(value) => update({ showInNav: value })} /> Navigation
              </label>
              <label className="flex items-center gap-2 text-[11px] font-medium">
                <Switch checked={draft.showInFooter} onCheckedChange={(value) => update({ showInFooter: value })} /> Footer
              </label>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
            <div>
              <p className="text-[12px] font-semibold">Sections</p>
              <p className="text-[10.5px] text-muted-foreground">{draft.sections.length} blocks · drag-free ordering with the arrows</p>
            </div>
            <Button size="sm" variant="outline" className="h-8 gap-1.5 text-[11px]" onClick={() => setLibraryOpen(true)}>
              <Plus className="size-3.5" /> Add section
            </Button>
          </div>

          <div className="mt-3 space-y-1.5">
            {draft.sections.map((section, index) => (
              <div
                key={section.id}
                className={cn(
                  "flex items-center gap-2 rounded-xl border px-2.5 py-2 transition-colors",
                  selectedBlockId === section.id ? "border-primary/25 bg-primary/[0.045]" : "border-border/70",
                )}
              >
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setSelectedBlockId(section.id)}>
                  <span className="flex items-center gap-2">
                    <span className="w-5 font-mono text-[9.5px] text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                    <span className="truncate text-[11.5px] font-semibold">{section.title || titleCase(section.type)}</span>
                    {!section.visible && <StatusPill value="draft" label="Hidden" />}
                  </span>
                  <span className="mt-0.5 block pl-7 text-[10px] text-muted-foreground">{titleCase(section.type)}</span>
                </button>
                <button type="button" className="flex size-6 items-center justify-center rounded-md hover:bg-secondary" onClick={() => moveBlock(section.id, -1)} aria-label="Move up"><ArrowUp className="size-3" /></button>
                <button type="button" className="flex size-6 items-center justify-center rounded-md hover:bg-secondary" onClick={() => moveBlock(section.id, 1)} aria-label="Move down"><ArrowDown className="size-3" /></button>
                <Switch checked={section.visible} onCheckedChange={(value) => update({ sections: draft.sections.map((entry) => entry.id === section.id ? { ...entry, visible: value } : entry) })} aria-label="Show section" />
                <button type="button" className="flex size-6 items-center justify-center rounded-md hover:bg-secondary" onClick={() => duplicateBlock(section.id)} aria-label="Duplicate section"><Copy className="size-3" /></button>
                <button type="button" className="flex size-6 items-center justify-center rounded-md text-destructive hover:bg-destructive/10" onClick={() => removeBlock(section.id)} aria-label="Delete section"><Trash2 className="size-3" /></button>
              </div>
            ))}
            {draft.sections.length === 0 && (
              <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-[11px] text-muted-foreground">
                No sections yet. Add a block from the library.
              </div>
            )}
          </div>
        </div>

        <div className="p-4">
          {block ? (
            <BlockEditor block={block} update={updateBlock} />
          ) : (
            <div className="flex h-full min-h-64 flex-col items-center justify-center text-center">
              <LayoutTemplate className="size-6 text-muted-foreground/40" />
              <p className="mt-3 text-[12px] font-semibold">Select a section</p>
              <p className="mt-1 max-w-48 text-[10.5px] leading-4 text-muted-foreground">Choose a block on the left to edit its words, items and actions.</p>
            </div>
          )}
        </div>
      </div>

      <Dialog open={libraryOpen} onOpenChange={setLibraryOpen}>
        <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add a section</DialogTitle>
            <DialogDescription>Start with a block, then edit it on the right.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 sm:grid-cols-2">
            {STUDIO_BLOCK_LIBRARY.map(([type, label, description]) => (
              <button
                key={type}
                type="button"
                onClick={() => {
                  const next = newBlock(type);
                  update({ sections: [...draft.sections, next] });
                  setSelectedBlockId(next.id);
                  setLibraryOpen(false);
                }}
                className="rounded-xl border border-border p-3 text-left transition-colors hover:border-primary/25 hover:bg-secondary/40"
              >
                <p className="text-[12px] font-semibold">{label}</p>
                <p className="mt-1 text-[10.5px] leading-4 text-muted-foreground">{description}</p>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent className="h-[90vh] max-w-[95vw] overflow-y-auto p-0 sm:max-w-[1240px]">
          <DialogHeader className="sr-only"><DialogTitle>Preview</DialogTitle><DialogDescription>Preview of the current draft.</DialogDescription></DialogHeader>
          <PublicPageRenderer page={draft} />
        </DialogContent>
      </Dialog>
      <PageHistory page={page} open={history} onOpenChange={setHistory} />
    </Panel>
  );
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <Label className="mb-1.5 block text-[10.5px] font-semibold text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function MediaPicker({
  open,
  onOpenChange,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  onSelect: (media: { url: string; alt?: string }) => void;
}) {
  const media = useQuery(api.studio.mediaLibrary, open ? {} : "skip");
  const createUpload = useMutation(api.studio.createAssetUpload);
  const saveMedia = useMutation(api.studio.saveMedia);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    setBusy(true);
    try {
      const url = await createUpload({});
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!response.ok) throw new Error("The upload did not complete.");
      const body = (await response.json()) as { storageId?: string };
      if (!body.storageId) throw new Error("The uploaded file was not returned.");
      await saveMedia({
        storageId: body.storageId as never,
        label: file.name,
        alt: file.name,
      });
      toast.success("Image uploaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload the image");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[82vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Page media</DialogTitle>
          <DialogDescription>
            Upload an image or choose one already stored. The file is kept exactly as uploaded.
          </DialogDescription>
        </DialogHeader>
        <label className={cn("inline-flex h-9 w-fit cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 text-[11px] font-semibold hover:bg-secondary", busy && "pointer-events-none opacity-60")}>
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
          Upload image
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.currentTarget.value = "";
              if (file) void upload(file);
            }}
          />
        </label>
        <div className="grid gap-2 sm:grid-cols-3">
          {(media ?? []).map((item) => (
            <button
              key={item._id}
              type="button"
              className="overflow-hidden rounded-xl border border-border text-left transition-colors hover:border-primary/35 hover:bg-secondary/30"
              onClick={() => {
                if (!item.url) return;
                onSelect({ url: item.url, alt: item.alt ?? item.label });
                onOpenChange(false);
              }}
            >
              <div className="flex h-24 items-center justify-center bg-secondary/30 p-2">
                {item.url ? <img src={item.url} alt={item.alt ?? item.label} className="max-h-full max-w-full object-contain" /> : <ImageIcon className="size-5 text-muted-foreground" />}
              </div>
              <p className="truncate px-2 py-2 text-[10px] font-semibold">{item.label}</p>
            </button>
          ))}
        </div>
        {media && media.length === 0 && (
          <p className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-[11px] text-muted-foreground">
            No page images yet. Upload the first one above.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

function BlockEditor({ block, update }: { block: StudioBlock; update: (patch: Partial<StudioBlock>) => void }) {
  const points = typeof block.settings?.points === "string" ? block.settings.points : "";
  const glossary = typeof block.settings?.glossary === "string" ? block.settings.glossary : "";
  const collapsible = block.settings?.collapsible === true;
  const [mediaOpen, setMediaOpen] = useState(false);
  return (
    <div className="space-y-3">
      <div>
        <p className="text-[11px] font-semibold">Section content</p>
        <p className="text-[10px] text-muted-foreground">Changes save when you press Save.</p>
      </div>
      <Field label="Eyebrow"><Input value={block.eyebrow ?? ""} onChange={(event) => update({ eyebrow: event.target.value })} /></Field>
      <Field label="Heading"><Textarea rows={2} value={block.title ?? ""} onChange={(event) => update({ title: event.target.value })} /></Field>
      <Field label="Body"><Textarea rows={4} value={block.body ?? ""} onChange={(event) => update({ body: event.target.value })} /></Field>
      {(block.type === "text_image" || block.type === "contact") && (
        <Field label="Key points (separate with |)">
          <Textarea rows={3} value={points} onChange={(event) => update({ settings: { ...(block.settings ?? {}), points: event.target.value } })} />
        </Field>
      )}
      {block.type === "text_image" && (
        <label className="flex items-center gap-2 text-[11px] font-medium">
          <Switch checked={collapsible} onCheckedChange={(value) => update({ settings: { ...(block.settings ?? {}), collapsible: value } })} />
          Collapsible section
        </label>
      )}
      {block.type === "faq" && (
        <Field label="Glossary (Term | meaning, one per line)">
          <Textarea rows={4} value={glossary} onChange={(event) => update({ settings: { ...(block.settings ?? {}), glossary: event.target.value } })} />
        </Field>
      )}
      <Field label={block.type === "faq" ? "Questions (Question | answer)" : "Items (Title | body | audience, one per line)"}>
        <Textarea
          rows={block.type === "module_table" ? 8 : 6}
          value={formatItems(block.items)}
          onChange={(event) => update({ items: parseItems(event.target.value) })}
        />
      </Field>
      <Field label="First action label"><Input value={block.actions?.[0]?.label ?? ""} onChange={(event) => update({ actions: [{ label: event.target.value, href: block.actions?.[0]?.href ?? "/auth?returnTo=/dashboard" }] })} /></Field>
      <Field label="First action link"><Input value={block.actions?.[0]?.href ?? ""} onChange={(event) => update({ actions: [{ label: block.actions?.[0]?.label ?? "Learn more", href: event.target.value }] })} /></Field>
      {(block.type === "text_image" || block.type === "video") && (
        <>
          <Field label="Image or video URL">
            <div className="flex gap-1.5">
              <Input value={block.imageUrl ?? ""} onChange={(event) => update({ imageUrl: event.target.value })} placeholder={block.type === "video" ? "https://… embed URL" : "Paste a media URL"} />
              {block.type === "text_image" && (
                <Button type="button" size="sm" variant="outline" className="h-9 shrink-0 px-2 text-[10px]" onClick={() => setMediaOpen(true)}>
                  <ImageIcon className="mr-1 size-3" /> Media
                </Button>
              )}
            </div>
          </Field>
          <Field label="Image description"><Input value={block.imageAlt ?? ""} onChange={(event) => update({ imageAlt: event.target.value })} /></Field>
          {block.type === "text_image" && (
            <MediaPicker
              open={mediaOpen}
              onOpenChange={setMediaOpen}
              onSelect={(media) => update({ imageUrl: media.url, imageAlt: media.alt ?? "" })}
            />
          )}
        </>
      )}
      <label className="flex items-center gap-2 text-[11px] font-medium">
        <Switch checked={block.visible} onCheckedChange={(value) => update({ visible: value })} /> Show this section
      </label>
    </div>
  );
}

function PageHistory({ page, open, onOpenChange }: { page: PageDoc; open: boolean; onOpenChange: (value: boolean) => void }) {
  const versions = useQuery(api.studio.pageVersions, open ? { pageId: page._id as never } : "skip");
  const restore = useMutation(api.studio.restorePageVersion);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>Page history</DialogTitle><DialogDescription>Every saved version. Restoring creates a new version, so nothing is lost.</DialogDescription></DialogHeader>
        <div className="divide-y divide-border rounded-xl border border-border">
          {(versions ?? []).map((version) => (
            <div key={version._id} className="flex items-center gap-3 px-4 py-3">
              <span className="font-mono text-[10px] text-muted-foreground">v{version.version}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11.5px] font-semibold">{(version.snapshot as StudioPage).title}</p>
                <p className="text-[10px] text-muted-foreground">{dateTime(version.createdAt)}</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[10.5px]"
                onClick={async () => {
                  try {
                    await restore({ pageId: page._id as never, versionId: version._id as never });
                    toast.success(`Restored version ${version.version}`);
                    onOpenChange(false);
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Could not restore");
                  }
                }}
              >
                Restore
              </Button>
            </div>
          ))}
          {versions && versions.length === 0 && <p className="px-4 py-8 text-center text-[11px] text-muted-foreground">No saved versions yet.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CreatePageDialog({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  onCreate: (form: { title: string; slug: string; kind: "public" | "internal"; seoTitle: string; seoDescription: string; showInNav: boolean; showInFooter: boolean }) => void;
}) {
  const [form, setForm] = useState({ title: "", slug: "", kind: "public" as "public" | "internal", seoTitle: "", seoDescription: "", showInNav: false, showInFooter: false });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Create a page</DialogTitle><DialogDescription>Drafts stay private until you publish them.</DialogDescription></DialogHeader>
        <div className="space-y-3">
          <Field label="Title"><Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value, slug: event.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") })} /></Field>
          <Field label="URL slug"><Input value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} /></Field>
          <Field label="Page type">
            <Select value={form.kind} onValueChange={(value) => setForm({ ...form, kind: value as "public" | "internal" })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="public">Public website page</SelectItem><SelectItem value="internal">Internal GatherOS page</SelectItem></SelectContent>
            </Select>
          </Field>
          <Field label="SEO description"><Textarea rows={3} value={form.seoDescription} onChange={(event) => setForm({ ...form, seoDescription: event.target.value })} /></Field>
          <div className="flex gap-5">
            <label className="flex items-center gap-2 text-[11px]"><Switch checked={form.showInNav} onCheckedChange={(value) => setForm({ ...form, showInNav: value })} /> Show in navigation</label>
            <label className="flex items-center gap-2 text-[11px]"><Switch checked={form.showInFooter} onCheckedChange={(value) => setForm({ ...form, showInFooter: value })} /> Show in footer</label>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button size="sm" disabled={!form.title.trim()} onClick={() => onCreate(form)}>Create draft</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────────────────────── Brand ───────────────────────────── */

function BrandPanel({
  assets,
  assetUrls,
  media,
}: {
  assets: Array<{ slot: string; label: string; url: string | null; createdAt: number; assetId: string }>;
  assetUrls: Record<string, string>;
  media: Array<{ slot: string; label: string; url: string | null; createdAt: number; alt?: string }>;
}) {
  const createUpload = useMutation(api.studio.createAssetUpload);
  const saveAsset = useMutation(api.studio.saveAsset);
  const [busy, setBusy] = useState<string | null>(null);
  const [historySlot, setHistorySlot] = useState<string | null>(null);

  const upload = async (slot: string, file: File) => {
    setBusy(slot);
    try {
      const url = await createUpload({});
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": file.type }, body: file });
      if (!response.ok) throw new Error("The upload did not complete.");
      const body = (await response.json()) as { storageId?: string };
      if (!body.storageId) throw new Error("The uploaded file was not returned.");
      await saveAsset({ slot, storageId: body.storageId as never, alt: file.name });
      toast.success("Brand asset updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload the asset");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Panel title="Brand assets" description="Files are stored exactly as uploaded. There is no cropping, resizing or recolouring. Older versions remain available for rollback.">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {SLOTS.map(([slot, label, fallback, description]) => {
            const current = assetUrls[slot] ?? (fallback || null);
            return (
              <div key={slot} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <div><p className="text-[11.5px] font-semibold">{label}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{description}</p></div>
                  <StatusPill value={current ? "active" : "draft"} label={current ? "Set" : "Not set"} />
                </div>
                <div className="mt-4 flex h-24 items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-secondary/30 p-3">
                  {current ? <img src={current} alt={label} className="max-h-full max-w-full object-contain" /> : <ImageIcon className="size-6 text-muted-foreground/40" />}
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  <label className={cn("inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-border px-2 text-[10px] font-semibold hover:bg-secondary", busy === slot && "pointer-events-none opacity-60")}>
                    {busy === slot ? <Loader2 className="size-3 animate-spin" /> : <Upload className="size-3" />} Upload
                    <input type="file" accept="image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(slot, file); event.currentTarget.value = ""; }} />
                  </label>
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-[10px]" onClick={() => setHistorySlot(slot)}>History</Button>
                  {fallback && <span className="ml-auto text-[9px] text-muted-foreground">Fallback</span>}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-5 rounded-xl border border-border/70 bg-secondary/30 p-4 text-[10.5px] leading-5 text-muted-foreground">
          Favicon, Apple touch icon, app manifest icons and social sharing metadata update from these slots. If a slot is empty, the existing file in <code>/public</code> is used. No generated or placeholder logos are created.
        </div>
      </Panel>
      <AssetHistoryDialog slot={historySlot} onClose={() => setHistorySlot(null)} />
      {media.length > 0 && <p className="mt-3 text-[10px] text-muted-foreground">{assets.length} current brand slot{assets.length === 1 ? "" : "s"} · {media.length} stored versions in the media library.</p>}
    </>
  );
}

function AssetHistoryDialog({ slot, onClose }: { slot: string | null; onClose: () => void }) {
  const versions = useQuery(api.studio.assetVersions, slot ? { slot } : "skip");
  const rollback = useMutation(api.studio.rollbackAsset);
  return (
    <Dialog open={Boolean(slot)} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>Asset history</DialogTitle><DialogDescription>Every upload is kept. Restoring a version makes a new current version.</DialogDescription></DialogHeader>
        <div className="divide-y divide-border rounded-xl border border-border">
          {(versions ?? []).map((version, index) => (
            <div key={version._id} className="flex items-center gap-3 p-3">
              <div className="flex size-12 items-center justify-center overflow-hidden rounded-lg bg-secondary/40"><img src={version.url ?? ""} alt={version.label} className="max-h-full max-w-full object-contain" /></div>
              <div className="min-w-0 flex-1"><p className="text-[11px] font-semibold">{index === 0 ? "Current" : `Version ${versions!.length - index}`}</p><p className="text-[10px] text-muted-foreground">{dateTime(version.createdAt)}</p></div>
              <Button size="sm" variant="outline" className="h-7 text-[10px]" disabled={index === 0} onClick={async () => { try { await rollback({ assetId: version._id as never }); toast.success("Asset restored"); onClose(); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not restore"); } }}>Restore</Button>
            </div>
          ))}
          {versions && versions.length === 0 && <p className="px-3 py-8 text-center text-[11px] text-muted-foreground">No uploads yet.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────────────────────── Watermark and theme ───────────────────────────── */

function WatermarkPanel({ initial }: { initial: WatermarkSettings }) {
  const update = useMutation(api.studio.updateWatermark);
  const [value, setValue] = useState(initial);
  const placements: Array<[keyof WatermarkSettings["placements"], string]> = [
    ["landing_os", "Landing sections that describe GatherOS"],
    ["sign_in", "Sign-in page"],
    ["portal", "Client and supplier portals"],
    ["empty_states", "Empty states"],
    ["reports", "Printed and exported reports"],
    ["about", "About GatherOS pages"],
    ["signing", "Document signing pages"],
  ];
  return (
    <Panel title="Circular logo watermark" description="Only the uploaded circular mark is used. The watermark sits behind content and never contains text.">
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <label className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
            <span><span className="block text-[12px] font-semibold">Watermark enabled</span><span className="text-[10.5px] text-muted-foreground">Turn every placement off without deleting the setting.</span></span>
            <Switch checked={value.enabled} onCheckedChange={(enabled) => setValue({ ...value, enabled })} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={`Opacity · ${value.opacity}%`}><input type="range" min={0} max={12} step={1} value={value.opacity} onChange={(event) => setValue({ ...value, opacity: Number(event.target.value) })} className="w-full accent-[#33CC7A]" /></Field>
            <Field label={`Size · ${value.size}px`}><input type="range" min={80} max={640} step={10} value={value.size} onChange={(event) => setValue({ ...value, size: Number(event.target.value) })} className="w-full accent-[#33CC7A]" /></Field>
          </div>
          <Field label="Position">
            <Select value={value.position} onValueChange={(position) => setValue({ ...value, position: position as WatermarkSettings["position"] })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="centre">Centre</SelectItem><SelectItem value="bottom-right">Bottom right</SelectItem><SelectItem value="behind-heading">Behind heading</SelectItem></SelectContent>
            </Select>
          </Field>
          <div>
            <p className="mb-2 text-[10.5px] font-semibold text-muted-foreground">Show on</p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {placements.map(([key, label]) => (
                <label key={key} className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-[10.5px]">
                  {label}
                  <Switch checked={value.placements[key]} onCheckedChange={(checked) => setValue({ ...value, placements: { ...value.placements, [key]: checked } })} />
                </label>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={async () => { try { await update({ watermark: value }); toast.success("Watermark saved"); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save"); } }}><Save className="mr-1.5 size-3.5" /> Save watermark</Button>
            <Button size="sm" variant="outline" onClick={() => setValue(DEFAULT_WATERMARK)}><RefreshCcw className="mr-1.5 size-3.5" /> Brand default</Button>
          </div>
        </div>
        <div className="relative flex min-h-80 items-center justify-center overflow-hidden rounded-2xl border border-border bg-[#172C42] p-8 text-center text-white">
          <img src="/logo.png" alt="" className="absolute right-3 bottom-2 w-52 opacity-[0.05]" />
          <div className="relative z-10"><p className="text-[9px] font-bold tracking-[0.18em] text-[#33CC7A] uppercase">Preview</p><p className="font-display mt-3 text-2xl font-semibold">Good things happen when people come together.</p><p className="mt-2 text-[11px] text-white/50">The watermark stays behind the words, at a readable level.</p></div>
        </div>
      </div>
    </Panel>
  );
}

function ThemePanel({ initial }: { initial: StudioTheme }) {
  const update = useMutation(api.studio.updateTheme);
  const [value, setValue] = useState(initial);
  const colour = (key: keyof Pick<StudioTheme, "navy" | "green" | "deepNavy" | "paper" | "sand">, label: string) => (
    <Field key={key} label={label}>
      <div className="flex items-center gap-2 rounded-lg border border-border px-2 py-1.5">
        <input type="color" value={value[key]} onChange={(event) => setValue({ ...value, [key]: event.target.value })} className="size-7 cursor-pointer rounded border-0 bg-transparent p-0" />
        <Input value={value[key]} onChange={(event) => setValue({ ...value, [key]: event.target.value })} className="h-7 border-0 bg-transparent px-1 font-mono text-[10.5px]" />
      </div>
    </Field>
  );
  return (
    <Panel title="Theme" description="Brand tokens used by the public site and Studio preview. Montserrat is the only font family.">
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="grid gap-3 sm:grid-cols-2">
          {colour("navy", "Navy · primary and headings")}
          {colour("green", "Green · accent and success")}
          {colour("deepNavy", "Deep navy · dark sections")}
          {colour("paper", "Paper · page background")}
          {colour("sand", "Sand · cards and dividers")}
          <Field label="Corner radius"><Input value={value.radius} onChange={(event) => setValue({ ...value, radius: event.target.value })} /></Field>
          <label className="flex items-center justify-between rounded-lg border border-border px-3 py-2 sm:col-span-2"><span className="text-[11px] font-semibold">Offer dark mode</span><Switch checked={value.darkMode} onCheckedChange={(darkMode) => setValue({ ...value, darkMode })} /></label>
          <div className="flex gap-2 sm:col-span-2">
            <Button size="sm" onClick={async () => { try { await update({ theme: value }); toast.success("Theme saved"); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save"); } }}><Save className="mr-1.5 size-3.5" /> Save theme</Button>
            <Button size="sm" variant="outline" onClick={() => setValue(DEFAULT_THEME)}><RefreshCcw className="mr-1.5 size-3.5" /> Reset to brand defaults</Button>
          </div>
        </div>
        <div style={{ background: value.paper, borderRadius: value.radius }} className="border border-border p-5">
          <div style={{ background: value.deepNavy, borderRadius: value.radius }} className="p-5 text-white"><p style={{ color: value.green }} className="text-[9px] font-bold tracking-[0.16em] uppercase">The Gathering & Co.</p><p className="font-display mt-2 text-2xl font-semibold">A live preview of your brand.</p><p className="mt-2 text-[11px] text-white/55">Navy structure, green signal, paper breathing room.</p></div>
          <div style={{ background: value.sand, borderRadius: value.radius }} className="mt-3 p-4"><p style={{ color: value.navy }} className="text-[12px] font-semibold">Sand panel</p><p style={{ color: value.navy }} className="mt-1 text-[10.5px] opacity-60">Cards and dividers use a quieter surface.</p></div>
          <button type="button" style={{ background: value.green, color: value.deepNavy, borderRadius: value.radius }} className="mt-3 h-9 w-full text-[11px] font-bold">Primary action</button>
        </div>
      </div>
    </Panel>
  );
}

/* ───────────────────────────── OS content and organisation ───────────────────────────── */

function ContentPanel({
  help,
  nav,
  welcome,
  announcement,
  options,
  emailTemplates,
}: {
  help: Record<string, string>;
  nav: { labels: Record<string, string>; hidden: string[]; order: string[]; roleHidden: Record<string, string[]> };
  welcome: { title: string; body: string; steps: Array<{ title: string; body: string }> };
  announcement: { active: boolean; message: string; link: string; roles: string[]; departments: string[]; startsAt: number | null; endsAt: number | null };
  options: { statuses: string[]; categories: string[]; types: string[]; departments: string[] };
  emailTemplates: Record<string, unknown>;
}) {
  const updateSetting = useMutation(api.studio.updateSetting);
  const testAnnouncement = useMutation(api.studio.sendAnnouncementTest);
  const [helpDraft, setHelpDraft] = useState(help);
  const [navDraft, setNavDraft] = useState(nav);
  const [welcomeDraft, setWelcomeDraft] = useState(welcome);
  const [noticeDraft, setNoticeDraft] = useState(announcement);
  const [optionsDraft, setOptionsDraft] = useState(options);
  const [emailDraft, setEmailDraft] = useState(JSON.stringify(emailTemplates, null, 2));

  const save = async (key: string, value: unknown, label: string) => {
    try { await updateSetting({ key, value }); toast.success(`${label} saved`); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save"); }
  };

  return (
    <div className="space-y-4">
      <Panel title="Page help" description="The “What is this page?” button on every module reads this text." actions={<Button size="sm" className="h-8 text-[11px]" onClick={() => void save("studio_help", helpDraft, "Help text")}><Save className="mr-1.5 size-3.5" /> Save help</Button>}>
        <div className="grid max-h-[520px] gap-2 overflow-y-auto pr-1 md:grid-cols-2">
          {HELP_KEYS.map(([key, label]) => (
            <Field key={key} label={label}><Textarea rows={3} value={helpDraft[key] ?? ""} onChange={(event) => setHelpDraft({ ...helpDraft, [key]: event.target.value })} /></Field>
          ))}
        </div>
      </Panel>

      <Panel title="Announcement banner" description="Shown on the role-based home page to the selected audience for the selected dates." actions={<Button size="sm" variant="outline" className="h-8 text-[11px]" onClick={async () => { try { await testAnnouncement(); toast.success("Test notification sent"); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not send"); } }}>Send test</Button>}>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="flex items-center justify-between rounded-xl border border-border px-3 py-2 md:col-span-2"><span className="text-[11px] font-semibold">Banner active</span><Switch checked={noticeDraft.active} onCheckedChange={(active) => setNoticeDraft({ ...noticeDraft, active })} /></label>
          <Field label="Message" className="md:col-span-2"><Textarea rows={2} value={noticeDraft.message} onChange={(event) => setNoticeDraft({ ...noticeDraft, message: event.target.value })} /></Field>
          <Field label="Link"><Input value={noticeDraft.link} onChange={(event) => setNoticeDraft({ ...noticeDraft, link: event.target.value })} placeholder="/events" /></Field>
          <Field label="Audience roles (comma separated, blank = everyone)"><Input value={noticeDraft.roles.join(", ")} onChange={(event) => setNoticeDraft({ ...noticeDraft, roles: event.target.value.split(",").map((value) => value.trim()).filter(Boolean) })} /></Field>
          <Field label="Audience departments (IDs, blank = every department)"><Input value={noticeDraft.departments.join(", ")} onChange={(event) => setNoticeDraft({ ...noticeDraft, departments: event.target.value.split(",").map((value) => value.trim()).filter(Boolean) })} /></Field>
          <Field label="Start"><Input type="date" value={noticeDraft.startsAt ? new Date(noticeDraft.startsAt).toISOString().slice(0, 10) : ""} onChange={(event) => setNoticeDraft({ ...noticeDraft, startsAt: event.target.value ? new Date(`${event.target.value}T00:00:00`).getTime() : null })} /></Field>
          <Field label="End"><Input type="date" value={noticeDraft.endsAt ? new Date(noticeDraft.endsAt).toISOString().slice(0, 10) : ""} onChange={(event) => setNoticeDraft({ ...noticeDraft, endsAt: event.target.value ? new Date(`${event.target.value}T23:59:59`).getTime() : null })} /></Field>
          <Button size="sm" className="w-fit" onClick={() => void save("studio_announcement", noticeDraft, "Announcement")}><Save className="mr-1.5 size-3.5" /> Save announcement</Button>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Navigation labels" description="Rename or hide navigation items. Order uses the destination paths." actions={<Button size="sm" className="h-8 text-[11px]" onClick={() => void save("studio_nav", navDraft, "Navigation")}><Save className="mr-1.5 size-3.5" /> Save</Button>}>
          <Field label="Labels (one per line: path | label)">
            <Textarea rows={5} value={Object.entries(navDraft.labels).map(([path, label]) => `${path} | ${label}`).join("\n")} onChange={(event) => { const labels: Record<string, string> = {}; for (const line of event.target.value.split("\n")) { const [path, label] = line.split("|").map((value) => value.trim()); if (path && label) labels[path] = label; } setNavDraft({ ...navDraft, labels }); }} placeholder="/projects | Delivery" />
          </Field>
          <Field label="Hidden paths (comma separated)"><Input value={navDraft.hidden.join(", ")} onChange={(event) => setNavDraft({ ...navDraft, hidden: event.target.value.split(",").map((value) => value.trim()).filter(Boolean) })} placeholder="/assets, /talent" /></Field>
          <Field label="Order (comma separated paths)"><Input value={navDraft.order.join(", ")} onChange={(event) => setNavDraft({ ...navDraft, order: event.target.value.split(",").map((value) => value.trim()).filter(Boolean) })} placeholder="/dashboard, /calendar" /></Field>
          <Field label="Hidden for a role (role | path, path)">
            <Textarea
              rows={4}
              value={Object.entries(navDraft.roleHidden ?? {}).map(([role, paths]) => `${role} | ${paths.join(", ")}`).join("\n")}
              onChange={(event) => {
                const roleHidden: Record<string, string[]> = {};
                for (const line of event.target.value.split("\n")) {
                  const [role, paths] = line.split("|").map((value) => value.trim());
                  if (role && paths) roleHidden[role] = paths.split(",").map((value) => value.trim()).filter(Boolean);
                }
                setNavDraft({ ...navDraft, roleHidden });
              }}
              placeholder="freelancer | /finance, /people"
            />
          </Field>
        </Panel>

        <Panel title="Welcome tour" description="The guided tour that starts on a person's first sign-in and points out each part of the screen. The title and introduction open it. Any steps below that you change are added near the end as notes from the team. Everyone can replay tours from the Help menu." actions={<Button size="sm" className="h-8 text-[11px]" onClick={() => void save("studio_welcome", welcomeDraft, "Welcome tour")}><Save className="mr-1.5 size-3.5" /> Save</Button>}>
          <Field label="Title"><Input value={welcomeDraft.title} onChange={(event) => setWelcomeDraft({ ...welcomeDraft, title: event.target.value })} /></Field>
          <Field label="Introduction"><Textarea rows={2} value={welcomeDraft.body} onChange={(event) => setWelcomeDraft({ ...welcomeDraft, body: event.target.value })} /></Field>
          <Field label="Notes from the team (title | text, one per line)"><Textarea rows={7} value={welcomeDraft.steps.map((step) => `${step.title} | ${step.body}`).join("\n")} onChange={(event) => setWelcomeDraft({ ...welcomeDraft, steps: parseItems(event.target.value).map((item) => ({ title: item.title, body: item.body ?? "" })) })} /></Field>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Dropdown options" description="Statuses, categories, types and departments used in forms." actions={<Button size="sm" className="h-8 text-[11px]" onClick={() => void save("studio_options", optionsDraft, "Options")}><Save className="mr-1.5 size-3.5" /> Save</Button>}>
          {(["statuses", "categories", "types", "departments"] as const).map((key) => (
            <Field key={key} label={titleCase(key)}><Textarea rows={3} value={optionsDraft[key].join(", ")} onChange={(event) => setOptionsDraft({ ...optionsDraft, [key]: event.target.value.split(",").map((value) => value.trim()).filter(Boolean) })} /></Field>
          ))}
        </Panel>
        <Panel title="Email and notification templates" description="Advanced JSON for template wording. Invalid JSON is rejected by the server." actions={<Button size="sm" className="h-8 text-[11px]" onClick={() => { try { const parsed = JSON.parse(emailDraft) as Record<string, unknown>; void save("studio_email_templates", parsed, "Templates"); } catch { toast.error("The template JSON is not valid."); } }}><Save className="mr-1.5 size-3.5" /> Save</Button>}>
          <Textarea rows={14} value={emailDraft} onChange={(event) => setEmailDraft(event.target.value)} className="font-mono text-[10.5px]" />
        </Panel>
      </div>
    </div>
  );
}

function OrganisationPanel({
  initialOrg,
  initialFooter,
}: {
  initialOrg: typeof DEFAULT_ORG;
  initialFooter: { contactEmail: string; contactPhone: string; address: string; instagram: string; linkedin: string; note: string };
}) {
  const updateSetting = useMutation(api.studio.updateSetting);
  const [org, setOrg] = useState(initialOrg);
  const [footer, setFooter] = useState(initialFooter);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Organisation" description="The public identity used across the site, emails and documents." actions={<Button size="sm" className="h-8 text-[11px]" onClick={async () => { try { await updateSetting({ key: "studio_org", value: org }); toast.success("Organisation saved"); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save"); } }}><Save className="mr-1.5 size-3.5" /> Save</Button>}>
        <div className="space-y-3">
          <Field label="Organisation name"><Input value={org.organisationName} onChange={(event) => setOrg({ ...org, organisationName: event.target.value })} /></Field>
          <Field label="Tagline"><Input value={org.tagline} onChange={(event) => setOrg({ ...org, tagline: event.target.value })} /></Field>
          <Field label="Hashtag"><Input value={org.hashtag} onChange={(event) => setOrg({ ...org, hashtag: event.target.value })} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Contact email"><Input type="email" value={org.contactEmail} onChange={(event) => setOrg({ ...org, contactEmail: event.target.value })} /></Field>
            <Field label="Contact phone"><Input value={org.contactPhone} onChange={(event) => setOrg({ ...org, contactPhone: event.target.value })} /></Field>
            <Field label="Instagram"><Input value={org.instagram} onChange={(event) => setOrg({ ...org, instagram: event.target.value })} /></Field>
            <Field label="LinkedIn"><Input value={org.linkedin} onChange={(event) => setOrg({ ...org, linkedin: event.target.value })} /></Field>
          </div>
          <Field label="Default SEO title"><Input value={org.defaultSeoTitle} onChange={(event) => setOrg({ ...org, defaultSeoTitle: event.target.value })} /></Field>
          <Field label="Default SEO description"><Textarea rows={3} value={org.defaultSeoDescription} onChange={(event) => setOrg({ ...org, defaultSeoDescription: event.target.value })} /></Field>
        </div>
      </Panel>
      <Panel title="Footer and contact" description="This appears on the public site and in shared emails." actions={<Button size="sm" className="h-8 text-[11px]" onClick={async () => { try { await updateSetting({ key: "studio_footer", value: footer }); toast.success("Footer saved"); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save"); } }}><Save className="mr-1.5 size-3.5" /> Save</Button>}>
        <div className="space-y-3">
          <Field label="Contact email"><Input value={footer.contactEmail} onChange={(event) => setFooter({ ...footer, contactEmail: event.target.value })} /></Field>
          <Field label="Contact phone"><Input value={footer.contactPhone} onChange={(event) => setFooter({ ...footer, contactPhone: event.target.value })} /></Field>
          <Field label="Address"><Input value={footer.address} onChange={(event) => setFooter({ ...footer, address: event.target.value })} /></Field>
          <Field label="Instagram"><Input value={footer.instagram} onChange={(event) => setFooter({ ...footer, instagram: event.target.value })} /></Field>
          <Field label="LinkedIn"><Input value={footer.linkedin} onChange={(event) => setFooter({ ...footer, linkedin: event.target.value })} /></Field>
          <Field label="Footer note"><Textarea rows={2} value={footer.note} onChange={(event) => setFooter({ ...footer, note: event.target.value })} /></Field>
          <div className="rounded-xl border border-border bg-secondary/30 p-3 text-[10.5px] leading-5 text-muted-foreground">Brand tokens: {BRAND.navy} · {BRAND.green} · {BRAND.deepNavy} · {BRAND.paper} · {BRAND.sand}. Montserrat throughout.</div>
        </div>
      </Panel>
    </div>
  );
}

/* ───────────────────────────── Media and history ───────────────────────────── */

function MediaPanel({ media }: { media: Array<{ _id: string; slot: string; label: string; url: string | null; alt?: string; createdAt: number; size?: number; usedOn?: string[] }> }) {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const createUpload = useMutation(api.studio.createAssetUpload);
  const saveMedia = useMutation(api.studio.saveMedia);
  const updateAlt = useMutation(api.studio.updateMediaAlt);
  const filtered = media.filter((item) => `${item.label} ${item.slot} ${item.alt ?? ""} ${(item.usedOn ?? []).join(" ")}`.toLowerCase().includes(query.toLowerCase()));
  const upload = async (file: File) => {
    setBusy(true);
    try {
      const url = await createUpload({});
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": file.type }, body: file });
      if (!response.ok) throw new Error("The upload did not complete.");
      const body = (await response.json()) as { storageId?: string };
      if (!body.storageId) throw new Error("The uploaded file was not returned.");
      await saveMedia({ storageId: body.storageId as never, label: file.name, alt: file.name });
      toast.success("Media uploaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload the file");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel
      title="Media library"
      description="Every page image, its alt text and the pages using it. Brand slots remain separate and versioned."
      actions={
        <div className="flex items-center gap-2">
          <div className="relative"><Search className="pointer-events-none absolute top-2 left-2.5 size-3.5 text-muted-foreground" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search media…" className="h-8 w-48 pl-8 text-[11px]" /></div>
          <label className={cn("inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 text-[10.5px] font-semibold hover:bg-secondary", busy && "pointer-events-none opacity-60")}>
            {busy ? <Loader2 className="size-3 animate-spin" /> : <Upload className="size-3" />} Upload
            <input type="file" accept="image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; event.currentTarget.value = ""; if (file) void upload(file); }} />
          </label>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {filtered.map((item) => (
          <div key={item._id} className="rounded-2xl border border-border bg-card p-3">
            <div className="flex h-28 items-center justify-center overflow-hidden rounded-xl bg-secondary/30 p-2">{item.url ? <img src={item.url} alt={item.alt ?? item.label} className="max-h-full max-w-full object-contain" /> : <ImageIcon className="size-5 text-muted-foreground" />}</div>
            <p className="mt-3 truncate text-[11px] font-semibold">{item.label}</p>
            <p className="mt-0.5 text-[9.5px] text-muted-foreground">{item.slot} · {dateTime(item.createdAt)}</p>
            <Field label="Alt text" className="mt-2">
              <Input
                defaultValue={item.alt ?? ""}
                className="h-7 text-[10px]"
                onBlur={(event) => {
                  const value = event.target.value.trim();
                  if (value === (item.alt ?? "")) return;
                  void updateAlt({ mediaId: item._id as never, alt: value }).catch((error) => {
                    toast.error(error instanceof Error ? error.message : "Could not save alt text");
                  });
                }}
              />
            </Field>
            <p className="mt-2 truncate text-[9.5px] text-muted-foreground">{(item.usedOn ?? []).length ? `Used on: ${(item.usedOn ?? []).join(", ")}` : "Not used on a page yet"}</p>
            {item.url && <Button asChild size="sm" variant="ghost" className="mt-1 h-7 px-2 text-[10px]"><a href={item.url} target="_blank" rel="noreferrer">Open file <ChevronRight className="ml-1 size-3" /></a></Button>}
          </div>
        ))}
      </div>
      {filtered.length === 0 && <p className="py-14 text-center text-[11px] text-muted-foreground">No page media yet. Upload an image to populate the library.</p>}
    </Panel>
  );
}

function HistoryPanel({ changes }: { changes: Array<{ _id: string; action: string; entity: string; summary: string; actorName?: string; createdAt: number; before?: string; after?: string }> }) {
  const [query, setQuery] = useState("");
  const filtered = changes.filter((change) => `${change.action} ${change.entity} ${change.summary} ${change.actorName ?? ""}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <Panel title="Change history" description="Every Studio edit, who made it, when, and the before and after state." actions={<div className="relative"><Search className="pointer-events-none absolute top-2 left-2.5 size-3.5 text-muted-foreground" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter changes…" className="h-8 w-56 pl-8 text-[11px]" /></div>}>
      <div className="overflow-hidden rounded-xl border border-border">
        <div className="hidden grid-cols-[1fr_1fr_150px_170px] gap-3 border-b border-border bg-secondary/40 px-4 py-2 text-[9.5px] font-bold tracking-[0.1em] text-muted-foreground uppercase md:grid"><span>Change</span><span>Entity</span><span>Actor</span><span>When</span></div>
        <div className="divide-y divide-border">
          {filtered.map((change) => (
            <details key={change._id} className="group">
              <summary className="grid cursor-pointer list-none grid-cols-1 gap-1 px-4 py-3 hover:bg-secondary/25 md:grid-cols-[1fr_1fr_150px_170px] md:gap-3">
                <span className="text-[11px] font-semibold">{change.summary}</span>
                <span className="text-[10px] text-muted-foreground">{change.entity.replace(/([A-Z])/g, " $1")} · {titleCase(change.action.replace("studio_", "").replace(/_/g, " "))}</span>
                <span className="text-[10px] text-muted-foreground">{change.actorName ?? "System"}</span>
                <span className="text-[10px] text-muted-foreground">{dateTime(change.createdAt)}</span>
              </summary>
              <div className="grid gap-2 bg-secondary/20 px-4 py-3 md:grid-cols-2">
                <div><p className="mb-1 text-[9px] font-bold tracking-wide text-muted-foreground uppercase">Before</p><pre className="max-h-40 overflow-auto rounded-lg border border-border bg-card p-2 text-[9px] leading-4 whitespace-pre-wrap">{change.before ?? "No previous value"}</pre></div>
                <div><p className="mb-1 text-[9px] font-bold tracking-wide text-muted-foreground uppercase">After</p><pre className="max-h-40 overflow-auto rounded-lg border border-border bg-card p-2 text-[9px] leading-4 whitespace-pre-wrap">{change.after ?? "No new value"}</pre></div>
              </div>
            </details>
          ))}
          {filtered.length === 0 && <p className="px-4 py-14 text-center text-[11px] text-muted-foreground">No Studio changes match this filter.</p>}
        </div>
      </div>
    </Panel>
  );
}
