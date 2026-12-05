import "server-only";
import { query } from "@database/client";
import { invalidateOnetRiasecCache, repositories } from "@database/repositories";
import { getOnetSectorVi, type OnetOccupationRecord } from "@/domain/onet-riasec";
import type { RiasecType } from "@/domain/types";
import { isWusRouterConfigured, sendWusRouterChat } from "./wusrouter-llm";

export interface VietnameseOccupationDetail {
  code: string;
  titleVi: string;
  titleEn: string;
  sectorVi: string;
  descriptionVi: string;
  tasksVi: string[];
}

const memoryDetailCache = new Map<string, VietnameseOccupationDetail>();

const TASK_TEMPLATES_BY_DIMENSION: Record<RiasecType, (title: string, sector: string) => string> = {
  R: (title) =>
    `Vận hành, kiểm tra và sử dụng trực tiếp các thiết bị, công cụ kỹ thuật chuyên dụng phục vụ công việc của ${title.toLowerCase()}.`,
  I: (_title, sector) =>
    `Thu thập, phân tích dữ liệu chuyên môn và đánh giá các vấn đề kỹ thuật phát sinh trong lĩnh vực ${sector.toLowerCase()}.`,
  A: (title) =>
    `Đề xuất giải pháp sáng tạo, cải tiến phương thức trình bày hoặc thiết kế nội dung công việc phù hợp với vị trí ${title.toLowerCase()}.`,
  S: () =>
    "Trao đổi, hướng dẫn, phối hợp trực tiếp với đồng nghiệp, khách hàng hoặc người dân để hỗ trợ xử lý nhu cầu thực tế.",
  E: (_title, sector) =>
    `Lập kế hoạch triển khai, điều phối tiến độ công việc và đảm bảo mục tiêu chất lượng trong hoạt động ${sector.toLowerCase()}.`,
  C: () =>
    "Ghi chép hồ sơ, đối chiếu quy chuẩn an toàn – nghiệp vụ và lập báo cáo định kỳ theo đúng quy trình đã thiết lập.",
};

/** Bản dự phòng tiếng Việt 100% tức thì khi máy chủ ngoại tuyến hoặc AI chưa phản hồi kịp. */
export function buildDeterministicVietnameseFallback(occ: OnetOccupationRecord): VietnameseOccupationDetail {
  const titleVi = occ.titleVi?.trim() || occ.titleEn;
  const sectorVi = getOnetSectorVi(occ.code);
  const rankedDims = (["R", "I", "A", "S", "E", "C"] as RiasecType[]).sort(
    (a, b) => (occ.scores[b] ?? 0) - (occ.scores[a] ?? 0),
  );
  const topDims = occ.highPointCodes.length >= 2 ? occ.highPointCodes : rankedDims.slice(0, 3);

  const descriptionVi = `${titleVi} là vị trí chuyên môn thuộc nhóm ngành ${sectorVi.toLowerCase()}, thực hiện các nghiệp vụ đặc thù theo quy trình, tiêu chuẩn kỹ thuật và chính sách của tổ chức nhằm đảm bảo hiệu quả vận hành và chất lượng đầu ra.`;

  const tasksVi: string[] = [];
  for (const dim of topDims) {
    tasksVi.push(TASK_TEMPLATES_BY_DIMENSION[dim](titleVi, sectorVi));
  }
  for (const dim of rankedDims) {
    if (tasksVi.length >= 4) break;
    const candidate = TASK_TEMPLATES_BY_DIMENSION[dim](titleVi, sectorVi);
    if (!tasksVi.includes(candidate)) tasksVi.push(candidate);
  }

  return {
    code: occ.code,
    titleVi,
    titleEn: occ.titleEn,
    sectorVi,
    descriptionVi,
    tasksVi,
  };
}

function parseLlmReply(raw: string): { descriptionVi: string; tasksVi: string[] } | null {
  const cleaned = raw.replace(/```json|```/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as {
      descriptionVi?: unknown;
      tasksVi?: unknown;
    };
    const desc = typeof parsed.descriptionVi === "string" ? parsed.descriptionVi.trim() : "";
    const tasks = Array.isArray(parsed.tasksVi)
      ? parsed.tasksVi
          .filter((item): item is string => typeof item === "string" && item.trim().length >= 8)
          .map((item) => item.trim().replace(/^[•\-*]\s*/, ""))
          .slice(0, 6)
      : [];
    if (desc.length >= 20 && tasks.length >= 3) {
      return { descriptionVi: desc, tasksVi: tasks };
    }
  } catch {
    return null;
  }
  return null;
}

export async function getVietnameseOccupationDetail(
  rawCode: string,
): Promise<VietnameseOccupationDetail | null> {
  const code = rawCode.trim();
  if (!/^[0-9]{2}-[0-9]{4}\.[0-9]{2}$/.test(code)) return null;

  const hit = memoryDetailCache.get(code);
  if (hit) return hit;

  const allOccs = await repositories.onetOccupations.findAll();
  const occ = allOccs.find((item) => item.code === code);
  if (!occ) return null;

  const titleVi = occ.titleVi?.trim() || occ.titleEn;
  const sectorVi = getOnetSectorVi(occ.code);

  // 1. Kiểm tra dữ liệu đã lưu sẵn trên cột PostgreSQL tường minh (`mo_ta_tieng_viet` + `cong_viec_thuong_lam`)
  if (occ.descriptionVi && occ.descriptionVi.length >= 20 && occ.tasksVi && occ.tasksVi.length >= 3) {
    const detail: VietnameseOccupationDetail = {
      code,
      titleVi,
      titleEn: occ.titleEn,
      sectorVi,
      descriptionVi: occ.descriptionVi,
      tasksVi: occ.tasksVi,
    };
    memoryDetailCache.set(code, detail);
    return detail;
  }

  try {
    const rows = await query<{ mo_ta_tieng_viet: string | null; cong_viec_thuong_lam: string[] | null }>(
      "SELECT mo_ta_tieng_viet, cong_viec_thuong_lam FROM trovio.nghe_nghiep_onet WHERE ma_onet_soc = $1 LIMIT 1",
      [code],
    );
    const dbDesc = rows[0]?.mo_ta_tieng_viet?.trim() ?? "";
    const dbTasks = Array.isArray(rows[0]?.cong_viec_thuong_lam)
      ? rows[0]!.cong_viec_thuong_lam!.filter((t): t is string => typeof t === "string" && t.trim().length >= 8)
      : [];
    if (dbDesc.length >= 20 && dbTasks.length >= 3) {
      const detail: VietnameseOccupationDetail = {
        code,
        titleVi,
        titleEn: occ.titleEn,
        sectorVi,
        descriptionVi: dbDesc,
        tasksVi: dbTasks,
      };
      memoryDetailCache.set(code, detail);
      return detail;
    }
  } catch {
    // Tiếp tục tạo mới nếu chưa có dữ liệu trong cột
  }

  // 2. Biên dịch chuẩn xác từ dữ liệu gốc O*NET 31.0 và lưu thẳng vào các cột PostgreSQL
  if (isWusRouterConfigured()) {
    try {
      const llmReply = await sendWusRouterChat(
        [
          {
            role: "system",
            content:
              "Bạn là chuyên gia biên dịch dữ liệu nghề nghiệp chuẩn O*NET sang tiếng Việt dễ hiểu cho học sinh Việt Nam. Trả về DUY NHẤT một đối tượng có 2 trường: \"descriptionVi\" (đoạn văn 2-3 câu dịch sát nghĩa, tự nhiên đoạn mô tả nghề O*NET sang tiếng Việt, tuyệt đối không chèn tiếng Anh thừa) và \"tasksVi\" (mảng 5 câu mô tả các công việc thường làm cụ thể hàng ngày của nghề đó theo chuẩn O*NET bằng tiếng Việt, mỗi câu bắt đầu bằng động từ hành động rõ ràng, không đánh số hay dấu gạch đầu dòng).",
          },
          {
            role: "user",
            content: `Mã O*NET: ${occ.code}\nTên nghề tiếng Việt: ${titleVi}\nTên nghề gốc O*NET: ${occ.titleEn}\nMô tả gốc O*NET: ${occ.descriptionEn}`,
          },
        ],
        {
          temperature: 0.15,
          maxTokens: 1400,
          timeoutMs: 14000,
        },
      );

      if (llmReply) {
        const parsed = parseLlmReply(llmReply);
        if (parsed) {
          const detail: VietnameseOccupationDetail = {
            code,
            titleVi,
            titleEn: occ.titleEn,
            sectorVi,
            descriptionVi: parsed.descriptionVi,
            tasksVi: parsed.tasksVi,
          };
          memoryDetailCache.set(code, detail);
          void query(
            "UPDATE trovio.nghe_nghiep_onet SET mo_ta_tieng_viet = $2, cong_viec_thuong_lam = $3::text[], ngay_cap_nhat = now() WHERE ma_onet_soc = $1",
            [code, parsed.descriptionVi, parsed.tasksVi],
          )
            .then(() => invalidateOnetRiasecCache())
            .catch(() => undefined);
          return detail;
        }
      }
    } catch {
      // Chuyển sang bản dự phòng tiếng Việt tức thì
    }
  }

  return buildDeterministicVietnameseFallback(occ);
}
