import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "accent" | "danger" | "white";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

const secondary =
  "border border-[#CFE0F5] bg-white text-[#061B42] hover:border-[#58AAE4] hover:bg-[#F2F8FF] shadow-2xs [[data-ui=classic]_&]:border-[#CFDFE2] [[data-ui=classic]_&]:text-[#073A3B] [[data-ui=classic]_&]:hover:border-[#57D061] [[data-ui=classic]_&]:hover:bg-[#F7FFF0] [[data-ui=classic]_&]:shadow-none";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-[#F9E382] text-[#061B42] hover:bg-[#FDF0A2] shadow-[0_6px_18px_-4px_rgba(249,227,130,0.48),inset_0_-2px_0_rgba(6,27,66,0.12)] ring-1 ring-[#061B42]/10 disabled:bg-slate-200 disabled:text-slate-500 [[data-ui=classic]_&]:bg-[#57D061] [[data-ui=classic]_&]:text-[#073A3B] [[data-ui=classic]_&]:hover:bg-[#96D962] [[data-ui=classic]_&]:shadow-[0_3px_0_rgba(7,58,59,0.16)] [[data-ui=classic]_&]:ring-0 [[data-ui=classic]_&]:disabled:bg-primary-200 [[data-ui=classic]_&]:disabled:text-[#073A3B]",
  secondary,
  outline: secondary,
  ghost: "text-[#0A4694] hover:bg-[#E6F2FF] [[data-ui=classic]_&]:text-[#0F4F50] [[data-ui=classic]_&]:hover:bg-[#E8FFD4]/70",
  accent:
    "bg-[#58AAE4] text-white hover:bg-[#3E8DCA] shadow-[0_8px_20px_-6px_rgba(88,170,228,0.45)] [[data-ui=classic]_&]:bg-[#FF6531] [[data-ui=classic]_&]:hover:bg-[#FF7A00] [[data-ui=classic]_&]:shadow-[0_3px_0_rgba(163,52,11,0.18)]",
  danger: "bg-danger-700 text-white hover:bg-danger-700/90",
  white:
    "bg-white text-[#061B42] hover:bg-[#F2F8FF] shadow-sm [[data-ui=classic]_&]:text-[#0F4F50] [[data-ui=classic]_&]:hover:bg-[#F7FFF0]",
};

const sizes: Record<ButtonSize, string> = {
  sm: "min-h-11 sm:min-h-0 sm:h-9 px-3.5 text-sm gap-1.5 rounded-xl",
  md: "h-11 px-5 text-sm gap-2 rounded-xl",
  lg: "h-12 px-6 text-base gap-2 rounded-xl",
  icon: "size-11 sm:size-10 rounded-xl",
};

export function buttonClass(opts: { variant?: ButtonVariant; size?: ButtonSize; full?: boolean; className?: string } = {}) {
  const { variant = "primary", size = "md", full, className } = opts;
  return cn(
    "inline-flex shrink-0 items-center justify-center font-extrabold [[data-ui=classic]_&]:font-bold whitespace-nowrap transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#58AAE4] [[data-ui=classic]_&]:focus-visible:outline-[#41A336] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60",
    variants[variant],
    sizes[size],
    full && "w-full",
    className,
  );
}

type Common = { variant?: ButtonVariant; size?: ButtonSize; full?: boolean };

export function Button({ variant, size, full, className, type = "button", ...rest }: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={buttonClass({ variant, size, full, className })} {...rest} />;
}

export function ButtonLink({ variant, size, full, className, ...rest }: Common & ComponentProps<typeof Link>) {
  return <Link className={buttonClass({ variant, size, full, className })} {...rest} />;
}
