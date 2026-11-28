export default function ContactLoading() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50/75 via-blue-50/35 to-white" role="status" aria-busy="true" aria-live="polite">
      {/* Thanh loading ngang chuyển sắc xanh dương nhạt → vàng bee */}
      <div className="sticky top-0 z-50 h-1.5 w-full overflow-hidden bg-blue-100" aria-hidden="true">
        <div className="animate-donate-bar h-full w-1/2 rounded-full bg-gradient-to-r from-sky-400 via-blue-500 to-yellow-400 shadow-[0_0_16px_rgba(59,130,246,0.6)]" />
      </div>

      {/* Hero skeleton */}
      <div className="h-56 w-full animate-pulse bg-slate-900/90 sm:h-64" />

      <div className="container-page py-12">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-blue-200 bg-white px-4 py-1.5 text-xs font-bold text-blue-700 shadow-xs">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-yellow-400" />
          <span>Đang tải trang liên hệ...</span>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div className="space-y-6">
            <div className="h-9 w-52 animate-pulse rounded-xl bg-blue-100/80" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-2xl border border-blue-100 bg-white" />
              ))}
            </div>
            <div className="h-80 animate-pulse rounded-2xl border border-blue-100 bg-white" />
          </div>
          <div className="h-[460px] animate-pulse rounded-2xl border border-blue-100 bg-blue-50/70" />
        </div>
      </div>
    </div>
  );
}
