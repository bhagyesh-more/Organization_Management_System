export default function ChatLoading() {
  return (
    <div className="flex h-[calc(100vh-8rem)] animate-pulse overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="hidden w-64 shrink-0 border-r border-slate-200 p-4 md:block">
        <div className="h-5 w-28 rounded bg-slate-200" />
        <div className="mt-4 space-y-2">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-8 rounded-lg bg-slate-100" />
          ))}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="h-10 w-48 rounded-lg bg-slate-100" />
        <div className="mt-6 flex-1 space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-14 w-3/4 rounded-xl bg-slate-100" />
          ))}
        </div>
        <div className="h-12 w-full rounded-xl bg-slate-100" />
      </div>
    </div>
  );
}
