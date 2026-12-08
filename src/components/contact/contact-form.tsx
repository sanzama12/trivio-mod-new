"use client";

import { useState } from "react";
import { LuCheck, LuSend } from "@/components/ui/icons";
import styles from "./contact-animations.module.css";
import { cn } from "@/lib/cn";
import { siteContact } from "@/lib/site-contact";

/* Port từ mona.media/lien-he (.form-cus + .form-tab):
 * — tab chọn đối tượng (Doanh nghiệp / Học sinh & Phụ huynh) đổi field-set,
 *   panel mới chạy zoomIn .4s.
 * — input chỉ có border-bottom, label absolute trượt lên khi focus/filled.
 * Giữ luồng dữ liệu cũ của Trovio (submit demo local). */

const ROLES = [
  { value: "enterprise", label: "Doanh nghiệp & Đối tác" },
  { value: "student", label: "Học sinh & Phụ huynh" },
] as const;

const ENTERPRISE_TYPES = [
  { value: "HopTacDeAn", label: "Hợp tác số hóa đề án & dữ liệu tuyển sinh" },
  { value: "TichHopAPI", label: "Tích hợp API điểm chuẩn & chỉ tiêu tuyển sinh" },
  { value: "DongToChuc", label: "Phối hợp tổ chức ngày hội hướng nghiệp & tư vấn" },
  { value: "BaoTroTruyenThong", label: "Bảo trợ truyền thông & Tài trợ tiếp sức mùa thi" },
  { value: "NghienCuuDuLieu", label: "Hợp tác nghiên cứu & báo cáo phân tích giáo dục" },
  { value: "Khac", label: "Liên hệ công tác khác" },
];

const STUDENT_TYPES = [
  { value: "TuVanChonNganh", label: "Tư vấn chọn ngành & trắc nghiệm RIASEC" },
  { value: "DiemChuan", label: "Thắc mắc điểm chuẩn & học phí chương trình" },
  { value: "UngHo", label: "Ủng hộ & chuyển khoản" },
  { value: "NgonNgu", label: "Góp ý nội dung, dữ liệu chương trình" },
  { value: "HoTroKyThuat", label: "Hỗ trợ kỹ thuật & tài khoản" },
  { value: "Khac", label: "Câu hỏi khác" },
];

const EMPTY = {
  fullName: "",
  jobTitle: "",
  organization: "",
  workEmail: "",
  requestType: "TuVanChonNganh",
  reference: "",
  message: "",
};

export function EnterpriseContactForm() {
  const [role, setRole] = useState<(typeof ROLES)[number]["value"]>("student");
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState(EMPTY);

  const types = role === "enterprise" ? ENTERPRISE_TYPES : STUDENT_TYPES;
  const isEnterprise = role === "enterprise";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const type = types.find((item) => item.value === formData.requestType)?.label ?? "Liên hệ";
    const subject = encodeURIComponent(`[Trovio] ${type}`);
    const body = encodeURIComponent(`Họ tên: ${formData.fullName}\nEmail: ${formData.workEmail}\nTrường/đơn vị: ${formData.organization || "Không cung cấp"}${formData.requestType === "UngHo" ? `\nMã tham chiếu: ${formData.reference || "Chưa cung cấp"}` : ""}\n\n${formData.message}`);
    window.location.href = `mailto:${siteContact.email}?subject=${subject}&body=${body}`;
    setSubmitted(true);
  };

  const switchRole = (value: (typeof ROLES)[number]["value"]) => {
    setRole(value);
    setFormData((prev) => ({ ...prev, requestType: value === "enterprise" ? "HopTacDeAn" : "TuVanChonNganh" }));
  };

  if (submitted) {
    return (
      <div className="rounded-2xl border-2 border-[#041E42] bg-[#F3F8FF] p-8 text-center shadow-[4px_4px_0_#041E42] sm:p-10">
        <div className="mx-auto flex size-14 items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[3px_3px_0_#041E42]">
          <LuCheck className="size-7" aria-hidden />
        </div>
        <span className="mt-4 inline-flex items-center rounded-full border-[1.5px] border-[#041E42] bg-white px-3.5 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
          Kiểm tra ứng dụng email
        </span>
        <h3 className="mt-3 font-display text-2xl font-black text-[#041E42] uppercase sm:text-3xl">Gửi thư để hoàn tất</h3>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[#354B6B]">
          Kiểm tra nội dung trong ứng dụng email và bấm Gửi. Nếu ứng dụng không mở, hãy viết tới{" "}
          <a className="font-bold text-[#1582E6] underline" href={`mailto:${siteContact.email}`}>
            {siteContact.email}
          </a>
          .
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              setFormData(EMPTY);
            }}
            className="cursor-pointer font-display text-sm font-black tracking-wider text-[#041E42] uppercase hover:text-[#1582E6] hover:underline"
          >
            ← Gửi phiếu yêu cầu khác
          </button>
        </div>
      </div>
    );
  }

  const activeTypeLabel = types.find((item) => item.value === formData.requestType)?.label ?? "Liên hệ";
  const isDonationTopic = formData.requestType === "UngHo";

  return (
    <div>
      {/* Dải tiêu đề Phiếu Thư Điện Tử ALTAVAL đổi màu ấn tượng theo đối tượng & chủ đề */}
      <div
        className={cn(
          "relative isolate mb-6 overflow-hidden rounded-2xl border-2 border-[#041E42] p-4 shadow-[4px_4px_0_#041E42] transition-colors duration-200 sm:p-5",
          isEnterprise
            ? "bg-[#041E42] text-white"
            : isDonationTopic
              ? "bg-[#FFF000] text-[#041E42]"
              : "bg-[#28A0FA] text-white",
        )}
      >
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 -z-10 w-28 [clip-path:polygon(38%_0,100%_0,100%_100%,0%_100%)]",
            isEnterprise ? "bg-[#28A0FA]" : "bg-white",
          )}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] px-3 py-0.5 font-display text-xs font-black tracking-wider uppercase",
              isDonationTopic
                ? "bg-[#041E42] text-[#FFF000]"
                : "bg-[#FFF000] text-[#041E42]",
            )}
          >
            {isEnterprise
              ? "Hộp thư Đối tác & Học thuật"
              : isDonationTopic
                ? "Đối soát Ủng hộ ưu tiên"
                : "Hộp thư Hỗ trợ Sĩ tử"}
          </span>
          <span
            className={cn(
              "rounded-md border-[1.5px] border-[#041E42] bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#041E42]",
            )}
          >
            TO: {siteContact.email}
          </span>
        </div>
        <p
          className={cn(
            "mt-2.5 font-display text-lg leading-tight font-black tracking-wide uppercase sm:text-xl",
            isDonationTopic ? "text-[#041E42]" : "text-white",
          )}
        >
          Chủ đề thư: [Trovio] {activeTypeLabel}
        </p>
      </div>

      <div
        className="mb-7 flex w-fit flex-wrap gap-1.5 rounded-xl border-2 border-[#041E42] bg-[#F3F8FF] p-1.5 shadow-[2px_2px_0_#041E42]"
        role="tablist"
        aria-label="Chọn đối tượng liên hệ"
      >
        {ROLES.map((r) => (
          <button
            key={r.value}
            type="button"
            role="tab"
            aria-selected={role === r.value}
            onClick={() => switchRole(r.value)}
            className={cn(
              "min-h-[40px] cursor-pointer rounded-lg px-4 py-2 font-display text-sm font-black tracking-wider uppercase transition-all duration-200",
              role === r.value
                ? "bg-[#041E42] text-[#FFF000]"
                : "text-[#041E42] hover:bg-white",
            )}
          >
            {r.label}
          </button>
        ))}
      </div>

      <form key={role} onSubmit={handleSubmit} className={styles.tabPanel}>
        <div className="grid gap-6 sm:grid-cols-2">
          <div className={styles.field}>
            <input id="fullName" required type="text" placeholder=" " autoComplete="name" value={formData.fullName} onChange={(e) => setFormData({ ...formData, fullName: e.target.value })} className={styles.fieldInput} />
            <label htmlFor="fullName" className={styles.fieldLabel}>Họ và tên <span className="req">*</span></label>
          </div>

          <div className={styles.field}>
            <input id="workEmail" required type="email" placeholder=" " autoComplete="email" value={formData.workEmail} onChange={(e) => setFormData({ ...formData, workEmail: e.target.value })} className={styles.fieldInput} />
            <label htmlFor="workEmail" className={styles.fieldLabel}>Email <span className="req">*</span></label>
          </div>

          {isEnterprise ? (
            <>
              <div className={styles.field}>
                <input id="organization" required type="text" placeholder=" " value={formData.organization} onChange={(e) => setFormData({ ...formData, organization: e.target.value })} className={styles.fieldInput} />
                <label htmlFor="organization" className={styles.fieldLabel}>Trường / Đơn vị công tác <span className="req">*</span></label>
              </div>
              <div className={styles.field}>
                <input id="jobTitle" type="text" placeholder=" " value={formData.jobTitle} onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })} className={styles.fieldInput} />
                <label htmlFor="jobTitle" className={styles.fieldLabel}>Chức vụ / Vị trí</label>
              </div>
            </>
          ) : (
            <div className={styles.field}>
              <input id="schoolName" type="text" placeholder=" " value={formData.organization} onChange={(e) => setFormData({ ...formData, organization: e.target.value })} className={styles.fieldInput} />
              <label htmlFor="schoolName" className={styles.fieldLabel}>Trường / Lớp hiện tại</label>
            </div>
          )}
        </div>

        {/* select riêng — không port floating-label cho select (gốc dùng select2 riêng) */}
        <div className="mt-6">
          <label htmlFor="requestType" className="block font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
            {isEnterprise ? "Lĩnh vực hợp tác" : "Nội dung cần hỗ trợ"} <span className="text-danger-600">*</span>
          </label>
          <select id="requestType" value={formData.requestType} onChange={(e) => setFormData({ ...formData, requestType: e.target.value })} className="mt-2 w-full rounded-xl border-2 border-[#041E42] bg-white px-4 py-3 text-sm font-semibold text-[#041E42] focus:border-[#28A0FA] focus:shadow-[3px_3px_0_#041E42] focus:outline-none">
            {types.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>

        {formData.requestType === "UngHo" && <div className={cn("mt-6", styles.field)}>
          <input id="donationReference" type="text" placeholder=" " value={formData.reference} onChange={(e) => setFormData({ ...formData, reference: e.target.value })} className={styles.fieldInput} />
          <label htmlFor="donationReference" className={styles.fieldLabel}>Mã tham chiếu giao dịch</label>
        </div>}

        <div className={cn("mt-6", styles.field)}>
          <textarea id="message" required rows={4} placeholder=" " value={formData.message} onChange={(e) => setFormData({ ...formData, message: e.target.value })} className={styles.fieldTextarea} />
          <label htmlFor="message" className={styles.fieldLabel}>{isEnterprise ? "Nội dung trao đổi & đề xuất hợp tác" : "Câu hỏi / nội dung cần hỗ trợ"} <span className="req">*</span></label>
        </div>

        <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs font-medium text-[#354B6B]">Nội dung sẽ được mở trong ứng dụng email của bạn.</p>
          <button
            type="submit"
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#041E42] bg-[#FFF000] px-7 py-3 font-display text-base font-black tracking-wider text-[#041E42] uppercase shadow-[3px_3px_0_#041E42] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#041E42] hover:text-[#FFF000] active:translate-y-0 disabled:opacity-60"
          >
            <LuSend className="size-4" aria-hidden />
            {isEnterprise ? "Soạn email hợp tác" : "Soạn email hỗ trợ"}
          </button>
        </div>
      </form>
    </div>
  );
}

export { EnterpriseContactForm as ContactForm };
