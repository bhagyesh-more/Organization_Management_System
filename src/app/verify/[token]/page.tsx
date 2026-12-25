import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CheckCircle2, ShieldAlert } from "lucide-react";

export default async function VerifyContributionPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createSupabaseServerClient();

  const { data } = await supabase.rpc("verify_contribution_token", {
    p_token: token,
  });

  const claim = data?.[0];

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 py-12">
      {claim ? (
        <article className="w-full rounded-2xl border border-emerald-200 bg-white p-7 shadow-sm">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Verified Contribution Record
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">{claim.title}</h1>
          <p className="mt-1 text-sm text-slate-600">
            Awarded by <span className="font-semibold text-slate-900">{claim.org_name}</span>
          </p>
          <dl className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Member</dt>
              <dd className="font-medium text-slate-900">{claim.member_name}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Category</dt>
              <dd className="font-medium text-slate-900">{claim.category_name}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Date</dt>
              <dd className="font-medium text-slate-900">{claim.occurred_on}</dd>
            </div>
            {claim.hours_contributed !== null ? (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Hours</dt>
                <dd className="font-medium text-slate-900">{claim.hours_contributed}</dd>
              </div>
            ) : null}
            {claim.verified_at ? (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Verified on</dt>
                <dd className="font-medium text-slate-900">
                  {new Date(claim.verified_at).toLocaleDateString()}
                </dd>
              </div>
            ) : null}
          </dl>
          {claim.summary ? (
            <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{claim.summary}</p>
          ) : null}
        </article>
      ) : (
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
          <ShieldAlert className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <h1 className="mt-3 text-lg font-semibold text-slate-900">Proof link not found</h1>
          <p className="mt-1 text-sm text-slate-600">
            This verification token is invalid, revoked, or not yet verified.
          </p>
        </div>
      )}
      <Link href="/" className="mt-6 text-xs text-slate-500 hover:text-slate-800">
        Organization Management System
      </Link>
    </main>
  );
}
