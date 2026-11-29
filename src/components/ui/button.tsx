import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "accent" | "danger" | "white";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

const secondary = "border border-[#CFDFE2] bg-white text-[#073A3B] hover:border-[#57D061] hover:bg-[#F7FFF0]";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-[#57D061] text-[#073A3B] hover:bg-[#96D962] shadow-[0_3px_0_rgba(7,58,59,0.16)] disabled:bg-primary-200",
  secondary,
  outline: secondary,
  ghost: "text-[#0F4F50] hover:bg-[#E8FFD4]/70",
  accent: "bg-[#FF6531] text-white hover:bg-[#FF7A00] shadow-[0_3px_0_rgba(163,52,11,0.18)]",
  danger: "bg-danger-700 text-white hover:bg-danger-700/90",
  white: "bg-white text-[#0F4F50] hover:bg-[#F7FFF0] shadow-sm",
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
    "inline-flex shrink-0 items-center justify-center font-bold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#41A336] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60",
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
