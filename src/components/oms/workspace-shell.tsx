"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOutAction } from "@/modules/organizations/actions";
import type { OrgSummary } from "@/modules/organizations/context";
import type { OrgTerminology } from "@/modules/templates/packs";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/oms/theme-toggle";
import {
  ArrowRightLeft,
  Award,
  BarChart3,
  Bell,
  BookOpenCheck,
  CalendarDays,
  CheckSquare,
  FolderKanban,
  Globe,
  Layers3,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Plus,
  Settings,
  Sparkles,
  UserCheck,
  Users,
  X,
} from "lucide-react";

interface WorkspaceShellProps {
  org: { slug: string; name: string; brand_color: string; logo_url?: string | null };
  myOrgs: OrgSummary[];
  terminology: OrgTerminology;
  userEmail: string;
  unreadChatCount?: number;
  children: React.ReactNode;
}

function OrgAvatar({
  name,
  brandColor,
  logoUrl,
  size = "md",
}: {
  name: string;
  brandColor: string;
  logoUrl?: string | null;
  size?: "sm" | "md";
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
  const box = size === "sm" ? "h-7 w-7 rounded-md text-[10px]" : "h-8 w-8 rounded-lg text-xs";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden font-bold text-white ${box}`}
      style={{ backgroundColor: brandColor }}
      aria-hidden="true"
    >
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        initials || "O"
      )}
    </span>
  );
}

export function WorkspaceShell({
  org,
  myOrgs,
  terminology,
  userEmail,
  unreadChatCount = 0,
  children,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const base = `/org/${org.slug}`;

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setDrawerOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const navItems = [
    { href: `${base}/dashboard`, label: "Dashboard", icon: LayoutDashboard },
    { href: `${base}/my-work`, label: "My Work", icon: UserCheck },
    { href: `${base}/chat`, label: "Chat", icon: MessageSquare, badge: unreadChatCount },
    { href: `${base}/notifications`, label: "Notifications", icon: Bell },
    { href: `${base}/tasks`, label: "Tasks", icon: CheckSquare },
    { href: `${base}/projects`, label: `${terminology.projectSingular}s`, icon: FolderKanban },
    { href: `${base}/events`, label: "Events", icon: CalendarDays },
    { href: `${base}/announcements`, label: "Announcements", icon: Megaphone },
    { href: `${base}/memory`, label: "Memory", icon: BookOpenCheck },
    { href: `${base}/assistant`, label: "Assistant", icon: Sparkles },
    { href: `${base}/contributions`, label: terminology.contributionLabel, icon: Award },
    { href: `${base}/handovers`, label: "Handovers", icon: ArrowRightLeft },
    { href: `${base}/reports`, label: "Reports", icon: BarChart3 },
    { href: `${base}/publishing`, label: "Publishing", icon: Globe },
    { href: `${base}/units`, label: terminology.unitPlural, icon: Layers3 },
    { href: `${base}/members`, label: terminology.memberPlural, icon: Users },
    { href: `${base}/settings`, label: "Settings", icon: Settings },
  ];

  const mobileTabs = [
    { href: `${base}/dashboard`, label: "Home", icon: LayoutDashboard },
    { href: `${base}/chat`, label: "Chat", icon: MessageSquare, badge: unreadChatCount },
    { href: `${base}/tasks`, label: "Tasks", icon: CheckSquare },
    { href: `${base}/my-work`, label: "My Work", icon: UserCheck },
  ];

  function renderSidebarContent(onNavigate?: () => void) {
    return (
      <>
        <div className="border-b border-slate-200 p-4">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <OrgAvatar name={org.name} brandColor={org.brand_color} logoUrl={org.logo_url} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">{org.name}</p>
                <p className="truncate text-xs text-slate-500">/{org.slug}</p>
              </div>
            </div>
            {onNavigate ? (
              <button
                type="button"
                onClick={onNavigate}
                aria-label="Close navigation menu"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 lg:hidden"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="mt-3 flex items-center gap-2">
            <select
              aria-label="Switch organization"
              value={org.slug}
              onChange={(e) => {
                onNavigate?.();
                router.push(`/org/${e.target.value}/dashboard`);
              }}
              className="block w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600"
            >
              {myOrgs.map((item) => (
                <option key={item.org_id} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
            <Link
              href="/onboarding"
              onClick={onNavigate}
              title="Create or manage workspaces"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-3" aria-label="Workspace">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "flex min-h-[42px] items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition lg:min-h-0",
                  active
                    ? "bg-blue-50 text-blue-800"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="flex-1 truncate">{item.label}</span>
                {"badge" in item && item.badge && item.badge > 0 ? (
                  <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs text-slate-500">{userEmail}</p>
            <ThemeToggle compact />
          </div>
          <form action={signOutAction} className="mt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </form>
        </div>
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:flex-row">
      {/* Mobile sticky top bar */}
      <header className="print:hidden sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur lg:hidden">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <OrgAvatar
            name={org.name}
            brandColor={org.brand_color}
            logoUrl={org.logo_url}
            size="sm"
          />
          <p className="truncate text-sm font-semibold text-slate-900">{org.name}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <ThemeToggle compact />
          <Link
            href="/onboarding"
            title="Switch or create workspace"
            aria-label="Switch or create workspace"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Mobile slide-over drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            {renderSidebarContent(() => setDrawerOpen(false))}
          </aside>
        </div>
      ) : null}

      {/* Desktop fixed sidebar */}
      <aside className="print:hidden hidden border-slate-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r">
        {renderSidebarContent()}
      </aside>

      <main className="min-w-0 flex-1 px-4 py-5 pb-24 sm:px-6 sm:py-6 lg:px-10 lg:py-8 print:p-0">
        {children}
      </main>

      {/* Mobile bottom quick navigation */}
      <nav
        aria-label="Quick navigation"
        className="print:hidden fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden"
      >
        {mobileTabs.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition",
                active ? "text-blue-700" : "text-slate-500 hover:text-slate-900"
              )}
            >
              <span className="relative">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {"badge" in item && item.badge && item.badge > 0 ? (
                  <span className="absolute -right-2 -top-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[9px] font-bold text-white">
                    {item.badge > 9 ? "9+" : item.badge}
                  </span>
                ) : null}
              </span>
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium text-slate-500 hover:text-slate-900"
        >
          <Menu className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
