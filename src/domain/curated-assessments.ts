/**
 * Bộ 2 bài trắc nghiệm mở quốc tế đã chọn lọc bổ trợ cho Holland RIASEC (60 câu):
 * 1) Tính cách Big Five (Mini-IPIP · 20 câu — Donnellan et al., 2006 · IPIP Public Domain)
 * 2) Đánh giá Năng lực Học thuật & Tiêu chí Chọn trường (24 câu — theo khung O*NET® Skills & Work Values CC-BY 4.0)
 *
 * Nguyên tắc bắt buộc:
 * - Giữ nguyên khoá đảo điểm chuẩn (reverse-scored items) với Mini-IPIP.
 * - Phát hiện hồ sơ phẳng (flat profile) khi người làm chọn cùng mức cho mọi câu — không tự ép xếp hạng.
 * - Chỉ quy chiếu tham khảo sang các nhóm ngành (`groupId`) có thật trong PostgreSQL của TriOVO, tuyệt đối không tự chế trường/ngành.
 */

export type CuratedAssessmentSlug = "big-five" | "nang-luc-chon-truong";

export interface CuratedQuestion {
  id: string;
  dimension: string;
  text: string;
  reverse?: boolean;
}

export interface CuratedDimension {
  id: string;
  code: string;
  label: string;
  englishName: string;
  colorClass: string;
  badgeClass: string;
  highSummary: string;
  lowSummary: string;
  universityFitHint: string;
  /** Liên kết tham khảo tới các mã nhóm ngành thực tế trong PostgreSQL của TriOVO theo thứ tự ưu tiên 3:2:1 */
  relatedGroupIds: readonly string[];
}

export interface CuratedAssessment {
  slug: CuratedAssessmentSlug;
  orderLabel: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  minutes: string;
  instruction: string;
  sourceName: string;
  sourceUrl: string;
  methodologyNote: string;
  options: readonly { value: number; label: string }[];
  dimensions: readonly CuratedDimension[];
  questions: readonly CuratedQuestion[];
}

export interface ScoredDimensionResult {
  dimension: CuratedDimension;
  /** Điểm trung bình thang 1.00 – 5.00 */
  mean: number;
  /** Điểm chuẩn hoá thang 0 – 100 */
  percent: number;
}

export interface CuratedAssessmentResult {
  slug: CuratedAssessmentSlug;
  completedAt: string;
  answered: number;
  isFlatProfile: boolean;
  scores: ScoredDimensionResult[];
  topDimensions: ScoredDimensionResult[];
  recommendedGroupScores: Array<{ groupId: string; score: number }>;
}

/** Sắp xếp xen kẽ các câu của từng chiều để người làm không đoán trước nhóm chấm điểm. */
function interleaveQuestions(
  groups: ReadonlyArray<{ dimension: string; items: ReadonlyArray<{ text: string; reverse?: boolean }> }>,
): CuratedQuestion[] {
  const maxLen = Math.max(...groups.map((g) => g.items.length));
  const out: CuratedQuestion[] = [];
  for (let i = 0; i < maxLen; i++) {
    for (const g of groups) {
      const item = g.items[i];
      if (item) {
        out.push({
          id: `${g.dimension}${i + 1}`,
          dimension: g.dimension,
          text: item.text,
          reverse: Boolean(item.reverse),
        });
      }
    }
  }
  return out;
}

export const BIG_FIVE_ASSESSMENT: CuratedAssessment = {
  slug: "big-five",
  orderLabel: "Bài 02",
  title: "Trắc nghiệm Tính cách Big Five (Mini-IPIP)",
  shortTitle: "Tính cách Big Five",
  subtitle:
    "20 câu chuẩn quốc tế giúp nhận diện phong cách tự học, làm việc nhóm và môi trường đại học giúp bạn phát huy tốt nhất.",
  minutes: "3–5 phút",
  instruction:
    "Hãy chọn mức độ mỗi câu mô tả đúng về bạn ở hiện tại (không chọn theo hình mẫu bạn mong muốn trở thành).",
  sourceName: "Mini-IPIP · Donnellan, Oswald, Baird & Lucas (2006) · International Personality Item Pool (Public Domain)",
  sourceUrl: "https://ipip.ori.org/MiniIPIPKey.htm",
  methodologyNote:
    "20 mục chuẩn Mini-IPIP với khoá đảo điểm gốc (9 câu thuận, 11 câu đảo chiều theo Donnellan et al., 2006). Bản dịch tiếng Việt phục vụ tự khám phá phong cách học tập, không phải chẩn đoán tâm lý lâm sàng hay điều kiện xét tuyển.",
  options: [
    { value: 0, label: "Rất không giống tôi" },
    { value: 1, label: "Không giống tôi" },
    { value: 2, label: "Trung lập" },
    { value: 3, label: "Giống tôi" },
    { value: 4, label: "Rất giống tôi" },
  ],
  dimensions: [
    {
      id: "O",
      code: "O",
      label: "Cởi mở học thuật & Sáng tạo",
      englishName: "Openness / Intellect",
      colorClass: "bg-riasec-i",
      badgeClass: "border-[#287E29]/25 bg-[#E8FAE8] text-[#1D6320]",
      highSummary: "Ưa khám phá ý tưởng trừu tượng, tư duy liên ngành, sáng tạo và học hỏi công nghệ hoặc góc nhìn mới.",
      lowSummary: "Ưa kiến thức thực tiễn, rõ ràng, áp dụng trực tiếp vào công việc cụ thể thay vì lý thuyết trừu tượng.",
      universityFitHint: "Hợp các trường có định hướng nghiên cứu, đổi mới sáng tạo, thiết kế hoặc chương trình liên ngành/quốc tế.",
      relatedGroupIds: ["cntt", "nghe-thuat", "xa-hoi"],
    },
    {
      id: "C",
      code: "C",
      label: "Tận tâm & Kỷ luật tự học",
      englishName: "Conscientiousness",
      colorClass: "bg-riasec-r",
      badgeClass: "border-[#0F4F50]/25 bg-[#0F4F50]/10 text-[#073A3B]",
      highSummary: "Làm việc có kế hoạch, ngăn nắp, bền bỉ với lộ trình học tập dài hạn và yêu cầu độ chính xác cao.",
      lowSummary: "Linh hoạt, ứng biến nhanh theo tình huống nhưng cần chú ý rèn thói quen quản lý tiến độ học kỳ.",
      universityFitHint: "Phát huy mạnh ở các trường có chương trình đào tạo chuyên sâu, khối lượng học thuật và thực hành chuẩn mực.",
      relatedGroupIds: ["y-duoc", "ky-thuat", "kinh-te"],
    },
    {
      id: "E",
      code: "E",
      label: "Hướng ngoại & Năng động",
      englishName: "Extraversion",
      colorClass: "bg-riasec-e",
      badgeClass: "border-[#FF6531]/30 bg-[#FFF4EE] text-[#A3340B]",
      highSummary: "Nạp năng lượng từ giao tiếp, thuyết trình, hoạt động CLB sinh viên và kết nối mạng lưới rộng.",
      lowSummary: "Tập trung tốt trong không gian yên tĩnh, làm việc độc lập hoặc trao đổi sâu trong nhóm nhỏ.",
      universityFitHint: "Hợp môi trường đại học sôi nổi phong trào sinh viên, thực tập doanh nghiệp sớm, kinh doanh & truyền thông.",
      relatedGroupIds: ["kinh-te", "xa-hoi", "giao-duc"],
    },
    {
      id: "A",
      code: "A",
      label: "Hòa hợp & Thấu cảm",
      englishName: "Agreeableness",
      colorClass: "bg-riasec-s",
      badgeClass: "border-[#41A336]/30 bg-[#F0FDF0] text-[#236B24]",
      highSummary: "Lắng nghe, đồng cảm, ưu tiên tinh thần hợp tác nhóm và tạo giá trị tích cực cho cộng đồng.",
      lowSummary: "Thẳng thắn, khách quan, sẵn sàng phản biện độc lập dựa trên lý lẽ và dữ kiện.",
      universityFitHint: "Hợp môi trường đào tạo nhân văn, y tế chăm sóc sức khoẻ, sư phạm và công tác cộng đồng.",
      relatedGroupIds: ["giao-duc", "y-duoc", "xa-hoi"],
    },
    {
      id: "N",
      code: "N",
      label: "Nhạy cảm cảm xúc",
      englishName: "Emotional Sensitivity",
      colorClass: "bg-riasec-c",
      badgeClass: "border-[#526B70]/25 bg-[#EEF3F4] text-[#334B50]",
      highSummary: "Nhạy bén trước áp lực và thay đổi; nên ưu tiên môi trường đại học có cố vấn học tập và hỗ trợ sinh viên sát sao.",
      lowSummary: "Bình tĩnh, ổn định trước áp lực thi cử, đồ án hoặc môi trường cạnh tranh cường độ cao.",
      universityFitHint: "Giúp bạn cân nhắc mức độ áp lực học thuật, quy mô lớp học và dịch vụ đồng hành sinh viên của từng trường.",
      relatedGroupIds: ["nghe-thuat", "nong-lam", "cntt"],
    },
  ],
  questions: interleaveQuestions([
    {
      dimension: "E",
      items: [
        { text: "Tôi thường là người khuấy động không khí trong các buổi gặp gỡ tập thể." },
        { text: "Tôi ít nói khi ở trong đám đông chưa quen biết.", reverse: true },
        { text: "Tôi dễ dàng bắt chuyện với nhiều người khác nhau tại các hoạt động chung." },
        { text: "Tôi thích đứng ở hậu trường hơn là trở thành tâm điểm chú ý.", reverse: true },
      ],
    },
    {
      dimension: "A",
      items: [
        { text: "Tôi dễ đồng cảm với cảm xúc và hoàn cảnh của người xung quanh." },
        { text: "Tôi ít khi bận tâm tới những vấn đề riêng của người khác.", reverse: true },
        { text: "Tôi nhận ra khá nhanh khi bạn bè xung quanh đang buồn hoặc lo lắng." },
        { text: "Tôi thường giữ khoảng cách với chuyện cảm xúc của người khác.", reverse: true },
      ],
    },
    {
      dimension: "C",
      items: [
        { text: "Tôi giải quyết sớm các bài tập và công việc cần hoàn thành thay vì để sát hạn." },
        { text: "Tôi hay quên cất đồ đạc, tài liệu về đúng vị trí cũ.", reverse: true },
        { text: "Tôi thích sự ngăn nắp, có trật tự rõ ràng trong học tập và công việc." },
        { text: "Tôi đôi khi làm kế hoạch hoặc góc làm việc trở nên lộn xộn.", reverse: true },
      ],
    },
    {
      dimension: "N",
      items: [
        { text: "Tâm trạng của tôi khá dễ lên xuống khi gặp áp lực bất ngờ." },
        { text: "Phần lớn thời gian tôi cảm thấy thư thái và giữ được bình tĩnh.", reverse: true },
        { text: "Tôi dễ thấy căng thẳng hoặc bồn chồn trước các kỳ kiểm tra quan trọng." },
        { text: "Tôi hiếm khi cảm thấy xuống tinh thần lâu dài.", reverse: true },
      ],
    },
    {
      dimension: "O",
      items: [
        { text: "Tôi có trí tưởng tượng phong phú và thích liên tưởng các ý tưởng mới." },
        { text: "Tôi không mấy hứng thú với các cuộc thảo luận mang tính học thuật trừu tượng.", reverse: true },
        { text: "Tôi gặp khó khăn khi phải hình dung các khái niệm quá trừu tượng.", reverse: true },
        { text: "Tôi cảm thấy trí tưởng tượng của mình không thật sự dồi dào.", reverse: true },
      ],
    },
  ]),
};

export const APTITUDE_SCHOOL_FIT_ASSESSMENT: CuratedAssessment = {
  slug: "nang-luc-chon-truong",
  orderLabel: "Bài 03",
  title: "Đánh giá Năng lực Học thuật & Tiêu chí Chọn trường",
  shortTitle: "Năng lực & Chọn trường",
  subtitle:
    "24 câu theo khung kỹ năng & giá trị môi trường O*NET® giúp đối chiếu thế mạnh tự nhận thức với loại hình trường và khối ngành đào tạo.",
  minutes: "4–6 phút",
  instruction:
    "Đánh giá mức độ tự tin và mức độ phù hợp của từng năng lực / tiêu chí môi trường đại học đối với bản thân bạn.",
  sourceName: "Khung Kỹ năng Cốt lõi & Giá trị Môi trường · O*NET® Skills (2.A) & Work Values (1.B.2) · CC-BY 4.0",
  sourceUrl: "https://www.onetonline.org/find/descriptor/browse/2.A",
  methodologyNote:
    "24 câu tự đánh giá theo 6 nhóm kỹ năng học thuật và tiêu chí môi trường học tập dựa trên khung phân loại mở O*NET®. Đây là công cụ tự phản tư giúp lọc trường & ngành tham khảo, không thay thế điểm thi tuyển sinh.",
  options: [
    { value: 0, label: "Hoàn toàn chưa hợp" },
    { value: 1, label: "Ít phù hợp" },
    { value: 2, label: "Mức trung bình" },
    { value: 3, label: "Khá mạnh / Phù hợp" },
    { value: 4, label: "Rất mạnh / Ưu tiên cao" },
  ],
  dimensions: [
    {
      id: "Q",
      code: "Q",
      label: "Tư duy Định lượng & Phân tích Logic",
      englishName: "Quantitative & Analytical Reasoning",
      colorClass: "bg-riasec-i",
      badgeClass: "border-[#287E29]/25 bg-[#E8FAE8] text-[#1D6320]",
      highSummary: "Mạnh về làm việc với con số, mô hình logic, thuật toán, thống kê và phân tích nguyên nhân – hệ quả.",
      lowSummary: "Ít thiên về tính toán nặng; phát huy tốt hơn ở các học phần định tính, ngôn ngữ hoặc sáng tạo trực quan.",
      universityFitHint: "Ưu tiên các trường mạnh về CNTT, Khoa học dữ liệu, Kỹ thuật công nghệ và Kinh tế định lượng – Tài chính.",
      relatedGroupIds: ["cntt", "ky-thuat", "kinh-te"],
    },
    {
      id: "V",
      code: "V",
      label: "Ngôn ngữ, Lập luận & Truyền đạt",
      englishName: "Verbal & Academic Communication",
      colorClass: "bg-riasec-a",
      badgeClass: "border-[#E14D2A]/25 bg-[#FFF1ED] text-[#B93819]",
      highSummary: "Tự tin đọc hiểu tài liệu dài, viết luận sắc bén, học ngoại ngữ, tranh biện và truyền tải thông điệp.",
      lowSummary: "Thích thể hiện qua sản phẩm kỹ thuật hoặc số liệu cụ thể hơn là viết lách và thuyết trình dài.",
      universityFitHint: "Hợp các trường mạnh về Luật, Báo chí – Truyền thông, Ngoại ngữ, Quan hệ quốc tế, Sư phạm và Kinh doanh.",
      relatedGroupIds: ["xa-hoi", "giao-duc", "kinh-te"],
    },
    {
      id: "T",
      code: "T",
      label: "Thực hành Kỹ thuật & Tư duy Không gian",
      englishName: "Technical, Lab & Spatial Execution",
      colorClass: "bg-riasec-r",
      badgeClass: "border-[#0F4F50]/25 bg-[#0F4F50]/10 text-[#073A3B]",
      highSummary: "Nhạy bén với bản vẽ, cấu trúc không gian, thiết bị phòng thí nghiệm, xưởng thực hành và tạo mẫu thực tế.",
      lowSummary: "Thích môi trường làm việc văn phòng, nghiên cứu bàn giấy hoặc trao đổi ý tưởng hơn thao tác thiết bị.",
      universityFitHint: "Hợp các trường Bách khoa, Kỹ thuật công nghệ, Kiến trúc – Thiết kế và Nông Lâm – Sinh học ứng dụng.",
      relatedGroupIds: ["ky-thuat", "nghe-thuat", "nong-lam"],
    },
    {
      id: "P",
      code: "P",
      label: "Tương tác Con người & Chăm sóc Xã hội",
      englishName: "Social Perceptiveness & Care",
      colorClass: "bg-riasec-s",
      badgeClass: "border-[#41A336]/30 bg-[#F0FDF0] text-[#236B24]",
      highSummary: "Kiên nhẫn hướng dẫn, thấu hiểu tâm lý, mong muốn công việc tạo tác động trực tiếp tới sức khoẻ và sự phát triển của người khác.",
      lowSummary: "Thích làm việc với hệ thống, dữ liệu hoặc sản phẩm độc lập hơn là xử lý tình huống con người liên tục.",
      universityFitHint: "Hợp các trường Y Dược, Đại học Sư phạm, Tâm lý – Giáo dục và Công tác xã hội.",
      relatedGroupIds: ["y-duoc", "giao-duc", "xa-hoi"],
    },
    {
      id: "M",
      code: "M",
      label: "Tổ chức, Quản trị & Thực chiến Dự án",
      englishName: "Coordination, Initiative & Enterprise",
      colorClass: "bg-riasec-e",
      badgeClass: "border-[#FF6531]/30 bg-[#FFF4EE] text-[#A3340B]",
      highSummary: "Chủ động lập kế hoạch, phân bổ nguồn lực, dẫn dắt nhóm và hứng thú với bài toán kinh doanh thực tế.",
      lowSummary: "Thích đào sâu chuyên môn cá nhân hơn là điều phối nhân sự và quản lý tiến độ tập thể.",
      universityFitHint: "Hợp các trường Kinh tế, Thương mại, Quản trị và các đại học liên kết chặt với doanh nghiệp thực tập.",
      relatedGroupIds: ["kinh-te", "cntt", "xa-hoi"],
    },
    {
      id: "S",
      code: "S",
      label: "Chuẩn mực Hệ thống & Bền vững Tài chính",
      englishName: "Structured Academic & Cost Sustainability",
      colorClass: "bg-riasec-c",
      badgeClass: "border-[#526B70]/25 bg-[#EEF3F4] text-[#334B50]",
      highSummary: "Coi trọng lộ trình đào tạo bài bản, bằng cấp chuẩn mực lâu đời và mức học phí phù hợp bền vững với gia đình.",
      lowSummary: "Sẵn sàng ưu tiên trải nghiệm môi trường mới, cơ sở vật chất hiện đại hoặc chương trình quốc tế chi phí cao hơn.",
      universityFitHint: "Điểm cao gợi ý ưu tiên tham khảo nhóm trường Công lập truyền thống; điểm vừa/mở rộng gợi ý đối chiếu thêm Tư thục & Quốc tế.",
      relatedGroupIds: ["kinh-te", "giao-duc", "ky-thuat"],
    },
  ],
  questions: interleaveQuestions([
    {
      dimension: "Q",
      items: [
        { text: "Tôi nắm bắt nhanh các quy luật toán học, xác suất thống kê hoặc biểu đồ dữ liệu." },
        { text: "Khi gặp bài toán phức tạp, tôi thích tách nhỏ thành các bước logic rõ ràng để giải quyết." },
        { text: "Tôi thấy thoải mái khi làm việc với bảng tính, công thức hoặc tư duy lập trình." },
        { text: "Tôi thích kiểm chứng nhận định bằng con số và dữ kiện đo lường được." },
      ],
    },
    {
      dimension: "V",
      items: [
        { text: "Tôi diễn đạt ý tưởng bằng lời nói hoặc bài viết mạch lạc, dễ thuyết phục người nghe." },
        { text: "Tôi có khả năng đọc lướt tài liệu dài và tóm tắt nhanh luận điểm cốt lõi." },
        { text: "Tôi hứng thú học ngoại ngữ, phân tích văn bản hoặc tìm hiểu văn hoá – xã hội." },
        { text: "Trong làm việc nhóm, tôi thường đảm nhận phần trình bày hoặc biên tập nội dung." },
      ],
    },
    {
      dimension: "T",
      items: [
        { text: "Tôi dễ hình dung cấu trúc 3 chiều, bố cục thiết kế hoặc nguyên lý vận hành của thiết bị." },
        { text: "Tôi học nhanh hơn khi được trực tiếp làm thí nghiệm, thực hành xưởng hoặc vẽ phác thảo." },
        { text: "Tôi chú ý kỹ tới chi tiết kỹ thuật, độ bền hoặc tính thẩm mỹ của một sản phẩm thực tế." },
        { text: "Tôi thích các học phần có đồ án chế tạo, khảo sát thực địa hoặc studio thiết kế." },
      ],
    },
    {
      dimension: "P",
      items: [
        { text: "Mọi người thường tìm đến tôi khi cần người lắng nghe hoặc giải thích phần bài khó." },
        { text: "Tôi kiên nhẫn khi hướng dẫn, hỗ trợ người khác từng bước tiến bộ." },
        { text: "Tôi muốn ngành học tương lai đóng góp trực tiếp vào sức khoẻ, giáo dục hoặc phúc lợi cộng đồng." },
        { text: "Tôi giữ được sự bình tĩnh và chu đáo khi chăm sóc, hỗ trợ người đang gặp khó khăn." },
      ],
    },
    {
      dimension: "M",
      items: [
        { text: "Tôi chủ động đứng ra phân chia đầu việc và giữ nhịp tiến độ khi làm dự án nhóm." },
        { text: "Tôi muốn học ở môi trường đại học có nhiều cuộc thi khởi nghiệp, CLB và kỳ thực tập doanh nghiệp." },
        { text: "Tôi hứng thú tìm hiểu cách một tổ chức vận hành, tối ưu chi phí và mở rộng thị trường." },
        { text: "Tôi thích môi trường khuyến khích sinh viên tự đề xuất dự án mới." },
      ],
    },
    {
      dimension: "S",
      items: [
        { text: "Mức học phí hợp lý, ổn định trong suốt 4–6 năm là tiêu chí rất quan trọng khi tôi chọn trường." },
        { text: "Tôi yên tâm hơn với các trường có khung chương trình chuẩn mực, truyền thống đào tạo lâu năm." },
        { text: "Tôi làm việc hiệu quả khi trường công bố rõ quy chế học vụ, chuẩn đầu ra và lộ trình từng kỳ." },
        { text: "Tôi luôn đối chiếu kỹ học phí, học bổng và chi phí sinh hoạt trước khi đặt nguyện vọng." },
      ],
    },
  ]),
};

export const CURATED_ASSESSMENTS: readonly CuratedAssessment[] = [
  BIG_FIVE_ASSESSMENT,
  APTITUDE_SCHOOL_FIT_ASSESSMENT,
];

export function getCuratedAssessment(slug: string): CuratedAssessment | undefined {
  return CURATED_ASSESSMENTS.find((item) => item.slug === slug);
}

export function scoreCuratedAssessment(
  assessment: CuratedAssessment,
  answers: Record<string, number>,
): CuratedAssessmentResult | null {
  for (const q of assessment.questions) {
    const val = answers[q.id];
    if (!Number.isInteger(val) || val < 0 || val > 4) return null;
  }

  const rawValues = assessment.questions.map((q) => answers[q.id]);
  const allIdentical = rawValues.every((v) => v === rawValues[0]);

  const scores: ScoredDimensionResult[] = assessment.dimensions.map((dimension) => {
    const items = assessment.questions.filter((q) => q.dimension === dimension.id);
    const total = items.reduce((sum, q) => sum + (q.reverse ? 4 - answers[q.id] : answers[q.id]), 0);
    const meanZeroToFour = total / items.length;
    return {
      dimension,
      mean: Math.round((meanZeroToFour + 1) * 100) / 100,
      percent: Math.round(meanZeroToFour * 25 * 10) / 10,
    };
  });

  const isFlatProfile =
    allIdentical || scores.every((item) => item.percent === scores[0]?.percent);

  const sorted = [...scores].sort(
    (a, b) => b.percent - a.percent || a.dimension.label.localeCompare(b.dimension.label, "vi"),
  );

  const topDimensions = isFlatProfile ? [] : sorted.slice(0, 3);

  // Tính điểm tham khảo cho các nhóm ngành thực tế trong DB theo trọng số các chiều nổi bật
  const groupAccumulator = new Map<string, { weighted: number; maxWeight: number }>();
  if (!isFlatProfile) {
    // Đối với Big Five, trục N (Nhạy cảm cảm xúc) dùng để tư vấn môi trường hỗ trợ thay vì đẩy thẳng thứ hạng ngành học
    const rankingDimensions = sorted.filter(
      (item) => !(assessment.slug === "big-five" && item.dimension.id === "N"),
    );

    rankingDimensions.slice(0, 3).forEach((dimScore, dimRank) => {
      const dimMultiplier = 3 - dimRank; // 3, 2, 1
      dimScore.dimension.relatedGroupIds.forEach((groupId, groupIdx) => {
        const weight = dimMultiplier * (3 - Math.min(groupIdx, 2));
        const cur = groupAccumulator.get(groupId) ?? { weighted: 0, maxWeight: 0 };
        cur.weighted += dimScore.percent * weight;
        cur.maxWeight += weight;
        groupAccumulator.set(groupId, cur);
      });
    });
  }

  const recommendedGroupScores = [...groupAccumulator.entries()]
    .map(([groupId, { weighted, maxWeight }]) => ({
      groupId,
      score: Math.round((weighted / Math.max(1, maxWeight)) * 10) / 10,
    }))
    .sort((a, b) => b.score - a.score);

  return {
    slug: assessment.slug,
    completedAt: new Date().toISOString(),
    answered: assessment.questions.length,
    isFlatProfile,
    scores,
    topDimensions,
    recommendedGroupScores,
  };
}
