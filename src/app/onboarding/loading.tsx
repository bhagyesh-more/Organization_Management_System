export default function OnboardingLoading() {
  return (
    <main
      className="mx-auto max-w-4xl animate-pulse space-y-8 px-6 py-10 lg:py-14"
      aria-busy="true"
      aria-label="Loading workspaces"
    >
      <div className="space-y-2 border-b border-slate-200 pb-6">
        <div className="h-3 w-48 rounded bg-slate-200" />
        <div className="h-7 w-44 rounded bg-slate-200" />
        <div className="h-4 w-60 rounded bg-slate-100" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="h-20 rounded-xl border border-slate-200 bg-white" />
        ))}
      </div>
      <div className="h-80 rounded-2xl border border-slate-200 bg-white" />
    </main>
  );
}
