import type { RiasecResult, RiasecType } from "./types";
export const RIASEC_ORDER: RiasecType[] = ["R","I","A","S","E","C"];

/** Relative interest index weighted by the major's ordered RIASEC tags. */
export function matchMajor(result: Pick<RiasecResult, "percents"> | null | undefined, major: { riasec: RiasecType[] }): number {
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
export const RIASEC_INFO: Record<RiasecType, { label: string; name: string; desc: string }> = {
  R: {
    label: "Thực tế",
    name: "Thực tế (Realistic)",
    desc: "Hứng thú thực hành kỹ thuật, cơ khí – điện tử, xây dựng, nông sinh và vận hành thiết bị thực tế.",
  },
  I: {
    label: "Nghiên cứu",
    name: "Nghiên cứu (Investigative)",
    desc: "Hứng thú tìm tòi bản chất khoa học, lập trình, phân tích dữ liệu, y sinh và giải quyết bài toán logic.",
  },
  A: {
    label: "Nghệ thuật",
    name: "Nghệ thuật (Artistic)",
    desc: "Hứng thú thiết kế mỹ thuật, kiến trúc, truyền thông đa phương tiện, ngôn ngữ và sáng tạo nội dung.",
  },
  S: {
    label: "Xã hội",
    name: "Xã hội (Social)",
    desc: "Hứng thú giảng dạy sư phạm, chăm sóc y tế, tâm lý học, công tác xã hội và phát triển con người.",
  },
  E: {
    label: "Lãnh đạo",
    name: "Lãnh đạo (Enterprising)",
    desc: "Hứng thú quản trị kinh doanh, marketing, thương mại, luật pháp, đàm phán và dẫn dắt dự án.",
  },
  C: {
    label: "Nghiệp vụ",
    name: "Nghiệp vụ (Conventional)",
    desc: "Hứng thú kế toán – kiểm toán, tài chính – ngân hàng, hệ thống thông tin và quản lý quy trình chuẩn xác.",
  },
};
