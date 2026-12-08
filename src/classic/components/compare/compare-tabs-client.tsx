"use client";

import { Suspense } from "react";
import type { Major, MajorGroup, School } from "@/domain/types";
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
  initialTab = "truong",
}: CompareTabsClientProps) {
  if (initialTab === "truong") {
    return (
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-slate-100" />}>
        <SchoolCompareView initialSchools={schools} />
      </Suspense>
    );
  }
  if (initialTab === "nganh") {
    return (
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-slate-100" />}>
        <MajorCompareView initialMajors={majors} groups={groups} />
      </Suspense>
    );
  }
  return <CompareView />;
}
