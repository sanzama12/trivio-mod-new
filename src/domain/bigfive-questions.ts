/**
 * QUESTION BANK — IPIP-BFM-50 (50-item IPIP representation of Goldberg's 1992 Big-Five Factor Markers)
 *
 * Nguồn gốc tiếng Anh & khóa chấm điểm chính thức (Public Domain):
 * - International Personality Item Pool (IPIP): https://ipip.ori.org/
 * - Bộ câu hỏi mẫu 50 mục: https://ipip.ori.org/new_ipip-50-item-scale.htm
 * - Khóa chấm điểm 10 câu/nhóm: https://ipip.ori.org/newBigFive5broadKey.htm
 * - Hướng dẫn tính điểm: https://ipip.ori.org/newScoringInstructions.htm
 *
 * Cơ cấu chính xác theo tài liệu gốc:
 * - 50 câu, 5 nhóm gốc (10 câu/nhóm): E (Extraversion), A (Agreeableness), C (Conscientiousness),
 *   ES (Emotional Stability -> chuyển đổi sang N = 60 - ES khi hiển thị OCEAN), O (Intellect/Imagination).
 * - Đúng 26 câu thuận (+) và 24 câu nghịch (-).
 * - Phiên bản tiếng Việt được TriOVO dịch & điều chỉnh cho học sinh THPT Việt Nam;
 *   hiện CHƯA qua kiểm định chuẩn hóa tâm lý học trên quần thể học sinh Việt Nam.
 */

export type IpipRawFactor = "E" | "A" | "C" | "ES" | "O";
export type ScoringDirection = "+" | "-";

export const BIGFIVE_ASSESSMENT_VERSION = "ipip-bfm-50-vi-v1";
export const BIGFIVE_SCORING_VERSION = "ipip-bfm-50-sum-10-50-v1";

export const BIGFIVE_ITEM_COUNT = 50;
export const BIGFIVE_ITEMS_PER_TRAIT = 10;
export const BIGFIVE_RAW_MIN = 10;
export const BIGFIVE_RAW_MAX = 50;
export const BIGFIVE_RAW_MIDPOINT = 30;

export const IPIP_HOME_URL = "https://ipip.ori.org/";
export const IPIP_SCALE_50_URL = "https://ipip.ori.org/new_ipip-50-item-scale.htm";
export const IPIP_KEY_URL = "https://ipip.ori.org/newBigFive5broadKey.htm";
export const IPIP_SCORING_URL = "https://ipip.ori.org/newScoringInstructions.htm";
export const IPIP_INTERPRET_URL = "https://ipip.ori.org/InterpretingIndividualIPIPScaleScores.htm";
export const IPIP_NORMS_URL = "https://ipip.ori.org/newNorms.htm";
export const IPIP_PERMISSION_URL = "https://ipip.ori.org/newPermission.htm";
export const IPIP_TRANSLATIONS_URL = "https://ipip.ori.org/newItemTranslations.htm";
export const IPIP_VALIDITY_URL = "https://ipip.ori.org/newValidity.htm";
export const IPIP_CITATION_URL = "https://ipip.ori.org/newCitation.htm";
export const BIGFIVE_RIASEC_META_URL = "https://doi.org/10.1177/1069072718780447";

export interface BigFiveQuestionItem {
  /** ID ổn định gắn cứng với câu hỏi, không phụ thuộc thứ tự hiển thị. */
  readonly id: string;
  /** Số thứ tự tham chiếu (1..50) theo bộ câu hỏi mẫu trên ipip.ori.org/new_ipip-50-item-scale.htm. */
  readonly order: number;
  /** Nhóm gốc của IPIP-BFM-50: E, A, C, ES (Emotional Stability), O (Intellect/Imagination). */
  readonly factor: IpipRawFactor;
  /** Hướng chấm điểm chính thức: '+' (thuận) hoặc '-' (nghịch, 6 - điểm chọn). */
  readonly direction: ScoringDirection;
  /** Nội dung tiếng Việt tự nhiên, không dẫn dắt, phù hợp học sinh THPT. */
  readonly text: string;
  /** Nguyên văn tiếng Anh từ IPIP-BFM-50 (Goldberg, 1992). */
  readonly englishText: string;
}

export const BIGFIVE_ANSWERS = [
  { value: 1, label: "Hoàn toàn không đúng với tôi" },
  { value: 2, label: "Khá không đúng với tôi" },
  { value: 3, label: "Trung lập" },
  { value: 4, label: "Khá đúng với tôi" },
  { value: 5, label: "Hoàn toàn đúng với tôi" },
] as const;

export const BIGFIVE_QUESTIONS: readonly BigFiveQuestionItem[] = [
  {
    id: "BFM-01",
    order: 1,
    factor: "E",
    direction: "+",
    text: "Tôi thường là người khuấy động không khí trong các buổi tụ họp.",
    englishText: "Am the life of the party.",
  },
  {
    id: "BFM-02",
    order: 2,
    factor: "A",
    direction: "-",
    text: "Tôi ít bận tâm đến người khác.",
    englishText: "Feel little concern for others.",
  },
  {
    id: "BFM-03",
    order: 3,
    factor: "C",
    direction: "+",
    text: "Tôi luôn chuẩn bị kỹ lưỡng trước mọi việc.",
    englishText: "Am always prepared.",
  },
  {
    id: "BFM-04",
    order: 4,
    factor: "ES",
    direction: "-",
    text: "Tôi dễ cảm thấy căng thẳng.",
    englishText: "Get stressed out easily.",
  },
  {
    id: "BFM-05",
    order: 5,
    factor: "O",
    direction: "+",
    text: "Tôi có vốn từ vựng phong phú.",
    englishText: "Have a rich vocabulary.",
  },
  {
    id: "BFM-06",
    order: 6,
    factor: "E",
    direction: "-",
    text: "Tôi không nói nhiều.",
    englishText: "Don't talk a lot.",
  },
  {
    id: "BFM-07",
    order: 7,
    factor: "A",
    direction: "+",
    text: "Tôi quan tâm và muốn tìm hiểu về mọi người.",
    englishText: "Am interested in people.",
  },
  {
    id: "BFM-08",
    order: 8,
    factor: "C",
    direction: "-",
    text: "Tôi thường để đồ đạc cá nhân bừa bãi xung quanh.",
    englishText: "Leave my belongings around.",
  },
  {
    id: "BFM-09",
    order: 9,
    factor: "ES",
    direction: "+",
    text: "Phần lớn thời gian tôi cảm thấy thoải mái, thư giãn.",
    englishText: "Am relaxed most of the time.",
  },
  {
    id: "BFM-10",
    order: 10,
    factor: "O",
    direction: "-",
    text: "Tôi gặp khó khăn khi tiếp thu những ý tưởng trừu tượng.",
    englishText: "Have difficulty understanding abstract ideas.",
  },
  {
    id: "BFM-11",
    order: 11,
    factor: "E",
    direction: "+",
    text: "Tôi cảm thấy thoải mái khi ở bên nhiều người.",
    englishText: "Feel comfortable around people.",
  },
  {
    id: "BFM-12",
    order: 12,
    factor: "A",
    direction: "-",
    text: "Tôi có lúc nói lời xúc phạm người khác.",
    englishText: "Insult people.",
  },
  {
    id: "BFM-13",
    order: 13,
    factor: "C",
    direction: "+",
    text: "Tôi chú ý đến từng chi tiết nhỏ.",
    englishText: "Pay attention to details.",
  },
  {
    id: "BFM-14",
    order: 14,
    factor: "ES",
    direction: "-",
    text: "Tôi hay lo lắng về nhiều chuyện.",
    englishText: "Worry about things.",
  },
  {
    id: "BFM-15",
    order: 15,
    factor: "O",
    direction: "+",
    text: "Tôi có trí tưởng tượng phong phú và sống động.",
    englishText: "Have a vivid imagination.",
  },
  {
    id: "BFM-16",
    order: 16,
    factor: "E",
    direction: "-",
    text: "Tôi thường chọn đứng phía sau thay vì nổi bật.",
    englishText: "Keep in the background.",
  },
  {
    id: "BFM-17",
    order: 17,
    factor: "A",
    direction: "+",
    text: "Tôi dễ đồng cảm với cảm xúc của người khác.",
    englishText: "Sympathize with others' feelings.",
  },
  {
    id: "BFM-18",
    order: 18,
    factor: "C",
    direction: "-",
    text: "Tôi hay làm mọi thứ trở nên lộn xộn.",
    englishText: "Make a mess of things.",
  },
  {
    id: "BFM-19",
    order: 19,
    factor: "ES",
    direction: "+",
    text: "Tôi hiếm khi cảm thấy buồn bã, chán nản.",
    englishText: "Seldom feel blue.",
  },
  {
    id: "BFM-20",
    order: 20,
    factor: "O",
    direction: "-",
    text: "Tôi không hứng thú với các ý tưởng trừu tượng.",
    englishText: "Am not interested in abstract ideas.",
  },
  {
    id: "BFM-21",
    order: 21,
    factor: "E",
    direction: "+",
    text: "Tôi thường là người chủ động bắt chuyện.",
    englishText: "Start conversations.",
  },
  {
    id: "BFM-22",
    order: 22,
    factor: "A",
    direction: "-",
    text: "Tôi không quan tâm đến vấn đề của người khác.",
    englishText: "Am not interested in other people's problems.",
  },
  {
    id: "BFM-23",
    order: 23,
    factor: "C",
    direction: "+",
    text: "Tôi thường giải quyết ngay các công việc cần làm.",
    englishText: "Get chores done right away.",
  },
  {
    id: "BFM-24",
    order: 24,
    factor: "ES",
    direction: "-",
    text: "Tôi dễ bị xao động hoặc bất an.",
    englishText: "Am easily disturbed.",
  },
  {
    id: "BFM-25",
    order: 25,
    factor: "O",
    direction: "+",
    text: "Tôi thường nảy ra những ý tưởng hay.",
    englishText: "Have excellent ideas.",
  },
  {
    id: "BFM-26",
    order: 26,
    factor: "E",
    direction: "-",
    text: "Tôi thường không có nhiều điều để nói.",
    englishText: "Have little to say.",
  },
  {
    id: "BFM-27",
    order: 27,
    factor: "A",
    direction: "+",
    text: "Tôi là người mềm lòng và dễ xúc động trước người khác.",
    englishText: "Have a soft heart.",
  },
  {
    id: "BFM-28",
    order: 28,
    factor: "C",
    direction: "-",
    text: "Tôi thường quên cất đồ vật về đúng vị trí cũ.",
    englishText: "Often forget to put things back in their proper place.",
  },
  {
    id: "BFM-29",
    order: 29,
    factor: "ES",
    direction: "-",
    text: "Tôi dễ bị bực dọc hoặc buồn bực.",
    englishText: "Get upset easily.",
  },
  {
    id: "BFM-30",
    order: 30,
    factor: "O",
    direction: "-",
    text: "Tôi không có trí tưởng tượng tốt.",
    englishText: "Do not have a good imagination.",
  },
  {
    id: "BFM-31",
    order: 31,
    factor: "E",
    direction: "+",
    text: "Tôi trò chuyện với nhiều người khác nhau trong các buổi gặp gỡ.",
    englishText: "Talk to a lot of different people at parties.",
  },
  {
    id: "BFM-32",
    order: 32,
    factor: "A",
    direction: "-",
    text: "Tôi không thực sự quan tâm đến mọi người xung quanh.",
    englishText: "Am not really interested in others.",
  },
  {
    id: "BFM-33",
    order: 33,
    factor: "C",
    direction: "+",
    text: "Tôi thích sự gọn gàng và có trật tự.",
    englishText: "Like order.",
  },
  {
    id: "BFM-34",
    order: 34,
    factor: "ES",
    direction: "-",
    text: "Tâm trạng của tôi thay đổi khá nhiều.",
    englishText: "Change my mood a lot.",
  },
  {
    id: "BFM-35",
    order: 35,
    factor: "O",
    direction: "+",
    text: "Tôi tiếp thu và nắm bắt vấn đề nhanh.",
    englishText: "Am quick to understand things.",
  },
  {
    id: "BFM-36",
    order: 36,
    factor: "E",
    direction: "-",
    text: "Tôi không thích thu hút sự chú ý về phía mình.",
    englishText: "Don't like to draw attention to myself.",
  },
  {
    id: "BFM-37",
    order: 37,
    factor: "A",
    direction: "+",
    text: "Tôi sẵn sàng dành thời gian giúp đỡ người khác.",
    englishText: "Take time out for others.",
  },
  {
    id: "BFM-38",
    order: 38,
    factor: "C",
    direction: "-",
    text: "Tôi có xu hướng né tránh hoặc trì hoãn nhiệm vụ của mình.",
    englishText: "Shirk my duties.",
  },
  {
    id: "BFM-39",
    order: 39,
    factor: "ES",
    direction: "-",
    text: "Tâm trạng của tôi thường xuyên lên xuống thất thường.",
    englishText: "Have frequent mood swings.",
  },
  {
    id: "BFM-40",
    order: 40,
    factor: "O",
    direction: "+",
    text: "Tôi thường sử dụng những từ ngữ nâng cao hoặc chuyên sâu.",
    englishText: "Use difficult words.",
  },
  {
    id: "BFM-41",
    order: 41,
    factor: "E",
    direction: "+",
    text: "Tôi không ngại trở thành tâm điểm của sự chú ý.",
    englishText: "Don't mind being the center of attention.",
  },
  {
    id: "BFM-42",
    order: 42,
    factor: "A",
    direction: "+",
    text: "Tôi dễ cảm nhận được cảm xúc của người khác.",
    englishText: "Feel others' emotions.",
  },
  {
    id: "BFM-43",
    order: 43,
    factor: "C",
    direction: "+",
    text: "Tôi làm việc và sinh hoạt theo lịch trình rõ ràng.",
    englishText: "Follow a schedule.",
  },
  {
    id: "BFM-44",
    order: 44,
    factor: "ES",
    direction: "-",
    text: "Tôi dễ cảm thấy khó chịu hoặc cáu kỉnh.",
    englishText: "Get irritated easily.",
  },
  {
    id: "BFM-45",
    order: 45,
    factor: "O",
    direction: "+",
    text: "Tôi dành thời gian suy ngẫm sâu về các sự việc.",
    englishText: "Spend time reflecting on things.",
  },
  {
    id: "BFM-46",
    order: 46,
    factor: "E",
    direction: "-",
    text: "Tôi thường ít nói khi ở cạnh người lạ.",
    englishText: "Am quiet around strangers.",
  },
  {
    id: "BFM-47",
    order: 47,
    factor: "A",
    direction: "+",
    text: "Tôi giúp mọi người xung quanh cảm thấy thoải mái.",
    englishText: "Make people feel at ease.",
  },
  {
    id: "BFM-48",
    order: 48,
    factor: "C",
    direction: "+",
    text: "Tôi cẩn trọng và đặt yêu cầu kỹ lưỡng trong công việc.",
    englishText: "Am exacting in my work.",
  },
  {
    id: "BFM-49",
    order: 49,
    factor: "ES",
    direction: "-",
    text: "Tôi thường xuyên cảm thấy buồn bã, chán nản.",
    englishText: "Often feel blue.",
  },
  {
    id: "BFM-50",
    order: 50,
    factor: "O",
    direction: "+",
    text: "Tôi luôn tràn đầy ý tưởng mới.",
    englishText: "Am full of ideas.",
  },
] as const;

export const BIGFIVE_QUESTION_BY_ID: ReadonlyMap<string, BigFiveQuestionItem> = new Map(
  BIGFIVE_QUESTIONS.map((q) => [q.id, q]),
);
