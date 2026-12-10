"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { LuArrowLeftRight, LuBuilding2, LuGraduationCap } from "@/components/ui/icons";
import type { Major, MajorGroup, School } from "@/domain/types";
import { cn } from "@/lib/cn";
import { useUiVersion } from "@/lib/ui-version-context";
import { useTrovio } from "@/stores/trovio-store";
import { SchoolCompareView } from "@/classic/components/school/school-compare-view";
import { MajorCompareView } from "@/classic/components/catalog/major-compare-view";
import { CompareView } from "@/classic/components/program/compare-view";

export type CompareTab = "truong" | "nganh" | "chuong-trinh";

export interface CompareTabsClientProps {
  schools: School[];
  majors: Major[];
  groups: MajorGroup[];
  initialTab?: CompareTab;
}

export function CompareTabsClient({
  schools,
  majors,
  groups,
  initialTab = "chuong-trinh",
}: CompareTabsClientProps) {
  const [activeTab, setActiveTab] = useState<CompareTab>(initialTab);
  const { isClassic } = useUiVersion();
  const { compare, schoolCompare, majorCompare } = useTrovio();

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const handleSelectTab = useCallback((next: CompareTab) => {
    setActiveTab(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", next);
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    }
  }, []);

  const tabs = [
    {
      id: "chuong-trinh" as const,
      label: "Ngành giữa các trường",
      sub: "Cùng một ngành ở trường này & trường khác",
      icon: LuArrowLeftRight,
      count: compare.length,
    },
    {
      id: "truong" as const,
      label: "So sánh trường",
      sub: "Đối chiếu tổng quan 2–3 trường",
      icon: LuBuilding2,
      count: schoolCompare.length,
    },
    {
      id: "nganh" as const,
      label: "So sánh ngành",
      sub: "Đối chiếu mặt bằng chung các ngành",
      icon: LuGraduationCap,
      count: majorCompare.length,
    },
  ];

  return (
    <div className="space-y-5">
      <nav
        aria-label="Chọn chế độ so sánh"
        className={cn(
          "grid grid-cols-1 bg-white p-2 sm:grid-cols-3",
          isClassic
            ? "gap-2 rounded-2xl border border-[#CFDFE2] shadow-card"
            : "gap-2.5 rounded-3xl border-2 border-[#041E42] shadow-[4px_4px_0_#041E42]",
        )}
      >
        {tabs.map((t) => {
          const active = activeTab === t.id;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelectTab(t.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex cursor-pointer items-center justify-between gap-2.5 px-4 py-3 text-left transition-all",
                isClassic
                  ? active
                    ? "rounded-xl bg-[#073A3B] text-white shadow-xs"
                    : "rounded-xl bg-[#F3F9FA] text-[#073A3B] hover:bg-[#E8FFD4]/70"
                  : active
                    ? "rounded-2xl border-2 border-[#041E42] bg-[#FCEB92] text-[#041E42] shadow-[2px_2px_0_#041E42]"
                    : "rounded-2xl border border-transparent bg-slate-50/70 text-slate-700 hover:border-[#CFE0F5] hover:bg-[#F3F8FF]",
              )}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Icon
                  className={cn(
                    "size-4.5 shrink-0",
                    isClassic
                      ? active
                        ? "text-[#96D962]"
                        : "text-[#287E29]"
                      : active
                        ? "text-[#041E42]"
                        : "text-[#4898D6]",
                  )}
                  aria-hidden
                />
                <span className="min-w-0">
                  <span className={cn("block truncate text-xs sm:text-sm", isClassic ? "font-extrabold" : "font-black")}>
                    {t.label}
                  </span>
                  <span
                    className={cn(
                      "block truncate text-[11px]",
                      isClassic
                        ? active
                          ? "text-[#C9F7CE]"
                          : "text-slate-500"
                        : active
                          ? "font-semibold text-[#041E42]/80"
                          : "text-slate-500",
                    )}
                  >
                    {t.sub}
                  </span>
                </span>
              </span>
              {t.count > 0 && (
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-[11px] tabular-nums",
                    isClassic
                      ? active
                        ? "bg-[#96D962] font-extrabold text-[#073A3B]"
                        : "bg-[#E8FFD4] font-extrabold text-[#073A3B]"
                      : active
                        ? "bg-[#041E42] font-black text-[#FCEB92]"
                        : "bg-[#E8F4FF] font-black text-[#041E42]",
                  )}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {activeTab === "truong" ? (
        <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-slate-100" />}>
          <SchoolCompareView initialSchools={schools} />
        </Suspense>
      ) : activeTab === "nganh" ? (
        <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-slate-100" />}>
          <MajorCompareView initialMajors={majors} groups={groups} />
        </Suspense>
      ) : (
        <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-slate-100" />}>
          <CompareView schools={schools} majors={majors} groups={groups} />
        </Suspense>
      )}
    </div>
  );
}
