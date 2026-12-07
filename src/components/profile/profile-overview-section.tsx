"use client";

import Link from "next/link";
import {
  LuArrowUpRight,
  LuBadgeCheck,
  LuBookOpen,
  LuBuilding2,
  LuClipboardCheck,
  LuClock,
  LuHandHeart,
  LuHeart,
  LuListOrdered,
  LuMessageSquare,
  LuScale,
  LuSparkles,
} from "@/components/ui/icons";
import type { PublicUser } from "@/domain/types";
import type { ProfileHubOverview } from "@/domain/profile-hub";
import { RIASEC_INFO } from "@/domain/riasec";
import { Avatar } from "@/components/ui/avatar";
import { formatDateVi } from "@/lib/format";

export type ProfileTabKey =
  | "overview"
  | "personal"
  | "assessments"
  | "favorites"
  | "saved"
  | "comparisons"
  | "choices"
  | "chat-history"
  | "donations"
  | "security"
  | "connected"
  | "privacy";

function formatShortDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatActivityDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const date = d.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const time = d.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${time} · ${date}`;
}

const ACTIVITY_ICON = {
  assessment: LuClipboardCheck,
  "favorite-school": LuBuilding2,
  "favorite-major": LuBookOpen,
  comparison: LuScale,
  choice: LuListOrdered,
  chat: LuMessageSquare,
  donation: LuHandHeart,
} as const;

const ACTIVITY_LABEL = {
  assessment: "Trắc nghiệm",
  "favorite-school": "Trường yêu thích",
  "favorite-major": "Ngành yêu thích",
  comparison: "So sánh",
  choice: "Nguyện vọng",
  chat: "Trợ lý AI",
  donation: "Ủng hộ",
} as const;

export function ProfileOverviewSection({
  user,
  overview,
  onNavigate,
}: {
  user: PublicUser;
  overview: ProfileHubOverview;
  onNavigate: (tab: ProfileTabKey) => void;
}) {
  const stats = [
    {
      label: "Trường đã lưu",
      value: overview.savedSchoolsCount,
      icon: LuBuilding2,
      tab: "favorites" as const,
    },
    {
      label: "Ngành đã lưu",
      value: overview.savedMajorsCount,
      icon: LuHeart,
      tab: "favorites" as const,
    },
    {
      label: "Bài trắc nghiệm",
      value: overview.completedAssessmentsCount,
      icon: LuClipboardCheck,
      tab: "assessments" as const,
    },
    {
      label: "Nguyện vọng cá nhân",
      value: overview.choicesCount,
      icon: LuListOrdered,
      tab: "choices" as const,
    },
  ];

  const latest = overview.latestAssessment;

  return (
    <div className="space-y-6">
      {/* Thẻ nhận diện tài khoản tối giản */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-6 shadow-2xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={user.name} src={user.avatarUrl} className="size-16 shrink-0 rounded-2xl text-xl" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-xl font-bold tracking-tight text-slate-900">{user.name}</h2>
                {user.verified ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    <LuBadgeCheck className="size-3.5" aria-hidden /> Đã xác minh
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                    Chưa xác minh email
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-sm text-slate-600">{user.email}</p>
              <p className="mt-1 text-xs text-slate-500">
                Tham gia từ {formatDateVi(user.createdAt)}
                {user.province ? ` · ${user.province}` : ""}
                {user.gradYear ? ` · Dự kiến tuyển sinh ${user.gradYear}` : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("personal")}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:border-[#0F4F50] hover:bg-[#F3F9FA] hover:text-[#073A3B]"
          >
            Chỉnh sửa thông tin
          </button>
        </div>

        {/* 4 chỉ số thực tế (truy xuất trực tiếp từ dữ liệu thật) */}
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => onNavigate(s.tab)}
              className="group flex cursor-pointer flex-col items-start rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4 text-left transition-colors hover:border-[#0F4F50]/40 hover:bg-[#F3F9FA]"
            >
              <div className="flex w-full items-center justify-between">
                <span className="flex size-8 items-center justify-center rounded-lg bg-white text-[#0F4F50] ring-1 ring-slate-200/80">
                  <s.icon className="size-4" aria-hidden />
                </span>
                <LuArrowUpRight className="size-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#073A3B]" aria-hidden />
              </div>
              <p className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">{s.value}</p>
              <p className="mt-0.5 text-xs font-medium text-slate-600">{s.label}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Kết quả trắc nghiệm gần nhất */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-6 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900">Kết quả trắc nghiệm gần nhất</h3>
          <button
            type="button"
            onClick={() => onNavigate("assessments")}
            className="cursor-pointer text-xs font-semibold text-[#0F4F50] hover:underline"
          >
            Xem lịch sử
          </button>
        </div>

        {latest ? (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">{latest.title}</p>
                {latest.kind === "bigfive" ? (
                  <>
                    <p className="mt-1 text-lg font-extrabold text-[#073A3B]">Hồ sơ Big Five OCEAN</p>
                    <p className="mt-0.5 text-xs text-slate-600">{latest.summary}</p>
                  </>
                ) : latest.status === "INVALID_PROFILE" ? (
                  <>
                    <p className="mt-1 text-lg font-extrabold text-amber-800">Hồ sơ chưa phân hóa</p>
                    <p className="mt-0.5 text-xs text-slate-600">{latest.summary}</p>
                  </>
                ) : (
                  <>
                    <p className="mt-1 text-lg font-extrabold text-[#073A3B]">
                      Mã nổi trội: {latest.code.join("")}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {latest.code.map((c) => RIASEC_INFO[c].label).join(" · ")}
                    </p>
                  </>
                )}
              </div>
              <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
                {formatShortDateTime(latest.completedAt)}
              </span>
            </div>

            {latest.recommendedMajors.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-500">Ngành gợi ý tiêu biểu</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {latest.recommendedMajors.slice(0, 6).map((m) => (
                    <Link
                      key={m.id}
                      href={`/nganh/${m.slug}`}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#0F4F50] hover:text-[#073A3B]"
                    >
                      {m.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <p className="text-xs leading-relaxed text-slate-500">
              Kết quả mang tính định hướng tham khảo, không phải kết luận tuyệt đối về năng lực hay nghề nghiệp.
            </p>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-6 text-center">
            <LuSparkles className="mx-auto size-7 text-slate-400" aria-hidden />
            <p className="mt-2 text-sm font-semibold text-slate-800">Bạn chưa hoàn thành bài trắc nghiệm nào</p>
            <p className="mt-1 text-xs text-slate-500">
              Làm bài trắc nghiệm Holland RIASEC để khám phá nhóm ngành phù hợp với sở thích của bạn.
            </p>
            <Link
              href="/trac-nghiem"
              className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-[#073A3B] px-4 text-xs font-bold text-white transition-colors hover:bg-[#0F4F50]"
            >
              Làm trắc nghiệm ngay
            </Link>
          </div>
        )}
      </section>

      {/* Bảng log hoạt động gần đây — đặt dưới cuối, toàn chiều rộng, cỡ chữ lớn dễ đọc */}
      <section className="rounded-2xl border border-[#CFDFE2] bg-white p-6 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8F1F2] pb-4">
          <div className="flex items-center gap-2.5">
            <h3 className="text-lg font-extrabold tracking-tight text-[#073A3B]">
              Hoạt động gần đây
            </h3>
            {overview.recentActivities.length > 0 ? (
              <span className="rounded-full bg-[#E8FAE8] px-2.5 py-0.5 text-xs font-bold text-[#287E29] tabular-nums">
                {overview.recentActivities.length}
              </span>
            ) : null}
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <LuClock className="size-4 text-[#0F4F50]" aria-hidden />
            <span>Dữ liệu thực tế</span>
          </span>
        </div>

        {overview.recentActivities.length > 0 ? (
          <ul className="mt-3 divide-y divide-[#E8F1F2]">
            {overview.recentActivities.slice(0, 10).map((act) => {
              const Icon = ACTIVITY_ICON[act.kind];
              const kindLabel = ACTIVITY_LABEL[act.kind];
              return (
                <li
                  key={act.id}
                  className="flex flex-col gap-2.5 rounded-xl px-2 py-4 transition-colors hover:bg-[#F3F9FA]/70 sm:flex-row sm:items-center sm:gap-4 sm:px-3"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] text-[#0F4F50]">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[#F3F9FA] px-2 py-0.5 text-[11px] font-bold text-[#0F4F50]">
                          {kindLabel}
                        </span>
                      </div>
                      {act.kind === "donation" ? (
                        <button
                          type="button"
                          onClick={() => onNavigate("donations")}
                          className="mt-1 block cursor-pointer text-left text-[15px] leading-snug font-bold text-[#073A3B] hover:text-[#287E29] hover:underline"
                        >
                          {act.title}
                        </button>
                      ) : act.href ? (
                        <Link
                          href={act.href}
                          className="mt-1 block text-[15px] leading-snug font-bold text-[#073A3B] hover:text-[#287E29] hover:underline"
                        >
                          {act.title}
                        </Link>
                      ) : (
                        <p className="mt-1 text-[15px] leading-snug font-bold text-[#073A3B]">
                          {act.title}
                        </p>
                      )}
                      {act.subtitle ? (
                        <p className="mt-0.5 text-sm text-slate-600">{act.subtitle}</p>
                      ) : null}
                    </div>
                  </div>
                  <span className="shrink-0 pl-[54px] text-xs font-semibold text-slate-500 tabular-nums sm:pl-0 sm:text-right">
                    {formatActivityDateTime(act.at)}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-8 text-center">
            <p className="text-base font-semibold text-slate-700">Chưa có hoạt động nào được ghi nhận</p>
            <p className="mt-1 text-sm text-slate-500">
              Khi bạn lưu trường, lưu ngành, làm trắc nghiệm hoặc tạo nguyện vọng, hoạt động sẽ hiển thị tại đây.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Link
                href="/truong"
                className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Khám phá trường
              </Link>
              <Link
                href="/nganh"
                className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Khám phá ngành
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
