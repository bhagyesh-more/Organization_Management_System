import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AcceptInviteForm } from "@/components/oms/member-controls";
import { UserPlus } from "lucide-react";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 py-12">
      <div className="w-full rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <UserPlus className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-slate-900">Workspace Invitation</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Accept this invite to join the organization with the role assigned by its administrator.
        </p>

        <div className="mt-6">
          {user ? (
            <>
              <p className="mb-3 text-xs text-slate-500">Signed in as {user.email}</p>
              <AcceptInviteForm token={token} />
            </>
          ) : (
            <div className="space-y-3">
              <Link
                href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}
                className="block w-full rounded-lg bg-blue-600 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-blue-700"
              >
                Sign in to accept
              </Link>
              <Link
                href={`/signup`}
                className="block w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-center text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                Create an account first
              </Link>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
