"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import { CompareBar as ClassicCompareBar } from "@/classic/components/program/program-actions";
import { CompareBar as CabinCompareBar } from "@/components/program/program-actions";

export function DualCompareBar() {
  const { isClassic } = useUiVersion();
  return isClassic ? <ClassicCompareBar /> : <CabinCompareBar />;
}
