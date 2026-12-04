import type { RiasecResult, RiasecType } from "./types";

export const RIASEC_ORDER: readonly RiasecType[] = ["R", "I", "A", "S", "E", "C"] as const;

/**
 * Legacy helper retained only for non-quiz multi-criteria program scoring
 * (`recommendation.service.ts` / `major-recommendation.service.ts`) where
 * general program-level MCDA preferences combine score, budget, and broad major tags.
 * Official Holland RIASEC quiz career/major recommendations NEVER use this function;
 * they use Pearson Correlation against O*NET 31.0 occupations + verified major mappings.
 */
export function matchMajor(
  result: Pick<RiasecResult, "percents"> | null | undefined,
  major: { riasec: RiasecType[] },
): number {
  if (!result || !major.riasec.length) return 50;
  const types = [...new Set(major.riasec)].filter((type) => RIASEC_ORDER.includes(type)).slice(0, 3);
  if (!types.length) return 50;
  let total = 0;
  let weights = 0;
  types.forEach((type, index) => {
    const weight = 3 - index;
    total += result.percents[type] * weight;
    weights += weight;
  });
  return Math.round(total / weights);
}

export const RIASEC_INFO: Record<
  RiasecType,
  { label: string; shortLabel: string; englishName: string; name: string; desc: string }
> = {
  R: {
    label: "Kỹ thuật & Thực hành",
    shortLabel: "Thực tế",
    englishName: "Realistic",
    name: "Kỹ thuật & Thực hành (Realistic)",
    desc: "Thích làm việc trực tiếp với công cụ, máy móc, thiết bị, kỹ thuật, vật liệu hoặc hoạt động thực địa ngoài trời.",
  },
  I: {
    label: "Nghiên cứu & Phân tích",
    shortLabel: "Nghiên cứu",
    englishName: "Investigative",
    name: "Nghiên cứu & Phân tích (Investigative)",
    desc: "Thích quan sát, tìm hiểu bản chất khoa học, thí nghiệm, phân tích dữ liệu và giải quyết vấn đề bằng tư duy logic.",
  },
  A: {
    label: "Nghệ thuật & Sáng tạo",
    shortLabel: "Nghệ thuật",
    englishName: "Artistic",
    name: "Nghệ thuật & Sáng tạo (Artistic)",
    desc: "Thích sáng tạo ý tưởng độc đáo, thiết kế thẩm mỹ, viết lách, âm nhạc, biểu diễn và làm việc trong môi trường linh hoạt.",
  },
  S: {
    label: "Xã hội & Hỗ trợ",
    shortLabel: "Xã hội",
    englishName: "Social",
    name: "Xã hội & Hỗ trợ con người (Social)",
    desc: "Thích giảng dạy, tư vấn, lắng nghe, chăm sóc sức khỏe, hỗ trợ cộng đồng và đồng hành phát triển con người.",
  },
  E: {
    label: "Kinh doanh & Lãnh đạo",
    shortLabel: "Kinh doanh",
    englishName: "Enterprising",
    name: "Kinh doanh & Lãnh đạo (Enterprising)",
    desc: "Thích khởi xướng dự án, thuyết phục, đàm phán, tiếp thị, quản trị đội nhóm và dẫn dắt mục tiêu kinh doanh.",
  },
  C: {
    label: "Tổ chức & Nghiệp vụ",
    shortLabel: "Nghiệp vụ",
    englishName: "Conventional",
    name: "Tổ chức & Nghiệp vụ (Conventional)",
    desc: "Thích làm việc có quy trình rõ ràng, tổ chức thông tin, quản lý số liệu, sổ sách, kế toán và đảm bảo độ chính xác.",
  },
};
