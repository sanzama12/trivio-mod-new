"use client";

import Link from "next/link";
import { useState } from "react";
import {
  LuArrowRight,
  LuBookmarkCheck,
  LuBrain,
  LuCloud,
  LuCompass,
  LuHistory,
  LuInfo,
  LuLock,
} from "react-icons/lu";
import { GoogleButton } from "@/components/auth/google-button";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export interface QuizLoginRequiredProps {
  quizKind: "riasec" | "bigfive";
  nextPath: string;
}

export function QuizLoginRequired({ quizKind, nextPath }: QuizLoginRequiredProps) {
  const [googleErr, setGoogleErr] = useState("");
  const encNext = encodeURIComponent(nextPath);
  const isRiasec = quizKind === "riasec";

  return (
    <section
      aria-labelledby="quiz-auth-title"
      className="mx-auto mt-4 max-w-3xl overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white/95 shadow-[0_18px_48px_rgba(7,58,59,0.08)] backdrop-blur-md"
    >
      {/* Thanh chuyển nhanh giữa 2 bài trắc nghiệm */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EFF1] bg-[#F4F9FA] px-5 py-3.5 sm:px-7">
        <div className="inline-flex rounded-xl border border-[#D4E5E8] bg-white p-1">
          <Link
            href="/trac-nghiem"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors sm:text-sm",
              isRiasec ? "bg-[#073A3B] text-white" : "text-slate-600 hover:text-[#073A3B]",
            )}
          >
            <LuCompass className={cn("size-4", isRiasec ? "text-[#96D962]" : "text-slate-500")} aria-hidden />
            <span>Holland RIASEC (30 câu)</span>
          </Link>
          <Link
            href="/trac-nghiem/big-five"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors sm:text-sm",
              !isRiasec ? "bg-[#073A3B] text-white" : "text-slate-600 hover:text-[#073A3B]",
            )}
          >
            <LuBrain className={cn("size-4", !isRiasec ? "text-[#96D962]" : "text-slate-500")} aria-hidden />
            <span>Big Five OCEAN (50 câu)</span>
          </Link>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9F7CE] bg-[#F4FFF4] px-3 py-1 text-xs font-bold text-[#0F4F50]">
          <LuLock className="size-3.5 text-[#41A336]" aria-hidden />
          Yêu cầu đăng nhập
        </span>
      </div>

      <div className="p-6 sm:p-8 md:p-10">
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-[#C9F7CE] bg-[#F4FFF4] text-[#073A3B] sm:size-14">
            {isRiasec ? <LuCompass className="size-6 text-[#287E29]" aria-hidden /> : <LuBrain className="size-6 text-[#287E29]" aria-hidden />}
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="quiz-auth-title" className="text-xl font-extrabold tracking-tight text-[#073A3B] sm:text-2xl">
              {isRiasec
                ? "Đăng nhập để làm bài trắc nghiệm Holland RIASEC (30 câu)"
                : "Đăng nhập để làm bài trắc nghiệm Big Five OCEAN (50 câu)"}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:text-[15px]">
              {isRiasec
                ? "Đánh giá 6 nhóm sở thích nghề nghiệp chuẩn O*NET® Mini-IP và đối chiếu trực tiếp với các ngành đại học tại Việt Nam."
                : "Khám phá 5 chiều tính cách chuẩn IPIP-BFM-50 để hiểu rõ phong cách học tập và môi trường rèn luyện phù hợp."}
            </p>
          </div>
        </div>

        {/* Hộp lưu ý trọng tâm theo yêu cầu */}
        <div className="mt-6 rounded-2xl border border-[#BFE8C3] bg-[#F4FFF4] p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <LuInfo className="mt-0.5 size-5 shrink-0 text-[#287E29]" aria-hidden />
            <div className="text-sm leading-relaxed text-[#073A3B]">
              <p className="font-bold">Lưu ý trước khi bắt đầu làm bài:</p>
              <p className="mt-1 text-slate-700">
                Bạn cần <b>đăng nhập tài khoản</b> mới có thể sử dụng chức năng bài trắc nghiệm. Cơ chế này giúp toàn bộ câu trả lời nháp và <b>kết quả trắc nghiệm của bạn được lưu trữ an toàn</b> vào Hồ sơ cá nhân, tránh bị mất dữ liệu khi tải lại trang hoặc đổi thiết bị.
              </p>
            </div>
          </div>
        </div>

        {/* Lợi ích khi lưu vào tài khoản */}
        <ul className="mt-6 grid gap-3 sm:grid-cols-3">
          <li className="rounded-2xl border border-[#E5EFF1] bg-[#FAFDFD] p-3.5">
            <LuCloud className="size-5 text-[#287E29]" aria-hidden />
            <p className="mt-2 text-xs font-bold text-[#073A3B] sm:text-sm">Tự động lưu từng câu</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Đang làm dở vẫn được lưu nháp theo tài khoản để mở lại làm tiếp bất cứ lúc nào.
            </p>
          </li>
          <li className="rounded-2xl border border-[#E5EFF1] bg-[#FAFDFD] p-3.5">
            <LuHistory className="size-5 text-[#287E29]" aria-hidden />
            <p className="mt-2 text-xs font-bold text-[#073A3B] sm:text-sm">Lưu lịch sử kết quả</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Xem lại và đối chiếu các lần làm bài ngay trong mục Hồ sơ cá nhân.
            </p>
          </li>
          <li className="rounded-2xl border border-[#E5EFF1] bg-[#FAFDFD] p-3.5">
            <LuBookmarkCheck className="size-5 text-[#287E29]" aria-hidden />
            <p className="mt-2 text-xs font-bold text-[#073A3B] sm:text-sm">Đồng bộ gợi ý ngành</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Kết nối trực tiếp điểm RIASEC với danh sách ngành, trường và nguyện vọng đã lưu.
            </p>
          </li>
        </ul>

        {googleErr && (
          <p role="alert" className="mt-4 rounded-xl border border-danger-100 bg-danger-50 px-3.5 py-2.5 text-xs font-medium text-danger-700">
            {googleErr}
          </p>
        )}

        {/* Hành động đăng nhập / đăng ký và tự quay lại đúng bài trắc nghiệm */}
        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          <Link
            href={`/dang-nhap?next=${encNext}`}
            className={buttonClass({
              full: true,
              className: "h-11 rounded-xl bg-[#073A3B] font-bold text-white hover:bg-[#0F4F50]",
            })}
          >
            <span>Đăng nhập để làm bài</span>
            <LuArrowRight className="size-4 text-[#96D962]" aria-hidden />
          </Link>

          <GoogleButton
            next={nextPath}
            label="Tiếp tục nhanh với Google"
            onError={(msg) => setGoogleErr(msg)}
          />
        </div>

        <p className="mt-4 text-center text-xs text-slate-600 sm:text-sm">
          Chưa có tài khoản Trovio?{" "}
          <Link
            href={`/dang-ky?next=${encNext}`}
            className="font-bold text-[#0F4F50] underline decoration-[#57D061] decoration-2 underline-offset-4 hover:text-[#287E29]"
          >
            Đăng ký miễn phí ngay
          </Link>
        </p>
      </div>
    </section>
  );
}
