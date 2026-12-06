/**
 * ENGINE — Verified Vietnamese Major Recommendation Engine (Quy tắc mục 10–12)
 *
 * Quy trình 10 bước chuẩn hóa:
 * - Đầu vào là danh sách nghề O*NET đã đạt ngưỡng Pearson (BEST / GOOD / OKAY).
 * - Chỉ sử dụng các liên kết ngành–nghề có `verificationStatus === "verified"`.
 * - Không trộn nghề nghiệp với ngành đào tạo; không đưa ngành chưa có mapping đã xác minh vào danh sách chính.
 * - Gom theo ID ngành, khử trùng lặp, phân biệt rõ nghề liên quan trực tiếp (`direct`) và mở rộng (`extended`).
 * - Xếp hạng ngành (quy tắc riêng của website, không phải công thức của O*NET):
 *     1. Ưu tiên ngành có nghề liên quan trực tiếp đạt BEST -> GOOD -> OKAY.
 *     2. Trong cùng mức, ưu tiên hệ số Pearson cao hơn của nghề liên quan trực tiếp.
 *     3. Không để nghề liên quan mở rộng lấn át hay quyết định kết quả thay nghề trực tiếp.
 *     4. Không dùng số lượng nghề liên kết để khẳng định ngành tốt hơn.
 *     5. Đồng điểm phá hòa ổn định bằng mã ngành (MOET code), sau đó ID ngành.
 * - Tuyệt đối không biến hệ số Pearson thành "% phù hợp" hay "% thành công".
 */
import type { Major, MajorGroup } from "../domain/types";
import {
  MAJOR_SIMILARITY_LABELS_VI,
  MINI_IP_FIT_LABELS_VI,
  type MajorBasisOccupation,
  type MajorOccupationMappingRecord,
  type MatchedFitTier,
  type MatchedOccupation,
  type SuggestedMajorSchoolBrief,
  type VerifiedMajorRecommendation,
} from "../domain/onet-riasec";

const TIER_RANK: Record<MatchedFitTier, number> = {
  BEST: 3,
  GOOD: 2,
  OKAY: 1,
};

export interface BuildMajorRecommendationsInput {
  matchedOccupations: readonly MatchedOccupation[];
  mappings: readonly MajorOccupationMappingRecord[];
  majors: readonly Major[];
  groups: readonly MajorGroup[];
  programCountByMajor: Record<string, number>;
  schoolCountByMajor?: Record<string, number>;
  schoolsByMajor?: ReadonlyMap<string, SuggestedMajorSchoolBrief[]>;
}

export interface BuildMajorRecommendationsOutput {
  majors: VerifiedMajorRecommendation[];
  /** Các nghề đạt ngưỡng tương đồng nhưng chưa có liên kết ngành Việt Nam đã xác minh. */
  unmappedOccupations: MatchedOccupation[];
  /** Danh sách nghề đầu vào đã gắn cờ `hasVerifiedMajorMapping`. */
  annotatedOccupations: MatchedOccupation[];
}

function buildReasonSummary(
  hasDirectMatch: boolean,
  directList: readonly MajorBasisOccupation[],
  extendedList: readonly MajorBasisOccupation[],
): string {
  if (hasDirectMatch && directList.length > 0) {
    const primary = directList.slice(0, 2).map((o) => o.titleVi || o.titleEn).join(", ");
    const extra = directList.length > 2 ? ` và ${directList.length - 2} nghề trực tiếp khác` : "";
    return `Đề xuất dựa trên nghề liên quan trực tiếp: ${primary}${extra} (${directList[0].tierLabelVi.toLowerCase()}). Không đồng nghĩa mọi chuyên ngành hoặc môn học của ngành đều tương đồng ở mức như nhau.`;
  }
  const fallback = extendedList.slice(0, 2).map((o) => o.titleVi || o.titleEn).join(", ");
  return `Liên kết qua hướng nghề nghiệp mở rộng: ${fallback} (${extendedList[0]?.tierLabelVi.toLowerCase() ?? "đạt ngưỡng"}). Bạn nên xem kỹ chương trình đào tạo thực tế.`;
}

export function buildVerifiedMajorRecommendations(
  input: BuildMajorRecommendationsInput,
): BuildMajorRecommendationsOutput {
  const majorById = new Map<string, Major>();
  for (const m of input.majors) {
    if (!m.hidden) majorById.set(m.id, m);
  }
  const groupNameById = new Map(input.groups.map((g) => [g.id, g.name]));

  // Chỉ lấy các mapping đã xác minh trỏ tới ngành tồn tại & đang hiển thị
  const verifiedByOcc = new Map<string, MajorOccupationMappingRecord[]>();
  for (const mapping of input.mappings) {
    if (mapping.verificationStatus !== "verified") continue;
    if (!majorById.has(mapping.majorId)) continue;
    const list = verifiedByOcc.get(mapping.onetSocCode);
    if (list) list.push(mapping);
    else verifiedByOcc.set(mapping.onetSocCode, [mapping]);
  }

  // Bước 6 & 7: Truy xuất ngành có liên kết đã xác minh từ các nghề đạt ngưỡng và gom theo ID ngành
  const bucketByMajor = new Map<
    string,
    {
      major: Major;
      basisByOcc: Map<string, MajorBasisOccupation>;
    }
  >();

  const annotatedOccupations: MatchedOccupation[] = [];
  const unmappedOccupations: MatchedOccupation[] = [];

  for (const occ of input.matchedOccupations) {
    const links = verifiedByOcc.get(occ.code) ?? [];
    const hasVerified = links.length > 0;
    const annotated: MatchedOccupation = { ...occ, hasVerifiedMajorMapping: hasVerified };
    annotatedOccupations.push(annotated);

    if (!hasVerified) {
      unmappedOccupations.push(annotated);
      continue;
    }

    for (const link of links) {
      const major = majorById.get(link.majorId);
      if (!major) continue;

      let bucket = bucketByMajor.get(major.id);
      if (!bucket) {
        bucket = { major, basisByOcc: new Map() };
        bucketByMajor.set(major.id, bucket);
      }

      const existing = bucket.basisByOcc.get(occ.code);
      // Nếu cùng 1 nghề xuất hiện, ưu tiên giữ bản ghi `direct`
      if (!existing || (existing.relationType === "extended" && link.relationType === "direct")) {
        bucket.basisByOcc.set(occ.code, {
          code: occ.code,
          titleEn: occ.titleEn,
          titleVi: occ.titleVi,
          relationType: link.relationType,
          tier: occ.tier,
          tierLabelVi: MINI_IP_FIT_LABELS_VI[occ.tier],
          correlation: occ.correlation,
          evidence: link.evidence,
          cipRefs: link.cipRefs,
          jobZone: occ.jobZone,
        });
      }
    }
  }

  // Bước 8, 9, 10: Khử trùng lặp, xác định nghề trực tiếp nổi bật nhất và xếp hạng ổn định
  const recommendations: VerifiedMajorRecommendation[] = [];

  for (const { major, basisByOcc } of bucketByMajor.values()) {
    const allBasis = [...basisByOcc.values()].sort(
      (a, b) =>
        Number(b.relationType === "direct") - Number(a.relationType === "direct") ||
        b.correlation - a.correlation ||
        a.code.localeCompare(b.code),
    );
    const directBasis = allBasis.filter((item) => item.relationType === "direct");
    const extendedBasis = allBasis.filter((item) => item.relationType === "extended");

    const hasDirectMatch = directBasis.length > 0;
    const primaryOccupation = hasDirectMatch ? directBasis[0] : extendedBasis[0];
    if (!primaryOccupation) continue;

    const similarityTier = primaryOccupation.tier;
    const schools = input.schoolsByMajor?.get(major.id) ?? [];

    recommendations.push({
      major: {
        id: major.id,
        slug: major.slug,
        code: major.code,
        name: major.name,
        groupId: major.groupId,
        summary: major.summary,
      },
      groupName: groupNameById.get(major.groupId) ?? major.groupId,
      similarityTier,
      similarityLabelVi: MAJOR_SIMILARITY_LABELS_VI[similarityTier],
      hasDirectMatch,
      topDirectCorrelation: hasDirectMatch ? directBasis[0].correlation : null,
      topCorrelation: allBasis[0].correlation,
      basisOccupations: allBasis,
      reasonSummary: buildReasonSummary(hasDirectMatch, directBasis, extendedBasis),
      programCount: input.programCountByMajor[major.id] ?? 0,
      schoolCount: input.schoolCountByMajor?.[major.id] ?? schools.length,
      schools,
    });
  }

  recommendations.sort((a, b) => {
    // 1. Ngành có nghề liên quan trực tiếp luôn đứng trước ngành chỉ liên kết mở rộng
    if (a.hasDirectMatch !== b.hasDirectMatch) {
      return Number(b.hasDirectMatch) - Number(a.hasDirectMatch);
    }
    // 2. Ưu tiên mức tương đồng của nghề làm căn cứ (BEST > GOOD > OKAY)
    const tierDiff = TIER_RANK[b.similarityTier] - TIER_RANK[a.similarityTier];
    if (tierDiff !== 0) return tierDiff;
    // 3. Trong cùng nhóm, ưu tiên hệ số tương quan cao hơn của nghề trực tiếp (hoặc nghề cao nhất nếu mở rộng)
    const corrA = a.topDirectCorrelation ?? a.topCorrelation;
    const corrB = b.topDirectCorrelation ?? b.topCorrelation;
    if (corrB !== corrA) return corrB - corrA;
    // 4. Khi hoàn toàn đồng hạng hệ số tương quan, ưu tiên ngành chính thống có nhiều chương trình tuyển sinh thực tế hơn
    const progDiff = b.programCount - a.programCount;
    if (progDiff !== 0) return progDiff;
    // 5. Đồng điểm phá hòa ổn định theo mã ngành, sau đó ID ngành
    const codeA = a.major.code || "9999999";
    const codeB = b.major.code || "9999999";
    return codeA.localeCompare(codeB) || a.major.id.localeCompare(b.major.id);
  });

  return {
    majors: recommendations,
    unmappedOccupations,
    annotatedOccupations,
  };
}
