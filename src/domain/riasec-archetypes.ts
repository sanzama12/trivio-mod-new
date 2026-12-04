import type { RiasecType } from "./types";

export interface HollandGroupDisplayMeta {
  code: RiasecType;
  /** Nhãn ngắn hiển thị trên Bản đồ Holland, thẻ Top 3 và bảng xếp hạng. */
  shortName: string;
  /** Tên tiếng Anh chuẩn Holland. */
  englishName: string;
  /** Màu nền cột pastel trên Bản đồ Holland. */
  columnTint: string;
  /** Mô tả ngắn gọn, súc tích trong bảng "Xếp hạng nhóm sở thích". */
  tableTrait: string;
}

export const HOLLAND_MAP_META: Record<RiasecType, HollandGroupDisplayMeta> = {
  R: {
    code: "R",
    shortName: "Thực tế",
    englishName: "Realistic",
    columnTint: "#D4F7EC",
    tableTrait:
      "Thích hành động thực tiễn, làm việc trực tiếp với công cụ, máy móc, thiết bị kỹ thuật hoặc tạo ra sản phẩm hữu hình.",
  },
  I: {
    code: "I",
    shortName: "Nghiên cứu",
    englishName: "Investigative",
    columnTint: "#E0F6EE",
    tableTrait:
      "Thích quan sát, tìm hiểu bản chất khoa học, phân tích dữ liệu và giải quyết các vấn đề phức tạp bằng tư duy logic.",
  },
  A: {
    code: "A",
    shortName: "Nghệ thuật",
    englishName: "Artistic",
    columnTint: "#ECF2FF",
    tableTrait:
      "Giàu trí tưởng tượng, yêu cái đẹp, thích sáng tạo nội dung, thiết kế, âm nhạc và làm việc trong môi trường cởi mở.",
  },
  S: {
    code: "S",
    shortName: "Xã hội",
    englishName: "Social",
    columnTint: "#FCEEF5",
    tableTrait:
      "Thích lắng nghe, giảng dạy, tư vấn, chăm sóc sức khỏe và đồng hành giúp đỡ người khác phát triển.",
  },
  E: {
    code: "E",
    shortName: "Quản lý",
    englishName: "Enterprising",
    columnTint: "#FDEFE4",
    tableTrait:
      "Năng động, quyết đoán, thích thuyết phục, dẫn dắt đội nhóm, khởi xướng dự án và hướng tới mục tiêu kinh doanh.",
  },
  C: {
    code: "C",
    shortName: "Nghiệp vụ",
    englishName: "Conventional",
    columnTint: "#EEF2FA",
    tableTrait:
      "Cẩn trọng, có tổ chức, thích làm việc với con số, dữ liệu, hồ sơ và vận hành công việc theo quy trình chuẩn xác.",
  },
};

interface PrimaryArchetypeTemplate {
  title: string;
  leadIntro: string;
  environmentParagraph: string;
}

const PRIMARY_ARCHETYPES: Record<RiasecType, PrimaryArchetypeTemplate> = {
  R: {
    title: "Người Xây Dựng",
    leadIntro:
      "Bạn thuộc mẫu Người Xây Dựng thực tế, điềm tĩnh và chuộng hành động cụ thể hơn là những lý thuyết dài dòng. Bạn tìm thấy niềm vui khi tự tay lắp ráp, vận hành công cụ, xử lý kỹ thuật và nhìn thấy thành quả rõ ràng từ công sức của mình.",
    environmentParagraph:
      "Bạn phát huy tốt nhất trong môi trường học tập gắn liền với thực hành, phòng lab kỹ thuật, xưởng chế tạo hoặc dự án thực địa có mục tiêu cụ thể. Khi chọn ngành đại học, hãy ưu tiên các chương trình chú trọng kỹ năng ứng dụng thực tế, công nghệ – kỹ thuật, xây dựng, cơ điện tử hoặc vận hành hệ thống.",
  },
  I: {
    title: "Người Tư Duy",
    leadIntro:
      "Bạn thuộc mẫu Người Tư Duy độc lập, giàu tính tò mò khoa học và luôn muốn hiểu tận gốc rễ cách mọi thứ vận hành. Trước một bài toán khó, bạn có xu hướng quan sát dữ kiện, phân tích logic và kiểm chứng bằng lập luận chặt chẽ thay vì kết luận cảm tính.",
    environmentParagraph:
      "Bạn phù hợp với môi trường học thuật chuyên sâu, khuyến khích đặt câu hỏi, nghiên cứu dữ liệu, lập trình thuật toán hoặc giải quyết các bài toán khoa học – y sinh – công nghệ. Khi chọn ngành đại học, bạn sẽ rất hợp với những lĩnh vực đòi hỏi tư duy phân tích sắc bén và không ngừng khám phá tri thức mới.",
  },
  A: {
    title: "Người Sáng Tạo",
    leadIntro:
      "Bạn thuộc mẫu Người Sáng Tạo giàu cảm xúc thẩm mỹ, có góc nhìn độc đáo và luôn khao khát thể hiện ý tưởng theo cách riêng. Bạn nhạy bén với hình ảnh, ngôn từ, âm thanh hoặc trải nghiệm mới mẻ và không thích bị đóng khung trong những công việc lặp đi lặp lại.",
    environmentParagraph:
      "Bạn tỏa sáng trong môi trường cởi mở, tôn trọng cá tính sáng tạo và cho phép thử nghiệm ý tưởng mới như thiết kế đồ họa, kiến trúc, truyền thông đa phương tiện, điện ảnh hoặc sáng tạo nội dung số. Khi chọn ngành học, hãy tìm những chương trình có nhiều đồ án sáng tạo thực tế để rèn giũa phong cách cá nhân.",
  },
  S: {
    title: "Người Đồng Hành",
    leadIntro:
      "Bạn thuộc mẫu Người Đồng Hành ấm áp, giàu sự thấu cảm và luôn tìm thấy ý nghĩa khi giúp người khác tiến bộ hơn mỗi ngày. Bạn có khả năng lắng nghe chân thành, truyền đạt dễ hiểu và tạo dựng sự gắn kết tích cực trong tập thể.",
    environmentParagraph:
      "Bạn phát triển bền vững nhất trong môi trường giàu tính tương tác con người như giáo dục, tâm lý học, y tế – điều dưỡng, công tác xã hội, truyền thông cộng đồng hoặc quản trị nhân sự. Khi chọn ngành đại học, những ngành học hướng tới con người và tạo giá trị trực tiếp cho xã hội sẽ tiếp thêm nhiều động lực cho bạn.",
  },
  E: {
    title: "Người Dẫn Dắt",
    leadIntro:
      "Bạn thuộc mẫu Người Dẫn Dắt năng động, tự tin và có tinh thần chủ động nắm bắt cơ hội. Bạn hứng thú với việc khởi xướng ý tưởng, thuyết phục người khác, tổ chức nguồn lực và đưa tập thể chạm tới những mục tiêu rõ ràng.",
    environmentParagraph:
      "Bạn hợp với môi trường giàu tính cạnh tranh tích cực, linh hoạt và định hướng kết quả như quản trị kinh doanh, marketing, thương mại quốc tế, tài chính, luật hoặc quản lý dự án. Khi chọn ngành đại học, hãy ưu tiên môi trường năng động, nhiều hoạt động câu lạc bộ, cuộc thi giải case và kết nối doanh nghiệp.",
  },
  C: {
    title: "Người Tổ Chức",
    leadIntro:
      "Bạn thuộc mẫu Người Tổ Chức chỉn chu, đáng tin cậy và có tư duy hệ thống rất rõ ràng. Bạn làm việc hiệu quả khi mọi thông tin, con số và kế hoạch được sắp xếp mạch lạc, kiểm soát chặt chẽ và hạn chế tối đa sai sót.",
    environmentParagraph:
      "Bạn phát huy thế mạnh vượt trội trong môi trường chuyên nghiệp, quy chuẩn minh bạch như kế toán – kiểm toán, tài chính – ngân hàng, hệ thống thông tin quản lý, logistics, phân tích nghiệp vụ hoặc hành chính công. Khi chọn ngành học, các ngành gắn với dữ liệu, quản trị rủi ro và vận hành chuẩn hóa sẽ là bệ phóng vững chắc cho bạn.",
  },
};

const SECONDARY_BLEND_PHRASE: Record<RiasecType, string> = {
  R: "óc thực tế, khả năng bắt tay triển khai công việc gọn gàng của nhóm Thực tế (R)",
  I: "tư duy phân tích sâu sắc, thích tìm hiểu nguyên lý cốt lõi của nhóm Nghiên cứu (I)",
  A: "trí tưởng tượng linh hoạt và góc nhìn thẩm mỹ mới mẻ của nhóm Nghệ thuật (A)",
  S: "sự tinh tế trong giao tiếp và tinh thần sẵn sàng hỗ trợ mọi người của nhóm Xã hội (S)",
  E: "sự quyết đoán, chủ động dẫn dắt và thuyết phục của nhóm Quản lý (E)",
  C: "tác phong cẩn trọng, làm việc có kế hoạch và chuẩn xác của nhóm Nghiệp vụ (C)",
};

const TERTIARY_BLEND_PHRASE: Record<RiasecType, string> = {
  R: "luôn giữ được tính ứng dụng thực tiễn khi giải quyết công việc (Thực tế – R)",
  I: "biết dựa trên dữ liệu và lý lẽ logic trước khi đưa ra quyết định (Nghiên cứu – I)",
  A: "giữ được sự linh hoạt, sáng tạo để không bị rập khuôn máy móc (Nghệ thuật – A)",
  S: "luôn biết lắng nghe, phối hợp hài hòa và tạo thiện cảm với đồng đội (Xã hội – S)",
  E: "dám nhận trách nhiệm và hướng tập thể tới kết quả cụ thể (Quản lý – E)",
  C: "duy trì sự ngăn nắp, kỷ luật và kiểm soát tốt từng chi tiết (Nghiệp vụ – C)",
};

export function buildHollandArchetypeNarrative(ranking: readonly RiasecType[]): {
  archetypeTitle: string;
  codeText: string;
  paragraphs: [string, string];
} {
  const first = ranking[0] ?? "R";
  const second = ranking[1] ?? "I";
  const third = ranking[2] ?? "C";
  const base = PRIMARY_ARCHETYPES[first];

  const p1 = `${base.leadIntro} Điểm đặc biệt trong hồ sơ ${first}${second}${third} của bạn là sự kết hợp giữa thế mạnh chủ đạo này với ${SECONDARY_BLEND_PHRASE[second]}, đồng thời ${TERTIARY_BLEND_PHRASE[third]}.`;
  const p2 = base.environmentParagraph;

  return {
    archetypeTitle: base.title,
    codeText: `${first}${second}${third}`,
    paragraphs: [p1, p2],
  };
}

export const HOLLAND_GROUP_ACCORDIONS: ReadonlyArray<{
  code: RiasecType;
  question: string;
  answer: string;
  sampleMajors: string;
}> = [
  {
    code: "R",
    question: "Nhóm R (Thực tế) hợp ngành gì?",
    answer:
      "Người thuộc nhóm Thực tế (Realistic) yêu thích vận động, thao tác với máy móc, thiết bị, công nghệ phần cứng hoặc làm việc ngoài hiện trường để tạo ra kết quả hữu hình.",
    sampleMajors:
      "Kỹ thuật cơ khí, Kỹ thuật ô tô, Điện – Điện tử, Cơ điện tử, Kỹ thuật xây dựng, Tự động hóa, Nông nghiệp công nghệ cao, Logistics kỹ thuật.",
  },
  {
    code: "I",
    question: "Nhóm I (Nghiên cứu) hợp ngành gì?",
    answer:
      "Người thuộc nhóm Nghiên cứu (Investigative) nổi bật ở tư duy logic, khả năng phân tích chuyên sâu, thích khám phá quy luật khoa học, thuật toán và giải quyết bài toán phức tạp.",
    sampleMajors:
      "Công nghệ thông tin, Khoa học máy tính, Trí tuệ nhân tạo, Khoa học dữ liệu, Y khoa, Dược học, Công nghệ sinh học, Kỹ thuật hóa học.",
  },
  {
    code: "A",
    question: "Nhóm A (Nghệ thuật) hợp ngành gì?",
    answer:
      "Người thuộc nhóm Nghệ thuật (Artistic) có trực giác thẩm mỹ mạnh, giàu ý tưởng sáng tạo, thích biểu đạt cá tính qua hình ảnh, không gian, ngôn ngữ, âm thanh hoặc truyền thông.",
    sampleMajors:
      "Thiết kế đồ họa, Kiến trúc, Truyền thông đa phương tiện, Thiết kế thời trang, Thiết kế nội thất, Quan hệ công chúng, Báo chí, Ngôn ngữ & Văn học.",
  },
  {
    code: "S",
    question: "Nhóm S (Xã hội) hợp ngành gì?",
    answer:
      "Người thuộc nhóm Xã hội (Social) giàu lòng thấu cảm, giao tiếp tốt, thích giảng dạy, tư vấn, chăm sóc sức khỏe và đồng hành giúp cộng đồng phát triển.",
    sampleMajors:
      "Sư phạm, Tâm lý học, Điều dưỡng, Công tác xã hội, Quản trị nhân lực, Quản trị dịch vụ du lịch & lữ hành, Ngôn ngữ nước ngoài.",
  },
  {
    code: "E",
    question: "Nhóm E (Quản lý) hợp ngành gì?",
    answer:
      "Người thuộc nhóm Quản lý (Enterprising) quyết đoán, năng động, giỏi thuyết phục, thích lãnh đạo đội nhóm, kinh doanh, đàm phán và chinh phục các mục tiêu tăng trưởng.",
    sampleMajors:
      "Quản trị kinh doanh, Marketing, Kinh doanh quốc tế, Thương mại điện tử, Luật kinh tế, Tài chính – Ngân hàng, Quản trị khách sạn.",
  },
  {
    code: "C",
    question: "Nhóm C (Nghiệp vụ) hợp ngành gì?",
    answer:
      "Người thuộc nhóm Nghiệp vụ (Conventional) cẩn trọng, tỉ mỉ, làm việc có kế hoạch rõ ràng, giỏi tổ chức dữ liệu, sổ sách, quy trình và kiểm soát độ chính xác.",
    sampleMajors:
      "Kế toán, Kiểm toán, Tài chính – Ngân hàng, Hệ thống thông tin quản lý (MIS), Quản lý chuỗi cung ứng, Thống kê kinh tế, Hành chính – Luật.",
  },
];

export const HOLLAND_FAQ_ITEMS: ReadonlyArray<{
  question: string;
  answer: string;
}> = [
  {
    question: "Trắc nghiệm Holland là gì?",
    answer:
      "Trắc nghiệm Holland (mô hình RIASEC) do Tiến sĩ tâm lý học John L. Holland phát triển, phân loại sở thích nghề nghiệp thành 6 nhóm: Thực tế (R), Nghiên cứu (I), Nghệ thuật (A), Xã hội (S), Quản lý (E) và Nghiệp vụ (C). Trên Trovio, bài đánh giá gồm 60 hoạt động chuẩn O*NET Interest Profiler Short Form giúp xác định Mã Holland 3 chữ cái nổi trội nhất của bạn và đối chiếu trực tiếp với hệ thống nghề nghiệp O*NET cùng các ngành đại học tại Việt Nam.",
  },
  {
    question: "Bài trắc nghiệm 60 câu mất bao lâu và có mất phí không?",
    answer:
      "Bài trắc nghiệm hoàn toàn miễn phí trên Trovio và chỉ mất khoảng 7–10 phút để hoàn thành 60 câu hỏi ngắn. Khi đăng nhập tài khoản, toàn bộ tiến độ đang làm dở và lịch sử kết quả các lần làm bài đều được tự động lưu vào hồ sơ cá nhân để bạn xem lại bất cứ lúc nào.",
  },
  {
    question: "Sau khi có kết quả tôi nên làm gì tiếp theo?",
    answer:
      "Hãy đọc kỹ phần giải thích chân dung sở thích và 3 nhóm điểm cao nhất của bạn, sau đó khám phá danh sách Nghề phù hợp theo O*NET và các Ngành đại học gợi ý bên dưới. Đừng quên kết hợp sở thích với năng lực tổ hợp môn thi THPT, mức học phí và điểm chuẩn các năm trên công cụ Tìm ngành / So sánh ngành của Trovio để đưa ra quyết định sát thực tế nhất.",
  },
];
