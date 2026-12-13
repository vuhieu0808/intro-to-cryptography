export default function LoadingSkeleton() {
  return (
    <div className="min-h-screen bg-[#f4f7fb] flex">
      {/* Desktop Sidebar Skeleton */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200/80 bg-white p-5">
        <div className="flex items-center gap-3 mb-8 animate-pulse">
          <div className="h-10 w-10 rounded-xl bg-slate-200" />
          <div className="space-y-2">
            <div className="h-4 w-24 rounded bg-slate-200" />
            <div className="h-3 w-16 rounded bg-slate-100" />
          </div>
        </div>
        <div className="space-y-2.5 flex-1 animate-pulse">
          <div className="h-10 rounded-xl bg-slate-100" />
          <div className="h-10 rounded-xl bg-slate-50" />
          <div className="h-10 rounded-xl bg-slate-50" />
          <div className="h-10 rounded-xl bg-slate-50" />
        </div>
        <div className="h-16 rounded-xl bg-slate-100 animate-pulse" />
      </aside>
      <div className="hidden md:block w-64 shrink-0" />

      {/* Main Skeleton */}
      <main className="flex-1 p-4 sm:p-8">
        <div className="mx-auto max-w-7xl space-y-6 animate-pulse">
          <div className="space-y-2">
            <div className="h-8 w-64 rounded-lg bg-slate-200" />
            <div className="h-4 w-96 max-w-full rounded bg-slate-100" />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-36 rounded-2xl border border-slate-200/80 bg-white p-5"
              >
                <div className="flex justify-between items-center">
                  <div className="h-3 w-20 rounded bg-slate-200" />
                  <div className="h-9 w-9 rounded-xl bg-slate-100" />
                </div>
                <div className="h-7 w-24 rounded bg-slate-200 mt-4" />
                <div className="h-3 w-32 rounded bg-slate-100 mt-4" />
              </div>
            ))}
          </div>

          <div className="h-56 rounded-2xl border border-slate-200/80 bg-white p-6" />
        </div>
      </main>
    </div>
  );
}
