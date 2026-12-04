/**
 * DOMAIN LAYER — Mô hình Big Five OCEAN (IPIP-BFM-50)
 *
 * Nguyên tắc khoa học:
 * - Đánh giá 5 chiều tính cách liên tục (không phân loại cứng nhắc thành nhóm tính cách).
 * - Không mặc định điểm cao là tốt hay điểm thấp là xấu; trình bày cân bằng cả hai cực.
 * - Ghi rõ thang gốc IPIP: O = Intellect/Imagination (không phải bài đo IQ);
 *   N = chuyển đổi từ Emotional Stability (N = 60 - ES), không dùng để chẩn đoán tâm lý.
 * - Không gán vector OCEAN cho ngành đại học; không tạo "% phù hợp ngành" từ Big Five.
 */
import type { IpipRawFactor } from "./bigfive-questions";

export type OceanTrait = "O" | "C" | "E" | "A" | "N";

export const OCEAN_ORDER: readonly OceanTrait[] = ["O", "C", "E", "A", "N"] as const;
export const IPIP_RAW_ORDER: readonly IpipRawFactor[] = ["E", "A", "C", "ES", "O"] as const;

/** Lưu ý bắt buộc hiển thị ở trang kết quả (Mục 19). */
export const MANDATORY_BIGFIVE_DISCLAIMER =
  "Kết quả Big Five phản ánh các đặc điểm tính cách thông qua bài tự đánh giá. Kết quả mang tính tham khảo, không phải chẩn đoán tâm lý, đánh giá năng lực hay căn cứ duy nhất để lựa chọn ngành nghề.";

/** Ghi nguồn chuẩn theo chính sách Public Domain của IPIP (Mục 23). */
export const MANDATORY_IPIP_ATTRIBUTION =
  "Bộ câu hỏi dựa trên 50-item IPIP representation of Goldberg’s (1992) Big-Five Factor Markers, được cung cấp bởi International Personality Item Pool (IPIP). Phiên bản tiếng Việt được điều chỉnh phục vụ mục đích khám phá bản thân và hỗ trợ định hướng học tập.";

export type BigFiveRawScores = Record<IpipRawFactor, number>;
export type OceanRawScores = Record<OceanTrait, number>;
export type OceanNormalizedScores = Record<OceanTrait, number>;

export type BigFiveResultStatus = "VALID" | "REVIEW_RECOMMENDED";

export interface BigFiveValiditySummary {
  status: BigFiveResultStatus;
  allSameAnswer: boolean;
  dominantOption: number | null;
  dominantCount: number;
  maxOptionRatio: number;
  /** Lưu ý trung tính khuyến khích xem lại nếu chọn lặp lại nhiều; KHÔNG kết luận gian lận. */
  note: string | null;
}

export interface BigFiveTraitMeta {
  code: OceanTrait;
  label: string;
  englishLabel: string;
  ipipOriginalScale: string;
  /** Mô tả ý nghĩa trung lập của chiều tính cách. */
  meaning: string;
  /** Mô tả cân bằng cực điểm phía cao (ngôn ngữ thận trọng, không tuyệt đối). */
  higherEndDescription: string;
  /** Mô tả cân bằng cực điểm phía thấp (không gán nhãn tiêu cực). */
  lowerEndDescription: string;
  /** Lưu ý phân biệt để tránh hiểu nhầm (ví dụ: không phải IQ, không phải chẩn đoán). */
  cautionNote: string;
  /** Gợi ý cân nhắc về phong cách học tập & môi trường làm việc theo hai hướng. */
  studyEnvironmentHigher: string;
  studyEnvironmentLower: string;
  /** Kỹ năng gợi ý có thể rèn luyện thêm. */
  skillsToExploreHigher: string;
  skillsToExploreLower: string;
}

export const BIGFIVE_TRAIT_META: Record<OceanTrait, BigFiveTraitMeta> = {
  O: {
    code: "O",
    label: "Cởi mở với trải nghiệm",
    englishLabel: "Openness",
    ipipOriginalScale: "Intellect / Imagination (IPIP-BFM-50)",
    meaning:
      "Phản ánh xu hướng tò mò trí tuệ, trí tưởng tượng và mức độ sẵn sàng tiếp cận ý tưởng, kiến thức hoặc cách làm mới.",
    higherEndDescription:
      "Ở phía điểm cao hơn, bạn có thể thiên về khám phá ý tưởng mới, sáng tạo, suy ngẫm sâu và thích tìm hiểu nhiều góc nhìn khác nhau.",
    lowerEndDescription:
      "Ở phía điểm thấp hơn, bạn có thể thiên về cách tiếp cận cụ thể, thực tế, quen thuộc và rõ ràng từng bước.",
    cautionNote:
      "Trong IPIP-BFM-50, thang gốc có tên là Intellect/Imagination nhưng đây là đặc điểm tự đánh giá về sở thích tư duy và tưởng tượng, KHÔNG phải bài kiểm tra IQ hay thước đo trí thông minh.",
    studyEnvironmentHigher:
      "Bạn có thể hứng thú với các môn học mở, dự án sáng tạo, thảo luận đa chiều hoặc chủ đề liên ngành đòi hỏi thử nghiệm ý tưởng.",
    studyEnvironmentLower:
      "Bạn có thể cảm thấy thoải mái hơn với chương trình có cấu trúc rõ ràng, ví dụ thực tế cụ thể và ứng dụng trực tiếp.",
    skillsToExploreHigher:
      "Rèn luyện kỹ năng chuyển hóa ý tưởng thành kế hoạch hành động cụ thể và bám sát mục tiêu ngắn hạn.",
    skillsToExploreLower:
      "Chủ động thử nghiệm dần các phương pháp học mới hoặc góc nhìn khác khi gặp bài toán mở.",
  },
  C: {
    code: "C",
    label: "Sự tận tâm & tính tổ chức",
    englishLabel: "Conscientiousness",
    ipipOriginalScale: "Conscientiousness (IPIP-BFM-50)",
    meaning:
      "Phản ánh mức độ lập kế hoạch, sự cẩn trọng, tính kỷ luật và thói quen tổ chức công việc, duy trì mục tiêu.",
    higherEndDescription:
      "Ở phía điểm cao hơn, bạn có thể thiên về sự ngăn nắp, lập kế hoạch trước, chú ý chi tiết và kiên trì hoàn thành nhiệm vụ đúng hạn.",
    lowerEndDescription:
      "Ở phía điểm thấp hơn, bạn có thể thiên về sự linh hoạt, thích ứng tự nhiên theo tình huống và ít thích các khuôn khổ quá cứng nhắc.",
    cautionNote:
      "Điểm thấp ở chiều này phản ánh xu hướng thích linh hoạt hơn là cấu trúc chặt chẽ — KHÔNG đồng nghĩa lười biếng hay thiếu năng lực học tập.",
    studyEnvironmentHigher:
      "Bạn có thể phát huy tốt trong môi trường học có lịch trình rõ ràng, tiêu chuẩn đánh giá minh bạch và kế hoạch dài hạn.",
    studyEnvironmentLower:
      "Bạn có thể cảm thấy dễ chịu hơn trong môi trường linh hoạt, giàu tính ứng biến, đồng thời kết hợp các công cụ nhắc việc gọn nhẹ.",
    skillsToExploreHigher:
      "Giữ sự linh hoạt khi kế hoạch thay đổi đột xuất và tránh tự gây áp lực cầu toàn quá mức.",
    skillsToExploreLower:
      "Thử chia nhỏ bài tập lớn thành từng mốc thời gian ngắn và thiết lập thói quen quản lý thời gian đơn giản.",
  },
  E: {
    code: "E",
    label: "Xu hướng hướng ngoại",
    englishLabel: "Extraversion",
    ipipOriginalScale: "Extraversion / Surgency (IPIP-BFM-50)",
    meaning:
      "Phản ánh mức độ chủ động tương tác xã hội, sự thoải mái trong môi trường đông người và cách bạn nạp năng lượng khi giao tiếp.",
    higherEndDescription:
      "Ở phía điểm cao hơn, bạn có thể thoải mái hơn với các hoạt động nhóm, dễ bắt chuyện và có xu hướng hứng thú với không khí sôi nổi.",
    lowerEndDescription:
      "Ở phía điểm thấp hơn, bạn có thể thích không gian yên tĩnh, trao đổi chiều sâu theo nhóm nhỏ hoặc làm việc độc lập tập trung hơn.",
    cautionNote:
      "Điểm hướng ngoại thấp KHÔNG đồng nghĩa thiếu kỹ năng giao tiếp hay không thể đảm nhận vai trò lãnh đạo.",
    studyEnvironmentHigher:
      "Bạn có thể yêu thích học nhóm, thuyết trình, hoạt động câu lạc bộ và các môi trường trao đổi trực tiếp thường xuyên.",
    studyEnvironmentLower:
      "Bạn có thể học hiệu quả hơn khi có thời gian tự nghiên cứu yên tĩnh trước khi thảo luận hoặc làm việc với nhóm quy mô vừa phải.",
    skillsToExploreHigher:
      "Rèn luyện kỹ năng lắng nghe sâu và dành khoảng thời gian tập trung độc lập cho các nhiệm vụ cần đào sâu.",
    skillsToExploreLower:
      "Chuẩn bị trước nội dung khi thuyết trình hoặc làm việc nhóm để giao tiếp tự tin theo phong cách riêng của mình.",
  },
  A: {
    code: "A",
    label: "Sự hòa hợp & hợp tác",
    englishLabel: "Agreeableness",
    ipipOriginalScale: "Agreeableness (IPIP-BFM-50)",
    meaning:
      "Phản ánh xu hướng đồng cảm, quan tâm đến cảm xúc người khác, sẵn sàng hợp tác và duy trì bầu không khí hài hòa.",
    higherEndDescription:
      "Ở phía điểm cao hơn, bạn có thể thiên về sự lắng nghe, hỗ trợ đồng đội, đồng cảm và ưu tiên giải pháp hài hòa chung.",
    lowerEndDescription:
      "Ở phía điểm thấp hơn, bạn có thể thiên về sự thẳng thắn, độc lập trong quan điểm, tư duy phản biện trực diện hoặc tinh thần cạnh tranh.",
    cautionNote:
      "Điểm thấp ở chiều Hòa hợp phản ánh phong cách giao tiếp trực diện và độc lập — KHÔNG đồng nghĩa ích kỷ hay phẩm chất đạo đức kém.",
    studyEnvironmentHigher:
      "Bạn có thể thấy phù hợp với môi trường học tập đề cao hợp tác, hỗ trợ lẫn nhau và các dự án cộng đồng.",
    studyEnvironmentLower:
      "Bạn có thể thấy thoải mái với môi trường tranh luận thẳng thắn, đánh giá theo tiêu chí khách quan và khuyến khích phản biện độc lập.",
    skillsToExploreHigher:
      "Rèn luyện cách đặt ranh giới cá nhân lành mạnh và đưa ra góp ý thẳng thắn nhưng xây dựng khi cần.",
    skillsToExploreLower:
      "Luyện tập kỹ năng đặt mình vào góc nhìn người nghe để truyền đạt ý kiến phản biện hiệu quả hơn khi làm việc nhóm.",
  },
  N: {
    code: "N",
    label: "Nhạy cảm với cảm xúc tiêu cực",
    englishLabel: "Neuroticism",
    ipipOriginalScale: "Chuyển đổi từ Emotional Stability (N = 60 − ES)",
    meaning:
      "Phản ánh mức độ nhạy cảm và tần suất trải nghiệm các cảm xúc như lo lắng, căng thẳng hoặc dao động tâm trạng trước áp lực.",
    higherEndDescription:
      "Ở phía điểm cao hơn, bạn có thể nhạy cảm hơn với áp lực thi cử, thay đổi môi trường hoặc dễ để ý tới các rủi ro tiềm ẩn.",
    lowerEndDescription:
      "Ở phía điểm thấp hơn, bạn có thể có xu hướng bình tĩnh, ổn định tâm trạng và ít phản ứng mạnh trước một số tình huống căng thẳng.",
    cautionNote:
      "Điểm Neuroticism được quy đổi từ thang Emotional Stability gốc (N = 60 − ES). Đây chỉ là xu hướng cảm xúc tự đánh giá, TUYỆT ĐỐI KHÔNG dùng để chẩn đoán lo âu, trầm cảm, sức khỏe tâm thần hay loại trừ bất kỳ ngành học nào.",
    studyEnvironmentHigher:
      "Bạn có thể cân nhắc nhịp học đều đặn, chia nhỏ áp lực trước kỳ thi và tìm hiểu kỹ môi trường hỗ trợ sinh viên, cố vấn học tập.",
    studyEnvironmentLower:
      "Bạn có thể dễ giữ nhịp bình tĩnh trong môi trường nhiều thay đổi, đồng thời vẫn nên lắng nghe tín hiệu mệt mỏi của bản thân.",
    skillsToExploreHigher:
      "Rèn luyện kỹ năng quản lý căng thẳng, lập kế hoạch ôn tập sớm và chia sẻ với thầy cô, gia đình khi thấy quá tải.",
    skillsToExploreLower:
      "Chú ý lắng nghe cảm xúc của đồng đội khi làm việc chung trong giai đoạn áp lực cao.",
  },
};

export interface BigFiveTraitInterpretation {
  trait: OceanTrait;
  rawScore: number;
  normalizedScore: number;
  /** Vị trí tương đối trên thang tự đánh giá 10–50 (so với trung điểm lý thuyết 30 — KHÔNG phải chuẩn dân số). */
  scalePosition: "lower_half" | "near_midpoint" | "upper_half";
  scalePositionLabel: string;
  tendencyText: string;
  studyConsideration: string;
  skillSuggestion: string;
}

export interface BigFiveResult {
  resultId?: string;
  /** 5 điểm thô gốc theo IPIP-BFM-50 (thang 10–50) — dữ liệu nguồn lưu trong DB. */
  rawScores: BigFiveRawScores;
  /** 5 điểm thô theo mô hình OCEAN (O, C, E, A giữ nguyên; N = 60 − ES). */
  oceanRaw: OceanRawScores;
  /** Điểm chuẩn hóa Min-Max (0–100) phục vụ hiển thị giao diện — KHÔNG phải phân vị dân số. */
  oceanNormalized: OceanNormalizedScores;
  /** Điểm chuẩn hóa của thang gốc Emotional Stability (luôn thỏa esNormalized + oceanNormalized.N = 100). */
  esNormalized: number;
  validity: BigFiveValiditySummary;
  interpretations: BigFiveTraitInterpretation[];
  answered: number;
  questionCount: number;
  completedAt: string;
  assessmentVersion: string;
  scoringModelVersion: string;
}

/** Bản ghi lưu trữ tối giản trong PostgreSQL `trovio.ket_qua_trac_nghiem` (loai_trac_nghiem = 'bigfive'). */
export interface BigFiveResultRecord {
  id: string;
  userId: string | null;
  subject: string;
  /** Chỉ lưu 5 điểm gốc IPIP (E, A, C, ES, O) — KHÔNG lưu thừa N hay điểm 0–100. */
  rawScores: BigFiveRawScores;
  answered: number;
  status: BigFiveResultStatus;
  validityNote: string | null;
  answers: Record<string, number> | null;
  assessmentVersion: string;
  scoringModelVersion: string;
  completedAt: string;
}
