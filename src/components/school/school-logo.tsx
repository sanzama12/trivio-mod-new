"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";

type SchoolIdentity = {
  name: string;
  code: string;
  logoUrl: string | null;
  website?: string | null;
};

const sizes = {
  xs: "size-10 rounded-lg text-xs",
  sm: "size-11 rounded-xl text-xs",
  md: "size-14 rounded-xl text-xs",
  lg: "size-24 rounded-2xl text-lg",
} as const;

const LOCAL_SCHOOL_LOGOS: Record<string, string> = {
  BMU: "/images/schools/bmu.svg",
};

function deriveDomainIconUrl(website?: string | null): string | null {
  const raw = website?.trim();
  if (!raw) return null;
  try {
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw.replace(/^\/+/, "")}`;
    const host = new URL(withProto).hostname.toLowerCase().replace(/^www\./, "");
    if (!host || !host.includes(".")) return null;
    const parts = host.split(".");
    const cleanHost =
      parts.length >= 4 && /^(tuyensinh|ts|sv\d*|daotao|congthongtin|portal|xettuyen)$/i.test(parts[0])
        ? parts.slice(1).join(".")
        : host;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(cleanHost)}&sz=256`;
  } catch {
    return null;
  }
}

export function SchoolLogo({
  school,
  size = "md",
  className,
}: {
  school: SchoolIdentity;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const fallback = school.code.trim().slice(0, 4).toUpperCase() || "TR";
  const [failedUrls, setFailedUrls] = useState<string[]>([]);

  const candidates = useMemo(() => {
    const list: string[] = [];
    const primary = school.logoUrl?.trim() || LOCAL_SCHOOL_LOGOS[fallback] || null;
    if (primary && (primary.startsWith("https://") || primary.startsWith("/images/"))) {
      list.push(primary);
    }
    const domainIcon = deriveDomainIconUrl(school.website);
    if (domainIcon && !list.includes(domainIcon)) {
      list.push(domainIcon);
    }
    return list;
  }, [school.logoUrl, school.website, fallback]);

  const activeUrl = candidates.find((url) => !failedUrls.includes(url)) ?? null;
  const showLogo = Boolean(activeUrl);

  return (
    <span
      role="img"
      aria-label={showLogo ? `Logo ${school.name}` : `Mã trường ${fallback}`}
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden border border-slate-200 font-bold text-primary-700 shadow-sm",
        showLogo ? "bg-white" : "bg-primary-50",
        sizes[size],
        className,
      )}
    >
      {activeUrl ? (
        <Image
          src={activeUrl}
          alt=""
          fill
          unoptimized
          sizes="96px"
          className="object-contain p-0.5"
          onError={() => setFailedUrls((prev) => (prev.includes(activeUrl) ? prev : [...prev, activeUrl]))}
        />
      ) : (
        fallback
      )}
    </span>
  );
}
