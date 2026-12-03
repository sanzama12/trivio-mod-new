import "server-only";
import type {
  SchoolComparisonAiInsight,
  UniversityComparisonReport,
} from "@/domain/school-comparison";
import { isWusRouterConfigured, sendWusRouterChat, withAiBudget } from "./wusrouter-llm";
import { SCHOOL_TYPE_LABELS, REGION_LABELS } from "./program.filters";

const AI_INSIGHT_CACHE_TTL_MS = 10 * 60_000;
const insightCache = new Map<string, { insight: SchoolComparisonAiInsight; expiresAt: number }>();

const DISCLAIMER =
  "Nhận định được tổng hợp khách quan từ dữ liệu đã chuẩn hóa của Comparison Engine — không khẳng định trường tốt nhất tuyệt đối, không so sánh từng ngành và không dự đoán khả năng trúng tuyển cá nhân.";

/**
 * Tạo phân tích xác định (Deterministic Fallback) thuần từ báo cáo của Comparison Engine
 * khi AI không khả dụng, quá hạn mức hoặc gặp lỗi mạng (Mục 11 & 16 — Graceful Degradation).
 */
export function buildDeterministicFallbackInsight(
  report: UniversityComparisonReport,
): SchoolComparisonAiInsight {
  const names = report.schools.map((s) => s.shortName);
  const diffRows = report.rows.filter((r) => r.hasDifference);

  const tuitionRow = report.rows.find((r) => r.config.code === "tuition_annual_range");
  const totalCostRow = report.rows.find((r) => r.config.code === "total_estimated_annual_cost");
  const scholarshipRow = report.rows.find((r) => r.config.code === "scholarships_overview");
  const employmentRow = report.rows.find((r) => r.config.code === "employment_rate");

  const strictTuitionWinner = report.charts.tuitionRanges.find((t) => t.hasStrictAdvantage);
  const financialAdvantage = strictTuitionWinner
    ? `${strictTuitionWinner.shortName} có lợi thế tài chính rõ rệt về học phí chính thức (khoảng học phí thấp hơn hoàn toàn, không chồng lấn với các trường còn lại).`
    : report.charts.tuitionRanges.length >= 2
      ? "Khoảng học phí chính thức giữa các trường đang chồng lấn nhau; chưa có cơ sở khẳng định một trường luôn rẻ hơn tuyệt đối. Nên xem thêm tổng chi phí dự kiến/năm gồm sinh hoạt tại địa bàn từng trường."
      : "Chưa đủ dữ liệu học phí chính thức ở tất cả các trường để xác định lợi thế tài chính tuyệt đối.";

  const notableDifferences: string[] = [];
  for (const row of diffRows.slice(0, 5)) {
    const summaryParts = report.schools.map((s, idx) => `${s.shortName}: ${row.cells[idx]?.displayValue ?? "Chưa có dữ liệu"}`);
    notableDifferences.push(`${row.config.label} — ${summaryParts.join(" | ")}.`);
  }

  const schoolBreakdowns = report.schools.map((s, idx) => {
    const strengths: string[] = [];
    const limitations: string[] = [];

    const tCell = tuitionRow?.cells[idx];
    if (tCell?.evaluation === "advantage") {
      strengths.push(`Mức học phí chính thức thấp hơn hẳn nhóm so sánh (${tCell.displayValue}).`);
    } else if (tCell?.evaluation === "disadvantage") {
      limitations.push(`Mức học phí công bố cao hơn mặt bằng nhóm đang đối chiếu (${tCell.displayValue}).`);
    }

    const totalCell = totalCostRow?.cells[idx];
    if (totalCell?.evaluation === "advantage") {
      strengths.push(`Tổng chi phí học tập & sinh hoạt ước tính/năm thấp hơn (${totalCell.displayValue}).`);
    }

    const schCell = scholarshipRow?.cells[idx];
    if (schCell && schCell.evaluation !== "missing") {
      strengths.push("Đã công bố thông tin học bổng và hỗ trợ tài chính trong hồ sơ trường.");
    } else {
      limitations.push("Chưa có chi tiết học bổng xác minh trong hệ thống — cần đối chiếu trực tiếp đề án trường.");
    }

    const empCell = employmentRow?.cells[idx];
    if (empCell?.evaluation === "advantage" && employmentRow?.comparable) {
      strengths.push(`Tỷ lệ có việc làm sau tốt nghiệp cao hơn trong cùng phạm vi khảo sát (${empCell.displayValue}).`);
    }

    if (s.admissionPortalUrl) {
      strengths.push(`Có cổng thông tin chính thức rõ ràng (${SCHOOL_TYPE_LABELS[s.type]} tại ${s.city || REGION_LABELS[s.region]}).`);
    }

    const missingForSchool = report.missingDataSummary.find((m) => m.schoolId === s.id)?.missingLabels ?? [];
    if (missingForSchool.length > 0) {
      limitations.push(`Còn ${missingForSchool.length} tiêu chí chưa có dữ liệu chính thức trong hệ thống (VD: ${missingForSchool.slice(0, 3).join(", ")}).`);
    }

    if (strengths.length === 0) {
      strengths.push(`Định danh rõ ràng (${s.institutionKindLabel}, ${SCHOOL_TYPE_LABELS[s.type]} tại ${s.city || REGION_LABELS[s.region]}).`);
    }

    return {
      schoolId: s.id,
      schoolName: s.shortName,
      strengths,
      limitations,
    };
  });

  const allMissingLabels = [
    ...new Set(report.missingDataSummary.flatMap((m) => m.missingLabels)),
  ].slice(0, 8);

  const distinctCities = [...new Set(report.schools.map((s) => s.city).filter(Boolean))];
  const environmentAndSupport =
    distinctCities.length > 1
      ? `Các trường nằm ở ${distinctCities.length} địa bàn khác nhau (${distinctCities.join(", ")}), tạo khác biệt đáng kể về chi phí thuê trọ, đi lại và môi trường sinh hoạt đô thị. Học sinh nên đối chiếu thêm tình trạng ký túc xá, thư viện và dịch vụ hỗ trợ sinh viên trên cổng chính thức từng trường.`
      : `Các trường cùng nằm tại ${distinctCities[0] || "cùng khu vực"}, mặt bằng chi phí sinh hoạt tương đương; yếu tố phân biệt chủ yếu nằm ở học phí, mô hình quản trị, chính sách học bổng và cơ sở vật chất thực tế.`;

  return {
    overview: `So sánh khách quan ${names.length} cơ sở giáo dục đại học (${names.join(", ")}) trên 10 nhóm tiêu chí cấp trường. Hệ thống ghi nhận ${diffRows.length}/${report.rows.length} tiêu chí có điểm khác biệt đáng chú ý.`,
    notableDifferences:
      notableDifferences.length > 0
        ? notableDifferences
        : ["Các tiêu chí hiện có dữ liệu giữa các trường đang tương đối tương đồng."],
    schoolBreakdowns,
    financialAdvantage,
    environmentAndSupport,
    missingDataToVerify:
      allMissingLabels.length > 0
        ? allMissingLabels.map((lbl) => `Cần đối chiếu thêm mục "${lbl}" trực tiếp trên đề án/cổng thông tin chính thức của trường.`)
        : ["Tất cả các tiêu chí chính đều đã có dữ liệu để đối chiếu; vẫn nên kiểm tra đề án tuyển sinh năm mới nhất."],
    factorsToConsider: [
      "Tổng ngân sách gia đình cho cả học phí lẫn chi phí sinh hoạt, thuê trọ hoặc ký túc xá trong suốt thời gian học.",
      "Khoảng cách địa lý, phương tiện đi lại và khả năng thích nghi với môi trường sống tại tỉnh/thành phố đặt trường.",
      "Độ minh bạch của thông tin kiểm định chất lượng, chính sách tăng học phí theo lộ trình và điều kiện duy trì học bổng.",
      "Các tiêu chí chưa có dữ liệu trên hệ thống không đồng nghĩa trường kém hơn — hãy tham quan trực tiếp hoặc liên hệ phòng tuyển sinh để xác minh.",
    ],
    conclusion:
      "Không có trường đại học nào tối ưu tuyệt đối cho mọi học sinh. Quyết định hợp lý nhất nên cân bằng giữa khả năng tài chính, địa điểm học tập, chính sách hỗ trợ sinh viên và xác minh trực tiếp các tiêu chí còn thiếu.",
    generatedBy: "deterministic-fallback",
    disclaimer: DISCLAIMER,
  };
}

function buildCompactEngineFactsForAi(report: UniversityComparisonReport): string {
  const schoolHeaders = report.schools.map(
    (s) =>
      `- ${s.id} | ${s.name} (${s.shortName}, mã ${s.code || "—"}, ${s.institutionKindLabel}, ${SCHOOL_TYPE_LABELS[s.type]}, ${s.city || REGION_LABELS[s.region]}, độ đầy đủ dữ liệu: ${s.dataCompletenessPercent}%)`,
  );

  const rowSummaries = report.rows.map((r) => {
    const vals = report.schools
      .map((s, i) => {
        const c = r.cells[i];
        const tag = c.evaluation === "advantage" ? "[LỢI THẾ]" : c.evaluation === "overlapping" ? "[CHỒNG LẤN]" : c.evaluation === "missing" ? "[THIẾU DỮ LIỆU]" : "";
        return `${s.shortName}: ${c.displayValue} (${c.status}) ${tag}`.trim();
      })
      .join(" || ");
    const compat = r.comparable ? "" : ` [KHÔNG SO SÁNH TRỰC TIẾP: ${r.incompatibilityReason}]`;
    return `• [${r.config.code}] ${r.config.label}${compat}: ${vals}`;
  });

  return [
    "=== DANH SÁCH TRƯỜNG ĐANG SO SÁNH (CẤP TRƯỜNG) ===",
    ...schoolHeaders,
    "",
    "=== KẾT QUẢ ĐÃ XỬ LÝ TỪ COMPARISON ENGINE (CHỈ ĐƯỢC DÙNG SỐ LIỆU NÀY) ===",
    ...rowSummaries,
  ].join("\n");
}

function parseAiJsonInsight(
  raw: string,
  report: UniversityComparisonReport,
): SchoolComparisonAiInsight | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    return null;
  }

  const str = (v: unknown) => (typeof v === "string" && v.trim().length >= 10 ? v.trim() : null);
  const strArr = (v: unknown) =>
    Array.isArray(v)
      ? v.filter((x): x is string => typeof x === "string" && x.trim().length >= 5).map((x) => x.trim()).slice(0, 6)
      : [];

  const overview = str(parsed.overview);
  const financialAdvantage = str(parsed.financialAdvantage);
  const environmentAndSupport = str(parsed.environmentAndSupport);
  const conclusion = str(parsed.conclusion);
  const notableDifferences = strArr(parsed.notableDifferences);
  const missingDataToVerify = strArr(parsed.missingDataToVerify);
  const factorsToConsider = strArr(parsed.factorsToConsider);

  if (!overview || !financialAdvantage || !conclusion || notableDifferences.length === 0) {
    return null;
  }

  const rawBreakdowns = Array.isArray(parsed.schoolBreakdowns) ? parsed.schoolBreakdowns : [];
  const schoolBreakdowns = report.schools.map((s) => {
    const matched = rawBreakdowns.find(
      (b) => b && typeof b === "object" && (b as { schoolId?: unknown }).schoolId === s.id,
    ) as { strengths?: unknown; limitations?: unknown } | undefined;
    const strengths = strArr(matched?.strengths);
    const limitations = strArr(matched?.limitations);
    return {
      schoolId: s.id,
      schoolName: s.shortName,
      strengths: strengths.length > 0 ? strengths : [`Hồ sơ ${s.institutionKindLabel} tại ${s.city || REGION_LABELS[s.region]}.`],
      limitations: limitations.length > 0 ? limitations : ["Cần đối chiếu thêm các tiêu chí chưa công bố trên cổng tuyển sinh chính thức."],
    };
  });

  // Kiểm soát an toàn: tuyệt đối không chứa URL tự bịa
  const joined = [
    overview,
    financialAdvantage,
    environmentAndSupport ?? "",
    conclusion,
    ...notableDifferences,
    ...missingDataToVerify,
    ...factorsToConsider,
  ].join(" ");
  if (/https?:\/\/|www\./i.test(joined)) return null;

  return {
    overview,
    notableDifferences,
    schoolBreakdowns,
    financialAdvantage,
    environmentAndSupport:
      environmentAndSupport ??
      "Học sinh nên cân nhắc vị trí địa lý, mặt bằng chi phí sinh hoạt khu vực và các dịch vụ hỗ trợ sinh viên thực tế tại từng trường.",
    missingDataToVerify:
      missingDataToVerify.length > 0
        ? missingDataToVerify
        : ["Kiểm tra trực tiếp các mục gắn nhãn 'Chưa có dữ liệu' hoặc 'Chưa công bố' trên website chính thức của trường."],
    factorsToConsider:
      factorsToConsider.length > 0
        ? factorsToConsider
        : ["Ngân sách học phí và sinh hoạt tổng thể theo năm.", "Điều kiện đi lại, nơi ở và chính sách học bổng thực tế."],
    conclusion,
    generatedBy: "ai",
    disclaimer: DISCLAIMER,
  };
}

export const schoolComparisonAiService = {
  async analyze(report: UniversityComparisonReport): Promise<SchoolComparisonAiInsight> {
    if (report.schools.length < 2) {
      return buildDeterministicFallbackInsight(report);
    }

    const cacheKey = `${report.engineVersion}:${report.schools.map((s) => s.id).join(",")}`;
    const cached = insightCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.insight;
    }

    const fallback = buildDeterministicFallbackInsight(report);
    if (!isWusRouterConfigured()) {
      return fallback;
    }

    const factsText = buildCompactEngineFactsForAi(report);
    const systemPrompt = `Bạn là Chuyên gia Phân tích Dữ liệu Giáo dục của nền tảng Trovio.
Vai trò duy nhất của bạn là DIỄN GIẢI KHÁCH QUAN kết quả so sánh CẤP TRƯỜNG ĐẠI HỌC đã được Comparison Engine ở backend xử lý sẵn.

QUY TẮC BẮT BUỘC (TUYỆT ĐỐI KHÔNG VI PHẠM):
1. CHỈ sử dụng dữ kiện và con số có trong khối dữ liệu Comparison Engine cung cấp bên dưới. Tuyệt đối KHÔNG tự tạo số liệu, KHÔNG thay đổi số liệu backend, KHÔNG bịa nguồn tham khảo hay URL.
2. KHÔNG khẳng định một trường "tốt nhất về mọi mặt", KHÔNG tự chấm điểm tổng thể (VD: 8.5/10), KHÔNG thiên vị trường công lập hay tư thục.
3. KHÔNG mở rộng sang so sánh ngành học, chuyên ngành hay chương trình đào tạo từng ngành; KHÔNG dự đoán xác suất trúng tuyển cá nhân.
4. Nếu khoảng học phí gắn nhãn [CHỒNG LẤN], tuyệt đối KHÔNG khẳng định một trường luôn rẻ hơn trường còn lại.
5. Không đánh giá trường có [THIẾU DỮ LIỆU] là kém hơn; hãy liệt kê rõ vào mục thông tin cần kiểm chứng.
6. Chỉ xuất DUY NHẤT một đối tượng JSON hợp lệ (không thêm chữ thừa ngoài JSON) bằng tiếng Việt tự nhiên, rõ ràng, phù hợp học sinh THPT và phụ huynh theo đúng lược đồ:
{
  "overview": "Tóm tắt khách quan 2-3 câu về bức tranh so sánh giữa các trường",
  "notableDifferences": ["Khác biệt nổi bật 1", "Khác biệt nổi bật 2", "Khác biệt nổi bật 3"],
  "schoolBreakdowns": [
    { "schoolId": "id trường chính xác", "strengths": ["Điểm mạnh có căn cứ 1", "Điểm mạnh 2"], "limitations": ["Hạn chế hoặc điểm cần lưu ý có căn cứ 1"] }
  ],
  "financialAdvantage": "Phân tích lợi thế tài chính (học phí + chi phí sinh hoạt ước tính, tôn trọng nguyên tắc chồng lấn)",
  "environmentAndSupport": "Phân tích môi trường học tập, vị trí, cơ sở vật chất, học bổng/hỗ trợ và cơ hội việc làm (chỉ khi có dữ liệu tương đương)",
  "missingDataToVerify": ["Thông tin còn thiếu cần kiểm chứng 1", "Thông tin 2"],
  "factorsToConsider": ["Yếu tố học sinh & phụ huynh nên cân nhắc 1", "Yếu tố 2", "Yếu tố 3"],
  "conclusion": "Kết luận khách quan 2 câu, không thiên vị"
}`;

    try {
      const raw = await withAiBudget(
        () =>
          sendWusRouterChat(
            [
              { role: "system", content: systemPrompt },
              { role: "user", content: factsText },
            ],
            { temperature: 0.2, maxTokens: 2200, timeoutMs: 20_000 },
          ),
        22_000,
      );

      if (raw) {
        const parsed = parseAiJsonInsight(raw, report);
        if (parsed) {
          if (insightCache.size > 100) insightCache.clear();
          insightCache.set(cacheKey, { insight: parsed, expiresAt: Date.now() + AI_INSIGHT_CACHE_TTL_MS });
          return parsed;
        }
      }
    } catch (err) {
      console.warn("[school-comparison-ai] AI Insight fallback activated:", err);
    }

    return fallback;
  },
};
