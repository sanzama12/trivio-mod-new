export default function DonateLoading() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50/80 via-blue-50/40 to-white" role="status" aria-busy="true" aria-live="polite">
      {/* Thanh loading ngang nổi bật xanh dương nhạt → vàng bee */}
      <div className="sticky top-0 z-50 h-1.5 w-full overflow-hidden bg-blue-100" aria-hidden="true">
        <div className="animate-donate-bar h-full w-1/2 rounded-full bg-gradient-to-r from-sky-400 via-blue-500 to-yellow-400 shadow-[0_0_16px_rgba(59,130,246,0.6)]" />
      </div>

      <div className="container-page py-8 sm:py-12">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-blue-200 bg-white px-4 py-1.5 text-xs font-bold text-blue-700 shadow-xs">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-yellow-400" />
          <span>Đang tải trang ủng hộ...</span>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,0.96fr)_minmax(0,1.04fr)]">
          <div className="space-y-5">
            <div className="h-12 w-4/5 animate-pulse rounded-2xl bg-blue-100/80" />
            <div className="h-20 w-full animate-pulse rounded-2xl bg-blue-50" />
            <div className="space-y-3 rounded-2xl border border-blue-100 bg-white p-6">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-sky-50/80" />
              ))}
            </div>
            <div className="aspect-[16/9] w-full animate-pulse rounded-2xl bg-blue-100/60" />
          </div>

          <div className="rounded-2xl border border-blue-200/80 bg-white p-8 shadow-sm">
            <div className="h-10 w-56 animate-pulse rounded-xl bg-blue-100/80" />
            <div className="mt-6 grid grid-cols-3 gap-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-sky-50" />
              ))}
            </div>
            <div className="mt-6 h-24 animate-pulse rounded-xl bg-blue-50/70" />
            <div className="mt-6 h-12 animate-pulse rounded-xl bg-yellow-200/70" />
          </div>
        </div>
      </div>
    </div>
  );
}
