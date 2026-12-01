"use client";

import type { Combo, Major, MajorGroup, School, Subject } from "@/domain/types";
import { SchoolCompareView } from "@/components/school/school-compare-view";
import { MajorCompareView } from "@/components/catalog/major-compare-view";
import { CompareView } from "@/components/program/compare-view";

export type CompareTab = "truong" | "nganh" | "chuong-trinh";

export interface CompareTabsClientProps {
  schools: School[];
  majors: Major[];
  groups: MajorGroup[];
  combos: Combo[];
  subjects: Subject[];
  initialTab?: CompareTab;
}

export function CompareTabsClient({
  schools,
  majors,
  groups,
  combos,
  subjects,
  initialTab = "truong",
}: CompareTabsClientProps) {
  if (initialTab === "truong") {
    return <SchoolCompareView initialSchools={schools} />;
  }
  if (initialTab === "nganh") {
    return <MajorCompareView initialMajors={majors} groups={groups} combos={combos} subjects={subjects} />;
  }
  return <CompareView />;
}
