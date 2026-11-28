export default function AboutLoading() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50/75 via-blue-50/35 to-white" role="status" aria-busy="true" aria-live="polite">
      {/* Thanh loading ngang chuyển sắc xanh dương nhạt → vàng bee */}
      <div className="sticky top-0 z-50 h-1.5 w-full overflow-hidden bg-blue-100" aria-hidden="true">
        <div className="animate-donate-bar h-full w-1/2 rounded-full bg-gradient-to-r from-sky-400 via-blue-500 to-yellow-400 shadow-[0_0_16px_rgba(59,130,246,0.6)]" />
      </div>

      <div className="container-page py-8">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-blue-200 bg-white px-4 py-1.5 text-xs font-bold text-blue-700 shadow-xs">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-yellow-400" />
          <span>Đang tải trang giới thiệu Trovio...</span>
        </div>

        <div className="mt-6 h-80 w-full animate-pulse rounded-3xl border border-blue-200/70 bg-blue-100/60 sm:h-96" />
        <div className="mt-10 h-72 w-full animate-pulse rounded-3xl bg-slate-900/90" />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-3xl border border-blue-100 bg-white" />
          ))}
        </div>
      </div>
    </div>
  );
}
