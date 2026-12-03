/**
 * SERVICE LAYER — Independent Deterministic Major Comparison Engine
 *
 * Bộ máy so sánh cấp ngành học độc lập tại backend (KHÔNG gộp so sánh trường, KHÔNG phụ thuộc AI):
 * - Chuẩn hóa học phí về VNĐ/năm (từ chương trình thực tế, giữ nguyên khoảng giá).
 * - Chuẩn hóa thời gian đào tạo về số năm và ước tính tổng học phí khoá học (khi đủ cả hai dữ liệu).
 * - Chuẩn hóa mức lương khảo sát về VNĐ/tháng (kiểm tra tương thích năm & khu vực khảo sát; không bịa số lương).
 * - Tuyệt đối trung lập: không mặc định học phí thấp hơn, lương cao hơn hay thời gian học ngắn hơn là ngành tốt hơn.
 * - Danh sách trường đào tạo sắp xếp trung lập theo tên — không xếp hạng chất lượng trường.
 */

import type { Combo, Major, MajorCareerInfo, MajorGroup, Program, Region, RiasecType, School, Subject } from "@/domain/types";
import {
  MAJOR_COMPARISON_GROUPS,
  MAJOR_CRITERIA_REGISTRY,
  type ComparisonCell,
  type DataVerificationStatus,
  type MajorComparisonColumn,
  type MajorComparisonCriterionConfig,
  type MajorComparisonHighlight,
  type MajorComparisonProfileRecord,
  type MajorComparisonReport,
  type MajorComparisonRow,
  type MajorDurationChartItem,
  type MajorSalaryChartItem,
  type MajorTrainingSchoolRef,
  type MajorTuitionChartItem,
} from "@/domain/major-comparison";
import { RIASEC_INFO } from "@/domain/riasec";
import { REGION_LABELS } from "./program.filters";
import { isPrimaryDocumentUrl } from "./chatbot-evidence";
import { formatVndRange, millionToVnd } from "./school-comparison.engine";
import { resolveMajorEnglishName } from "@/lib/major-compare-utils";
import { normalizeVi } from "@/lib/text";

export const MAJOR_COMPARISON_ENGINE_VERSION = "1.0.0";

export interface MajorComparisonRawInput {
  major: Major;
  group: MajorGroup;
  career: MajorCareerInfo | null;
  programs: Program[];
  schoolsMap: Map<string, School>;
  combosMap: Map<string, Combo>;
  subjectsMap: Map<string, Subject>;
  profile?: MajorComparisonProfileRecord | null;
}

const RIASEC_NEUTRAL_APTITUDES: Record<RiasecType, string[]> = {
  R: ["Khả năng thực hành kỹ thuật & thao tác hệ thống", "Tính kiên nhẫn và cẩn thận khi triển khai thực tế"],
  I: ["Tư duy logic & khả năng phân tích vấn đề", "Khả năng tự học và nghiên cứu độc lập"],
  A: ["Khả năng sáng tạo & tư duy thẩm mỹ", "Biểu đạt ý tưởng trực quan và linh hoạt"],
  S: ["Kỹ năng giao tiếp, lắng nghe và hợp tác nhóm", "Sự kiên nhẫn và thấu hiểu con người"],
  E: ["Kỹ năng giao tiếp, thuyết phục và tổ chức công việc", "Khả năng làm việc nhóm và thích nghi môi trường năng động"],
  C: ["Tính cẩn thận, chuẩn xác và tư duy quy trình", "Khả năng làm việc với số liệu, dữ liệu và tiêu chuẩn"],
};

function safeHttpsUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function formatDurationYears(minYears: number, maxYears: number): string {
  const fmt = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
  return minYears === maxYears ? `${fmt(minYears)} năm` : `${fmt(minYears)} – ${fmt(maxYears)} năm`;
}

function missingMajorCell(
  majorId: string,
  status: "no_data" | "unpublished" | "not_applicable" = "no_data",
  customText?: string,
): ComparisonCell {
  const defaultText =
    status === "unpublished"
      ? "Chưa công bố"
      : status === "not_applicable"
        ? "Không áp dụng"
        : "Chưa có dữ liệu";
  return {
    schoolId: majorId,
    displayValue: customText ?? defaultText,
    numericMin: null,
    numericMax: null,
    status,
    evaluation: "missing",
  };
}

interface NormalizedMajorMetrics {
  major: Major;
  group: MajorGroup;
  career: MajorCareerInfo | null;
  profile: MajorComparisonProfileRecord | null;
  englishName: string | null;
  tuitionMinVnd: number | null;
  tuitionMaxVnd: number | null;
  tuitionProgramCount: number;
  tuitionStatus: DataVerificationStatus;
  durationMinYears: number | null;
  durationMaxYears: number | null;
  combosFormatted: string[];
  comboCodes: string[];
  trainingTypes: string[];
  trainingSchools: MajorTrainingSchoolRef[];
  regionCounts: Record<Region, number>;
  updatedAt: string | null;
  sourceLabel: string | null;
  sourceUrl: string | null;
}

function normalizeMajorInput(input: MajorComparisonRawInput): NormalizedMajorMetrics {
  const { major, group, career, programs, schoolsMap, combosMap, subjectsMap, profile = null } = input;
  const visiblePrograms = programs.filter((p) => !p.hidden);
  const englishName = resolveMajorEnglishName(major, profile?.englishName);

  // 1. Khoảng học phí tham khảo từ các chương trình đào tạo thực tế (VNĐ/năm)
  const validTuitions = visiblePrograms.filter(
    (p) => typeof p.tuitionMin === "number" && typeof p.tuitionMax === "number" && p.tuitionMin > 0 && p.tuitionMax >= p.tuitionMin,
  );
  const tuitionMinVnd = validTuitions.length
    ? millionToVnd(Math.min(...validTuitions.map((p) => p.tuitionMin)))
    : null;
  const tuitionMaxVnd = validTuitions.length
    ? millionToVnd(Math.max(...validTuitions.map((p) => p.tuitionMax)))
    : null;
  const verifiedTuitionCount = validTuitions.filter(
    (p) => Boolean(p.verifiedFields?.tuition || p.schoolVerifiedAt || (isPrimaryDocumentUrl(p.sourceUrl) && p.sourceCheckedAt)),
  ).length;
  const tuitionStatus: DataVerificationStatus =
    tuitionMinVnd == null || tuitionMaxVnd == null
      ? "no_data"
      : verifiedTuitionCount > 0
        ? "verified"
        : "unverified";

  // 2. Thời gian đào tạo phổ biến (năm)
  const durations = visiblePrograms
    .map((p) => p.durationYears)
    .filter((d): d is number => typeof d === "number" && d > 0 && d <= 8);
  const durationMinYears = durations.length ? Math.min(...durations) : null;
  const durationMaxYears = durations.length ? Math.max(...durations) : null;

  // 3. Tổ hợp xét tuyển phổ biến (sắp theo mức phổ biến)
  const comboCounts = new Map<string, number>();
  const trainingTypeSet = new Set<string>();
  for (const p of visiblePrograms) {
    if (p.trainingType) trainingTypeSet.add(p.trainingType);
    for (const c of p.combos ?? []) {
      comboCounts.set(c, (comboCounts.get(c) ?? 0) + 1);
    }
  }
  const comboCodes = [...comboCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([code]) => code);

  const combosFormatted = comboCodes.map((code) => {
    const combo = combosMap.get(code);
    if (!combo) return code;
    const names = combo.subjects.map((id) => subjectsMap.get(id)?.name ?? id).join(" – ");
    return `${code} (${names})`;
  });

  // 4. Danh sách trường đào tạo ngành này — SẮP XẾP TRUNG LẬP THEO TÊN (KHÔNG XẾP HẠNG TRƯỜNG!)
  const schoolMap = new Map<string, MajorTrainingSchoolRef>();
  for (const p of visiblePrograms) {
    const s = schoolsMap.get(p.schoolId);
    if (!s || s.hidden) continue;
    if (!schoolMap.has(s.id)) {
      schoolMap.set(s.id, {
        id: s.id,
        slug: s.slug,
        name: s.name,
        shortName: s.shortName || s.name,
        code: s.code,
        logoUrl: s.logoUrl,
        region: s.region,
        city: s.city,
        type: s.type,
        admissionUrl: safeHttpsUrl(p.sourceUrl) ?? safeHttpsUrl(s.website),
      });
    }
  }
  const trainingSchools = [...schoolMap.values()].sort((a, b) => a.name.localeCompare(b.name, "vi"));
  const regionCounts: Record<Region, number> = { bac: 0, trung: 0, nam: 0 };
  for (const s of trainingSchools) {
    if (s.region in regionCounts) regionCounts[s.region] += 1;
  }

  const latestUpdatedAt =
    profile?.updatedAt ??
    visiblePrograms.map((p) => p.sourceCheckedAt || p.updatedAt).filter(Boolean).sort().at(-1) ??
    null;
  const bestSourceProgram = visiblePrograms.find((p) => isPrimaryDocumentUrl(p.sourceUrl) && p.sourceCheckedAt);

  return {
    major,
    group,
    career,
    profile,
    englishName,
    tuitionMinVnd,
    tuitionMaxVnd,
    tuitionProgramCount: validTuitions.length,
    tuitionStatus,
    durationMinYears,
    durationMaxYears,
    combosFormatted,
    comboCodes,
    trainingTypes: [...trainingTypeSet],
    trainingSchools,
    regionCounts,
    updatedAt: latestUpdatedAt,
    sourceLabel:
      profile?.sourceLabel ??
      (bestSourceProgram?.source ? `Tổng hợp từ danh mục ngành Bộ GD&ĐT & ${validTuitions.length} CTĐT trên Trovio` : "Danh mục giáo dục đào tạo cấp IV & dữ liệu Trovio"),
    sourceUrl: safeHttpsUrl(profile?.sourceUrl) ?? safeHttpsUrl(bestSourceProgram?.sourceUrl),
  };
}

function detectMajorRowDifference(cells: ComparisonCell[]): boolean {
  const nonMissing = cells.filter((c) => c.evaluation !== "missing");
  if (nonMissing.length <= 1) return nonMissing.length === 1 && cells.length > 1;
  const signatures = new Set(
    cells.map((c) => {
      if (c.evaluation === "missing") return "__MISSING__";
      if (typeof c.numericMin === "number" || typeof c.numericMax === "number") {
        return `${c.numericMin ?? ""}:${c.numericMax ?? ""}`;
      }
      if (c.listItems?.length) return [...c.listItems].sort().join("|");
      return normalizeVi(c.displayValue).toLowerCase();
    }),
  );
  return signatures.size > 1;
}

function buildMajorCriterionRow(
  config: MajorComparisonCriterionConfig,
  list: NormalizedMajorMetrics[],
): MajorComparisonRow {
  let comparable = true;
  let incompatibilityReason: string | null = null;
  let cells: ComparisonCell[] = [];

  switch (config.code) {
    // --- 01. TỔNG QUAN ---
    case "major_identity": {
      cells = list.map((m) => ({
        schoolId: m.major.id,
        displayValue: m.major.name,
        subText: [
          m.englishName ? `Tiếng Anh: ${m.englishName}` : null,
          m.major.code ? `Mã ngành chính thức: ${m.major.code}` : "Chưa có mã ngành",
        ]
          .filter(Boolean)
          .join(" · "),
        status: "verified",
        evaluation: "neutral",
        updatedAt: m.updatedAt,
        sourceLabel: "Danh mục ngành đào tạo đại học",
      }));
      break;
    }

    case "major_group": {
      cells = list.map((m) => ({
        schoolId: m.major.id,
        displayValue: m.group.name,
        subText: m.group.description || undefined,
        status: "verified",
        evaluation: "neutral",
      }));
      break;
    }

    case "major_intro_objective": {
      cells = list.map((m) => {
        const intro = m.major.summary?.trim() || m.major.description?.trim();
        const obj = m.profile?.trainingObjective?.trim();
        if (!intro && !obj) return missingMajorCell(m.major.id, "no_data");
        return {
          schoolId: m.major.id,
          displayValue: intro || obj!,
          subText: intro && obj ? `Mục tiêu đào tạo: ${obj}` : undefined,
          status: m.profile?.trainingObjective ? (m.profile.verificationStatus ?? "verified") : "verified",
          evaluation: "neutral",
          updatedAt: m.updatedAt,
          sourceLabel: m.sourceLabel,
        };
      });
      break;
    }

    // --- 02. NỘI DUNG HỌC TẬP ---
    case "learning_foundation_core": {
      cells = list.map((m) => {
        const knowledge = m.career?.knowledge?.trim() || m.major.description?.trim();
        if (!knowledge) {
          return missingMajorCell(m.major.id, "no_data", "Chưa có dữ liệu tóm tắt kiến thức nền tảng & chuyên môn");
        }
        return {
          schoolId: m.major.id,
          displayValue: knowledge,
          subText: "Tóm tắt nội dung tiêu biểu giúp học sinh THPT dễ hình dung (chương trình chi tiết tuỳ từng trường).",
          status: m.career?.knowledge ? "verified" : "unverified",
          evaluation: "neutral",
          updatedAt: m.updatedAt,
          sourceLabel: m.sourceLabel,
        };
      });
      break;
    }

    case "learning_subjects_skills": {
      cells = list.map((m) => {
        const combined = [
          ...(m.profile?.typicalSubjects ?? []).map((s) => `Môn tiêu biểu: ${s}`),
          ...(m.profile?.trainedSkills ?? []).map((s) => `Kỹ năng: ${s}`),
        ];
        if (combined.length === 0) {
          return missingMajorCell(
            m.major.id,
            "no_data",
            "Chưa có danh sách môn học tiêu biểu & kỹ năng chuẩn hoá",
          );
        }
        return {
          schoolId: m.major.id,
          displayValue: `${combined.length} nội dung tiêu biểu`,
          listItems: combined,
          status: m.profile?.verificationStatus ?? "verified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt ?? m.updatedAt,
          sourceLabel: m.profile?.sourceLabel ?? m.sourceLabel,
          sourceUrl: m.profile?.sourceUrl ?? m.sourceUrl,
        };
      });
      break;
    }

    case "learning_theory_practice": {
      cells = list.map((m) => {
        const text = m.profile?.theoryPracticeBalance?.trim();
        if (!text) return missingMajorCell(m.major.id, "no_data", "Chưa có dữ liệu tỷ trọng lý thuyết – thực hành");
        return {
          schoolId: m.major.id,
          displayValue: text,
          status: m.profile?.verificationStatus ?? "unverified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
        };
      });
      break;
    }

    // --- 03. CƠ HỘI VIỆC LÀM ---
    case "career_positions": {
      cells = list.map((m) => {
        const careers = (m.career?.careers ?? []).filter(Boolean);
        if (careers.length === 0) {
          return missingMajorCell(m.major.id, "no_data", "Chưa có danh sách vị trí công việc phổ biến");
        }
        return {
          schoolId: m.major.id,
          displayValue: `${careers.length} nhóm vị trí phổ biến`,
          listItems: careers,
          subText: "Một ngành đào tạo mở ra nhiều vị trí công việc khác nhau, không giới hạn ở một chức danh duy nhất.",
          status: "verified",
          evaluation: "neutral",
          updatedAt: m.updatedAt,
          sourceLabel: "Hồ sơ hướng nghiệp ngành trên Trovio",
        };
      });
      break;
    }

    case "career_environment_employers": {
      cells = list.map((m) => {
        const parts = [
          m.career?.careerOrientation?.trim(),
          m.profile?.workDomains ? `Lĩnh vực: ${m.profile.workDomains}` : null,
          m.profile?.workEnvironment ? `Môi trường: ${m.profile.workEnvironment}` : null,
          m.profile?.employerTypes ? `Đơn vị tuyển dụng: ${m.profile.employerTypes}` : null,
        ].filter(Boolean);
        if (parts.length === 0) {
          return missingMajorCell(m.major.id, "no_data", "Chưa có dữ liệu môi trường làm việc & đơn vị tuyển dụng");
        }
        return {
          schoolId: m.major.id,
          displayValue: parts.join(" • "),
          status: m.profile?.workEnvironment ? (m.profile.verificationStatus ?? "verified") : "verified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt ?? m.updatedAt,
          sourceLabel: m.profile?.sourceLabel ?? m.sourceLabel,
        };
      });
      break;
    }

    // --- 04. MỨC LƯƠNG & THU NHẬP THAM KHẢO ---
    case "salary_entry_level": {
      const withEntry = list.filter(
        (m) => m.profile?.entrySalaryMinVnd != null && m.profile?.entrySalaryMaxVnd != null,
      );
      if (withEntry.length >= 2) {
        const keys = new Set(
          withEntry.map(
            (m) =>
              `${m.profile?.salarySurveyYear ?? "unknown"}|${normalizeVi(m.profile?.salarySurveyRegion ?? "unknown").toLowerCase()}`,
          ),
        );
        if (keys.size > 1 || withEntry.some((m) => !m.profile?.salarySurveyYear || !m.profile?.salarySurveyRegion)) {
          comparable = false;
          incompatibilityReason =
            "Khảo sát mức lương thuộc các năm hoặc khu vực khác nhau — Không thể so sánh trực tiếp.";
        }
      }

      cells = list.map((m) => {
        const min = m.profile?.entrySalaryMinVnd;
        const max = m.profile?.entrySalaryMaxVnd;
        if (min == null || max == null) {
          return missingMajorCell(
            m.major.id,
            "no_data",
            "Chưa có dữ liệu khảo sát lương khởi điểm xác minh (không tự bịa số liệu)",
          );
        }
        return {
          schoolId: m.major.id,
          displayValue: formatVndRange(min, max, "/ tháng"),
          subText: [
            m.profile?.salarySurveyRegion ? `Khu vực: ${m.profile.salarySurveyRegion}` : null,
            m.profile?.salarySurveyYear ? `Khảo sát năm ${m.profile.salarySurveyYear}` : null,
            "Mức tham khảo theo thị trường — không cam kết thu nhập sau tốt nghiệp.",
          ]
            .filter(Boolean)
            .join(" · "),
          numericMin: min,
          numericMax: max,
          status: m.profile?.verificationStatus ?? "estimated",
          evaluation: "neutral",
          dataYear: m.profile?.salarySurveyYear,
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      break;
    }

    case "salary_experienced": {
      const withExp = list.filter(
        (m) => m.profile?.expSalaryMinVnd != null && m.profile?.expSalaryMaxVnd != null,
      );
      if (withExp.length >= 2) {
        const keys = new Set(
          withExp.map(
            (m) =>
              `${m.profile?.salarySurveyYear ?? "unknown"}|${normalizeVi(m.profile?.salarySurveyRegion ?? "unknown").toLowerCase()}`,
          ),
        );
        if (keys.size > 1 || withExp.some((m) => !m.profile?.salarySurveyYear || !m.profile?.salarySurveyRegion)) {
          comparable = false;
          incompatibilityReason =
            "Khảo sát lương có kinh nghiệm khác năm hoặc khu vực — Không thể so sánh trực tiếp.";
        }
      }

      cells = list.map((m) => {
        const min = m.profile?.expSalaryMinVnd;
        const max = m.profile?.expSalaryMaxVnd;
        if (min == null || max == null) {
          return missingMajorCell(
            m.major.id,
            "no_data",
            "Chưa có dữ liệu khảo sát lương có kinh nghiệm xác minh",
          );
        }
        return {
          schoolId: m.major.id,
          displayValue: formatVndRange(min, max, "/ tháng"),
          subText: "Lương tham khảo khi đã có kinh nghiệm; lương cao hơn không mặc định là ngành phù hợp nhất.",
          numericMin: min,
          numericMax: max,
          status: m.profile?.verificationStatus ?? "estimated",
          evaluation: "neutral",
          dataYear: m.profile?.salarySurveyYear,
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      break;
    }

    case "salary_factors_survey": {
      cells = list.map((m) => {
        const factors = m.profile?.salaryFactors?.trim();
        if (!factors) {
          return {
            schoolId: m.major.id,
            displayValue:
              "Phụ thuộc năng lực chuyên môn thực tế, trình độ ngoại ngữ, vị trí công việc, quy mô doanh nghiệp và khu vực làm việc.",
            status: "estimated",
            evaluation: "neutral",
            sourceLabel: "Nguyên tắc thị trường lao động chung",
          };
        }
        return {
          schoolId: m.major.id,
          displayValue: factors,
          subText: [
            m.profile?.salarySurveyRegion ? `Khu vực khảo sát: ${m.profile.salarySurveyRegion}` : null,
            m.profile?.salarySurveyYear ? `Năm ${m.profile.salarySurveyYear}` : null,
          ]
            .filter(Boolean)
            .join(" · "),
          status: m.profile?.verificationStatus ?? "verified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      break;
    }

    // --- 05. TỐ CHẤT & NĂNG LỰC PHÙ HỢP ---
    case "aptitude_traits": {
      cells = list.map((m) => {
        const traits =
          m.profile?.aptitudeTraits && m.profile.aptitudeTraits.length > 0
            ? m.profile.aptitudeTraits
            : [...new Set(m.major.riasec.flatMap((code) => RIASEC_NEUTRAL_APTITUDES[code] ?? []))].slice(0, 5);
        if (traits.length === 0) {
          return missingMajorCell(m.major.id, "no_data", "Chưa có dữ liệu tố chất phù hợp");
        }
        return {
          schoolId: m.major.id,
          displayValue: `${traits.length} tố chất & năng lực liên quan`,
          listItems: traits,
          subText: "Mang tính tham khảo để tự đối chiếu năng lực; không áp đặt định kiến giới tính hay hoàn cảnh cá nhân.",
          status: m.profile?.aptitudeTraits?.length ? (m.profile.verificationStatus ?? "verified") : "estimated",
          evaluation: "neutral",
          sourceLabel: m.profile?.aptitudeTraits?.length ? m.profile.sourceLabel : "Ánh xạ tham khảo từ nhóm năng lực ngành",
        };
      });
      break;
    }

    case "aptitude_riasec_interests": {
      cells = list.map((m) => {
        if (m.major.riasec.length === 0) {
          return missingMajorCell(m.major.id, "no_data", "Chưa phân nhóm sở thích RIASEC");
        }
        return {
          schoolId: m.major.id,
          displayValue: m.major.riasec.map((r) => `${r} (${RIASEC_INFO[r].label})`).join(" · "),
          listItems: m.major.riasec.map((r) => `${r} – ${RIASEC_INFO[r].label}: ${RIASEC_INFO[r].desc}`),
          subText: "Không bắt buộc làm bài trắc nghiệm để sử dụng bảng so sánh ngành này.",
          status: "verified",
          evaluation: "neutral",
          sourceLabel: "Khung hướng nghiệp Holland RIASEC trên Trovio",
        };
      });
      break;
    }

    // --- 06. HỌC PHÍ & THỜI GIAN ĐÀO TẠO ---
    case "tuition_annual_reference": {
      cells = list.map((m) => {
        if (m.tuitionMinVnd == null || m.tuitionMaxVnd == null) {
          return missingMajorCell(m.major.id, "no_data", "Chưa có dữ liệu học phí thực tế từ các trường");
        }
        return {
          schoolId: m.major.id,
          displayValue: formatVndRange(m.tuitionMinVnd, m.tuitionMaxVnd, "/ năm"),
          subText: `Tổng hợp từ ${m.tuitionProgramCount} chương trình đào tạo thực tế — không phải mức học phí cố định chung cho mọi trường. Học phí thấp hơn không đồng nghĩa ngành tốt hơn.`,
          numericMin: m.tuitionMinVnd,
          numericMax: m.tuitionMaxVnd,
          status: m.tuitionStatus,
          evaluation: "neutral",
          updatedAt: m.updatedAt,
          sourceLabel: m.sourceLabel,
          sourceUrl: m.sourceUrl,
        };
      });
      break;
    }

    case "training_duration_years": {
      cells = list.map((m) => {
        if (m.durationMinYears == null || m.durationMaxYears == null) {
          return missingMajorCell(m.major.id, "no_data", "Chưa có dữ liệu thời gian đào tạo");
        }
        return {
          schoolId: m.major.id,
          displayValue: formatDurationYears(m.durationMinYears, m.durationMaxYears),
          subText: "Thời gian đào tạo chuẩn bậc đại học (ngắn hơn không đồng nghĩa ngành tốt hơn).",
          numericMin: m.durationMinYears,
          numericMax: m.durationMaxYears,
          status: "verified",
          evaluation: "neutral",
          updatedAt: m.updatedAt,
          sourceLabel: m.sourceLabel,
        };
      });
      break;
    }

    case "tuition_total_course_estimate": {
      cells = list.map((m) => {
        if (
          m.tuitionMinVnd == null ||
          m.tuitionMaxVnd == null ||
          m.durationMinYears == null ||
          m.durationMaxYears == null
        ) {
          return missingMajorCell(
            m.major.id,
            "no_data",
            "Không tính khi thiếu học phí hoặc thời gian đào tạo",
          );
        }
        const totalMin = Math.round(m.tuitionMinVnd * m.durationMinYears);
        const totalMax = Math.round(m.tuitionMaxVnd * m.durationMaxYears);
        return {
          schoolId: m.major.id,
          displayValue: formatVndRange(totalMin, totalMax, "/ khoá"),
          subText: `Ước tính trên ${formatDurationYears(m.durationMinYears, m.durationMaxYears)}`,
          numericMin: totalMin,
          numericMax: totalMax,
          status: "estimated",
          evaluation: "neutral",
          assumption:
            "Ước tính bằng Khoảng học phí/năm × Thời gian đào tạo phổ biến (chưa tính lộ trình điều chỉnh học phí hằng năm hay chi phí sinh hoạt).",
          sourceLabel: "Tính toán từ dữ liệu chương trình trên Trovio",
        };
      });
      break;
    }

    case "tuition_cost_factors": {
      cells = list.map((m) => {
        const text =
          m.profile?.tuitionCostFactors?.trim() ||
          (m.trainingTypes.length > 0
            ? `Phụ thuộc loại hình trường (công lập/tư thục/quốc tế) và hệ đào tạo hiện có: ${m.trainingTypes.join(", ")}.`
            : "Phụ thuộc loại hình trường (công lập, tư thục, quốc tế), chương trình chuẩn/chất lượng cao và chi phí học cụ/thực hành.");
        return {
          schoolId: m.major.id,
          displayValue: text,
          status: m.profile?.tuitionCostFactors ? (m.profile.verificationStatus ?? "verified") : "estimated",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt ?? m.updatedAt,
        };
      });
      break;
    }

    // --- 07. NHU CẦU NHÂN LỰC & TRIỂN VỌNG ---
    case "market_demand_trends": {
      cells = list.map((m) => {
        const text = m.profile?.marketDemandSummary?.trim();
        if (!text) {
          return missingMajorCell(
            m.major.id,
            "no_data",
            "Chưa có dữ liệu báo cáo nhu cầu nhân lực xác minh (không tự tạo tỷ lệ tăng trưởng)",
          );
        }
        return {
          schoolId: m.major.id,
          displayValue: text,
          status: m.profile?.verificationStatus ?? "verified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      break;
    }

    case "career_advancement_outlook": {
      cells = list.map((m) => {
        const text = m.profile?.careerTrendsSummary?.trim();
        if (!text) return missingMajorCell(m.major.id, "no_data", "Chưa có báo cáo xu hướng phát triển dài hạn");
        return {
          schoolId: m.major.id,
          displayValue: text,
          status: m.profile?.verificationStatus ?? "verified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      break;
    }

    // --- 08. THÔNG TIN XÉT TUYỂN ---
    case "admission_common_combos": {
      cells = list.map((m) => {
        if (m.combosFormatted.length === 0) {
          return missingMajorCell(m.major.id, "no_data", "Chưa có dữ liệu tổ hợp xét tuyển phổ biến");
        }
        return {
          schoolId: m.major.id,
          displayValue: `${m.combosFormatted.length} tổ hợp phổ biến`,
          listItems: m.combosFormatted,
          subText: "Lưu ý: Tổ hợp và điều kiện xét tuyển có thể thay đổi tuỳ trường và từng năm; không áp dụng một mức điểm chuẩn cố định cho toàn ngành.",
          status: "verified",
          evaluation: "neutral",
          updatedAt: m.updatedAt,
          sourceLabel: m.sourceLabel,
        };
      });
      break;
    }

    case "admission_special_requirements": {
      cells = list.map((m) => {
        const custom = m.profile?.specialAdmissionNotes?.trim();
        if (custom) {
          return {
            schoolId: m.major.id,
            displayValue: custom,
            status: m.profile?.verificationStatus ?? "verified",
            evaluation: "neutral",
            updatedAt: m.profile?.updatedAt,
            sourceLabel: m.profile?.sourceLabel,
          };
        }
        const notes: string[] = [];
        if (m.comboCodes.some((c) => /^V|^H|^N|^M|^T/.test(c))) {
          notes.push("Một số trường yêu cầu thi môn năng khiếu (VD: Vẽ mỹ thuật, Năng khiếu) theo tổ hợp riêng.");
        }
        if (m.major.groupId === "y-duoc" || m.major.groupId === "giao-duc") {
          notes.push("Thuộc nhóm ngành có ngưỡng đảm bảo chất lượng đầu vào theo quy định của Bộ GD&ĐT hằng năm.");
        }
        if (notes.length === 0) {
          return {
            schoolId: m.major.id,
            displayValue:
              "Điều kiện sơ tuyển, môn chính nhân hệ số hoặc yêu cầu ngoại ngữ phụ thuộc vào đề án tuyển sinh riêng của từng trường theo từng năm.",
            status: "unverified",
            evaluation: "neutral",
            sourceLabel: "Quy chế tuyển sinh hiện hành",
          };
        }
        return {
          schoolId: m.major.id,
          displayValue: notes.join(" "),
          status: "verified",
          evaluation: "neutral",
          sourceLabel: "Quy chế tuyển sinh Bộ GD&ĐT & đề án trường",
        };
      });
      break;
    }

    // --- 09. YÊU CẦU & KHÓ KHĂN KHI HỌC ---
    case "study_prerequisites_challenges": {
      cells = list.map((m) => {
        const parts = [
          m.profile?.studyPrerequisites ? `Kiến thức cần có: ${m.profile.studyPrerequisites}` : null,
          m.profile?.challengingSubjects ? `Môn dễ gây thử thách: ${m.profile.challengingSubjects}` : null,
        ].filter(Boolean);
        if (parts.length === 0) {
          return missingMajorCell(
            m.major.id,
            "no_data",
            "Chưa có dữ liệu tổng hợp môn học thử thách (độ khó phụ thuộc năng lực và sở thích từng người)",
          );
        }
        return {
          schoolId: m.major.id,
          displayValue: parts.join(" • "),
          subText: "Độ khó mang tính cá nhân — không chấm điểm hay khẳng định ngành nào khó nhất/dễ nhất.",
          status: m.profile?.verificationStatus ?? "verified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
        };
      });
      break;
    }

    case "study_self_learning_practice": {
      cells = list.map((m) => {
        const text = m.profile?.selfStudyPracticeDemand?.trim();
        if (!text) return missingMajorCell(m.major.id, "no_data", "Chưa có dữ liệu yêu cầu tự học & thực hành");
        return {
          schoolId: m.major.id,
          displayValue: text,
          status: m.profile?.verificationStatus ?? "verified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
        };
      });
      break;
    }

    // --- 10. ƯU ĐIỂM & HẠN CHẾ ---
    case "major_advantages": {
      cells = list.map((m) => {
        const pros = m.profile?.prosSummary ?? [];
        if (pros.length === 0) {
          return missingMajorCell(m.major.id, "no_data", "Chưa có tổng hợp ưu điểm xác minh");
        }
        return {
          schoolId: m.major.id,
          displayValue: `${pros.length} điểm nổi bật`,
          listItems: pros,
          status: m.profile?.verificationStatus ?? "verified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
        };
      });
      break;
    }

    case "major_limitations_considerations": {
      cells = list.map((m) => {
        const cons = m.profile?.consSummary ?? [];
        if (cons.length === 0) {
          return missingMajorCell(m.major.id, "no_data", "Chưa có tổng hợp hạn chế & lưu ý xác minh");
        }
        return {
          schoolId: m.major.id,
          displayValue: `${cons.length} điểm cần cân nhắc`,
          listItems: cons,
          status: m.profile?.verificationStatus ?? "verified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
        };
      });
      break;
    }

    // --- 11. CÁC TRƯỜNG ĐÀO TẠO ---
    case "training_schools_count_regions": {
      cells = list.map((m) => {
        if (m.trainingSchools.length === 0) {
          return missingMajorCell(m.major.id, "no_data", "Chưa ghi nhận trường đào tạo trên hệ thống");
        }
        const regionParts = (["bac", "trung", "nam"] as const)
          .filter((r) => m.regionCounts[r] > 0)
          .map((r) => `${REGION_LABELS[r]}: ${m.regionCounts[r]}`);
        return {
          schoolId: m.major.id,
          displayValue: `${m.trainingSchools.length} trường có đào tạo`,
          subText: `${regionParts.join(" · ")} (Chỉ giới thiệu danh sách trường, không xếp hạng trường).`,
          numericMin: m.trainingSchools.length,
          numericMax: m.trainingSchools.length,
          status: "verified",
          evaluation: "neutral",
          sourceLabel: "Danh mục trường trên Trovio",
        };
      });
      break;
    }

    default: {
      cells = list.map((m) => missingMajorCell(m.major.id, "no_data"));
    }
  }

  return {
    config,
    cells,
    hasDifference: detectMajorRowDifference(cells),
    comparable,
    incompatibilityReason,
  };
}

export function buildMajorComparisonReport(params: {
  requestedIds: string[];
  missingIds: string[];
  inputs: MajorComparisonRawInput[];
}): MajorComparisonReport {
  const normalizedList = params.inputs.map(normalizeMajorInput);
  const rows = MAJOR_CRITERIA_REGISTRY.map((cfg) => buildMajorCriterionRow(cfg, normalizedList));
  const totalRows = rows.length;

  const majors: MajorComparisonColumn[] = normalizedList.map((m, idx) => {
    const present = rows.filter((r) => r.cells[idx]?.evaluation !== "missing").length;
    return {
      id: m.major.id,
      slug: m.major.slug,
      code: m.major.code,
      name: m.major.name,
      englishName: m.englishName,
      groupId: m.group.id,
      groupName: m.group.name,
      groupIcon: m.group.icon,
      groupTone: m.group.tone,
      riasec: m.major.riasec,
      trainingSchools: m.trainingSchools,
      trainingSchoolCount: m.trainingSchools.length,
      dataCompletenessPercent: totalRows > 0 ? Math.round((present / totalRows) * 100) : 0,
      updatedAt: m.updatedAt,
      sourceLabel: m.sourceLabel,
      sourceUrl: m.sourceUrl,
    };
  });

  // Biểu đồ định lượng có căn cứ (KHÔNG biểu đồ radar giả định hay điểm số chủ quan!)
  const tuitionRanges: MajorTuitionChartItem[] = normalizedList
    .map((m) => {
      if (m.tuitionMinVnd == null || m.tuitionMaxVnd == null) return null;
      return {
        majorId: m.major.id,
        name: m.major.name,
        minVnd: m.tuitionMinVnd,
        maxVnd: m.tuitionMaxVnd,
        programCount: m.tuitionProgramCount,
        status: m.tuitionStatus,
      };
    })
    .filter((x): x is MajorTuitionChartItem => x !== null);

  const durations: MajorDurationChartItem[] = normalizedList
    .map((m) => {
      if (m.durationMinYears == null || m.durationMaxYears == null) return null;
      return {
        majorId: m.major.id,
        name: m.major.name,
        minYears: m.durationMinYears,
        maxYears: m.durationMaxYears,
      };
    })
    .filter((x): x is MajorDurationChartItem => x !== null);

  const entryRow = rows.find((r) => r.config.code === "salary_entry_level");
  const expRow = rows.find((r) => r.config.code === "salary_experienced");
  const salaries: MajorSalaryChartItem[] = normalizedList
    .map((m) => {
      const hasEntry = m.profile?.entrySalaryMinVnd != null && m.profile?.entrySalaryMaxVnd != null;
      const hasExp = m.profile?.expSalaryMinVnd != null && m.profile?.expSalaryMaxVnd != null;
      if (!hasEntry && !hasExp) return null;
      return {
        majorId: m.major.id,
        name: m.major.name,
        entryMinVnd: m.profile?.entrySalaryMinVnd ?? null,
        entryMaxVnd: m.profile?.entrySalaryMaxVnd ?? null,
        expMinVnd: m.profile?.expSalaryMinVnd ?? null,
        expMaxVnd: m.profile?.expSalaryMaxVnd ?? null,
        surveyYear: m.profile?.salarySurveyYear ?? null,
        surveyRegion: m.profile?.salarySurveyRegion ?? null,
      };
    })
    .filter((x): x is MajorSalaryChartItem => x !== null);

  const salaryComparable =
    salaries.length >= 2 && Boolean(entryRow?.comparable ?? true) && Boolean(expRow?.comparable ?? true);
  const salaryNote =
    salaries.length < 2
      ? "Chưa đủ từ 2 ngành có dữ liệu khảo sát lương xác minh cùng phạm vi để vẽ biểu đồ đối chiếu (hệ thống không tự tạo mức lương ước đoán)."
      : salaryComparable
        ? "Biểu đồ thể hiện khoảng thu nhập tham khảo (VNĐ/tháng) theo khảo sát cùng năm và khu vực — không cam kết thu nhập sau tốt nghiệp."
        : "Khảo sát thu nhập giữa các ngành khác năm hoặc khu vực — Không thể so sánh trực tiếp.";

  // Điểm tóm tắt trung lập (KHÔNG khẳng định ngành nào tốt hơn / dễ hơn)
  const highlights: MajorComparisonHighlight[] = [];
  if (majors.length >= 2) {
    const distinctGroups = [...new Set(majors.map((m) => m.groupName))];
    highlights.push({
      key: "domain_scope",
      title: "Phạm vi nhóm ngành",
      headline:
        distinctGroups.length === 1
          ? `Cùng thuộc ${distinctGroups[0]}`
          : `${distinctGroups.length} nhóm lĩnh vực khác nhau`,
      detail:
        distinctGroups.length === 1
          ? "Các ngành cùng lĩnh vực nên dễ bị nhầm tên — hãy tập trung đối chiếu Nội dung học tập và Cơ hội việc làm."
          : `Đang so sánh liên lĩnh vực giữa ${distinctGroups.join(", ")} — sự khác biệt thể hiện rõ ở tổ hợp xét tuyển và tố chất phù hợp.`,
      tone: "sky",
      status: "verified",
    });

    if (durations.length >= 2) {
      const minD = Math.min(...durations.map((d) => d.minYears));
      const maxD = Math.max(...durations.map((d) => d.maxYears));
      highlights.push({
        key: "duration_span",
        title: "Thời gian đào tạo phổ biến",
        headline: minD === maxD ? `Cùng ${minD} năm` : `Từ ${minD} đến ${maxD} năm`,
        detail:
          minD === maxD
            ? "Các ngành đang chọn có cùng khung thời gian đào tạo chuẩn bậc đại học."
            : "Thời gian đào tạo khác nhau do đặc thù chương trình chuyên môn; thời gian ngắn hơn không đồng nghĩa ngành tốt hơn.",
        tone: "emerald",
        status: "verified",
      });
    }

    const diffCount = rows.filter((r) => r.hasDifference).length;
    const missingAny = rows.filter((r) => r.cells.some((c) => c.evaluation === "missing")).length;
    highlights.push({
      key: "data_transparency",
      title: "Mức độ khác biệt & Minh bạch",
      headline: `${diffCount}/${rows.length} tiêu chí có điểm khác biệt`,
      detail:
        missingAny > 0
          ? `${missingAny} tiêu chí còn ngành chưa có dữ liệu khảo sát xác minh — hệ thống hiển thị rõ trạng thái và không bịa số liệu.`
          : "Toàn bộ tiêu chí đã có dữ liệu đầy đủ để đối chiếu.",
      tone: missingAny > 0 ? "amber" : "emerald",
      status: "verified",
    });
  }

  const missingDataSummary = majors.map((m, idx) => ({
    majorId: m.id,
    majorName: m.name,
    missingLabels: rows.filter((r) => r.cells[idx]?.evaluation === "missing").map((r) => r.config.label),
  }));

  return {
    engineVersion: MAJOR_COMPARISON_ENGINE_VERSION,
    generatedAt: new Date().toISOString(),
    requestedIds: params.requestedIds,
    missingIds: params.missingIds,
    majors,
    groups: MAJOR_COMPARISON_GROUPS,
    rows,
    highlights,
    charts: {
      tuitionRanges,
      tuitionNote:
        "Khoảng học phí tổng hợp từ các chương trình đào tạo thực tế trên Trovio (VNĐ/năm) — thay đổi theo từng trường công lập/tư thục/quốc tế và không phải mức chung cố định của toàn ngành.",
      durations,
      salaries,
      salaryComparable,
      salaryNote,
    },
    missingDataSummary,
  };
}
