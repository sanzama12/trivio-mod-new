"use client";

import type { School } from "@/domain/types";
import { SchoolCompareView } from "@/components/school/school-compare-view";
import { CompareView } from "@/components/program/compare-view";

export interface CompareTabsClientProps {
  schools: School[];
  initialTab?: "truong" | "chuong-trinh";
}

export function CompareTabsClient({
  schools,
  initialTab = "chuong-trinh",
}: CompareTabsClientProps) {
  return initialTab === "truong" ? (
    <SchoolCompareView initialSchools={schools} />
  ) : (
    <CompareView />
  );
}
