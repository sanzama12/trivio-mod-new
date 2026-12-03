"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LuBrain, LuBuilding2, LuChevronDown, LuCompass, LuLayers } from "react-icons/lu";
import { cn } from "@/lib/cn";

const MENU_ITEMS = [
  {
    href: "/trac-nghiem",
    label: "Sở thích Holland RIASEC",
    desc: "60 câu · Quy chiếu 3:2:1 ngành đào tạo",
    icon: LuCompass,
  },
  {
    href: "/trac-nghiem/big-five",
    label: "Tính cách Big Five (Mini-IPIP)",
    desc: "20 câu · Phong cách học & môi trường trường",
    icon: LuBrain,
  },
  {
    href: "/trac-nghiem/nang-luc-chon-truong",
    label: "Năng lực & Tiêu chí Chọn trường",
    desc: "24 câu · Đánh giá thế mạnh chọn trường",
    icon: LuBuilding2,
  },
  {
    href: "/dinh-huong-nghe-nghiep",
    label: "Khảo sát môn học thế mạnh",
    desc: "4 bước · Lọc ngành theo tổ hợp môn",
    icon: LuLayers,
  },
] as const;

export function CareerMenu({
  active,
  mobile = false,
  onNavigate,
}: {
  active: boolean;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  if (mobile) {
    return (
      <div className="sm:col-span-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-base",
            active ? "bg-primary-50 font-semibold text-primary-700" : "text-slate-700 hover:bg-slate-50",
          )}
        >
          <span>Trắc nghiệm</span>
          <LuChevronDown className={cn("size-4 transition-transform duration-200", open && "rotate-180")} aria-hidden />
        </button>
        {open && (
          <div className="mt-1 ml-3 grid gap-1 border-l-2 border-primary-100 pl-3 sm:grid-cols-2">
            {MENU_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    setOpen(false);
                    onNavigate?.();
                  }}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-primary-50 hover:text-primary-700"
                >
                  <Icon className="size-4 shrink-0 text-primary-600" aria-hidden />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        data-tour="nav-quiz"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-current={active ? "page" : undefined}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "relative inline-flex cursor-pointer items-center gap-1 py-2 transition-colors",
          active || open ? "font-bold text-[#0F4F50]" : "font-semibold text-[#073A3B]/80 hover:text-[#41A336]",
        )}
      >
        <span>Trắc nghiệm</span>
        <LuChevronDown className={cn("size-3.5 transition-transform duration-200", open && "rotate-180")} aria-hidden />
        {active && <span aria-hidden className="absolute inset-x-0 -bottom-[22px] h-1 rounded-full bg-[#57D061]" />}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Chọn bài trắc nghiệm"
          className="absolute top-full left-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-[#CFDFE2] bg-white p-1.5 shadow-elevated"
        >
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                role="menuitem"
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#F7FFF0]"
              >
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-[#C9F7CE] bg-[#F4FFF4] text-[#0F4F50]">
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1 whitespace-normal">
                  <span className="block text-sm font-bold text-[#073A3B]">{item.label}</span>
                  <span className="mt-0.5 block text-xs text-slate-500">{item.desc}</span>
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
