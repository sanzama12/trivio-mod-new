export default function AboutLoading() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F3F9FA] via-white to-white" role="status" aria-busy="true" aria-live="polite">
      {/* Thanh loading ngang */}
      <div className="sticky top-0 z-50 h-1.5 w-full overflow-hidden bg-[#CFDFE2]/60" aria-hidden="true">
        <div className="animate-donate-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#073A3B] via-[#57D061] to-[#96D962]" />
      </div>

      <div className="container-page py-8">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-[#CFDFE2] bg-white px-4 py-1.5 text-xs font-bold text-[#073A3B] shadow-xs">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#57D061]" />
          <span>Đang tải trang giới thiệu Trovio...</span>
        </div>

        <div className="mt-6 h-80 w-full animate-pulse rounded-3xl border border-[#CFDFE2] bg-[#E8F1F2] sm:h-96" />
        <div className="mt-10 h-72 w-full animate-pulse rounded-3xl bg-[#073A3B]/90" />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-3xl border border-[#CFDFE2] bg-white" />
          ))}
        </div>
      </div>
    </div>
  );
}
