"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import ClassicLoadingView from "@/classic/app/(site)/lien-he/loading";

function CabinContactLoading() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F3F8FF] via-white to-white" role="status" aria-busy="true" aria-live="polite">
      {/* Thanh loading ngang */}
      <div className="sticky top-0 z-50 h-1.5 w-full overflow-hidden bg-[#CFE0F5]/60" aria-hidden="true">
        <div className="animate-donate-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#061B42] via-[#58AAE4] to-[#F9E382]" />
      </div>

      {/* Hero skeleton */}
      <div className="h-52 w-full animate-pulse bg-[#061B42]/90 sm:h-60" />

      <div className="container-page py-12">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-[#CFE0F5] bg-white px-4 py-1.5 text-xs font-bold text-[#061B42] shadow-xs">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#58AAE4]" />
          <span>Đang tải trang liên hệ...</span>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div className="space-y-6">
            <div className="h-9 w-52 animate-pulse rounded-xl bg-[#E5EFFC]" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-[20px] border border-[#CFE0F5] bg-white" />
              ))}
            </div>
            <div className="h-80 animate-pulse rounded-[20px] border border-[#CFE0F5] bg-white" />
          </div>
          <div className="h-[460px] animate-pulse rounded-[20px] border border-[#CFE0F5] bg-[#E5EFFC]" />
        </div>
      </div>
    </div>
  );
}


export default function DualLoading() {
  const { isClassic } = useUiVersion();
  return isClassic ? <ClassicLoadingView /> : <CabinContactLoading />;
}
