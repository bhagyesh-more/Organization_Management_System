"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOutAction } from "@/modules/organizations/actions";
import type { OrgSummary } from "@/modules/organizations/context";
import type { OrgTerminology } from "@/modules/templates/packs";
import { cn } from "@/lib/utils";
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
  Plus,
  Settings,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";

interface WorkspaceShellProps {
  org: { slug: string; name: string; brand_color: string };
  myOrgs: OrgSummary[];
  terminology: OrgTerminology;
  userEmail: string;
  children: React.ReactNode;
}

export function WorkspaceShell({
  org,
  myOrgs,
  terminology,
  userEmail,
  children,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const base = `/org/${org.slug}`;

  const navItems = [
    { href: `${base}/dashboard`, label: "Dashboard", icon: LayoutDashboard },
    { href: `${base}/my-work`, label: "My Work", icon: UserCheck },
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

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:flex-row">
      <aside className="flex w-full flex-col border-b border-slate-200 bg-white lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="border-b border-slate-200 p-4">
          <div className="flex items-center gap-2.5">
            <span
              className="h-8 w-8 shrink-0 rounded-lg"
              style={{ backgroundColor: org.brand_color }}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{org.name}</p>
              <p className="truncate text-xs text-slate-500">/{org.slug}</p>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <select
              aria-label="Switch organization"
              value={org.slug}
              onChange={(e) => router.push(`/org/${e.target.value}/dashboard`)}
              className="block w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-blue-600"
            >
              {myOrgs.map((item) => (
                <option key={item.org_id} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
            <Link
              href="/onboarding"
              title="Create or manage workspaces"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <nav className="flex flex-1 flex-wrap gap-1 p-3 lg:flex-col" aria-label="Workspace">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition",
                  active
                    ? "bg-blue-50 text-blue-800"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <p className="truncate text-xs text-slate-500">{userEmail}</p>
          <form action={signOutAction} className="mt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-6 py-8 lg:px-10">{children}</main>
    </div>
  );
}
