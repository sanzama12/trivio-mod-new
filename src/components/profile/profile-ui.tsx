"use client";

import type { ReactNode } from "react";
import { IconMedallion, type MedallionTone } from "@/components/ui/icon-medallion";
import type { PremiumIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

export const profileInputCls =
  "mt-2 h-11 w-full rounded-xl border border-[#CFE0F5] bg-white px-3.5 text-sm font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 transition-all focus:border-[#3E8DCA] focus:outline-none focus:ring-4 focus:ring-[#58AAE4]/15 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500";

export function ProfileCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-[22px] border border-[#CFE0F5] bg-white p-5 shadow-[0_12px_32px_-18px_rgba(6, 27, 66,0.10)] sm:p-6",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function ProfileSectionHead({
  icon,
  tone = "forest",
  title,
  description,
  actions,
}: {
  icon: PremiumIcon;
  tone?: MedallionTone;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5EFFC] pb-4">
      <div className="flex min-w-0 items-start gap-3.5">
        <IconMedallion icon={icon} tone={tone} size="md" interactive={false} className="mt-0.5" />
        <div className="min-w-0">
          <h2 className="text-base font-extrabold tracking-tight text-[#061B42] sm:text-lg">{title}</h2>
          {description && <p className="mt-0.5 text-xs leading-relaxed text-[#4C6A6C] sm:text-[13px]">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function ProfileCallout({
  icon: Icon,
  tone = "forest",
  children,
  className,
}: {
  icon: PremiumIcon;
  tone?: "forest" | "amber" | "rose";
  children: ReactNode;
  className?: string;
}) {
  const styles = {
    forest: "border-[#C5E2DF] bg-[#F1F9F8] text-[#0A3D82]",
    amber: "border-amber-200/90 bg-amber-50/80 text-amber-900",
    rose: "border-rose-200/90 bg-rose-50/80 text-rose-800",
  }[tone];

  return (
    <div className={cn("flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs leading-relaxed", styles, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function ProfileToggleSwitch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-[#F7FBFB]">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-[#061B42]">{label}</p>
        {description && <p className="mt-0.5 text-xs leading-relaxed text-[#526E70]">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[#58AAE4] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
          checked ? "bg-[#3576BC]" : "bg-slate-200",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none inline-block size-5 rounded-full bg-white shadow-sm ring-0 transition-transform duration-200",
            checked ? "translate-x-5" : "translate-x-0",
          )}
        />
      </button>
    </div>
  );
}

export function ProfileSegmentedTabs<T extends string>({
  value,
  onChange,
  items,
  className,
}: {
  value: T;
  onChange: (next: T) => void;
  items: ReadonlyArray<{ key: T; label: string; count?: number; icon?: PremiumIcon }>;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex max-w-full flex-wrap items-center gap-1 rounded-xl border border-[#CFE0F5] bg-[#F3F8FF] p-1",
        className,
      )}
    >
      {items.map((item) => {
        const active = value === item.key;
        const Icon = item.icon;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.key)}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-all sm:text-sm",
              active
                ? "bg-[#061B42] text-white shadow-xs"
                : "text-[#355658] hover:bg-white/70 hover:text-[#061B42]",
            )}
          >
            {Icon && <Icon className={cn("size-4", active ? "text-[#F9E382]" : "text-[#0A3D82]")} aria-hidden />}
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums",
                  active ? "bg-[#F9E382] text-[#061B42]" : "bg-white text-[#0A3D82] ring-1 ring-[#CFE0F5]",
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function ProfileEmptyBlock({
  icon,
  tone = "forest",
  title,
  description,
  actions,
}: {
  icon: PremiumIcon;
  tone?: MedallionTone;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mt-5 flex flex-col items-center rounded-2xl border border-dashed border-[#C5DADC] bg-[#F7FBFB] px-6 py-10 text-center">
      <IconMedallion icon={icon} tone={tone} size="lg" interactive={false} />
      <p className="mt-3.5 text-sm font-extrabold text-[#061B42] sm:text-base">{title}</p>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-[#526E70] sm:text-[13px]">{description}</p>
      {actions && <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">{actions}</div>}
    </div>
  );
}
