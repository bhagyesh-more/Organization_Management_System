import Link from "next/link";
import { WorkspacePreview } from "@/components/oms/workspace-preview";
import { ThemeToggle } from "@/components/oms/theme-toggle";
import {
  ArrowRightLeft,
  Award,
  BookOpenCheck,
  Building2,
  ClipboardCheck,
  Shield,
} from "lucide-react";

const PILLARS = [
  {
    icon: Building2,
    title: "Multi-Tenant Isolation",
    body: "Every record is scoped by org_id with composite foreign keys and PostgreSQL Row-Level Security.",
  },
  {
    icon: ClipboardCheck,
    title: "Work Distribution",
    body: "Projects, tasks, blockers, evidence gates, and dashboards separating status, priority, and deadline health.",
  },
  {
    icon: BookOpenCheck,
    title: "Organization Memory",
    body: "Meeting minutes, tagged records, ADR-style decisions, and permission-aware full-text search.",
  },
  {
    icon: Award,
    title: "Contribution Passport",
    body: "Verified member contributions, hours, leadership roles, and exportable transcripts.",
  },
  {
    icon: ArrowRightLeft,
    title: "Leadership Handover",
    body: "Structured transition checklists with dual sign-off and zero plaintext passwords or secrets.",
  },
  {
    icon: Shield,
    title: "Controlled Public API",
    body: "External websites read only approved, sanitized records—never direct database access.",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:py-16">
      <header className="max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-medium text-blue-800 sm:text-xs">
            Phase 0–1 Foundation · Initial Pilot: MMIT IEEE Student Branch
          </p>
          <ThemeToggle />
        </div>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Organization Management System
        </h1>
        <p className="mt-3 text-base leading-6 text-slate-600 sm:mt-4 sm:text-lg sm:leading-7">
          A configurable, multi-organization platform for coordinating people and
          work, preserving institutional knowledge, recognizing verified
          contributions, and maintaining continuity across leadership changes.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link
            href="/signup"
            className="w-full rounded-lg bg-blue-600 px-5 py-2.5 text-center text-sm font-medium text-white shadow-xs transition hover:bg-blue-700 sm:w-auto"
          >
            Create workspace
          </Link>
          <Link
            href="/login"
            className="w-full rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-center text-sm font-medium text-slate-800 transition hover:bg-slate-50 sm:w-auto"
          >
            Sign in
          </Link>
        </div>
      </header>

      <section className="mt-10" aria-label="Interactive template configurability preview">
        <WorkspacePreview />
      </section>

      <section className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Core modules">
        {PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <article
              key={pillar.title}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                {pillar.title}
              </h3>
              <p className="mt-1.5 text-sm leading-6 text-slate-600">
                {pillar.body}
              </p>
            </article>
          );
        })}
      </section>

      <footer className="mt-14 border-t border-slate-200 pt-6 text-sm text-slate-500">
        Core workflows operate completely with AI disabled. Non-punitive reporting
        focuses on blockers, deadlines, and team capacity rather than member rankings.
      </footer>
    </main>
  );
}
