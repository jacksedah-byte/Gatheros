import { AppErrorBoundary } from "@/components/app/AppErrorBoundary";
import { BrandMark } from "@/components/BrandMark";
import { useBranding } from "@/hooks/use-branding";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { api } from "@/convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import { dateTime, initials, titleCase } from "@/lib/format";
import { cn } from "@/lib/utils";
import { HelpMenu, TourProvider, useTours } from "@/components/app/tour/tour-provider";
import { useMutation, useQuery } from "convex/react";
import {
  Activity,
  Banknote,
  BarChart3,
  Bell,
  Bot,
  Building2,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDot,
  Compass,
  FileSignature,
  FolderKanban,
  Gauge,
  Globe2,
  HandHeart,
  Handshake,
  HelpCircle,
  LayoutDashboard,
  Library,
  Link2,
  LogOut,
  Mail,
  Megaphone,
  Menu as MenuIcon,
  Mic2,
  Moon,
  Package,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings2,
  ShieldAlert,
  SlidersHorizontal,
  ShoppingCart,
  Shapes,
  Sun,
  Target,
  Ticket,
  TrendingUp,
  Truck,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";

type NavItem = {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  module: string;
  badge?: string;
};

type NavGroup = { label: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Command",
    items: [
      {
        label: "Overview",
        to: "/dashboard",
        icon: LayoutDashboard,
        module: "overview",
      },
      {
        label: "Step guides",
        to: "/guides",
        icon: Compass,
        module: "overview",
      },
      {
        label: "Notifications",
        to: "/notifications",
        icon: Bell,
        module: "notifications",
      },
      {
        label: "Calendar",
        to: "/calendar",
        icon: Calendar,
        module: "calendar",
      },
    ],
  },
  {
    label: "Commercial",
    items: [
      {
        label: "Business Development",
        to: "/business-development",
        icon: TrendingUp,
        module: "bd",
      },
      { label: "Clients & CRM", to: "/crm", icon: Building2, module: "crm" },
      {
        label: "Sponsors & Partnerships",
        to: "/sponsors",
        icon: Handshake,
        module: "sponsors",
      },
    ],
  },
  {
    label: "Delivery",
    items: [
      {
        label: "Projects",
        to: "/projects",
        icon: FolderKanban,
        module: "projects",
      },
      {
        label: "Events & Production",
        to: "/events",
        icon: CalendarDays,
        module: "events",
      },
      {
        label: "Event Properties",
        to: "/properties",
        icon: Shapes,
        module: "properties",
      },
      {
        label: "Speakers & Talent",
        to: "/talent",
        icon: Mic2,
        module: "talent",
      },
    ],
  },
  {
    label: "Finance & supply",
    items: [
      { label: "Finance", to: "/finance", icon: Banknote, module: "finance" },
      {
        label: "Procurement",
        to: "/procurement",
        icon: ShoppingCart,
        module: "procurement",
      },
      {
        label: "Suppliers & Venues",
        to: "/suppliers",
        icon: Truck,
        module: "suppliers",
      },
    ],
  },
  {
    label: "Engagement",
    items: [
      {
        label: "Guests & Registration",
        to: "/guests",
        icon: Ticket,
        module: "guests",
      },
      {
        label: "Marketing & Comms",
        to: "/marketing",
        icon: Megaphone,
        module: "marketing",
      },
      {
        label: "Stakeholder portals",
        to: "/portals",
        icon: Link2,
        module: "portals",
      },
      {
        label: "People & Workforce",
        to: "/people",
        icon: Users,
        module: "people",
      },
      {
        label: "Team directory",
        to: "/directory",
        icon: Compass,
        module: "people",
      },
      {
        label: "Volunteer & crew",
        to: "/volunteers",
        icon: HandHeart,
        module: "events",
      },
      {
        label: "Assets & Inventory",
        to: "/assets",
        icon: Package,
        module: "assets",
      },
    ],
  },
  {
    label: "Governance",
    items: [
      {
        label: "Contracts & Legal",
        to: "/contracts",
        icon: FileSignature,
        module: "contracts",
      },
      {
        label: "Risk & Compliance",
        to: "/risk",
        icon: ShieldAlert,
        module: "risk",
      },
      {
        label: "Approvals",
        to: "/admin?tab=approvals",
        icon: CheckCircle2,
        module: "approvals",
      },
      {
        label: "Control centre",
        to: "/controls",
        icon: SlidersHorizontal,
        module: "admin",
      },
      {
        label: "Operations console",
        to: "/operations",
        icon: Activity,
        module: "admin",
      },
      {
        label: "Monitoring & Evaluation",
        to: "/mne",
        icon: Target,
        module: "mne",
      },
      {
        label: "Knowledge & Documents",
        to: "/knowledge",
        icon: Library,
        module: "knowledge",
      },
      { label: "CMS & Departments", to: "/cms", icon: Globe2, module: "cms" },
    ],
  },
  {
    label: "Studio",
    items: [
      {
        label: "Studio",
        to: "/app/studio",
        icon: Palette,
        module: "studio",
      },
    ],
  },
  {
    label: "Intelligence",
    items: [
      {
        label: "Analytics & Reports",
        to: "/reports",
        icon: BarChart3,
        module: "reports",
      },
      {
        label: "Decision intelligence",
        to: "/intelligence",
        icon: Gauge,
        module: "reports",
      },
      {
        label: "GatherOS Assistant",
        to: "/assistant",
        icon: Bot,
        module: "assistant",
      },
      {
        label: "Administration",
        to: "/admin",
        icon: Settings2,
        module: "admin",
      },
      {
        label: "Connections & Hub",
        to: "/admin?tab=connections",
        icon: Link2,
        module: "admin",
      },
    ],
  },
];

const ALL_NAV = NAV_GROUPS.flatMap((g) => g.items);

const MODULE_BY_PATH: Record<string, string> = {
  dashboard: "overview",
  guides: "overview",
  directory: "people",
  calendar: "calendar",
  crm: "crm",
  "business-development": "bd",
  projects: "projects",
  events: "events",
  properties: "properties",
  finance: "finance",
  procurement: "procurement",
  suppliers: "suppliers",
  talent: "talent",
  sponsors: "sponsors",
  guests: "guests",
  marketing: "marketing",
  portals: "portals",
  people: "people",
  volunteers: "events",
  pages: "knowledge",
  assets: "assets",
  contracts: "contracts",
  risk: "risk",
  mne: "mne",
  knowledge: "knowledge",
  cms: "cms",
  reports: "reports",
  intelligence: "reports",
  assistant: "assistant",
  notifications: "notifications",
  controls: "admin",
  operations: "admin",
  admin: "admin",
  approvals: "approvals",
  studio: "studio",
  app: "studio",
};

const QUICK_ACTIONS = [
  {
    label: "Create a project",
    to: "/projects?new=1",
    icon: FolderKanban,
    module: "projects",
    write: true,
  },
  {
    label: "Create an event",
    to: "/events?new=1",
    icon: CalendarDays,
    module: "events",
    write: true,
  },
  {
    label: "Add a client",
    to: "/crm?new=1",
    icon: Building2,
    module: "crm",
    write: true,
  },
  {
    label: "Add a supplier",
    to: "/suppliers?new=1",
    icon: Truck,
    module: "suppliers",
    write: true,
  },
  {
    label: "Record an expense",
    to: "/finance?new=expense",
    icon: Banknote,
    module: "finance",
    write: true,
  },
  {
    label: "Event operations",
    to: "/events",
    icon: CircleDot,
    module: "events",
    write: false,
  },
  {
    label: "Review approvals",
    to: "/admin?tab=approvals",
    icon: ShieldAlert,
    module: "approvals",
    write: false,
  },
];

function useTheme() {
  const [dark, setDark] = useState(() => {
    if (typeof window === "undefined") return false;
    const stored = localStorage.getItem("gatheros:theme");
    return stored
      ? stored === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
  });
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("gatheros:theme", dark ? "dark" : "light");
  }, [dark]);
  return { dark, setDark };
}

function NavItemRow({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  const location = useLocation();
  const [itemPath, itemQuery] = item.to.split("?");
  const itemTab = itemQuery ? new URLSearchParams(itemQuery).get("tab") : null;
  const currentTab = new URLSearchParams(location.search).get("tab");
  const active =
    location.pathname === itemPath &&
    (itemTab
      ? currentTab === itemTab
      : !(
          itemPath === "/admin" &&
          currentTab !== null &&
          currentTab !== "invites"
        ));
  return (
    <NavLink
      to={item.to}
      onClick={onNavigate}
      data-tour={`nav-${item.module}`}
      className={() =>
        cn(
          "group relative flex h-9 items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition-all duration-200",
          active
            ? "bg-[var(--sidebar-accent)] text-[var(--sidebar-accent-foreground)] shadow-[0_6px_18px_-10px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.07)]"
            : "text-sidebar-foreground/65 hover:translate-x-0.5 hover:bg-white/[0.055] hover:text-sidebar-foreground",
        )
      }
      title={collapsed ? item.label : undefined}
    >
      <span
        className={cn(
          "absolute left-0 h-4 w-0.5 rounded-full bg-sidebar-primary transition-opacity",
          active ? "opacity-100" : "opacity-0",
        )}
      />
      <Icon
        className={cn(
          "size-4 shrink-0 transition-colors",
          active
            ? "text-sidebar-primary"
            : "text-sidebar-foreground/45 group-hover:text-sidebar-foreground/75",
        )}
      />
      {!collapsed && <span className="truncate">{item.label}</span>}
      {!collapsed && item.badge && (
        <span className="ml-auto rounded-full bg-sidebar-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-sidebar-primary">
          {item.badge}
        </span>
      )}
    </NavLink>
  );
}

function SidebarNav({
  collapsed,
  access,
  role,
  onNavigate,
  onToggleCollapse,
}: {
  collapsed: boolean;
  access?: Record<string, { read: boolean; write: boolean }>;
  role?: string;
  onNavigate?: () => void;
  onToggleCollapse?: () => void;
}) {
  const navigate = useNavigate();
  const { appName, companyName } = useBranding();
  const notifications = useQuery(api.overview.notifications);
  const navigation = useQuery(api.studio.navigation);
  const internalPages = useQuery(api.studio.internalPages);
  const navGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items
      .filter(
        (item) =>
          !navigation?.hidden?.includes(item.to) &&
          !(role && navigation?.roleHidden?.[role]?.includes(item.to)),
      )
      .map((item) => ({
        ...item,
        label: navigation?.labels?.[item.to] ?? item.label,
      }))
      .sort((a, b) => {
        const order = navigation?.order ?? [];
        const aIndex = order.indexOf(a.to);
        const bIndex = order.indexOf(b.to);
        if (aIndex === -1 && bIndex === -1) return 0;
        if (aIndex === -1) return 1;
        if (bIndex === -1) return -1;
        return aIndex - bIndex;
      }),
  }));
  const unread = (notifications ?? []).filter(
    (notification) => !notification.readAt,
  ).length;
  const guideGroup: NavGroup = {
    label: "Guides",
    items: (internalPages ?? [])
      .filter((page) => page.showInNav)
      .map((page) => ({
        label: page.title,
        to: `/pages/${page.slug}`,
        icon: Library,
        module: "knowledge",
      })),
  };
  const visibleGroups = guideGroup.items.length
    ? [...navGroups, guideGroup]
    : navGroups;
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    try {
      const stored = localStorage.getItem("gatheros:nav-groups");
      if (stored) return JSON.parse(stored);
    } catch {
      // ignore
    }
    return Object.fromEntries(NAV_GROUPS.map((g) => [g.label, true]));
  });

  useEffect(() => {
    localStorage.setItem("gatheros:nav-groups", JSON.stringify(openGroups));
  }, [openGroups]);

  const isAllowed = (module: string) => !access || access[module]?.read;

  return (
    <div
      className="relative flex h-full flex-col overflow-hidden border-r border-white/[0.04] bg-[var(--sidebar)] text-sidebar-foreground shadow-[10px_0_40px_-28px_rgba(3,23,16,0.7)]"
      style={{
        background:
          "linear-gradient(180deg, var(--sidebar) 0%, var(--sidebar) 48%, color-mix(in srgb, var(--sidebar) 88%, var(--sidebar-primary)) 100%)",
      }}
    >
      <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-64 -translate-x-1/2 rounded-full bg-[#2A8768]/20 blur-3xl" />
      <div className="pointer-events-none absolute right-[-25%] bottom-[8%] size-56 rounded-full bg-[#1F5F8B]/10 blur-3xl" />
      <div className="relative z-10 flex h-full flex-col">
        <div
          className={cn(
            "flex h-20 items-center border-b border-white/[0.055]",
            collapsed ? "justify-center px-2" : "justify-between px-4",
          )}
        >
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              navigate("/dashboard");
            }}
            className="group flex items-center gap-3 text-left"
          >
            <span className="relative flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.055] ring-1 ring-white/10 transition-colors group-hover:bg-white/[0.09]">
              <BrandMark className="size-7 rounded-lg" />
            </span>
            {!collapsed && (
              <span>
                <span className="font-display block text-[14px] leading-none font-semibold tracking-[-0.02em] text-white">
                  {appName}
                </span>
                <span className="mt-1.5 block text-[10.5px] tracking-[0.04em] text-sidebar-foreground/55">
                  {companyName}
                </span>
              </span>
            )}
          </button>
          {onToggleCollapse && !collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="flex size-8 items-center justify-center rounded-lg text-sidebar-foreground/35 transition-colors hover:bg-white/[0.06] hover:text-sidebar-foreground"
              aria-label="Collapse navigation"
            >
              <PanelLeftClose className="size-4" />
            </button>
          )}
        </div>

        {!collapsed && (
          <div className="border-b border-white/[0.055] px-3.5 py-3">
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(
                  new KeyboardEvent("keydown", { key: "k", metaKey: true }),
                );
              }}
              className="flex h-10 w-full items-center gap-2.5 rounded-xl border border-white/[0.075] bg-white/[0.045] px-3 text-left text-[12.5px] text-sidebar-foreground/65 transition-all hover:border-white/15 hover:bg-white/[0.07] hover:text-sidebar-foreground"
            >
              <Search className="size-3.5" />
              <span>Search everything</span>
              <kbd className="ml-auto rounded-md border border-white/10 bg-black/15 px-1.5 py-0.5 text-[10px]">
                ⌘K
              </kbd>
            </button>
          </div>
        )}

        <nav
          data-tour="nav"
          className={cn(
            "scrollbar-thin flex-1 overflow-y-auto py-4",
            collapsed ? "px-2" : "px-3",
          )}
        >
          {visibleGroups.map((group) => {
            const items = group.items.filter((item) => isAllowed(item.module));
            if (!items.length) return null;
            const open = openGroups[group.label] !== false;
            return (
              <div key={group.label} className="mb-2.5">
                {!collapsed ? (
                  <button
                    type="button"
                    onClick={() =>
                      setOpenGroups((prev) => ({
                        ...prev,
                        [group.label]: !open,
                      }))
                    }
                    className="flex h-8 w-full items-center justify-between px-2.5 text-[10.5px] font-semibold tracking-[0.04em] text-sidebar-foreground/50 transition-colors hover:text-sidebar-foreground/80"
                  >
                    {group.label}
                    <ChevronDown
                      className={cn(
                        "size-3 transition-transform",
                        !open && "-rotate-90",
                      )}
                    />
                  </button>
                ) : (
                  <div className="mx-auto my-2 h-px w-5 bg-sidebar-border" />
                )}
                {(open || collapsed) && (
                  <div className="space-y-0.5">
                    {items.map((item) => (
                      <NavItemRow
                        key={item.to}
                        item={
                          item.module === "notifications" && unread > 0
                            ? {
                                ...item,
                                badge: unread > 9 ? "9+" : String(unread),
                              }
                            : item
                        }
                        collapsed={collapsed}
                        onNavigate={onNavigate}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div
          className={cn(
            "border-t border-white/[0.055] bg-black/10 p-3",
            collapsed && "flex justify-center",
          )}
        >
          {collapsed ? (
            onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="flex size-8 items-center justify-center rounded-lg text-sidebar-foreground/45 transition-colors hover:bg-white/[0.06] hover:text-sidebar-foreground"
                aria-label="Expand navigation"
              >
                <PanelLeftOpen className="size-4" />
              </button>
            )
          ) : (
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.035] px-3 py-2.5">
              <div className="flex items-center gap-2 text-[11.5px] font-medium text-sidebar-foreground/70">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-45" />
                  <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
                </span>
                All systems operational
              </div>
              <p className="mt-1.5 text-[10px] leading-4 tracking-wide text-sidebar-foreground/50">
                Nairobi · Africa/Nairobi · KES · v1.0
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CommandPalette({
  open,
  onOpenChange,
  access,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  access?: Record<string, { read: boolean; write: boolean }>;
}) {
  const [query, setQuery] = useState("");
  const { appName } = useBranding();
  const navigate = useNavigate();
  const results = useQuery(
    api.overview.search,
    open && query.trim().length > 1 ? { q: query.trim() } : "skip",
  );
  const go = (to: string) => {
    onOpenChange(false);
    setQuery("");
    navigate(to);
  };
  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`${appName} command palette`}
    >
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder="Search records, navigate, or start an action…"
      />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>No matching records or commands.</CommandEmpty>
        {query.trim().length > 1 && (
          <CommandGroup heading="Records">
            {(results ?? []).map((hit) => (
              <CommandItem
                key={`${hit.type}-${hit.id}`}
                value={`${hit.title} ${hit.type}`}
                onSelect={() => go(hit.href)}
              >
                <span className="w-24 shrink-0 text-[11px] capitalize text-muted-foreground">
                  {hit.type}
                </span>
                <span className="truncate">{hit.title}</span>
                {hit.subtitle && (
                  <span className="ml-auto max-w-[40%] truncate text-[11px] text-muted-foreground">
                    {hit.subtitle}
                  </span>
                )}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        <CommandGroup heading="Actions">
          {QUICK_ACTIONS.filter(
            (action) =>
              Boolean(access?.[action.module]?.read) &&
              (!action.write || Boolean(access?.[action.module]?.write)),
          ).map((action) => {
            const Icon = action.icon;
            return (
              <CommandItem
                key={action.label}
                value={action.label}
                onSelect={() => go(action.to)}
              >
                <Icon className="size-4" />
                {action.label}
                <Plus className="ml-auto size-3 opacity-30" />
              </CommandItem>
            );
          })}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Navigate">
          {ALL_NAV.filter((item) => !access || access[item.module]?.read).map(
            (item) => {
              const Icon = item.icon;
              return (
                <CommandItem
                  key={item.to}
                  value={`go ${item.label}`}
                  onSelect={() => go(item.to)}
                >
                  <Icon className="size-4" />
                  {item.label}
                  <ChevronRight className="ml-auto size-3 opacity-40" />
                </CommandItem>
              );
            },
          )}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}

function notificationIcon(type: string) {
  if (type.includes("approval")) return CheckCircle2;
  if (type.includes("task")) return CircleDot;
  if (type.includes("project")) return FolderKanban;
  if (type.includes("event")) return CalendarDays;
  if (type.includes("invoice") || type.includes("payment")) return Banknote;
  if (type.includes("system") || type.includes("access")) return Building2;
  if (
    type.includes("risk") ||
    type.includes("contract") ||
    type.includes("compliance")
  )
    return ShieldAlert;
  return Bell;
}

function NotificationCentre({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const notifications = useQuery(api.overview.notifications);
  const me = useQuery(api.overview.me);
  const markRead = useMutation(api.workflows.markNotificationRead);
  const markAll = useMutation(api.workflows.markAllNotificationsRead);
  const navigate = useNavigate();
  const unread = (notifications ?? []).filter(
    (notification) => !notification.readAt,
  ).length;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border">
          <div className="flex items-start justify-between gap-3">
            <div>
              <SheetTitle className="font-display text-base">
                Notifications
              </SheetTitle>
              <p className="mt-1 text-[11.5px] text-muted-foreground">
                {me?.department
                  ? `${titleCase(me.department.role)} · ${me.department.name}`
                  : "Your workspace updates"}
                {unread > 0 ? ` · ${unread} unread` : " · all read"}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-[11px]"
                onClick={() => void markAll()}
              >
                Mark all read
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-7 gap-1 text-[11px]"
                onClick={() => {
                  onOpenChange(false);
                  navigate("/notifications");
                }}
              >
                View all <ChevronRight className="size-3" />
              </Button>
            </div>
          </div>
        </SheetHeader>
        <div className="divide-y divide-border">
          {(notifications ?? []).map((n) => {
            const Icon = notificationIcon(n.type);
            return (
              <button
                key={n._id}
                type="button"
                className={cn(
                  "group flex w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-muted/60",
                  !n.readAt && "bg-[#1F5F8B]/[0.045]",
                )}
                onClick={() => {
                  if (!n.readAt) void markRead({ id: n._id });
                  if (n.link) {
                    onOpenChange(false);
                    navigate(n.link);
                  }
                }}
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border",
                    n.readAt
                      ? "border-border bg-secondary/60 text-muted-foreground"
                      : "border-[#1F5F8B]/15 bg-[#1F5F8B]/10 text-[#1F5F8B] dark:text-[#8CCFF2]",
                  )}
                >
                  <Icon className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start gap-2">
                    <span
                      className={cn(
                        "text-[12.5px] leading-5",
                        !n.readAt ? "font-semibold" : "font-medium",
                      )}
                    >
                      {n.title}
                    </span>
                    {!n.readAt && (
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#1F5F8B]" />
                    )}
                  </span>
                  {n.body && (
                    <span className="mt-1 block text-[11.5px] leading-5 text-muted-foreground">
                      {n.body}
                    </span>
                  )}
                  <span className="mt-1.5 flex items-center gap-2 text-[10.5px] text-muted-foreground/75">
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        n.priority === "critical"
                          ? "bg-red-600"
                          : n.priority === "high"
                            ? "bg-amber-500"
                            : "bg-[#2F7D5F]",
                      )}
                    />
                    {titleCase(n.type)} · {dateTime(n.createdAt)}
                  </span>
                </span>
                {n.link && (
                  <ChevronRight className="mt-2 size-3.5 shrink-0 text-muted-foreground/35 transition-transform group-hover:translate-x-0.5 group-hover:text-muted-foreground" />
                )}
              </button>
            );
          })}
          {notifications && notifications.length === 0 && (
            <div className="px-6 py-14 text-center">
              <span className="mx-auto flex size-10 items-center justify-center rounded-2xl border border-border bg-secondary/50 text-muted-foreground">
                <Bell className="size-4" />
              </span>
              <p className="mt-3 text-[13px] font-semibold">
                Nothing needs your attention.
              </p>
              <p className="mt-1 text-[11.5px] leading-5 text-muted-foreground">
                Assignments, approvals and deadlines will appear here.
              </p>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function PageHelpButton() {
  const location = useLocation();
  const help = useQuery(api.studio.helpTexts);
  const [open, setOpen] = useState(false);
  const root = location.pathname.startsWith("/app/studio")
    ? "studio"
    : (location.pathname.split("/").filter(Boolean)[0] ?? "dashboard");
  const item = ALL_NAV.find((entry) => entry.to.replace("?tab=approvals", "") === `/${root}`);
  const text = help?.[root] ??
    "This page is part of the GatherOS workspace. Use the navigation to move between the records your role can access.";
  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        className="rounded-xl"
        onClick={() => setOpen(true)}
        aria-label="What is this page?"
        title="What is this page?"
        data-tour="page-help"
      >
        <HelpCircle className="size-4" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>What is this page?</DialogTitle>
            <DialogDescription>
              {item?.label ?? titleCase(root)} · GatherOS guide
            </DialogDescription>
          </DialogHeader>
          <p className="text-[13px] leading-6 text-muted-foreground">{text}</p>
          <p className="rounded-xl border border-border/70 bg-secondary/35 p-3 text-[11px] leading-5 text-muted-foreground">
            This text is managed by the Super Administrator in Studio. If something
            is missing or out of date, ask them to update it.
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Topbar({
  onOpenNav,
  onOpenPalette,
  onOpenProfile,
  dark,
  setDark,
  allowDark,
}: {
  onOpenNav: () => void;
  onOpenPalette: () => void;
  onOpenProfile: () => void;
  dark: boolean;
  setDark: (value: boolean) => void;
  allowDark: boolean;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { start: startTour } = useTours();
  const { appName } = useBranding();
  const me = useQuery(api.overview.me);
  const profile = useQuery(api.admin.myProfile);
  const access = useQuery(api.admin.myAccess);
  const notifications = useQuery(api.overview.notifications);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const unread = (notifications ?? []).filter((n) => !n.readAt).length;

  const segments = location.pathname.split("/").filter(Boolean);
  const crumbs = segments.map((segment, index) => {
    const path = `/${segments.slice(0, index + 1).join("/")}`;
    const nav = ALL_NAV.find((item) => item.to === path);
    const label =
      nav?.label ??
      (segment === "live"
        ? "Command centre"
        : /^[a-z0-9]{20,}$/i.test(segment)
          ? "Record"
          : titleCase(segment));
    return { label, path, last: index === segments.length - 1 };
  });

  return (
    <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border/75 bg-background/80 px-3 shadow-[0_1px_0_rgba(7,31,23,0.025)] backdrop-blur-xl supports-[backdrop-filter]:bg-background/70 md:px-6">
      <Button
        variant="ghost"
        size="icon-sm"
        className="md:hidden"
        onClick={onOpenNav}
        aria-label="Open navigation"
        data-tour="menu"
      >
        <MenuIcon className="size-4" />
      </Button>
      <nav
        aria-label="Breadcrumb"
        className="hidden min-w-0 items-center gap-1 text-[11.5px] text-muted-foreground sm:flex"
      >
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="transition-colors hover:text-foreground"
        >
          {appName}
        </button>
        {crumbs.slice(0, 3).map((crumb) => (
          <span key={crumb.path} className="flex min-w-0 items-center gap-1.5">
            <ChevronRight className="size-3 shrink-0 opacity-35" />
            {crumb.last ? (
              <span className="truncate font-semibold text-foreground">
                {crumb.label}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => navigate(crumb.path)}
                className="truncate transition-colors hover:text-foreground"
              >
                {crumb.label}
              </button>
            )}
          </span>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenPalette}
          data-tour="search"
          className="hidden h-9 items-center gap-2 rounded-xl border border-border/80 bg-card/70 px-3 text-[12px] text-muted-foreground shadow-[0_1px_2px_rgba(7,31,23,0.03)] transition-all hover:border-primary/20 hover:bg-card hover:text-foreground sm:flex sm:w-64"
        >
          <Search className="size-3.5" />
          <span className="truncate">Search {appName}…</span>
          <kbd className="ml-auto rounded-md border border-border/80 bg-secondary/60 px-1.5 py-0.5 text-[10px]">
            ⌘K
          </kbd>
        </button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="sm:hidden"
          onClick={onOpenPalette}
          aria-label="Search"
        >
          <Search className="size-4" />
        </Button>
        <PageHelpButton />
        <HelpMenu />
        {allowDark && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setDark(!dark)}
            aria-label="Toggle theme"
            className="rounded-xl"
          >
            {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          className="relative rounded-xl"
          onClick={() => setNotificationsOpen(true)}
          data-tour="notifications"
          aria-label={
            unread > 0 ? `Notifications, ${unread} unread` : "Notifications"
          }
          title={
            unread > 0
              ? `${unread} unread notification${unread === 1 ? "" : "s"}`
              : "Notifications"
          }
        >
          <Bell className="size-4" />
          {unread > 0 && (
            <span className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full border-2 border-background bg-[#155F8D] text-[9.5px] font-bold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
        <div className="mx-1 hidden h-6 w-px bg-border/80 xl:block" />
        <div className="hidden text-right leading-tight xl:block">
          <p className="max-w-36 truncate text-[11px] font-semibold">
            {user?.name ?? "Team member"}
          </p>
          <p className="mt-0.5 max-w-36 truncate text-[10.5px] text-muted-foreground">
            {me?.department
              ? `${me.department.name} · ${titleCase(me.department.role)}`
              : (access?.label ?? "Loading role…")}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="ml-0.5 flex items-center gap-2 rounded-full outline-none ring-primary/25 ring-offset-2 ring-offset-background transition hover:ring-2"
              aria-label="Account menu"
              data-tour="account"
            >
              <Avatar className="size-8 shadow-sm">
                {profile?.imageUrl && (
                  <AvatarImage
                    src={profile.imageUrl}
                    alt={user?.name ?? "Profile photo"}
                    className="object-cover"
                  />
                )}
                <AvatarFallback className="bg-[linear-gradient(135deg,#0B6B4F,#155F8D)] text-[10px] font-semibold text-white">
                  {initials(user?.name ?? user?.email)}
                </AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel>
              <p className="text-xs font-semibold">
                {user?.name ?? "Team member"}
              </p>
              <p className="text-[11px] font-normal text-muted-foreground">
                {user?.email}
              </p>
              {access && (
                <Badge variant="outline" className="mt-2 text-[10.5px]">
                  {access.label}
                </Badge>
              )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onOpenProfile}>
              <Users className="size-3.5" /> My profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => startTour("welcome")}>
              <HelpCircle className="size-3.5" /> Welcome tour
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {access?.admin ? (
              <>
                <DropdownMenuItem
                  onClick={() => navigate("/admin?tab=settings")}
                >
                  <Settings2 className="size-3.5" /> Workspace settings
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/admin?tab=users")}>
                  <ShieldAlert className="size-3.5" /> Roles & permissions
                </DropdownMenuItem>
              </>
            ) : access?.modules.admin.read ? (
              <DropdownMenuItem onClick={() => navigate("/admin")}>
                <ShieldAlert className="size-3.5" /> Administration
              </DropdownMenuItem>
            ) : access?.canApprove ? (
              <DropdownMenuItem
                onClick={() => navigate("/admin?tab=approvals")}
              >
                <CheckCircle2 className="size-3.5" /> Approval queue
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={async () => {
                await signOut();
                navigate("/");
              }}
            >
              <LogOut className="size-3.5" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <NotificationCentre
        open={notificationsOpen}
        onOpenChange={setNotificationsOpen}
      />
    </header>
  );
}

function AwaitingAccess({ email }: { email: string | null }) {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="surface-glow flex min-h-screen items-center justify-center bg-background px-4">
      <div className="mx-auto flex max-w-lg flex-col items-center text-center">
        <span className="flex size-11 items-center justify-center rounded-full border border-border bg-card">
          <ShieldAlert className="size-5 text-[#1F5F8B]" />
        </span>
        <p className="mt-4 font-display text-xl font-semibold">
          Waiting for access
        </p>
        <p className="mt-2 max-w-sm text-xs leading-5 text-muted-foreground">
          {email ? `You are signed in as ${email}. ` : ""}
          An administrator has been notified and needs to assign your role
          before you can open the workspace. This page updates on its own once
          that is done.
        </p>
        <Button
          className="mt-5"
          size="sm"
          variant="outline"
          onClick={async () => {
            await signOut();
            navigate("/");
          }}
        >
          <LogOut className="size-3.5" /> Sign out
        </Button>
      </div>
    </div>
  );
}

export function AppShell() {
  const ensureProfile = useMutation(api.workflows.ensureProfile);
  const appearance = useQuery(api.studio.publicAppearance);
  const access = useQuery(api.admin.myAccess);
  const welcome = useQuery(api.studio.welcomeTour);
  const profile = useQuery(api.admin.myProfile);
  const detail = useQuery(api.profile.mine);
  const saveDetails = useMutation(api.profile.updateDetails);
  const savePreferences = useMutation(api.profile.updatePreferences);
  const createCoverUploadUrl = useMutation(api.profile.createCoverUploadUrl);
  const setCover = useMutation(api.profile.setCover);
  const removeCover = useMutation(api.profile.removeCover);
  const createAvatarUploadUrl = useMutation(api.admin.createAvatarUploadUrl);
  const setAvatar = useMutation(api.admin.setAvatar);
  const removeAvatar = useMutation(api.admin.removeAvatar);
  const reportClientError = useMutation(api.operations.reportClientError);
  const { dark, setDark } = useTheme();
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem("gatheros:nav-collapsed") === "1",
  );
  const [mobileNav, setMobileNav] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [coverSaving, setCoverSaving] = useState(false);
  const avatarInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const [profileForm, setProfileForm] = useState({
    name: "",
    preferredName: "",
    pronouns: "",
    bio: "",
    title: "",
    phone: "",
    location: "",
    timezone: "",
    workHours: "",
    skills: "",
    languages: "",
    links: "",
    signature: "",
  });
  const [prefForm, setPrefForm] = useState({
    landingPath: "/dashboard",
    theme: "system",
    language: "en",
    dateFormat: "dmy",
    quietFrom: "",
    quietTo: "",
    signInAlerts: true,
  });
  const initialized = useRef(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    void ensureProfile().catch(() => {
      // The platform surfaces auth errors on the protected route.
    });
  }, [ensureProfile]);

  useEffect(() => {
    localStorage.setItem("gatheros:nav-collapsed", collapsed ? "1" : "0");
  }, [collapsed]);

  // Open the start page each person chose, once per page load.
  const landingApplied = useRef(false);
  useEffect(() => {
    if (landingApplied.current || !detail) return;
    landingApplied.current = true;
    const target = detail.preferences.landingPath;
    if (target && target !== "/dashboard" && location.pathname === "/dashboard") {
      navigate(target, { replace: true });
    }
  }, [detail, location.pathname, navigate]);


  const uploadAvatar = async (file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file (JPG, PNG, WebP or GIF).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Profile photos must be 5 MB or smaller.");
      return;
    }
    setAvatarSaving(true);
    try {
      const postUrl = await createAvatarUploadUrl({});
      const response = await fetch(postUrl, {
        method: "POST",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!response.ok) throw new Error("The photo upload failed. Try again.");
      const body = (await response.json()) as { storageId?: string };
      if (!body.storageId)
        throw new Error("The upload did not return a stored photo.");
      await setAvatar({ storageId: body.storageId as never });
      toast.success("Profile photo updated");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not upload the photo",
      );
    } finally {
      setAvatarSaving(false);
    }
  };

  const uploadCover = async (file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file for the cover.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error("The cover image must be 8 MB or smaller.");
      return;
    }
    setCoverSaving(true);
    try {
      const postUrl = await createCoverUploadUrl({});
      const response = await fetch(postUrl, {
        method: "POST",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!response.ok) throw new Error("The cover upload failed. Try again.");
      const body = (await response.json()) as { storageId?: string };
      if (!body.storageId)
        throw new Error("The upload did not return a stored image.");
      await setCover({ storageId: body.storageId as never });
      toast.success("Cover image updated");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not upload the cover",
      );
    } finally {
      setCoverSaving(false);
    }
  };

  const openProfile = () => {
    setProfileForm({
      name: detail?.name ?? profile?.name ?? access?.name ?? "",
      preferredName: detail?.preferredName ?? "",
      pronouns: detail?.pronouns ?? "",
      bio: detail?.bio ?? "",
      title: detail?.title ?? profile?.title ?? "",
      phone: detail?.phone ?? profile?.phone ?? "",
      location: detail?.location ?? "",
      timezone: detail?.timezone ?? "",
      workHours: detail?.workHours ?? "",
      skills: (detail?.skills ?? []).join(", "),
      languages: (detail?.languages ?? []).join(", "),
      links: detail?.links ?? "",
      signature: detail?.signature ?? "",
    });
    setPrefForm({
      landingPath: detail?.preferences.landingPath ?? "/dashboard",
      theme: detail?.preferences.theme ?? "system",
      language: detail?.preferences.language ?? "en",
      dateFormat: detail?.preferences.dateFormat ?? "dmy",
      quietFrom: detail?.preferences.quietFrom ?? "",
      quietTo: detail?.preferences.quietTo ?? "",
      signInAlerts: detail?.preferences.signInAlerts ?? true,
    });
    setProfileOpen(true);
  };

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  useEffect(() => {
    const report = (
      message: string,
      stack: string | undefined,
      source: string,
    ) => {
      void reportClientError({
        message,
        stack,
        source,
        href: window.location.href,
        userAgent: navigator.userAgent,
        severity: "error",
      }).catch(() => undefined);
    };
    const handleError = (event: ErrorEvent) => {
      report(
        event.message || "Unhandled runtime error",
        event.error instanceof Error ? event.error.stack : undefined,
        "window.error",
      );
    };
    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      report(
        reason instanceof Error ? reason.message : String(reason),
        reason instanceof Error ? reason.stack : undefined,
        "window.unhandledrejection",
      );
    };
    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleRejection);
    return () => {
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleRejection);
    };
  }, [reportClientError]);

  const accessMap:
    | Record<string, { read: boolean; write: boolean }>
    | undefined = access
    ? {
        ...(access.modules as Record<
          string,
          { read: boolean; write: boolean }
        >),
        studio: {
          read: access.role === "super_admin",
          write: access.role === "super_admin",
        },
        approvals: {
          read: Boolean(access.canApprove),
          write: Boolean(access.canApprove),
        },
      }
    : undefined;
  const routeRoot =
    location.pathname.split("/").filter(Boolean)[0] ?? "dashboard";
  const requiredModule = MODULE_BY_PATH[routeRoot];
  const adminApprovalsOnly = Boolean(
    access &&
    routeRoot === "admin" &&
    !access.modules.admin.read &&
    access.canApprove,
  );
  const deniedModule =
    access &&
    requiredModule &&
    !accessMap?.[requiredModule]?.read &&
    !adminApprovalsOnly
      ? requiredModule
      : null;
  const deniedLabel = deniedModule
    ? (ALL_NAV.find((item) => item.module === deniedModule)?.label ??
      titleCase(deniedModule))
    : null;
  const firstAllowed = ALL_NAV.find((item) => accessMap?.[item.module]?.read);

  if (access?.role === "pending") {
    return <AwaitingAccess email={access.email} />;
  }

  return (
    <TourProvider userId={access?.userId ? String(access.userId) : undefined} access={accessMap} welcome={welcome}>
    <div className="surface-glow min-h-screen bg-background">
      <div
        className="no-print fixed inset-y-0 left-0 z-40 hidden md:block"
        style={{ width: collapsed ? 68 : 260 }}
      >
        <SidebarNav
          collapsed={collapsed}
          access={accessMap}
          role={access?.role}
          onToggleCollapse={() => setCollapsed(!collapsed)}
        />
      </div>

      <Sheet open={mobileNav} onOpenChange={setMobileNav}>
        <SheetContent
          side="left"
          className="w-[300px] border-r-white/10 bg-sidebar p-0 text-sidebar-foreground"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>GatherOS navigation</SheetTitle>
          </SheetHeader>
          <SidebarNav
            collapsed={false}
            access={accessMap}
            role={access?.role}
            onNavigate={() => setMobileNav(false)}
          />
        </SheetContent>
      </Sheet>

      <div
        className={cn(
          "flex min-h-screen flex-col transition-[margin] duration-300 ease-out md:ml-[68px]",
          !collapsed && "md:ml-[260px]",
        )}
      >
        <Topbar
          onOpenNav={() => setMobileNav(true)}
          onOpenPalette={() => setPaletteOpen(true)}
          onOpenProfile={openProfile}
          dark={dark}
          setDark={setDark}
          allowDark={appearance?.theme?.darkMode ?? true}
        />
        <main data-tour="main" className="flex-1 px-4 py-6 md:px-7 md:py-8 lg:px-9">
          <div
            key={location.pathname}
            className="animate-page-in mx-auto w-full max-w-[1500px]"
          >
            {!access ? (
              <div className="flex min-h-[50vh] items-center justify-center">
                <p className="animate-pulse text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
                  Checking your access…
                </p>
              </div>
            ) : deniedModule ? (
              <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center text-center">
                <span className="flex size-11 items-center justify-center rounded-full border border-border bg-card">
                  <ShieldAlert className="size-5 text-[#1F5F8B]" />
                </span>
                <p className="mt-4 font-display text-xl font-semibold">
                  Access restricted
                </p>
                <p className="mt-2 max-w-sm text-xs leading-5 text-muted-foreground">
                  Your role ({access.label}) does not include the {deniedLabel}{" "}
                  module. Ask an administrator if you need access, or continue
                  to a module available to you.
                </p>
                {firstAllowed && (
                  <Button
                    className="mt-5"
                    size="sm"
                    onClick={() => navigate(firstAllowed.to)}
                  >
                    Go to {firstAllowed.label}
                  </Button>
                )}
              </div>
            ) : (
              <AppErrorBoundary>
                <Outlet />
              </AppErrorBoundary>
            )}
          </div>
        </main>
        <footer className="no-print border-t border-border/60 px-4 py-3.5 text-[11.5px] text-muted-foreground md:px-7">
          <div className="mx-auto flex max-w-[1500px] flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <span>
              © {new Date().getFullYear()}{" "}
              {appearance?.org?.organisationName ?? "The Gathering & Co."} All
              rights reserved.
            </span>
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <a
                href={`mailto:${appearance?.footer?.contactEmail ?? appearance?.org?.contactEmail ?? "hello@thegatheringandco.online"}`}
                className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
              >
                <Mail className="size-3" />{" "}
                {appearance?.footer?.contactEmail ??
                  appearance?.org?.contactEmail ??
                  "hello@thegatheringandco.online"}
              </a>
              {appearance?.footer?.contactPhone && (
                <span>{appearance.footer.contactPhone}</span>
              )}
              {appearance?.footer?.address && (
                <span>{appearance.footer.address}</span>
              )}
            </span>
          </div>
        </footer>
      </div>

      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display">My profile</DialogTitle>
            <DialogDescription>
              Your name appears on approvals, audit entries and activity. Email
              is tied to your sign-in account and cannot be changed here.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!profileForm.name.trim()) return;
              setProfileSaving(true);
              try {
                await saveDetails({
                  name: profileForm.name,
                  preferredName: profileForm.preferredName || undefined,
                  pronouns: profileForm.pronouns || undefined,
                  bio: profileForm.bio || undefined,
                  title: profileForm.title || undefined,
                  phone: profileForm.phone || undefined,
                  location: profileForm.location || undefined,
                  timezone: profileForm.timezone || undefined,
                  workHours: profileForm.workHours || undefined,
                  skills: profileForm.skills
                    ? profileForm.skills.split(",")
                    : undefined,
                  languages: profileForm.languages
                    ? profileForm.languages.split(",")
                    : undefined,
                  links: profileForm.links || undefined,
                  signature: profileForm.signature || undefined,
                });
                await savePreferences({
                  landingPath: prefForm.landingPath,
                  theme: prefForm.theme,
                  language: prefForm.language,
                  dateFormat: prefForm.dateFormat,
                  quietFrom: prefForm.quietFrom || undefined,
                  quietTo: prefForm.quietTo || undefined,
                  signInAlerts: prefForm.signInAlerts,
                });
                if (prefForm.theme !== "system") {
                  setDark(prefForm.theme === "dark");
                }
                toast.success("Profile updated");
                setProfileOpen(false);
              } catch (err) {
                toast.error(
                  err instanceof Error
                    ? err.message
                    : "Could not update your profile",
                );
              } finally {
                setProfileSaving(false);
              }
            }}
          >
            <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-2.5">
              <Avatar className="size-14 shadow-sm">
                {profile?.imageUrl && (
                  <AvatarImage
                    src={profile.imageUrl}
                    alt={profile.name ?? "Profile photo"}
                    className="object-cover"
                  />
                )}
                <AvatarFallback className="bg-[linear-gradient(135deg,#0B6B4F,#155F8D)] text-sm font-semibold text-white">
                  {initials(profile?.name ?? profile?.email)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap gap-1.5">
                  <input
                    ref={avatarInput}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(event) => {
                      void uploadAvatar(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-[11.5px]"
                    disabled={avatarSaving}
                    onClick={() => avatarInput.current?.click()}
                  >
                    {avatarSaving
                      ? "Uploading…"
                      : profile?.imageUrl
                        ? "Change photo"
                        : "Upload photo"}
                  </Button>
                  {profile?.imageUrl && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 text-[11.5px] text-red-700"
                      disabled={avatarSaving}
                      onClick={async () => {
                        try {
                          await removeAvatar({});
                          toast.success("Profile photo removed");
                        } catch (err) {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Could not remove the photo",
                          );
                        }
                      }}
                    >
                      Remove
                    </Button>
                  )}
                </div>
                <p className="text-[10.5px] leading-4 text-muted-foreground">
                  JPG, PNG, WebP or GIF up to 5 MB. Your photo appears on
                  approvals, activity and the team directory.
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    ref={coverInput}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(event) => {
                      void uploadCover(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-6 px-1.5 text-[11px]"
                    disabled={coverSaving}
                    onClick={() => coverInput.current?.click()}
                  >
                    {coverSaving
                      ? "Uploading cover…"
                      : detail?.coverUrl
                        ? "Change cover image"
                        : "Add cover image"}
                  </Button>
                  {detail?.coverUrl && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-6 px-1.5 text-[11px] text-red-700"
                      onClick={async () => {
                        await removeCover({});
                        toast.success("Cover image removed");
                      }}
                    >
                      Remove cover
                    </Button>
                  )}
                </div>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Full name</Label>
              <Input
                value={profileForm.name}
                onChange={(event) =>
                  setProfileForm({ ...profileForm, name: event.target.value })
                }
                className="h-9 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Email</Label>
              <Input
                value={profile?.email ?? ""}
                readOnly
                disabled
                className="h-9 text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Job title</Label>
                <Input
                  value={profileForm.title}
                  onChange={(event) =>
                    setProfileForm({
                      ...profileForm,
                      title: event.target.value,
                    })
                  }
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Department</Label>
                <Input
                  value={profile?.department ?? "Unassigned"}
                  readOnly
                  disabled
                  className="h-9 text-sm"
                />
              </div>
            </div>
            <p className="text-[11.5px] leading-5 text-muted-foreground">
              Department, head and lead allocation is controlled by a super
              administrator in CMS &amp; Departments.
              {profile?.departmentRole
                ? ` Your role: ${profile.departmentRole}.`
                : ""}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Phone</Label>
                <Input
                  value={profileForm.phone}
                  onChange={(event) =>
                    setProfileForm({ ...profileForm, phone: event.target.value })
                  }
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Preferred name</Label>
                <Input
                  value={profileForm.preferredName}
                  onChange={(event) =>
                    setProfileForm({
                      ...profileForm,
                      preferredName: event.target.value,
                    })
                  }
                  placeholder="How people address you"
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Pronouns</Label>
                <Input
                  value={profileForm.pronouns}
                  onChange={(event) =>
                    setProfileForm({ ...profileForm, pronouns: event.target.value })
                  }
                  placeholder="She / her"
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Work location</Label>
                <Input
                  value={profileForm.location}
                  onChange={(event) =>
                    setProfileForm({ ...profileForm, location: event.target.value })
                  }
                  placeholder="Nairobi office"
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Time zone</Label>
                <Input
                  value={profileForm.timezone}
                  onChange={(event) =>
                    setProfileForm({ ...profileForm, timezone: event.target.value })
                  }
                  placeholder="Africa/Nairobi"
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Working hours</Label>
                <Input
                  value={profileForm.workHours}
                  onChange={(event) =>
                    setProfileForm({
                      ...profileForm,
                      workHours: event.target.value,
                    })
                  }
                  placeholder="08:30–17:30"
                  className="h-9 text-sm"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Short bio</Label>
              <Textarea
                rows={2}
                value={profileForm.bio}
                onChange={(event) =>
                  setProfileForm({ ...profileForm, bio: event.target.value })
                }
                placeholder="What you do at The Gathering & Co."
                className="text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Skills (comma separated)</Label>
                <Input
                  value={profileForm.skills}
                  onChange={(event) =>
                    setProfileForm({ ...profileForm, skills: event.target.value })
                  }
                  placeholder="Production, Logistics"
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Languages (comma separated)</Label>
                <Input
                  value={profileForm.languages}
                  onChange={(event) =>
                    setProfileForm({
                      ...profileForm,
                      languages: event.target.value,
                    })
                  }
                  placeholder="English, Swahili"
                  className="h-9 text-sm"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Links</Label>
                <Input
                  value={profileForm.links}
                  onChange={(event) =>
                    setProfileForm({ ...profileForm, links: event.target.value })
                  }
                  placeholder="LinkedIn or portfolio link"
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Email signature</Label>
                <Input
                  value={profileForm.signature}
                  onChange={(event) =>
                    setProfileForm({
                      ...profileForm,
                      signature: event.target.value,
                    })
                  }
                  placeholder="Name, title, phone"
                  className="h-9 text-sm"
                />
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-3">
              <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Personal settings
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">Start page</Label>
                  <select
                    value={prefForm.landingPath}
                    onChange={(event) =>
                      setPrefForm({
                        ...prefForm,
                        landingPath: event.target.value,
                      })
                    }
                    className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                  >
                    <option value="/dashboard">Dashboard</option>
                    <option value="/calendar">Calendar</option>
                    <option value="/projects">Projects</option>
                    <option value="/events">Events</option>
                    <option value="/finance">Finance</option>
                    <option value="/people">People</option>
                    <option value="/directory">Team directory</option>
                    <option value="/notifications">Notifications</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Theme</Label>
                  <select
                    value={prefForm.theme}
                    onChange={(event) =>
                      setPrefForm({ ...prefForm, theme: event.target.value })
                    }
                    className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                  >
                    <option value="system">Follow my device</option>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Language</Label>
                  <select
                    value={prefForm.language}
                    onChange={(event) =>
                      setPrefForm({ ...prefForm, language: event.target.value })
                    }
                    className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                  >
                    <option value="en">English</option>
                    <option value="sw">Kiswahili</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Date format</Label>
                  <select
                    value={prefForm.dateFormat}
                    onChange={(event) =>
                      setPrefForm({
                        ...prefForm,
                        dateFormat: event.target.value,
                      })
                    }
                    className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                  >
                    <option value="dmy">Day / Month / Year</option>
                    <option value="mdy">Month / Day / Year</option>
                    <option value="ymd">Year / Month / Day</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Quiet hours start</Label>
                  <Input
                    type="time"
                    value={prefForm.quietFrom}
                    onChange={(event) =>
                      setPrefForm({ ...prefForm, quietFrom: event.target.value })
                    }
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Quiet hours end</Label>
                  <Input
                    type="time"
                    value={prefForm.quietTo}
                    onChange={(event) =>
                      setPrefForm({ ...prefForm, quietTo: event.target.value })
                    }
                    className="h-9 text-sm"
                  />
                </div>
              </div>
              <label className="flex items-start gap-2 text-[11.5px] leading-4 text-muted-foreground">
                <input
                  type="checkbox"
                  checked={prefForm.signInAlerts}
                  onChange={(event) =>
                    setPrefForm({
                      ...prefForm,
                      signInAlerts: event.target.checked,
                    })
                  }
                  className="mt-0.5"
                />
                Email me about account and access changes.
              </label>
              <p className="text-[10.5px] leading-4 text-muted-foreground">
                Email from notifications waits during quiet hours. Critical
                alerts still send.
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setProfileOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={profileSaving || !profileForm.name.trim()}
              >
                {profileSaving ? "Saving…" : "Save profile"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        access={accessMap}
      />
    </div>
    </TourProvider>
  );
}

export function PageActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}
