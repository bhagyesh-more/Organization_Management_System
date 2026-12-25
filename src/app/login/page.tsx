import Link from "next/link";
import { AuthForm } from "@/components/oms/auth-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; email?: string; error?: string }>;
}) {
  const params = await searchParams;
  const safeNext =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : "/onboarding";
  const defaultEmail = (params.email ?? "").trim();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-12">
      <AuthForm mode="login" nextPath={safeNext} defaultEmail={defaultEmail} />
      <Link href="/" className="mt-6 text-sm text-slate-500 hover:text-slate-800">
        ← Back to overview
      </Link>
    </main>
  );
}
