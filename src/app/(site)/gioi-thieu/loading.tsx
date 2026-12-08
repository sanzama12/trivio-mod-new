"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import ClassicLoadingView from "@/classic/app/(site)/gioi-thieu/loading";

function CabinAboutLoading() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F3F8FF] via-white to-white" role="status" aria-busy="true" aria-live="polite">
      {/* Thanh loading ngang */}
      <div className="sticky top-0 z-50 h-1.5 w-full overflow-hidden bg-[#CFE0F5]/60" aria-hidden="true">
        <div className="animate-donate-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#061B42] via-[#58AAE4] to-[#F9E382]" />
      </div>

      <div className="container-page py-8">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-[#CFE0F5] bg-white px-4 py-1.5 text-xs font-bold text-[#061B42] shadow-xs">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#58AAE4]" />
          <span>Đang tải trang giới thiệu Trovio...</span>
        </div>

        <div className="mt-6 h-80 w-full animate-pulse rounded-3xl border border-[#CFE0F5] bg-[#E5EFFC] sm:h-96" />
        <div className="mt-10 h-72 w-full animate-pulse rounded-3xl bg-[#061B42]/90" />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-3xl border border-[#CFE0F5] bg-white" />
          ))}
        </div>
      </div>
    </div>
  );
}


export default function DualLoading() {
  const { isClassic } = useUiVersion();
  return isClassic ? <ClassicLoadingView /> : <CabinAboutLoading />;
}
