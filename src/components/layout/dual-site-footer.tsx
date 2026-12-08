"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import { SiteFooter as ClassicSiteFooter } from "@/classic/components/layout/site-footer";
import { SiteFooter as CabinSiteFooter } from "./site-footer";

export function DualSiteFooter() {
  const { isClassic } = useUiVersion();
  return isClassic ? <ClassicSiteFooter /> : <CabinSiteFooter />;
}
