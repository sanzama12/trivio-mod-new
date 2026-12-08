export default function ContactLoading() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F3F9FA] via-white to-white" role="status" aria-busy="true" aria-live="polite">
      {/* Thanh loading ngang */}
      <div className="sticky top-0 z-50 h-1.5 w-full overflow-hidden bg-[#CFDFE2]/60" aria-hidden="true">
        <div className="animate-donate-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#073A3B] via-[#57D061] to-[#96D962]" />
      </div>

      {/* Hero skeleton */}
      <div className="h-52 w-full animate-pulse bg-[#073A3B]/90 sm:h-60" />

      <div className="container-page py-12">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-[#CFDFE2] bg-white px-4 py-1.5 text-xs font-bold text-[#073A3B] shadow-xs">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#57D061]" />
          <span>Đang tải trang liên hệ...</span>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div className="space-y-6">
            <div className="h-9 w-52 animate-pulse rounded-xl bg-[#E8F1F2]" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-[20px] border border-[#CFDFE2] bg-white" />
              ))}
            </div>
            <div className="h-80 animate-pulse rounded-[20px] border border-[#CFDFE2] bg-white" />
          </div>
          <div className="h-[460px] animate-pulse rounded-[20px] border border-[#CFDFE2] bg-[#E8F1F2]" />
        </div>
      </div>
    </div>
  );
}
