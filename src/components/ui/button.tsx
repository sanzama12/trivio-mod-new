import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "accent" | "danger" | "white";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

const secondary = "border border-[#CFE0F5] bg-white text-[#061B42] hover:border-[#1D9BF0] hover:bg-[#F2F8FF] shadow-2xs";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-[#FFE600] text-[#061B42] hover:bg-[#FFED3D] shadow-[0_6px_18px_-4px_rgba(255,214,0,0.48),inset_0_-2px_0_rgba(6,27,66,0.12)] ring-1 ring-[#061B42]/10 disabled:bg-slate-200 disabled:text-slate-500",
  secondary,
  outline: secondary,
  ghost: "text-[#0A4694] hover:bg-[#E6F2FF]",
  accent: "bg-[#1D9BF0] text-white hover:bg-[#1280DC] shadow-[0_8px_20px_-6px_rgba(29,155,240,0.45)]",
  danger: "bg-danger-700 text-white hover:bg-danger-700/90",
  white: "bg-white text-[#061B42] hover:bg-[#F2F8FF] shadow-sm",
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
    "inline-flex shrink-0 items-center justify-center font-extrabold whitespace-nowrap transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D9BF0] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60",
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
