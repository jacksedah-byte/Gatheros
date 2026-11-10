import { BrandMark } from "@/components/BrandMark";
import { useBranding } from "@/hooks/use-branding";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { useMutation, useQuery } from "convex/react";
import {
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
  FileSignature,
  FolderKanban,
  Globe2,
  Handshake,
  LayoutDashboard,
  Library,
  LogOut,
  Megaphone,
  Menu as MenuIcon,
  Mic2,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings2,
  ShieldAlert,
  ShoppingCart,
  Shapes,
  Sparkles,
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
      { label: "Overview", to: "/dashboard", icon: LayoutDashboard, module: "overview" },
      { label: "Calendar", to: "/calendar", icon: Calendar, module: "calendar" },
    ],
  },
  {
    label: "Commercial",
    items: [
      { label: "Business Development", to: "/business-development", icon: TrendingUp, module: "bd" },
      { label: "Clients & CRM", to: "/crm", icon: Building2, module: "crm" },
      { label: "Sponsors & Partnerships", to: "/sponsors", icon: Handshake, module: "sponsors" },
    ],
  },
  {
    label: "Delivery",
    items: [
      { label: "Projects", to: "/projects", icon: FolderKanban, module: "projects" },
      { label: "Events & Production", to: "/events", icon: CalendarDays, module: "events" },
      { label: "Event Properties", to: "/properties", icon: Shapes, module: "properties" },
      { label: "Speakers & Talent", to: "/talent", icon: Mic2, module: "talent" },
    ],
  },
  {
    label: "Finance & supply",
    items: [
      { label: "Finance", to: "/finance", icon: Banknote, module: "finance" },
      { label: "Procurement", to: "/procurement", icon: ShoppingCart, module: "procurement" },
      { label: "Suppliers & Venues", to: "/suppliers", icon: Truck, module: "suppliers" },
    ],
  },
  {
    label: "Engagement",
    items: [
      { label: "Guests & Registration", to: "/guests", icon: Ticket, module: "guests" },
      { label: "Marketing & Comms", to: "/marketing", icon: Megaphone, module: "marketing" },
      { label: "People & Workforce", to: "/people", icon: Users, module: "people" },
      { label: "Assets & Inventory", to: "/assets", icon: Package, module: "assets" },
    ],
  },
  {
    label: "Governance",
    items: [
      { label: "Contracts & Legal", to: "/contracts", icon: FileSignature, module: "contracts" },
      { label: "Risk & Compliance", to: "/risk", icon: ShieldAlert, module: "risk" },
      { label: "Approvals", to: "/admin?tab=approvals", icon: CheckCircle2, module: "approvals" },
      { label: "Monitoring & Evaluation", to: "/mne", icon: Target, module: "mne" },
      { label: "Knowledge & Documents", to: "/knowledge", icon: Library, module: "knowledge" },
      { label: "Website & CMS", to: "/cms", icon: Globe2, module: "cms" },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { label: "Analytics & Reports", to: "/reports", icon: BarChart3, module: "reports" },
      { label: "GatherOS Assistant", to: "/assistant", icon: Bot, module: "assistant" },
      { label: "Administration", to: "/admin", icon: Settings2, module: "admin" },
    ],
  },
];

const ALL_NAV = NAV_GROUPS.flatMap((g) => g.items);

const MODULE_BY_PATH: Record<string, string> = {
  dashboard: "overview",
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
  people: "people",
  assets: "assets",
  contracts: "contracts",
  risk: "risk",
  mne: "mne",
  knowledge: "knowledge",
  cms: "cms",
  reports: "reports",
  assistant: "assistant",
  admin: "admin",
  approvals: "approvals",
};

const QUICK_ACTIONS = [
  { label: "Create a project", to: "/projects?new=1", icon: FolderKanban, module: "projects", write: true },
  { label: "Create an event", to: "/events?new=1", icon: CalendarDays, module: "events", write: true },
  { label: "Add a client", to: "/crm?new=1", icon: Building2, module: "crm", write: true },
  { label: "Add a supplier", to: "/suppliers?new=1", icon: Truck, module: "suppliers", write: true },
  { label: "Record an expense", to: "/finance?new=expense", icon: Banknote, module: "finance", write: true },
  { label: "Event operations", to: "/events", icon: CircleDot, module: "events", write: false },
  { label: "Review approvals", to: "/admin?tab=approvals", icon: ShieldAlert, module: "approvals", write: false },
];

function useTheme() {
  const [dark, setDark] = useState(() => {
    if (typeof window === "undefined") return false;
    const stored = localStorage.getItem("gatheros:theme");
    return stored ? stored === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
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
  const active = location.pathname === itemPath && (
    itemTab ? currentTab === itemTab : !(itemPath === "/admin" && currentTab === "approvals")
  );
  return (
    <NavLink
      to={item.to}
      onClick={onNavigate}
      className={() =>
        cn(
          "group flex h-8 items-center gap-2.5 rounded px-2.5 text-[13px] transition-colors",
          active
            ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_2px_0_0_var(--sidebar-primary)]"
            : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
        )
      }
      title={collapsed ? item.label : undefined}
    >
      <Icon className="size-4 shrink-0" />
      {!collapsed && <span className="truncate">{item.label}</span>}
      {!collapsed && item.badge && (
        <span className="ml-auto rounded bg-sidebar-primary/15 px-1 text-[9px] font-semibold text-sidebar-primary">
          {item.badge}
        </span>
      )}
    </NavLink>
  );
}

function SidebarNav({
  collapsed,
  access,
  onNavigate,
  onToggleCollapse,
}: {
  collapsed: boolean;
  access?: Record<string, { read: boolean; write: boolean }>;
  onNavigate?: () => void;
  onToggleCollapse?: () => void;
}) {
  const navigate = useNavigate();
  const { appName, companyName } = useBranding();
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
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className={cn("flex h-14 items-center border-b border-sidebar-border", collapsed ? "justify-center px-2" : "justify-between px-4")}>
        <button
          type="button"
          onClick={() => { onNavigate?.(); navigate("/dashboard"); }}
          className="flex items-center gap-2.5 text-left"
        >
          <BrandMark className="size-7 rounded" />
          {!collapsed && (
            <span>
              <span className="font-display block text-[13px] leading-none font-semibold tracking-tight text-[#F2F6F3]">
                {appName}
              </span>
              <span className="mt-1 block text-[9px] uppercase tracking-[0.16em] text-sidebar-foreground/45">
                {companyName}
              </span>
            </span>
          )}
        </button>
        {onToggleCollapse && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="text-sidebar-foreground/40 hover:text-sidebar-foreground"
            aria-label="Collapse navigation"
          >
            <PanelLeftClose className="size-4" />
          </button>
        )}
      </div>

      {!collapsed && (
        <div className="border-b border-sidebar-border px-3 py-2.5">
          <button
            type="button"
            onClick={() => {
              window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }));
            }}
            className="flex w-full items-center gap-2 rounded border border-sidebar-border bg-black/20 px-2.5 py-1.5 text-left text-[11px] text-sidebar-foreground/50 hover:border-sidebar-foreground/20 hover:text-sidebar-foreground/80"
          >
            <Search className="size-3.5" />
            <span>Search everything</span>
            <kbd className="ml-auto rounded border border-sidebar-border px-1 text-[9px]">⌘K</kbd>
          </button>
        </div>
      )}

      <nav className={cn("scrollbar-thin flex-1 overflow-y-auto py-3", collapsed ? "px-1.5" : "px-2.5")}>
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((item) => isAllowed(item.module));
          if (!items.length) return null;
          const open = openGroups[group.label] !== false;
          return (
            <div key={group.label} className="mb-1">
              {!collapsed ? (
                <button
                  type="button"
                  onClick={() => setOpenGroups((prev) => ({ ...prev, [group.label]: !open }))}
                  className="flex h-7 w-full items-center justify-between px-2 text-[9px] font-semibold tracking-[0.14em] text-sidebar-foreground/35 uppercase hover:text-sidebar-foreground/60"
                >
                  {group.label}
                  <ChevronDown className={cn("size-3 transition-transform", !open && "-rotate-90")} />
                </button>
              ) : (
                <div className="mx-auto my-2 h-px w-5 bg-sidebar-border" />
              )}
              {(open || collapsed) && (
                <div className="space-y-0.5">
                  {items.map((item) => (
                    <NavItemRow
                      key={item.to}
                      item={item}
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

      <div className={cn("border-t border-sidebar-border p-2.5", collapsed && "flex justify-center")}>
        {collapsed ? (
          onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="text-sidebar-foreground/50 hover:text-sidebar-foreground"
              aria-label="Expand navigation"
            >
              <PanelLeftOpen className="size-4" />
            </button>
          )
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[10px] text-sidebar-foreground/40">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              Kenya · Africa/Nairobi · KES
            </div>
            <p className="text-[9px] leading-4 text-sidebar-foreground/30">
              Enterprise operations system · v1.0
            </p>
          </div>
        )}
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
    <CommandDialog open={open} onOpenChange={onOpenChange} title={`${appName} command palette`}>
      <CommandInput value={query} onValueChange={setQuery} placeholder="Search records, navigate, or start an action…" />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>No matching records or commands.</CommandEmpty>
        {query.trim().length > 1 && (
          <CommandGroup heading="Records">
            {(results ?? []).map((hit) => (
              <CommandItem key={`${hit.type}-${hit.id}`} value={`${hit.title} ${hit.type}`} onSelect={() => go(hit.href)}>
                <span className="w-24 shrink-0 text-[10px] uppercase tracking-wide text-muted-foreground">{hit.type}</span>
                <span className="truncate">{hit.title}</span>
                {hit.subtitle && <span className="ml-auto max-w-[40%] truncate text-[10px] text-muted-foreground">{hit.subtitle}</span>}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        <CommandGroup heading="Actions">
          {QUICK_ACTIONS.filter((action) =>
            Boolean(access?.[action.module]?.read) && (!action.write || Boolean(access?.[action.module]?.write)),
          ).map((action) => {
            const Icon = action.icon;
            return (
              <CommandItem key={action.label} value={action.label} onSelect={() => go(action.to)}>
                <Icon className="size-4" />
                {action.label}
                <Plus className="ml-auto size-3 opacity-30" />
              </CommandItem>
            );
          })}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Navigate">
          {ALL_NAV.filter((item) => !access || access[item.module]?.read).map((item) => {
            const Icon = item.icon;
            return (
              <CommandItem key={item.to} value={`go ${item.label}`} onSelect={() => go(item.to)}>
                <Icon className="size-4" />
                {item.label}
                <ChevronRight className="ml-auto size-3 opacity-40" />
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}

function NotificationCentre({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const notifications = useQuery(api.overview.notifications);
  const markRead = useMutation(api.workflows.markNotificationRead);
  const markAll = useMutation(api.workflows.markAllNotificationsRead);
  const navigate = useNavigate();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border">
          <div className="flex items-center justify-between">
            <SheetTitle className="font-display text-base">Notifications</SheetTitle>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-[11px]"
              onClick={() => void markAll()}
            >
              Mark all read
            </Button>
          </div>
        </SheetHeader>
        <div className="divide-y divide-border">
          {(notifications ?? []).map((n) => (
            <button
              key={n._id}
              type="button"
              className={cn("block w-full px-4 py-3 text-left hover:bg-muted/60", !n.readAt && "bg-[#1F5F8B]/4")}
              onClick={() => {
                if (!n.readAt) void markRead({ id: n._id });
                if (n.link) {
                  onOpenChange(false);
                  navigate(n.link);
                }
              }}
            >
              <div className="flex items-start gap-2.5">
                <span
                  className={cn(
                    "mt-1.5 size-1.5 shrink-0 rounded-full",
                    n.priority === "critical" ? "bg-red-600" : n.priority === "high" ? "bg-amber-500" : n.readAt ? "bg-border" : "bg-[#1F5F8B]",
                  )}
                />
                <div className="min-w-0">
                  <p className={cn("text-xs leading-5", !n.readAt ? "font-semibold" : "font-medium")}>{n.title}</p>
                  {n.body && <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">{n.body}</p>}
                  <p className="mt-1 text-[10px] text-muted-foreground/70">
                    {titleCase(n.type)} · {dateTime(n.createdAt)}
                  </p>
                </div>
              </div>
            </button>
          ))}
          {notifications && notifications.length === 0 && (
            <p className="px-4 py-10 text-center text-xs text-muted-foreground">No notifications.</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Topbar({
  onOpenNav,
  onOpenPalette,
  onOpenProfile,
  dark,
  setDark,
}: {
  onOpenNav: () => void;
  onOpenPalette: () => void;
  onOpenProfile: () => void;
  dark: boolean;
  setDark: (value: boolean) => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { appName } = useBranding();
  const me = useQuery(api.overview.me);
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
      (segment === "live" ? "Command centre" : /^[a-z0-9]{20,}$/i.test(segment) ? "Record" : titleCase(segment));
    return { label, path, last: index === segments.length - 1 };
  });

  return (
    <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:px-5">
      <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={onOpenNav} aria-label="Open navigation">
        <MenuIcon className="size-4" />
      </Button>
      <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1 text-[11px] text-muted-foreground sm:flex">
        <button type="button" onClick={() => navigate("/dashboard")} className="hover:text-foreground">
          {appName}
        </button>
        {crumbs.slice(0, 3).map((crumb) => (
          <span key={crumb.path} className="flex min-w-0 items-center gap-1">
            <ChevronRight className="size-3 shrink-0 opacity-40" />
            {crumb.last ? (
              <span className="truncate font-medium text-foreground">{crumb.label}</span>
            ) : (
              <button type="button" onClick={() => navigate(crumb.path)} className="truncate hover:text-foreground">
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
          className="hidden h-8 items-center gap-2 rounded border border-border bg-card px-2.5 text-[11px] text-muted-foreground hover:border-foreground/20 sm:flex sm:w-56"
        >
          <Search className="size-3.5" />
          <span className="truncate">Search {appName}…</span>
          <kbd className="ml-auto rounded border border-border px-1 text-[9px]">⌘K</kbd>
        </button>
        <Button variant="ghost" size="icon-sm" className="sm:hidden" onClick={onOpenPalette} aria-label="Search">
          <Search className="size-4" />
        </Button>
        {me?.demoMode && access?.modules.admin.read && (
          <button
            type="button"
            onClick={() => navigate("/admin?tab=demo")}
            className="hidden items-center gap-1 rounded border border-[#2F7D5F]/50 bg-[#2F7D5F]/10 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wider text-[#1F5F46] lg:flex dark:text-[#A8D8C4]"
            title="This workspace contains demonstration records. Manage it in Administration."
          >
            <CircleDot className="size-2.5" /> Demo data
          </button>
        )}
        <Button variant="ghost" size="icon-sm" onClick={() => setDark(!dark)} aria-label="Toggle theme">
          {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </Button>
        <Button variant="ghost" size="icon-sm" className="relative" onClick={() => setNotificationsOpen(true)} aria-label="Notifications">
          <Bell className="size-4" />
          {unread > 0 && (
            <span className="absolute top-1 right-1 flex size-3.5 items-center justify-center rounded-full bg-[#1F5F8B] text-[8px] font-bold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="ml-0.5 flex items-center gap-2 rounded-full outline-none" aria-label="Account menu">
              <Avatar className="size-7">
                <AvatarFallback className="bg-[#145C46] text-[10px] font-semibold text-[#F2F6F3]">
                  {initials(user?.name ?? user?.email)}
                </AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel>
              <p className="text-xs font-semibold">{user?.name ?? "Team member"}</p>
              <p className="text-[11px] font-normal text-muted-foreground">{user?.email}</p>
              {access && (
                <Badge variant="outline" className="mt-2 text-[9px]">
                  {access.label}
                </Badge>
              )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onOpenProfile}>
              <Users className="size-3.5" /> My profile
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {access?.modules.admin.read ? (
              <>
                <DropdownMenuItem onClick={() => navigate("/admin?tab=settings")}>
                  <Settings2 className="size-3.5" /> Workspace settings
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/admin?tab=users")}>
                  <ShieldAlert className="size-3.5" /> Roles & permissions
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/admin?tab=demo")}>
                  <Sparkles className="size-3.5" /> Workspace data
                </DropdownMenuItem>
              </>
            ) : access?.canApprove ? (
              <DropdownMenuItem onClick={() => navigate("/admin?tab=approvals")}>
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
      <NotificationCentre open={notificationsOpen} onOpenChange={setNotificationsOpen} />
    </header>
  );
}

export function AppShell() {
  const ensureProfile = useMutation(api.workflows.ensureProfile);
  const access = useQuery(api.admin.myAccess);
  const { appName } = useBranding();
  const me = useQuery(api.overview.me);
  const profile = useQuery(api.admin.myProfile);
  const updateProfile = useMutation(api.admin.updateProfile);
  const { dark, setDark } = useTheme();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("gatheros:nav-collapsed") === "1");
  const [mobileNav, setMobileNav] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: "", title: "", department: "", phone: "" });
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

  const openProfile = () => {
    setProfileForm({
      name: profile?.name ?? access?.name ?? "",
      title: profile?.title ?? "",
      department: profile?.department ?? "",
      phone: profile?.phone ?? "",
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

  const accessMap: Record<string, { read: boolean; write: boolean }> | undefined = access
    ? {
        ...(access.modules as Record<string, { read: boolean; write: boolean }>),
        approvals: { read: Boolean(access.canApprove), write: Boolean(access.canApprove) },
      }
    : undefined;
  const routeRoot = location.pathname.split("/").filter(Boolean)[0] ?? "dashboard";
  const requiredModule = MODULE_BY_PATH[routeRoot];
  const adminApprovalsOnly = Boolean(
    access &&
    routeRoot === "admin" &&
    !access.modules.admin.read &&
    access.canApprove,
  );
  const deniedModule =
    access && requiredModule && !accessMap?.[requiredModule]?.read && !adminApprovalsOnly
      ? requiredModule
      : null;
  const deniedLabel = deniedModule
    ? ALL_NAV.find((item) => item.module === deniedModule)?.label ?? titleCase(deniedModule)
    : null;
  const firstAllowed = ALL_NAV.find((item) => accessMap?.[item.module]?.read);

  return (
    <div className="min-h-screen bg-background">
      <div className="no-print fixed inset-y-0 left-0 z-40 hidden md:block" style={{ width: collapsed ? 64 : 248 }}>
        <SidebarNav
          collapsed={collapsed}
          access={accessMap}
          onToggleCollapse={() => setCollapsed(!collapsed)}
        />
      </div>

      <Sheet open={mobileNav} onOpenChange={setMobileNav}>
        <SheetContent side="left" className="w-[280px] p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>GatherOS navigation</SheetTitle>
          </SheetHeader>
          <SidebarNav collapsed={false} access={accessMap} onNavigate={() => setMobileNav(false)} />
        </SheetContent>
      </Sheet>

      <div
        className={cn(
          "flex min-h-screen flex-col transition-[margin] duration-200 md:ml-16",
          !collapsed && "md:ml-[248px]",
        )}
      >
        <Topbar
          onOpenNav={() => setMobileNav(true)}
          onOpenPalette={() => setPaletteOpen(true)}
          onOpenProfile={openProfile}
          dark={dark}
          setDark={setDark}
        />
        {me?.demoMode && (
          <div className="no-print flex items-center gap-2 border-b border-[#2F7D5F]/25 bg-[#2F7D5F]/8 px-4 py-1.5 text-[10px] text-[#1F5F46] dark:text-[#A8D8C4]">
            <span className="font-semibold uppercase tracking-wider">Demonstration workspace</span>
            <span className="hidden sm:inline">
              Figures are derived from clearly labelled sample records — not company actuals. Clear or reset it in
              Administration → Workspace data.
            </span>
          </div>
        )}
        <main className="flex-1 px-4 py-5 md:px-6 md:py-6 lg:px-7">
          <div className="mx-auto w-full max-w-[1500px]">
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
                <p className="mt-4 font-display text-xl font-semibold">Access restricted</p>
                <p className="mt-2 max-w-sm text-xs leading-5 text-muted-foreground">
                  Your role ({access.label}) does not include the {deniedLabel} module. Ask an administrator if you need access, or continue to a module available to you.
                </p>
                {firstAllowed && (
                  <Button className="mt-5" size="sm" onClick={() => navigate(firstAllowed.to)}>
                    Go to {firstAllowed.label}
                  </Button>
                )}
              </div>
            ) : (
              <Outlet />
            )}
          </div>
        </main>
        <footer className="no-print border-t border-border px-4 py-3 text-[10px] text-muted-foreground md:px-6">
          <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-2">
            <span>{appName} · The Gathering & Co. · Internal operating system</span>
            <span className="flex items-center gap-3">
              <span>Kenya Data Protection Act — access controlled</span>
              <span className="hidden sm:inline">Server-side permissions · Audit trail active</span>
            </span>
          </div>
        </footer>
      </div>

      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">My profile</DialogTitle>
            <DialogDescription>
              Your name appears on approvals, audit entries and activity. Email is tied to your sign-in account and cannot be changed here.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!profileForm.name.trim()) return;
              setProfileSaving(true);
              try {
                await updateProfile({
                  name: profileForm.name,
                  title: profileForm.title || undefined,
                  department: profileForm.department || undefined,
                  phone: profileForm.phone || undefined,
                });
                toast.success("Profile updated");
                setProfileOpen(false);
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Could not update your profile");
              } finally {
                setProfileSaving(false);
              }
            }}
          >
            <div className="space-y-1.5">
              <Label className="text-xs">Full name</Label>
              <Input value={profileForm.name} onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })} className="h-9 text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Email</Label>
              <Input value={profile?.email ?? ""} readOnly disabled className="h-9 text-sm" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Job title</Label>
                <Input value={profileForm.title} onChange={(event) => setProfileForm({ ...profileForm, title: event.target.value })} className="h-9 text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Department</Label>
                <Input value={profileForm.department} onChange={(event) => setProfileForm({ ...profileForm, department: event.target.value })} className="h-9 text-sm" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Phone</Label>
              <Input value={profileForm.phone} onChange={(event) => setProfileForm({ ...profileForm, phone: event.target.value })} className="h-9 text-sm" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setProfileOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={profileSaving || !profileForm.name.trim()}>
                {profileSaving ? "Saving…" : "Save profile"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} access={accessMap} />
    </div>
  );
}

export function PageActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}
