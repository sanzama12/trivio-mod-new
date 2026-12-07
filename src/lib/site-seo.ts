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
  const sections: SchoolSeoSection[] = [];

  const faqs: SeoFaqItem[] = [
    {
      question: "Trovio tổng hợp những dữ liệu tuyển sinh nào?",
      answer:
        `Nền tảng chuẩn hoá dữ liệu của ${stats.schoolCount.toLocaleString("vi-VN")} trường đại học, học viện và ${stats.majorCount.toLocaleString("vi-VN")} ngành đào tạo thuộc ${stats.groupCount.toLocaleString("vi-VN")} nhóm ngành trên toàn quốc. Điểm chuẩn thi tốt nghiệp THPT, điểm xét học bạ (thang điểm 30) và mức học phí trung bình mỗi năm được tách bạch rõ ràng kèm nguồn công bố và nhãn ước tính minh bạch.`,
    },
    {
      question: "Nên bắt đầu chọn ngành, chọn trường theo lộ trình nào trên Trovio?",
      answer:
        "Bạn có thể bắt đầu bằng bài trắc nghiệm sở thích Holland RIASEC (O*NET 60 câu), đối chiếu song song 2–3 ngành hoặc trường để cân nhắc điểm chuẩn và học phí trung bình, sau đó lọc chương trình theo tổ hợp môn, khu vực và ngân sách phù hợp.",
    },
    {
      question: "Tra cứu điểm chuẩn đại học và học phí trên Trovio có miễn phí không?",
      answer:
        "Hoàn toàn miễn phí. Học sinh THPT, thí sinh tự do và phụ huynh có thể tra cứu điểm chuẩn, học phí trung bình, tổ hợp môn và so sánh trường – ngành ngay trên trình duyệt.",
    },
    {
      question: "Trovio hiển thị dữ liệu điểm chuẩn và phương thức xét tuyển thế nào?",
      answer:
        "Mọi mức điểm chuẩn trên Trovio đều gắn liền với năm công bố, phương thức xét tuyển (Điểm thi THPT hoặc Xét học bạ trên thang điểm 30) và nguồn đề án chính thức của từng cơ sở đào tạo để bạn dễ dàng đối chiếu.",
    },
    {
      question: "Làm thế nào khi chưa biết mình hợp với ngành đại học nào?",
      answer:
        "Bạn có thể bắt đầu với bài Trắc nghiệm Holland RIASEC (O*NET 60 câu) trên Trovio. Hệ thống đối chiếu hồ sơ 6 nhóm sở thích với dữ liệu nghề nghiệp O*NET 31.0 và liên kết sang các ngành học, trường đại học thực tế đang tuyển sinh.",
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
  const sections: SchoolSeoSection[] = [];

  const faqs: SeoFaqItem[] = [
    {
      question: "Trovio đối chiếu dữ liệu như thế nào khi so sánh trường và ngành?",
      answer:
        `Công cụ hỗ trợ đặt song song nhiều lựa chọn từ danh mục ${schoolCount.toLocaleString("vi-VN")} trường và ${majorCount.toLocaleString("vi-VN")} ngành, tách riêng điểm chuẩn theo đúng phương thức (Điểm thi THPT và Xét học bạ trên thang điểm 30), tổng hợp học phí trung bình mỗi năm theo công thức chuẩn hóa và hỗ trợ lọc Ngành chung giữa các trường.`,
    },
    {
      question: "Nên so sánh ngành học trước hay so sánh trường đại học trước?",
      answer:
        "Bạn nên so sánh ngành học trước để chọn đúng lĩnh vực phù hợp với năng lực môn học và định hướng nghề nghiệp lâu dài; sau đó dùng tab So sánh trường để đối chiếu điểm chuẩn, học phí trung bình, hệ đào tạo và cơ sở học tập giữa các trường cùng mở ngành đó.",
    },
    {
      question: "Mức học phí trung bình khi so sánh trường và ngành được tính như thế nào?",
      answer:
        "Hệ thống tổng hợp từ các chương trình đào tạo chính quy có công bố học phí xác minh của trường hoặc ngành đó theo công thức trung bình chuẩn hóa (triệu đồng/năm), giúp thí sinh và gia đình có thước đo tài chính khách quan để đối chiếu nhanh.",
    },
  ];

  const jsonLd = buildPageJsonLd({
    path: "/so-sanh",
    name: "So sánh trường đại học, ngành học & chương trình đào tạo",
    description:
      "Đặt lên bàn cân từ 2 đến 3 trường đại học hoặc ngành học để so sánh điểm chuẩn THPT, học bạ, học phí, tổ hợp xét tuyển và cơ hội việc làm.",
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
      heading: "1. Trắc nghiệm hướng nghiệp Holland RIASEC (O*NET 60 câu) hoạt động như thế nào?",
      paragraphs: [
        "Mô hình sở thích nghề nghiệp Holland (RIASEC) phân loại sở thích công việc theo 6 nhóm cốt lõi: Kỹ thuật – Thực hành (Realistic – R), Nghiên cứu – Phân tích (Investigative – I), Nghệ thuật – Sáng tạo (Artistic – A), Xã hội – Hỗ trợ con người (Social – S), Kinh doanh – Lãnh đạo (Enterprising – E) và Tổ chức – Nghiệp vụ (Conventional – C).",
        "Bài đánh giá trên Trovio sử dụng bộ O*NET Interest Profiler Short Form gồm 60 câu hỏi (10 câu mỗi nhóm, thang điểm 0–4 cho mỗi câu, tổng mỗi nhóm 0–40), đối chiếu đầy đủ cả 6 điểm sở thích bằng hệ số tương quan Pearson với cơ sở dữ liệu nghề nghiệp O*NET 31.0 và liên kết sang ngành đại học Việt Nam đã xác minh.",
      ],
      highlights: [
        "60 câu hỏi hoạt động theo O*NET Interest Profiler Short Form (10 câu/nhóm, thang điểm 0–40)",
        "Đối chiếu bằng hệ số tương quan Pearson trên 923 nghề nghiệp O*NET 31.0 lưu nội bộ",
        "Liên kết sang danh mục ngành đại học Việt Nam đã xác minh và bảo toàn lịch sử làm bài",
      ],
    },
  ];

  const faqs: SeoFaqItem[] = [
    {
      question: "Làm bài trắc nghiệm Holland RIASEC (60 câu) trên TriOVO mất bao lâu?",
      answer:
        "Bài đánh giá gồm 60 câu hoạt động ngắn gọn theo chuẩn O*NET Interest Profiler Short Form, thời gian hoàn thành trung bình từ 7 đến 10 phút. Bạn nên chọn dựa trên mức độ yêu thích hoạt động đó thay vì mức độ giỏi hiện tại hoặc thu nhập kỳ vọng.",
    },
    {
      question: "Kết quả trắc nghiệm Holland RIASEC có quyết định cứng nhắc ngành phải học không?",
      answer:
        "Không. Kết quả Holland phản ánh sở thích nghề nghiệp và mang tính hỗ trợ định hướng. Khi lựa chọn ngành học, bạn nên cân nhắc thêm năng lực học tập, điều kiện tài chính, mục tiêu cá nhân và yêu cầu của ngành.",
    },
  ];

  const jsonLd = buildPageJsonLd({
    path: "/trac-nghiem",
    name: "Trắc nghiệm Holland RIASEC 60 câu (chuẩn O*NET) — Chọn ngành đại học",
    description:
      "Làm bài trắc nghiệm sở thích nghề nghiệp Holland RIASEC 60 câu chuẩn O*NET Interest Profiler miễn phí trên TriOVO. Xem Bản đồ Holland, chân dung nghề nghiệp và nghề phù hợp theo O*NET.",
    breadcrumbs: [
      { name: "Trang chủ", path: "/" },
      { name: "Trắc nghiệm hướng nghiệp RIASEC", path: "/trac-nghiem" },
    ],
    faqs,
  });

  return { sections, faqs, jsonLd };
}

export function buildProgramsDirectorySeo(totalPrograms: number) {
  const sections: SchoolSeoSection[] = [];

  const faqs: SeoFaqItem[] = [
    {
      question: "Có thể tìm và lọc chương trình đào tạo theo những tiêu chí nào?",
      answer:
        `Kho dữ liệu hiện lưu trữ ${totalPrograms.toLocaleString("vi-VN")} chương trình tuyển sinh đại học (tách riêng hệ Chuẩn, Chất lượng cao, Tiên tiến và Liên kết quốc tế). Bạn có thể tìm theo tên trường, tên ngành hoặc mã xét tuyển và kết hợp lọc theo tổ hợp môn (A00, A01, B00, C00, D01, D07…), khu vực địa lý và trần học phí mỗi năm.`,
    },
    {
      question: "Chương trình đào tạo khác gì so với ngành đào tạo?",
      answer:
        "Một ngành đào tạo (ví dụ: Công nghệ thông tin) tại cùng một trường có thể mở nhiều chương trình khác nhau như hệ Chuẩn, hệ Chất lượng cao giảng dạy bằng tiếng Anh hoặc hệ Tiên tiến với mã xét tuyển, điểm chuẩn và mức học phí riêng biệt.",
    },
    {
      question: "Làm sao lọc các chương trình vừa sức với mức điểm dự kiến của tôi?",
      answer:
        "Bạn chỉ cần chọn khung điểm chuẩn hoặc trần học phí trung bình ngay trên bộ lọc trang Chương trình đào tạo, hoặc hỏi trực tiếp Trợ lý AI Trovio kèm mức điểm và khu vực ưu tiên để nhận danh sách chương trình phân tầng An toàn, Vừa sức, Thử sức.",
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
