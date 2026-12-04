import "server-only";
import type {
  MajorComparisonAiInsight,
  MajorComparisonReport,
} from "@/domain/major-comparison";
import { RIASEC_INFO } from "@/domain/riasec";
import { isWusRouterConfigured, sendWusRouterChat, withAiBudget } from "./wusrouter-llm";

const AI_CACHE_TTL_MS = 10 * 60_000;
const insightCache = new Map<string, { insight: MajorComparisonAiInsight; expiresAt: number }>();

const DISCLAIMER =
  "Phân tích AI chỉ diễn giải dữ liệu ngành học đã được Comparison Engine xác thực — không thiên vị ngành nào, không cam kết mức lương hay dự báo chắc chắn tương lai nghề nghiệp và không so sánh chất lượng giữa các trường.";

export function buildDeterministicMajorFallbackInsight(
  report: MajorComparisonReport,
): MajorComparisonAiInsight {
  const names = report.majors.map((m) => m.name);
  const diffRows = report.rows.filter((r) => r.hasDifference);

  const tuitionRow = report.rows.find((r) => r.config.code === "tuition_annual_reference");
  const durationRow = report.rows.find((r) => r.config.code === "training_duration_years");
  const careerRow = report.rows.find((r) => r.config.code === "career_positions");
  const comboRow = report.rows.find((r) => r.config.code === "admission_common_combos");
  const salaryRow = report.rows.find((r) => r.config.code === "salary_entry_level");

  const keyDifferences = diffRows.slice(0, 5).map((row) => {
    const parts = report.majors.map(
      (m, idx) => `${m.name}: ${row.cells[idx]?.displayValue ?? "Chưa có dữ liệu"}`,
    );
    return `${row.config.label} — ${parts.join(" | ")}.`;
  });

  const majorBreakdowns = report.majors.map((m, idx) => {
    const strengths: string[] = [];
    const limitations: string[] = [];

    const careers = careerRow?.cells[idx]?.listItems ?? [];
    if (careers.length > 0) {
      strengths.push(`Mở rộng sang nhiều vị trí việc làm phổ biến như ${careers.slice(0, 3).join(", ")}.`);
    }
    if (m.trainingSchoolCount > 0) {
      strengths.push(`Hiện có ${m.trainingSchoolCount} trường đại học trên hệ thống đào tạo ngành này.`);
    }
    const combos = comboRow?.cells[idx]?.listItems ?? [];
    if (combos.length > 0) {
      strengths.push(`Xét tuyển linh hoạt qua nhiều tổ hợp phổ biến (${combos.slice(0, 3).join(", ")}).`);
    }
    if (strengths.length === 0) {
      strengths.push(`Thuộc nhóm ${m.groupName} với mã ngành chuẩn ${m.code}.`);
    }

    const missingCount =
      report.missingDataSummary.find((x) => x.majorId === m.id)?.missingLabels.length ?? 0;
    if (missingCount > 0) {
      limitations.push(
        `Một số tiêu chí khảo sát thị trường còn thiếu trong hệ thống (${missingCount} mục) — cần tham khảo thêm nguồn chính thức và trải nghiệm thực tế.`,
      );
    }
    limitations.push("Chương trình đào tạo chi tiết, học phí và điều kiện xét tuyển thay đổi theo từng trường và từng năm.");

    const riasecLabels = m.riasec.map((code) => `${RIASEC_INFO[code].label} (${code})`);
    const bestFitProfile =
      riasecLabels.length > 0
        ? `Phù hợp với học sinh có xu hướng ${riasecLabels.join(", ")} và yêu thích lĩnh vực ${m.groupName}.`
        : `Phù hợp với học sinh yêu thích nhóm kiến thức ${m.groupName} và sẵn sàng rèn luyện kỹ năng chuyên môn thực tế.`;

    return {
      majorId: m.id,
      majorName: m.name,
      strengths,
      limitations,
      bestFitProfile,
    };
  });

  const distinctGroups = [...new Set(report.majors.map((m) => m.groupName))];
  const learningAndAptitudeDiff =
    distinctGroups.length === 1
      ? `Các ngành cùng thuộc nhóm ${distinctGroups[0]}, có thể chia sẻ một phần kiến thức nền tảng nhưng khác trọng tâm chuyên môn, môn học cốt lõi và định hướng nghề nghiệp sau tốt nghiệp.`
      : `Các ngành thuộc ${distinctGroups.length} nhóm lĩnh vực khác nhau (${distinctGroups.join(", ")}), nên khung kiến thức nền tảng, tổ hợp môn học thế mạnh và nhóm tố chất phù hợp sẽ có sự phân hoá rõ nét.`;

  const tuitionParts = report.majors.map((m, idx) => {
    const tVal = tuitionRow?.cells[idx]?.displayValue ?? "Chưa có dữ liệu";
    const dVal = durationRow?.cells[idx]?.displayValue ?? "Chưa rõ thời gian";
    return `${m.name}: ${tVal} (${dVal})`;
  });
  const hasSalary = salaryRow?.cells.some((c) => c.evaluation !== "missing") ?? false;
  const careerAndFinanceDiff = `Về chi phí & thời gian đào tạo tham khảo: ${tuitionParts.join("; ")}. ${
    hasSalary
      ? "Mức thu nhập tham khảo phụ thuộc lớn vào năng lực thực tế, ngoại ngữ và khu vực làm việc."
      : "Hệ thống chưa đủ khảo sát lương xác minh đồng nhất cho tất cả các ngành đang chọn nên không tự so sánh thu nhập."
  }`;

  const missingLabels = [...new Set(report.missingDataSummary.flatMap((x) => x.missingLabels))].slice(0, 6);

  return {
    overview: `So sánh khách quan ${names.length} ngành học (${names.join(", ")}) trên ${report.groups.length} nhóm tiêu chí trọng tâm. Hệ thống ghi nhận ${diffRows.length}/${report.rows.length} tiêu chí có điểm khác biệt đáng chú ý.`,
    keyDifferences:
      keyDifferences.length > 0
        ? keyDifferences
        : ["Các tiêu chí hiện có dữ liệu giữa các ngành đang có nhiều điểm tương đồng."],
    majorBreakdowns,
    learningAndAptitudeDiff,
    careerAndFinanceDiff,
    missingDataToVerify:
      missingLabels.length > 0
        ? missingLabels.map((lbl) => `Cần tìm hiểu thêm mục "${lbl}" từ chương trình khung của các trường hoặc báo cáo nghề nghiệp uy tín.`)
        : ["Nên đối chiếu thêm đề án tuyển sinh mới nhất của các trường có đào tạo ngành bạn quan tâm."],
    factorsToConsider: [
      "Mức độ hứng thú thực sự với kiến thức cốt lõi và công việc hằng ngày của ngành trong dài hạn.",
      "Sự phù hợp giữa thế mạnh học tập hiện tại (Toán, Ngoại ngữ, phân tích, sáng tạo, giao tiếp...) với yêu cầu đặc trưng của ngành.",
      "Khung thời gian đào tạo và khoảng học phí tham khảo tại các nhóm trường phù hợp ngân sách gia đình.",
      "Tính linh hoạt của lộ trình nghề nghiệp — một ngành có thể dẫn tới nhiều vị trí công việc khác nhau tuỳ kỹ năng bạn tích luỹ.",
    ],
    conclusion:
      "Không có ngành học nào là tốt nhất cho tất cả mọi người. Lựa chọn phù hợp nhất là ngành cân bằng được giữa sở thích bền vững, năng lực học tập cá nhân và điều kiện thực tế của gia đình.",
    generatedBy: "deterministic-fallback",
    disclaimer: DISCLAIMER,
  };
}

function buildCompactMajorFactsForAi(report: MajorComparisonReport): string {
  const headers = report.majors.map(
    (m) =>
      `- ${m.id} | ${m.name}${m.englishName ? ` (${m.englishName})` : ""} | Mã ngành: ${m.code} | Nhóm: ${m.groupName} | RIASEC: ${m.riasec.join(",") || "—"} | Số trường đào tạo trên hệ thống: ${m.trainingSchoolCount}`,
  );

  const missingLabels: string[] = [];
  const rows: string[] = [];
  for (const r of report.rows) {
    if (r.cells.every((c) => c.evaluation === "missing")) {
      missingLabels.push(r.config.label);
      continue;
    }
    const vals = report.majors
      .map((m, idx) => {
        const c = r.cells[idx];
        const tag = c.evaluation === "missing" ? "[THIẾU DỮ LIỆU]" : "";
        const itemsPreview = c.listItems?.length ? ` (${c.listItems.slice(0, 4).join("; ")})` : "";
        const safeVal = String(c.displayValue ?? "").replace(/https?:\/\/(www\.)?/gi, "").trim();
        return `${m.name}: ${safeVal}${itemsPreview} [${c.status}] ${tag}`.trim();
      })
      .join(" || ");
    const compat = r.comparable ? "" : ` [KHÔNG SO SÁNH TRỰC TIẾP: ${r.incompatibilityReason}]`;
    rows.push(`• [${r.config.code}] ${r.config.label}${compat}: ${vals}`);
  }
  if (missingLabels.length > 0) {
    rows.push(`• [THIẾU DỮ LIỆU CHUNG]: ${missingLabels.join(", ")}`);
  }

  return [
    "=== DANH SÁCH NGÀNH HỌC ĐANG SO SÁNH (CHỈ CẤP NGÀNH) ===",
    ...headers,
    "",
    "=== DỮ LIỆU ĐÃ CHUẨN HÓA TỪ MAJOR COMPARISON ENGINE (CHỈ DÙNG DỮ LIỆU NÀY) ===",
    ...rows,
  ].join("\n");
}

function parseAiMajorJson(
  raw: string,
  report: MajorComparisonReport,
): MajorComparisonAiInsight | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace < 0 || lastBrace <= firstBrace) return null;
    try {
      parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  const str = (v: unknown) => (typeof v === "string" && v.trim().length >= 10 ? v.trim() : null);
  const strArr = (v: unknown) =>
    Array.isArray(v)
      ? v.filter((x): x is string => typeof x === "string" && x.trim().length >= 5).map((x) => x.trim()).slice(0, 6)
      : [];

  const overview = str(parsed.overview);
  const learningAndAptitudeDiff = str(parsed.learningAndAptitudeDiff);
  const careerAndFinanceDiff = str(parsed.careerAndFinanceDiff);
  const conclusion = str(parsed.conclusion);
  const keyDifferences = strArr(parsed.keyDifferences);
  const missingDataToVerify = strArr(parsed.missingDataToVerify);
  const factorsToConsider = strArr(parsed.factorsToConsider);

  if (!overview || !learningAndAptitudeDiff || !careerAndFinanceDiff || !conclusion || keyDifferences.length === 0) {
    return null;
  }

  const rawBreakdowns = Array.isArray(parsed.majorBreakdowns) ? parsed.majorBreakdowns : [];
  const majorBreakdowns = report.majors.map((m) => {
    const matched = rawBreakdowns.find(
      (b) => b && typeof b === "object" && (b as { majorId?: unknown }).majorId === m.id,
    ) as { strengths?: unknown; limitations?: unknown; bestFitProfile?: unknown } | undefined;
    const strengths = strArr(matched?.strengths);
    const limitations = strArr(matched?.limitations);
    const bestFitProfile =
      str(matched?.bestFitProfile) ?? `Phù hợp với học sinh quan tâm đến nhóm kiến thức ${m.groupName}.`;

    return {
      majorId: m.id,
      majorName: m.name,
      strengths: strengths.length > 0 ? strengths : [`Thuộc nhóm ngành ${m.groupName}, mã ngành chuẩn ${m.code}.`],
      limitations: limitations.length > 0 ? limitations : ["Cần tìm hiểu thêm chương trình đào tạo chi tiết tại từng trường."],
      bestFitProfile,
    };
  });

  const joined = [
    overview,
    learningAndAptitudeDiff,
    careerAndFinanceDiff,
    conclusion,
    ...keyDifferences,
    ...missingDataToVerify,
    ...factorsToConsider,
  ].join(" ");
  if (/https?:\/\/|www\./i.test(joined)) return null;

  return {
    overview,
    keyDifferences,
    majorBreakdowns,
    learningAndAptitudeDiff,
    careerAndFinanceDiff,
    missingDataToVerify:
      missingDataToVerify.length > 0
        ? missingDataToVerify
        : ["Tham khảo thêm các mục đang gắn nhãn 'Chưa có dữ liệu' từ tài liệu hướng nghiệp chính thống."],
    factorsToConsider:
      factorsToConsider.length > 0
        ? factorsToConsider
        : ["Sở thích học tập lâu dài và thế mạnh môn học của bản thân.", "Khoảng học phí và thời gian đào tạo phù hợp điều kiện gia đình."],
    conclusion,
    generatedBy: "ai",
    disclaimer: DISCLAIMER,
  };
}

export const majorComparisonAiService = {
  async analyze(report: MajorComparisonReport): Promise<MajorComparisonAiInsight> {
    if (report.majors.length < 2) {
      return buildDeterministicMajorFallbackInsight(report);
    }

    const cacheKey = `${report.engineVersion}:${report.majors.map((m) => m.id).join(",")}`;
    const cached = insightCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.insight;
    }

    const fallback = buildDeterministicMajorFallbackInsight(report);
    if (!isWusRouterConfigured()) {
      return fallback;
    }

    const factsText = buildCompactMajorFactsForAi(report);
    const systemPrompt = `Cố vấn Hướng nghiệp Đại học Trovio. Diễn giải SÚC TÍCH, KHÁCH QUAN dữ liệu so sánh CẤP NGÀNH từ backend (mỗi mục 1–2 câu/ý ngắn, không URL, không bịa lương/%/điểm/thứ hạng/giới tính, không đánh giá tiêu cực [THIẾU DỮ LIỆU]).
Chỉ trả DUY NHẤT JSON hợp lệ theo lược đồ:
{
  "overview": "2 câu tóm tắt bức tranh so sánh",
  "keyDifferences": ["Khác biệt 1", "Khác biệt 2", "Khác biệt 3"],
  "majorBreakdowns": [{ "majorId": "id ngành chính xác", "strengths": ["Điểm mạnh 1", "Điểm mạnh 2"], "limitations": ["Lưu ý 1"], "bestFitProfile": "1 câu nhóm học sinh phù hợp" }],
  "learningAndAptitudeDiff": "1-2 câu khác biệt nội dung học & năng lực",
  "careerAndFinanceDiff": "1-2 câu cơ hội nghề nghiệp, học phí & thời gian đào tạo",
  "missingDataToVerify": ["Mục thiếu cần xác minh 1", "Mục 2"],
  "factorsToConsider": ["Yếu tố cân nhắc 1", "Yếu tố 2", "Yếu tố 3"],
  "conclusion": "1-2 câu kết luận khách quan"
}`;

    try {
      const raw = await withAiBudget(
        () =>
          sendWusRouterChat(
            [
              { role: "system", content: systemPrompt },
              { role: "user", content: factsText },
            ],
            { temperature: 0.2, maxTokens: 3200, timeoutMs: 22_000 },
          ),
        48_000,
      );

      if (raw) {
        const parsed = parseAiMajorJson(raw, report);
        if (parsed) {
          if (insightCache.size > 100) insightCache.clear();
          insightCache.set(cacheKey, { insight: parsed, expiresAt: Date.now() + AI_CACHE_TTL_MS });
          return parsed;
        }
      }
    } catch (err) {
      console.warn("[major-comparison-ai] AI Insight fallback activated:", err);
    }

    return fallback;
  },
};
