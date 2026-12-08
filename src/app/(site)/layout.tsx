import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { DualCompareBar } from "@/components/layout/dual-compare-bar";
import { LazyWidgets } from "@/components/layout/lazy-widgets";

export const metadata: Metadata = { title: { default: "Trovio – Tra cứu tuyển sinh và định hướng ngành", template: "%s · Trovio" } };

export default async function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="noi-dung" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <DualCompareBar />
      <LazyWidgets />
    </div>
  );
}
