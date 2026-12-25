import Link from "next/link";
import { AuthForm } from "@/components/oms/auth-form";

export default function SignupPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-12">
      <AuthForm mode="signup" nextPath="/onboarding" />
      <Link href="/" className="mt-6 text-sm text-slate-500 hover:text-slate-800">
        ← Back to overview
      </Link>
    </main>
  );
}
