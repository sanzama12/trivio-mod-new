/**
 * SERVICE LAYER — Independent Deterministic Major Comparison Engine
 *
 * Bộ máy so sánh cấp ngành học độc lập tại backend trên 4 nhóm trọng tâm:
 * - Học phí trung bình/năm (tính theo công thức thuật toán chuẩn từ chương trình thực tế) & Thời gian đào tạo.
 * - Tổ hợp xét tuyển phổ biến & lưu ý xét tuyển đặc thù.
 * - Ưu điểm & hạn chế của ngành.
 * - Danh sách trường đào tạo sắp xếp trung lập theo tên (không xếp hạng trường).
 */

import type { Combo, Major, MajorCareerInfo, MajorGroup, Program, Region, School, Subject } from "@/domain/types";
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
  type MajorTrainingSchoolRef,
  type MajorTuitionChartItem,
} from "@/domain/major-comparison";
import { REGION_LABELS } from "./program.filters";
import { isPrimaryDocumentUrl } from "./chatbot-evidence";
import { formatVnd, millionToVnd } from "./school-comparison.engine";
import { computeAverageTuition, hasTuitionData } from "@/lib/format";
import { resolveMajorEnglishName } from "@/lib/major-compare-utils";
import { normalizeVi } from "@/lib/text";

export const MAJOR_COMPARISON_ENGINE_VERSION = "2.0.0";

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
  tuitionAvgVnd: number | null;
  tuitionProgramCount: number;
  tuitionStatus: DataVerificationStatus;
  durationMinYears: number | null;
  durationMaxYears: number | null;
  durationAvgYears: number | null;
  combosFormatted: string[];
  comboCodes: string[];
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

  // 1. Học phí trung bình tham khảo từ các chương trình đào tạo thực tế (VNĐ/năm)
  const validTuitions = visiblePrograms.filter((p) => hasTuitionData(p.tuitionAvg));
  const tuitionAvgMillion = computeAverageTuition(visiblePrograms);
  const tuitionAvgVnd = tuitionAvgMillion !== null ? millionToVnd(tuitionAvgMillion) : null;
  const verifiedTuitionCount = validTuitions.filter(
    (p) => Boolean(p.verifiedFields?.tuition || p.schoolVerifiedAt || (isPrimaryDocumentUrl(p.sourceUrl) && p.sourceCheckedAt)),
  ).length;
  const tuitionStatus: DataVerificationStatus =
    tuitionAvgVnd == null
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
  const durationAvgYears = durations.length
    ? Math.round((durations.reduce((s, d) => s + d, 0) / durations.length) * 100) / 100
    : null;

  // 3. Tổ hợp xét tuyển phổ biến (sắp theo mức phổ biến)
  const comboCounts = new Map<string, number>();
  for (const p of visiblePrograms) {
    for (const c of p.combos ?? []) {
      comboCounts.set(c, (comboCounts.get(c) ?? 0) + 1);
    }
  }
  const comboCodes = [...comboCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([code]) => code);

  const combosFormatted = comboCodes.map((code) => {
    const combo = combosMap.get(code);
    if (!combo) return code;
    const names = combo.subjects.map((id) => subjectsMap.get(id)?.name ?? id).join(" – ");
    return `${code} (${names})`;
  });

  // 4. Danh sách trường đào tạo ngành này — sắp xếp trung lập theo tên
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
    tuitionAvgVnd,
    tuitionProgramCount: validTuitions.length,
    tuitionStatus,
    durationMinYears,
    durationMaxYears,
    durationAvgYears,
    combosFormatted,
    comboCodes,
    trainingSchools,
    regionCounts,
    updatedAt: latestUpdatedAt,
    sourceLabel:
      profile?.sourceLabel ??
      (bestSourceProgram?.source ? `Từ ${validTuitions.length} CTĐT trên Trovio` : "Danh mục Bộ GD&ĐT & Trovio"),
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
  let cells: ComparisonCell[] = [];

  switch (config.code) {
    case "tuition_annual_reference": {
      cells = list.map((m) => {
        if (m.tuitionAvgVnd == null) {
          return missingMajorCell(m.major.id, "no_data", "Chưa có dữ liệu học phí thực tế");
        }
        return {
          schoolId: m.major.id,
          displayValue: `${formatVnd(m.tuitionAvgVnd)} / năm`,
          subText: `Trung bình từ ${m.tuitionProgramCount} chương trình đào tạo`,
          numericMin: m.tuitionAvgVnd,
          numericMax: m.tuitionAvgVnd,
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
          numericMin: m.durationMinYears,
          numericMax: m.durationMaxYears,
          status: "verified",
          evaluation: "neutral",
          updatedAt: m.updatedAt,
        };
      });
      break;
    }

    case "tuition_total_course_estimate": {
      cells = list.map((m) => {
        if (m.tuitionAvgVnd == null || m.durationAvgYears == null || m.durationMinYears == null || m.durationMaxYears == null) {
          return missingMajorCell(
            m.major.id,
            "no_data",
            "Không tính khi thiếu học phí hoặc thời gian học",
          );
        }
        const totalAvg = Math.round(m.tuitionAvgVnd * m.durationAvgYears);
        return {
          schoolId: m.major.id,
          displayValue: `${formatVnd(totalAvg)} / khoá`,
          subText: `Ước tính trên ${formatDurationYears(m.durationMinYears, m.durationMaxYears)}`,
          numericMin: totalAvg,
          numericMax: totalAvg,
          status: "estimated",
          evaluation: "neutral",
          assumption: "Học phí trung bình/năm × Thời gian đào tạo trung bình (chưa gồm sinh hoạt phí).",
        };
      });
      break;
    }

    case "admission_common_combos": {
      cells = list.map((m) => {
        if (m.combosFormatted.length === 0) {
          return missingMajorCell(m.major.id, "no_data", "Chưa có tổ hợp xét tuyển phổ biến");
        }
        return {
          schoolId: m.major.id,
          displayValue: `${m.combosFormatted.length} tổ hợp phổ biến`,
          listItems: m.combosFormatted,
          status: "verified",
          evaluation: "neutral",
          updatedAt: m.updatedAt,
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
          notes.push("Một số trường yêu cầu thi môn năng khiếu theo tổ hợp riêng.");
        }
        if (m.major.groupId === "y-duoc" || m.major.groupId === "giao-duc") {
          notes.push("Áp dụng ngưỡng đảm bảo chất lượng đầu vào theo quy định của Bộ GD&ĐT.");
        }
        if (notes.length === 0) {
          return {
            schoolId: m.major.id,
            displayValue: "Phụ thuộc đề án tuyển sinh riêng của từng trường theo từng năm.",
            status: "unverified",
            evaluation: "neutral",
          };
        }
        return {
          schoolId: m.major.id,
          displayValue: notes.join(" "),
          status: "verified",
          evaluation: "neutral",
        };
      });
      break;
    }

    case "major_advantages": {
      cells = list.map((m) => {
        const pros = (m.profile?.prosSummary ?? []).slice(0, 5);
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
        const cons = (m.profile?.consSummary ?? []).slice(0, 5);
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

    case "training_schools_count_regions": {
      cells = list.map((m) => {
        if (m.trainingSchools.length === 0) {
          return missingMajorCell(m.major.id, "no_data", "Chưa ghi nhận trường đào tạo");
        }
        const regionParts = (["bac", "trung", "nam"] as const)
          .filter((r) => m.regionCounts[r] > 0)
          .map((r) => `${REGION_LABELS[r]}: ${m.regionCounts[r]}`);
        return {
          schoolId: m.major.id,
          displayValue: `${m.trainingSchools.length} trường có đào tạo`,
          subText: regionParts.join(" · ") || undefined,
          numericMin: m.trainingSchools.length,
          numericMax: m.trainingSchools.length,
          status: "verified",
          evaluation: "neutral",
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
    comparable: true,
    incompatibilityReason: null,
  };
}

export function buildMajorComparisonReport(params: {
  requestedIds: string[];
  missingIds: string[];
  inputs: MajorComparisonRawInput[];
  quizHighlight?: MajorComparisonHighlight | null;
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

  const tuitionAverages: MajorTuitionChartItem[] = normalizedList
    .map((m) => {
      if (m.tuitionAvgVnd == null) return null;
      return {
        majorId: m.major.id,
        name: m.major.name,
        avgVnd: m.tuitionAvgVnd,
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

  const highlights: MajorComparisonHighlight[] = [];
  if (majors.length >= 2) {
    if (params.quizHighlight) {
      highlights.push(params.quizHighlight);
    }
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
          ? "Các ngành cùng lĩnh vực — hãy tập trung đối chiếu Học phí, Tổ hợp xét tuyển và các trường đào tạo."
          : `Đang so sánh liên lĩnh vực giữa ${distinctGroups.join(", ")} — sự khác biệt thể hiện rõ ở tổ hợp xét tuyển và học phí.`,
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
          ? `${missingAny} tiêu chí còn ngành chưa có dữ liệu xác minh — hệ thống hiển thị rõ trạng thái và không bịa số liệu.`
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
      tuitionAverages,
      tuitionNote:
        "Học phí trung bình tính từ các chương trình đào tạo thực tế trên Trovio (VNĐ/năm) — thay đổi theo từng trường công lập/tư thục/quốc tế và không phải mức chung cố định của toàn ngành.",
      durations,
    },
    missingDataSummary,
  };
}
