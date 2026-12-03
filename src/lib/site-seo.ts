import type { SchoolSeoSection, SeoFaqItem } from "./school-seo";

export const SITE_NAME = "Trovio";

export function getSiteUrl(): string {
  const raw = process.env.APP_URL?.trim();
  if (raw && /^https?:\/\//i.test(raw) && !raw.includes("localhost")) {
    return raw.replace(/\/$/, "");
  }
  return "https://triovo-main.vercel.app";
}

export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function buildPageJsonLd(input: {
  path: string;
  name: string;
  description: string;
  breadcrumbs: Array<{ name: string; path: string }>;
  faqs?: SeoFaqItem[];
  extraNodes?: Array<Record<string, unknown>>;
}): Record<string, unknown> {
  const base = getSiteUrl();
  const pageUrl = `${base}${input.path === "/" ? "" : input.path}`;

  const graph: Array<Record<string, unknown>> = [
    {
      "@type": "WebPage",
      "@id": `${pageUrl}#webpage`,
      url: pageUrl,
      name: input.name,
      description: input.description,
      inLanguage: "vi-VN",
      isPartOf: { "@id": `${base}/#website` },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: input.breadcrumbs.map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: item.name,
        item: `${base}${item.path === "/" ? "/" : item.path}`,
      })),
    },
  ];

  if (input.faqs && input.faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: input.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
      })),
    });
  }

  if (input.extraNodes) {
    graph.push(...input.extraNodes);
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}

export function buildHomeSeo(stats: {
  schoolCount: number;
  majorCount: number;
  groupCount: number;
}): {
  sections: SchoolSeoSection[];
  faqs: SeoFaqItem[];
  jsonLd: Record<string, unknown>;
} {
  const base = getSiteUrl();
  const sections: SchoolSeoSection[] = [
    {
      id: "tong-quan-tra-cuu-tuyen-sinh",
      heading: "1. Hệ thống tra cứu điểm chuẩn đại học, học phí và mã ngành minh bạch",
      paragraphs: [
        `Trovio tổng hợp và chuẩn hoá dữ liệu tuyển sinh của ${stats.schoolCount.toLocaleString("vi-VN")} trường đại học, học viện cùng ${stats.majorCount.toLocaleString("vi-VN")} ngành đào tạo thuộc ${stats.groupCount.toLocaleString("vi-VN")} nhóm ngành tại Việt Nam. Mọi thông số về điểm chuẩn THPT, điểm xét học bạ, tổ hợp môn (A00, A01, D01, B00, C00…) và khung học phí theo năm đều được tách bạch rõ phương thức và thang điểm gốc.`,
        "Thay vì phải mở rời rạc hàng chục đề án tuyển sinh, thí sinh và phụ huynh có thể lọc nhanh theo khu vực Bắc – Trung – Nam, loại hình trường công lập, tư thục hay quốc tế, đối chiếu biến động điểm chuẩn nhiều năm và kiểm tra trực tiếp mức độ phù hợp với điểm hồ sơ cá nhân.",
      ],
      highlights: [
        `Danh mục cập nhật ${stats.schoolCount.toLocaleString("vi-VN")} cơ sở đào tạo đại học và ${stats.majorCount.toLocaleString("vi-VN")} mã ngành chuẩn Bộ GD&ĐT`,
        "Tách riêng điểm chuẩn thi tốt nghiệp THPT (thang 30), xét học bạ và đánh giá năng lực",
        "Hiển thị rõ nguồn công bố và nhãn ước tính minh bạch cho từng chương trình đào tạo",
      ],
    },
    {
      id: "lo-trinh-chon-nganh-chon-truong",
      heading: "2. Quy trình 4 bước chọn ngành, chọn trường và sắp xếp nguyện vọng đại học",
      paragraphs: [
        "Để giảm áp lực chọn sai ngành hoặc đặt ngược thứ tự nguyện vọng, Trovio thiết kế lộ trình khép kín từ khám phá bản thân đến kiểm chứng dữ liệu thực tế: bắt đầu bằng bài trắc nghiệm sở thích nghề nghiệp Holland RIASEC 60 câu, tiếp nối bằng bảng so sánh song song từ 2 đến 4 ngành hoặc trường đại học.",
        "Sau khi xác định nhóm ngành mục tiêu, công cụ Tính điểm xét tuyển tự động quy đổi chứng chỉ ngoại ngữ hợp lệ, cộng điểm ưu tiên khu vực/đối tượng giảm dần theo quy chế từ ngưỡng 22,5 điểm và phân tầng rõ cơ hội An toàn – Vừa sức – Thử sức.",
      ],
    },
  ];

  const faqs: SeoFaqItem[] = [
    {
      question: "Tra cứu điểm chuẩn đại học và học phí trên Trovio có miễn phí không?",
      answer:
        "Hoàn toàn miễn phí. Học sinh THPT, thí sinh tự do và phụ huynh có thể tra cứu điểm chuẩn, học phí, tổ hợp môn, so sánh trường – ngành và làm trắc nghiệm hướng nghiệp Holland RIASEC ngay mà không bắt buộc đăng nhập.",
    },
    {
      question: "Trovio tính điểm ưu tiên khu vực và đối tượng theo quy chế nào?",
      answer:
        "Công cụ tính điểm trên Trovio áp dụng công thức điểm ưu tiên giảm dần theo quy chế tuyển sinh đại học hiện hành của Bộ GD&ĐT đối với thí sinh đạt tổng điểm từ 22,5 trở lên (thang điểm 30), giúp hạn chế sai lệch khi tự nhẩm điểm xét tuyển.",
    },
    {
      question: "Làm thế nào khi chưa biết mình hợp với ngành đại học nào?",
      answer:
        "Bạn có thể bắt đầu với bài Trắc nghiệm Holland RIASEC 60 câu kết hợp đánh giá tính cách học tập Big Five trên Trovio. Hệ thống sẽ phân tích mã 3 nhóm sở thích nổi trội và gợi ý trực tiếp các ngành học, trường đại học thực tế đang tuyển sinh.",
    },
  ];

  const jsonLd = buildPageJsonLd({
    path: "/",
    name: "Trovio — Tra cứu điểm chuẩn đại học, học phí & hướng nghiệp RIASEC",
    description:
      "Cổng tra cứu điểm chuẩn đại học, học phí, mã ngành, tổ hợp xét tuyển và trắc nghiệm hướng nghiệp Holland RIASEC miễn phí cho học sinh Việt Nam.",
    breadcrumbs: [{ name: "Trang chủ", path: "/" }],
    faqs,
    extraNodes: [
      {
        "@type": "WebSite",
        "@id": `${base}/#website`,
        url: base,
        name: SITE_NAME,
        inLanguage: "vi-VN",
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${base}/chuong-trinh?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "EducationalOrganization",
        "@id": `${base}/#organization`,
        name: SITE_NAME,
        url: base,
        description:
          "Nền tảng tra cứu điểm chuẩn đại học, học phí, so sánh trường – ngành và định hướng nghề nghiệp minh bạch tại Việt Nam.",
      },
    ],
  });

  return { sections, faqs, jsonLd };
}

export function buildCompareSeo(schoolCount: number, majorCount: number) {
  const sections: SchoolSeoSection[] = [
    {
      id: "nguyen-tac-so-sanh-truong-nganh",
      heading: "1. Tiêu chí chuẩn khi so sánh trường đại học và ngành đào tạo",
      paragraphs: [
        `Công cụ so sánh trực quan trên Trovio cho phép đặt song song tối đa 4 lựa chọn từ danh mục ${schoolCount.toLocaleString("vi-VN")} trường đại học và ${majorCount.toLocaleString("vi-VN")} ngành học trên cùng một mặt phẳng dữ liệu. Hệ thống tự động chuẩn hoá thang điểm 30 cho phương thức thi tốt nghiệp THPT, tách riêng điểm học bạ và ước tính tổng học phí trọn khoá theo số năm đào tạo.`,
        "Khi so sánh giữa các trường đại học, bạn có thể bật bộ lọc Ngành chung để đối đầu trực tiếp điểm chuẩn của cùng một ngành ở nhiều trường khác nhau. Khi so sánh giữa các ngành học, bảng đối chiếu hiển thị rõ tổ hợp môn xét tuyển, phân bố trường đào tạo theo Bắc – Trung – Nam và định hướng vị trí việc làm sau tốt nghiệp.",
      ],
      highlights: [
        "Chỉ đối chiếu điểm chuẩn khi cùng phương thức xét tuyển và cùng thang điểm",
        "Tính toán cả học phí trung bình mỗi năm và tổng chi phí dự kiến toàn khoá học",
        "Kết nối trực tiếp với điểm hồ sơ và mã sở thích RIASEC của người học",
      ],
    },
  ];

  const faqs: SeoFaqItem[] = [
    {
      question: "Nên so sánh ngành học trước hay so sánh trường đại học trước?",
      answer:
        "Bạn nên so sánh ngành học trước để chọn đúng lĩnh vực phù hợp với năng lực môn học và định hướng nghề nghiệp lâu dài; sau đó dùng tab So sánh trường để đối chiếu điểm chuẩn, học phí, hệ đào tạo và cơ sở học tập giữa các trường cùng mở ngành đó.",
    },
    {
      question: "Vì sao tổng học phí trọn khoá khác nhau dù học phí mỗi năm tương đương?",
      answer:
        "Thời gian đào tạo cử nhân thường kéo dài 4 năm, trong khi khối kỹ thuật chuyên sâu, kiến trúc, dược hoặc y khoa có thể kéo dài từ 4,5 đến 6 năm. Đối chiếu tổng chi phí trọn khoá giúp gia đình chủ động kế hoạch tài chính sát thực tế hơn.",
    },
  ];

  const jsonLd = buildPageJsonLd({
    path: "/so-sanh",
    name: "So sánh trường đại học, ngành học & chương trình đào tạo",
    description:
      "Đặt lên bàn cân từ 2 đến 4 trường đại học hoặc ngành học để so sánh điểm chuẩn THPT, học bạ, học phí trọn khoá, tổ hợp xét tuyển và cơ hội việc làm.",
    breadcrumbs: [
      { name: "Trang chủ", path: "/" },
      { name: "So sánh trường & ngành", path: "/so-sanh" },
    ],
    faqs,
  });

  return { sections, faqs, jsonLd };
}

export function buildRiasecQuizSeo() {
  const sections: SchoolSeoSection[] = [
    {
      id: "trac-nghiem-holland-riasec-la-gi",
      heading: "1. Trắc nghiệm hướng nghiệp Holland RIASEC 60 câu giúp chọn ngành đại học như thế nào?",
      paragraphs: [
        "Mô hình mật mã nghề nghiệp Holland (RIASEC) của nhà tâm lý học John L. Holland phân loại xu hướng sở thích con người thành 6 nhóm cốt lõi: Thực tế (Realistic – R), Nghiên cứu (Investigative – I), Nghệ thuật (Artistic – A), Xã hội (Social – S), Quản lý/Kinh doanh (Enterprising – E) và Nghiệp vụ/Quy chuẩn (Conventional – C).",
        "Bài đánh giá 60 câu trên Trovio được thiết kế cân bằng 10 hoạt động cho mỗi nhóm, kiểm tra đồng thời độ phân hoá hồ sơ (phát hiện trường hợp chọn điểm đều nhau) và liên kết trực tiếp mã Holland 3 ký tự của bạn với danh mục ngành đào tạo đại học chính quy tại Việt Nam.",
      ],
      highlights: [
        "60 câu hỏi tình huống học tập và công việc gần gũi với học sinh THPT Việt Nam",
        "Tự động lưu tiến độ nháp và cho phép rà soát, chỉnh sửa câu trả lời bất kỳ lúc nào",
        "Đối chiếu trực tiếp kết quả sở thích với mã ngành, tổ hợp xét tuyển và trường đào tạo",
      ],
    },
  ];

  const faqs: SeoFaqItem[] = [
    {
      question: "Làm bài trắc nghiệm Holland RIASEC trên Trovio mất bao lâu?",
      answer:
        "Bài đánh giá gồm 60 câu ngắn gọn, thời gian hoàn thành trung bình từ 7 đến 10 phút. Để kết quả phản ánh trung thực nhất, bạn nên chọn mức độ yêu thích tự nhiên thay vì chọn theo kỳ vọng của người khác.",
    },
    {
      question: "Kết quả trắc nghiệm RIASEC có quyết định cứng nhắc ngành phải học không?",
      answer:
        "Không. Mã Holland 3 ký tự là kim chỉ nam giúp bạn khám phá nhóm ngành phù hợp với thiên hướng cá nhân; khi chốt nguyện vọng, bạn nên kết hợp thêm điểm xét tuyển dự kiến, học phí và chương trình đào tạo cụ thể của từng trường.",
    },
  ];

  const jsonLd = buildPageJsonLd({
    path: "/trac-nghiem",
    name: "Trắc nghiệm hướng nghiệp Holland RIASEC 60 câu miễn phí — Chọn ngành đại học",
    description:
      "Làm bài trắc nghiệm sở thích nghề nghiệp Holland RIASEC 60 câu miễn phí trên Trovio. Nhận diện mã 3 nhóm tính cách và gợi ý ngành học, trường đại học phù hợp.",
    breadcrumbs: [
      { name: "Trang chủ", path: "/" },
      { name: "Trắc nghiệm hướng nghiệp RIASEC", path: "/trac-nghiem" },
    ],
    faqs,
  });

  return { sections, faqs, jsonLd };
}

export function buildProgramsDirectorySeo(totalPrograms: number) {
  const sections: SchoolSeoSection[] = [
    {
      id: "cach-loc-chuong-trinh-dao-tao",
      heading: "1. Hướng dẫn tra cứu chương trình đào tạo theo điểm chuẩn, tổ hợp môn và học phí",
      paragraphs: [
        `Kho dữ liệu chương trình đào tạo của Trovio hiện lưu trữ ${totalPrograms.toLocaleString("vi-VN")} chương trình tuyển sinh đại học trên toàn quốc, phân tách chi tiết giữa hệ Chính quy đại trà, Chất lượng cao, Tiên tiến và Liên kết quốc tế.`,
        "Bạn có thể kết hợp đồng thời từ khoá tên ngành/mã xét tuyển với bộ lọc điểm dự kiến, tổ hợp môn (A00, A01, B00, C00, D01, D07…), khu vực địa lý và trần học phí mỗi năm để lập danh sách nguyện vọng sát năng lực thực tế.",
      ],
    },
  ];

  const faqs: SeoFaqItem[] = [
    {
      question: "Chương trình đào tạo khác gì so với ngành đào tạo?",
      answer:
        "Một ngành đào tạo (ví dụ: Công nghệ thông tin) tại cùng một trường có thể mở nhiều chương trình khác nhau như hệ Chuẩn, hệ Chất lượng cao giảng dạy bằng tiếng Anh hoặc hệ Tiên tiến với mã xét tuyển, điểm chuẩn và mức học phí riêng biệt.",
    },
    {
      question: "Làm sao lọc các chương trình vừa sức với mức điểm thi thử của tôi?",
      answer:
        "Bạn chỉ cần nhập mức điểm dự kiến vào bộ lọc Điểm hoặc lưu hồ sơ tại trang Điểm & hồ sơ xét tuyển; hệ thống sẽ lọc những chương trình có ngưỡng điểm chuẩn phù hợp và gắn nhãn phân tầng cơ hội rõ ràng.",
    },
  ];

  const jsonLd = buildPageJsonLd({
    path: "/chuong-trinh",
    name: "Tra cứu chương trình đào tạo đại học — Lọc điểm chuẩn, tổ hợp & học phí",
    description:
      "Tìm kiếm và lọc chương trình tuyển sinh đại học theo điểm chuẩn THPT, học bạ, tổ hợp môn, hệ đào tạo, khu vực và mức học phí trên Trovio.",
    breadcrumbs: [
      { name: "Trang chủ", path: "/" },
      { name: "Chương trình đào tạo", path: "/chuong-trinh" },
    ],
    faqs,
  });

  return { sections, faqs, jsonLd };
}

export function buildScoreCalculatorSeo() {
  const sections: SchoolSeoSection[] = [
    {
      id: "cong-thuc-tinh-diem-xet-tuyen",
      heading: "1. Cách tính điểm xét tuyển đại học THPT, học bạ và điểm ưu tiên chuẩn quy chế",
      paragraphs: [
        "Theo quy chế tuyển sinh đại học của Bộ GD&ĐT, thí sinh đạt tổng điểm 3 môn trong tổ hợp xét tuyển từ 22,5 điểm trở lên (theo thang điểm 30) sẽ được tính điểm ưu tiên giảm dần tuyến tính theo công thức: Điểm ưu tiên thực nhận = [(30 − Tổng điểm đạt được) / 7,5] × Mức điểm ưu tiên gốc.",
        "Công cụ Tính điểm xét tuyển trên Trovio tự động tách riêng bảng điểm thi tốt nghiệp THPT và điểm trung bình học bạ THPT, hỗ trợ chọn tổ hợp có tổng điểm cao nhất, quy đổi chứng chỉ ngoại ngữ quốc tế (IELTS, TOEFL…) khi áp dụng và đối chiếu trực tiếp với điểm chuẩn các trường.",
      ],
      highlights: [
        "Tự động áp dụng công thức giảm dần điểm ưu tiên từ mốc 22,5 điểm trên thang 30",
        "Tách biệt hoàn toàn điểm thi tốt nghiệp THPT và điểm học bạ 3 năm lớp 10, 11, 12",
        "Gợi ý tổ hợp môn có lợi thế điểm số cao nhất dựa trên các môn bạn đã nhập",
      ],
    },
  ];

  const faqs: SeoFaqItem[] = [
    {
      question: "Điểm ưu tiên khu vực được hưởng trong bao lâu?",
      answer:
        "Theo quy chế tuyển sinh đại học hiện hành, thí sinh chỉ được hưởng chính sách ưu tiên khu vực theo trường THPT nơi học và tốt nghiệp trong năm tốt nghiệp THPT và một năm kế tiếp.",
    },
    {
      question: "Có được dùng chung điểm thi THPT và điểm học bạ trong cùng một tổ hợp không?",
      answer:
        "Không. Mỗi phương thức xét tuyển có quy tắc và thang quy đổi riêng biệt; Trovio lưu tách rời hai nguồn điểm để đảm bảo kết quả đối chiếu điểm chuẩn chính xác theo từng phương thức.",
    },
  ];

  const jsonLd = buildPageJsonLd({
    path: "/diem-cua-toi",
    name: "Tính điểm xét tuyển đại học THPT & học bạ — Công cụ cộng điểm ưu tiên chuẩn Bộ GD&ĐT",
    description:
      "Công cụ tính điểm xét tuyển đại học theo điểm thi tốt nghiệp THPT và học bạ, tự động tính điểm ưu tiên giảm dần từ 22,5 điểm và gợi ý trường, ngành phù hợp.",
    breadcrumbs: [
      { name: "Trang chủ", path: "/" },
      { name: "Tính điểm & hồ sơ xét tuyển", path: "/diem-cua-toi" },
    ],
    faqs,
  });

  return { sections, faqs, jsonLd };
}
