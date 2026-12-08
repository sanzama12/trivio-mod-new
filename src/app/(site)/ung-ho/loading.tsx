"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import ClassicLoadingView from "@/classic/app/(site)/ung-ho/loading";

function CabinDonateLoading() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F3F8FF] via-white to-white" role="status" aria-busy="true" aria-live="polite">
      {/* Thanh loading ngang */}
      <div className="sticky top-0 z-50 h-1.5 w-full overflow-hidden bg-[#CFE0F5]/60" aria-hidden="true">
        <div className="animate-donate-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#061B42] via-[#1D9BF0] to-[#FFE600]" />
      </div>

      <div className="container-page py-8 sm:py-12">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-[#CFE0F5] bg-white px-4 py-1.5 text-xs font-bold text-[#061B42] shadow-xs">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#1D9BF0]" />
          <span>Đang tải trang ủng hộ...</span>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,0.96fr)_minmax(0,1.04fr)]">
          <div className="space-y-5">
            <div className="h-12 w-4/5 animate-pulse rounded-2xl bg-[#E5EFFC]" />
            <div className="h-20 w-full animate-pulse rounded-2xl bg-[#F3F8FF]" />
            <div className="space-y-3 rounded-[20px] border border-[#CFE0F5] bg-white p-6">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-[#F3F8FF]" />
              ))}
            </div>
            <div className="aspect-[16/9] w-full animate-pulse rounded-[20px] bg-[#E5EFFC]" />
          </div>

          <div className="rounded-[20px] border border-[#CFE0F5] bg-white p-8 shadow-sm">
            <div className="h-10 w-56 animate-pulse rounded-xl bg-[#E5EFFC]" />
            <div className="mt-6 grid grid-cols-3 gap-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-[#F3F8FF]" />
              ))}
            </div>
            <div className="mt-6 h-24 animate-pulse rounded-xl bg-[#F3F8FF]" />
            <div className="mt-6 h-12 animate-pulse rounded-xl bg-[#E6F2FF]" />
          </div>
        </div>
      </div>
    </div>
  );
}


export default function DualLoading() {
  const { isClassic } = useUiVersion();
  return isClassic ? <ClassicLoadingView /> : <CabinDonateLoading />;
}
