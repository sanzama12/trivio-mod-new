"use client";

import Link from "next/link";
import {
  LuArrowRight,
  LuArrowUpRight,
  LuBookOpen,
  LuBot,
  LuBrain,
  LuBuilding2,
  LuChartSpline,
  LuClipboardCheck,
  LuClock,
  LuGraduationCap,
  LuHandHeart,
  LuHeart,
  LuListOrdered,
  LuMessageSquare,
  LuScale,
  PhCompassRose,
  type PremiumIcon,
} from "@/components/ui/icons";
import type { PublicUser } from "@/domain/types";
import type { ProfileHubOverview } from "@/domain/profile-hub";
import { RIASEC_INFO } from "@/domain/riasec";
import { IconMedallion, type MedallionTone } from "@/components/ui/icon-medallion";
import { ProfileCard, ProfileEmptyBlock, ProfileSectionHead } from "./profile-ui";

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

const ACTIVITY_META: Record<
  ProfileHubOverview["recentActivities"][number]["kind"],
  { icon: PremiumIcon; label: string; tone: MedallionTone }
> = {
  assessment: { icon: LuClipboardCheck, label: "Trắc nghiệm", tone: "emerald" },
  "favorite-school": { icon: LuBuilding2, label: "Trường yêu thích", tone: "forest" },
  "favorite-major": { icon: LuBookOpen, label: "Ngành yêu thích", tone: "rose" },
  comparison: { icon: LuScale, label: "So sánh", tone: "violet" },
  choice: { icon: LuListOrdered, label: "Nguyện vọng", tone: "amber" },
  chat: { icon: LuMessageSquare, label: "Trợ lý AI", tone: "teal" },
  donation: { icon: LuHandHeart, label: "Ủng hộ", tone: "lime" },
};

const QUICK_TOOLS: ReadonlyArray<{
  title: string;
  desc: string;
  href: string;
  icon: PremiumIcon;
  tone: MedallionTone;
}> = [
  {
    title: "Tra cứu điểm chuẩn & học phí",
    desc: "Lọc chương trình theo khu vực, tổ hợp môn và mức học phí",
    href: "/chuong-trinh",
    icon: LuGraduationCap,
    tone: "forest",
  },
  {
    title: "So sánh trường & ngành học",
    desc: "Đặt song song các lựa chọn, tô màu trực quan điểm khác biệt",
    href: "/so-sanh?tab=truong",
    icon: LuScale,
    tone: "amber",
  },
  {
    title: "Xu hướng điểm chuẩn nhiều năm",
    desc: "Theo dõi biến động điểm chuẩn THPT, học bạ & ĐGNL",
    href: "/xu-huong-diem-chuan",
    icon: LuChartSpline,
    tone: "emerald",
  },
  {
    title: "Tư vấn 1-1 cùng Trợ lý AI",
    desc: "Giải đáp quy chế, quy đổi chứng chỉ và gợi ý ngành phù hợp",
    href: "/tro-ly",
    icon: LuBot,
    tone: "teal",
  },
];

export function ProfileOverviewSection({
  overview,
  onNavigate,
}: {
  user: PublicUser;
  overview: ProfileHubOverview;
  onNavigate: (tab: ProfileTabKey) => void;
}) {
  const stats: ReadonlyArray<{
    label: string;
    sub: string;
    value: number;
    icon: PremiumIcon;
    tone: MedallionTone;
    tab: ProfileTabKey;
  }> = [
    {
      label: "Trường đã lưu",
      sub: "Danh sách trường quan tâm",
      value: overview.savedSchoolsCount,
      icon: LuBuilding2,
      tone: "forest",
      tab: "favorites",
    },
    {
      label: "Ngành đã lưu",
      sub: "Ngành đào tạo theo dõi",
      value: overview.savedMajorsCount,
      icon: LuHeart,
      tone: "rose",
      tab: "favorites",
    },
    {
      label: "Bài trắc nghiệm",
      sub: "Holland RIASEC & Big Five",
      value: overview.completedAssessmentsCount,
      icon: LuClipboardCheck,
      tone: "emerald",
      tab: "assessments",
    },
    {
      label: "Nguyện vọng cá nhân",
      sub: "Thứ tự ưu tiên dự kiến",
      value: overview.choicesCount,
      icon: LuListOrdered,
      tone: "amber",
      tab: "choices",
    },
  ];

  const latest = overview.latestAssessment;

  return (
    <div className="space-y-6">
      {/* 4 thẻ chỉ số Bento chuẩn màu Trovio */}
      <section aria-label="Thống kê hồ sơ học tập" className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        {stats.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => onNavigate(s.tab)}
            className="group relative flex cursor-pointer flex-col items-start overflow-hidden rounded-[20px] border border-[#CFDFE2] bg-white p-4 text-left shadow-[0_10px_26px_-18px_rgba(7,58,59,0.12)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#57D061] hover:shadow-md sm:p-5"
          >
            <div className="flex w-full items-center justify-between">
              <IconMedallion icon={s.icon} tone={s.tone} size="md" />
              <LuArrowUpRight
                className="size-4 text-slate-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#073A3B]"
                aria-hidden
              />
            </div>
            <p className="mt-4 text-2xl font-extrabold tracking-tight text-[#073A3B] tabular-nums sm:text-3xl">
              {s.value.toLocaleString("vi-VN")}
            </p>
            <p className="mt-0.5 text-xs font-bold text-[#173D3E] sm:text-[13px]">{s.label}</p>
            <p className="mt-0.5 line-clamp-1 text-[11px] text-[#5C7A7C]">{s.sub}</p>
          </button>
        ))}
      </section>

      {/* Lưới 2 cột: Chân dung trắc nghiệm gần nhất + Công cụ tuyển sinh nhanh */}
      <div className="grid gap-6 xl:grid-cols-[1.25fr_1fr]">
        <ProfileCard className="flex flex-col justify-between">
          <div>
            <ProfileSectionHead
              icon={latest?.kind === "bigfive" ? LuBrain : PhCompassRose}
              tone={latest?.kind === "bigfive" ? "violet" : "emerald"}
              title="Chân dung định hướng gần nhất"
              description="Tóm tắt bài đánh giá sở thích nghề nghiệp hoặc tính cách mới nhất của bạn."
              actions={
                <button
                  type="button"
                  onClick={() => onNavigate("assessments")}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#CFDFE2] bg-[#F3F9FA] px-3 text-xs font-bold text-[#0F4F50] transition-colors hover:border-[#57D061] hover:bg-[#EEF9EE] hover:text-[#073A3B]"
                >
                  <span>Lịch sử bài làm</span>
                  <LuArrowRight className="size-3.5" aria-hidden />
                </button>
              }
            />

            {latest ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-2xl border border-[#D3E5E7] bg-gradient-to-br from-[#F4FAFA] to-[#ECF7F4] p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#0F4F50] ring-1 ring-[#CFDFE2]">
                        {latest.title}
                      </span>
                      {latest.kind === "bigfive" ? (
                        <>
                          <p className="mt-2 text-lg font-extrabold text-[#073A3B] sm:text-xl">
                            Hồ sơ tính cách Big Five OCEAN
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#426062]">{latest.summary}</p>
                        </>
                      ) : latest.status === "INVALID_PROFILE" ? (
                        <>
                          <p className="mt-2 text-lg font-extrabold text-amber-800">Hồ sơ chưa phân hóa</p>
                          <p className="mt-1 text-xs leading-relaxed text-[#426062]">{latest.summary}</p>
                        </>
                      ) : (
                        <>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <p className="text-lg font-extrabold text-[#073A3B] sm:text-xl">
                              Mã Holland nổi trội:
                            </p>
                            <span className="rounded-lg border border-[#7ED886] bg-[#E6FAE8] px-2.5 py-0.5 font-mono text-base font-extrabold tracking-wider text-[#18601C]">
                              {latest.code.join("")}
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-semibold text-[#2E5557]">
                            {latest.code.map((c) => RIASEC_INFO[c].label).join(" · ")}
                          </p>
                        </>
                      )}
                    </div>
                    <span className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#486769] ring-1 ring-[#CFDFE2] tabular-nums">
                      {formatShortDateTime(latest.completedAt)}
                    </span>
                  </div>
                </div>

                {latest.recommendedMajors.length > 0 && (
                  <div>
                    <p className="text-xs font-extrabold tracking-wide text-[#335658] uppercase">
                      Ngành đào tạo gợi ý tiêu biểu
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {latest.recommendedMajors.slice(0, 6).map((m) => (
                        <Link
                          key={m.id}
                          href={`/nganh/${m.slug}`}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#CFDFE2] bg-white px-3 py-1.5 text-xs font-bold text-[#073A3B] transition-all hover:border-[#57D061] hover:bg-[#F3FCF2] hover:text-[#1D6821]"
                        >
                          <span>{m.name}</span>
                          <LuArrowUpRight className="size-3 text-[#41A336]" aria-hidden />
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <ProfileEmptyBlock
                icon={PhCompassRose}
                tone="emerald"
                title="Bạn chưa thực hiện bài trắc nghiệm nào"
                description="Khám phá bản đồ 6 nhóm sở thích Holland RIASEC (60 câu) hoặc 5 chiều tính cách Big Five OCEAN để nhận gợi ý ngành đại học sát nhất."
                actions={
                  <>
                    <Link
                      href="/trac-nghiem"
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#073A3B] px-4 text-xs font-bold text-white transition-colors hover:bg-[#0F4F50]"
                    >
                      <span>Làm Holland RIASEC</span>
                      <LuArrowRight className="size-3.5 text-[#96D962]" aria-hidden />
                    </Link>
                    <Link
                      href="/trac-nghiem/big-five"
                      className="inline-flex h-9 items-center rounded-xl border border-[#CFDFE2] bg-white px-3.5 text-xs font-bold text-[#073A3B] transition-colors hover:border-[#57D061] hover:bg-[#F4FCF4]"
                    >
                      Big Five OCEAN
                    </Link>
                  </>
                }
              />
            )}
          </div>

          {latest && (
            <p className="mt-4 border-t border-[#EBF2F3] pt-3 text-[11.5px] leading-relaxed text-[#5C7A7C]">
              Kết quả mang tính hỗ trợ định hướng tham khảo, kết hợp cùng điểm chuẩn và điều kiện học tập thực tế.
            </p>
          )}
        </ProfileCard>

        {/* Lối tắt công cụ tuyển sinh chuyên nghiệp */}
        <ProfileCard>
          <ProfileSectionHead
            icon={LuGraduationCap}
            tone="forest"
            title="Công cụ tuyển sinh nhanh"
            description="Lối tắt đến các phân hệ tra cứu và đối chiếu dữ liệu trên Trovio."
          />
          <div className="mt-4 grid gap-2.5">
            {QUICK_TOOLS.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="group flex items-center gap-3 rounded-xl border border-[#DCEAEB] bg-[#F8FCFC] p-3 transition-all hover:border-[#57D061] hover:bg-white hover:shadow-xs"
              >
                <IconMedallion icon={tool.icon} tone={tool.tone} size="sm" className="size-9 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[#073A3B] group-hover:text-[#1D6821]">
                    {tool.title}
                  </p>
                  <p className="truncate text-xs text-[#547274]">{tool.desc}</p>
                </div>
                <LuArrowUpRight
                  className="size-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#287E29]"
                  aria-hidden
                />
              </Link>
            ))}
          </div>
        </ProfileCard>
      </div>

      {/* Nhật ký hoạt động gần đây */}
      <ProfileCard>
        <ProfileSectionHead
          icon={LuClock}
          tone="teal"
          title={
            <span className="inline-flex items-center gap-2">
              <span>Nhật ký hoạt động gần đây</span>
              {overview.recentActivities.length > 0 && (
                <span className="rounded-full bg-[#E8FAE8] px-2.5 py-0.5 text-xs font-extrabold text-[#287E29] tabular-nums">
                  {overview.recentActivities.length}
                </span>
              )}
            </span>
          }
          description="Tự động đồng bộ lịch sử lưu trường, ngành, so sánh, nguyện vọng và trắc nghiệm từ tài khoản của bạn."
        />

        {overview.recentActivities.length > 0 ? (
          <ul className="mt-3 divide-y divide-[#EBF3F4]">
            {overview.recentActivities.slice(0, 10).map((act) => {
              const meta = ACTIVITY_META[act.kind];
              return (
                <li
                  key={act.id}
                  className="group flex flex-col gap-2 rounded-xl px-2 py-3.5 transition-colors hover:bg-[#F5FAFA] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-3"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    <IconMedallion icon={meta.icon} tone={meta.tone} size="md" className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <span className="inline-block rounded-md border border-[#D7E7E9] bg-[#F3F9FA] px-2 py-0.5 text-[10.5px] font-extrabold tracking-wide text-[#0F4F50] uppercase">
                        {meta.label}
                      </span>
                      {act.kind === "donation" ? (
                        <button
                          type="button"
                          onClick={() => onNavigate("donations")}
                          className="mt-1 block cursor-pointer text-left text-sm leading-snug font-bold text-[#073A3B] hover:text-[#287E29] hover:underline sm:text-[15px]"
                        >
                          {act.title}
                        </button>
                      ) : act.href ? (
                        <Link
                          href={act.href}
                          className="mt-1 block text-sm leading-snug font-bold text-[#073A3B] hover:text-[#287E29] hover:underline sm:text-[15px]"
                        >
                          {act.title}
                        </Link>
                      ) : (
                        <p className="mt-1 text-sm leading-snug font-bold text-[#073A3B] sm:text-[15px]">
                          {act.title}
                        </p>
                      )}
                      {act.subtitle && <p className="mt-0.5 text-xs text-[#547274]">{act.subtitle}</p>}
                    </div>
                  </div>
                  <span className="shrink-0 pl-[54px] font-mono text-xs font-semibold text-[#5C7A7C] tabular-nums sm:pl-0 sm:text-right">
                    {formatActivityDateTime(act.at)}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <ProfileEmptyBlock
            icon={LuClock}
            tone="forest"
            title="Chưa có hoạt động nào được ghi nhận"
            description="Khi bạn lưu trường, quan tâm ngành học, làm trắc nghiệm hoặc lập nguyện vọng, dòng thời gian hoạt động sẽ hiển thị tại đây."
            actions={
              <>
                <Link
                  href="/truong"
                  className="inline-flex h-9 items-center rounded-xl bg-[#073A3B] px-4 text-xs font-bold text-white hover:bg-[#0F4F50]"
                >
                  Khám phá trường đại học
                </Link>
                <Link
                  href="/nganh"
                  className="inline-flex h-9 items-center rounded-xl border border-[#CFDFE2] bg-white px-4 text-xs font-bold text-[#073A3B] hover:border-[#57D061]"
                >
                  Danh mục ngành học
                </Link>
              </>
            }
          />
        )}
      </ProfileCard>
    </div>
  );
}
