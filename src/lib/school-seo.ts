import type { School } from "@/domain/types";
import type { ProgramView } from "@/services/program.service";
import { REGION_LABELS, SCHOOL_TYPE_LABELS } from "@/services/program.filters";
import { formatScore, formatTuition, hasTuitionData } from "./format";

export interface SeoFaqItem {
  question: string;
  answer: string;
}

export interface SchoolSeoSection {
  id: string;
  heading: string;
  paragraphs: string[];
  highlights?: string[];
}

export interface SchoolSeoBundle {
  title: string;
  description: string;
  keywords: string[];
  sections: SchoolSeoSection[];
  faqs: SeoFaqItem[];
  jsonLd: Record<string, unknown>;
}

function schoolTypeDisplay(type: School["type"]): string {
  return type === "cong-lap" ? "Trường công lập" : (SCHOOL_TYPE_LABELS[type] || "Trường công lập");
}

function uniqueStrings(values: Iterable<string>): string[] {
  return [...new Set([...values].map((v) => v.trim()).filter(Boolean))];
}

/** Tạo bài giới thiệu chuẩn SEO (H2/H3, FAQ, JSON-LD) hoàn toàn từ dữ liệu thực của trường & chương trình. */
export function buildSchoolProfileSeo(school: School, programs: ProgramView[]): SchoolSeoBundle {
  const typeLabel = schoolTypeDisplay(school.type);
  const regionLabel = REGION_LABELS[school.region] || "Việt Nam";
  const locationLabel = school.city ? `${school.city} (${regionLabel})` : regionLabel;

  const uniqueMajors = uniqueStrings(programs.map((p) => p.major.name));
  const uniqueCombos = uniqueStrings(programs.flatMap((p) => p.program.combos || []));
  const uniqueMethods = uniqueStrings(programs.flatMap((p) => (p.program.methods || []).map((m) => m.name)));

  const thptCutoffs = programs
    .flatMap((p) => p.program.cutoffs || [])
    .filter((c) => !c.estimated && c.score > 0);
  const latestYear = thptCutoffs.length > 0 ? Math.max(...thptCutoffs.map((c) => c.year)) : null;
  const latestScores = latestYear !== null ? thptCutoffs.filter((c) => c.year === latestYear).map((c) => c.score) : [];
  const minScore = latestScores.length > 0 ? Math.min(...latestScores) : null;
  const maxScore = latestScores.length > 0 ? Math.max(...latestScores) : null;

  const tuitionList = programs
    .map((p) => p.program)
    .filter((p) => hasTuitionData(p.tuitionMin, p.tuitionMax));
  const minTuition = tuitionList.length > 0 ? Math.min(...tuitionList.map((p) => p.tuitionMin)) : null;
  const maxTuition = tuitionList.length > 0 ? Math.max(...tuitionList.map((p) => p.tuitionMax)) : null;
  const tuitionText =
    minTuition !== null && maxTuition !== null ? formatTuition(minTuition, maxTuition) : "Đang cập nhật theo đề án";

  const cutoffText =
    latestYear !== null && minScore !== null && maxScore !== null
      ? minScore === maxScore
        ? `${formatScore(minScore)} điểm (năm ${latestYear})`
        : `${formatScore(minScore)} – ${formatScore(maxScore)} điểm (năm ${latestYear})`
      : "đang cập nhật theo công bố mới nhất";

  const title = `${school.name} (${school.code}) — Ngành học, điểm chuẩn & học phí`;
  const description = `Tổng quan ${school.name} (${school.code}), ${typeLabel.toLowerCase()} tại ${locationLabel}: ${uniqueMajors.length} ngành, ${programs.length} chương trình đào tạo, điểm chuẩn ${cutoffText} và học phí ${tuitionText}.`;

  const leadParagraph = school.description?.trim()
    ? school.description.trim()
    : `${school.name} (mã trường quy ước: ${school.code}${school.shortName && school.shortName !== school.name ? `, tên viết tắt: ${school.shortName}` : ""}) là ${typeLabel.toLowerCase()} hoạt động tại ${locationLabel}.${school.founded > 0 ? ` Nhà trường được thành lập từ năm ${school.founded}.` : ""} Trang hồ sơ trên Trovio tổng hợp đầy đủ danh mục ngành học, tổ hợp xét tuyển, lịch sử điểm chuẩn và khung học phí để thí sinh dễ dàng tra cứu và đối chiếu nguyện vọng.`;

  const overviewHighlights: string[] = [
    `Mã trường tuyển sinh: ${school.code}`,
    `Loại hình & khu vực: ${typeLabel} · ${locationLabel}`,
    ...(school.founded > 0 ? [`Năm thành lập: ${school.founded}`] : []),
    ...(school.campuses && school.campuses.length > 0 ? [`Số cơ sở đào tạo ghi nhận: ${school.campuses.length} cơ sở`] : []),
    ...(school.highlight ? [`Thế mạnh đào tạo: ${school.highlight}`] : []),
  ];

  const topMajorsPreview = uniqueMajors.slice(0, 6);
  const topCombosPreview = uniqueCombos.slice(0, 10);

  const academicParagraphs = [
    programs.length > 0
      ? `Theo dữ liệu danh mục hiện hành trên Trovio, ${school.name} tổ chức tuyển sinh ${programs.length} chương trình thuộc ${uniqueMajors.length} ngành đào tạo.${topMajorsPreview.length > 0 ? ` Một số ngành tiêu biểu gồm: ${topMajorsPreview.join(", ")}${uniqueMajors.length > topMajorsPreview.length ? ", ..." : "."}` : ""}`
      : `Danh mục ngành và chương trình đào tạo chi tiết của ${school.name} đang được tiếp tục bổ sung theo đề án tuyển sinh chính thức của nhà trường.`,
    uniqueCombos.length > 0
      ? `Các tổ hợp môn xét tuyển phổ biến tại ${school.shortName || school.name} gồm ${topCombosPreview.join(", ")}${uniqueCombos.length > topCombosPreview.length ? ` (cùng ${uniqueCombos.length - topCombosPreview.length} tổ hợp khác)` : ""}.${uniqueMethods.length > 0 ? ` Bên cạnh xét điểm thi tốt nghiệp THPT, trường triển khai ${uniqueMethods.length} nhóm phương thức xét tuyển gồm ${uniqueMethods.slice(0, 4).join(", ")}.` : ""}`
      : `Thí sinh có thể kiểm tra từng chương trình bên dưới để xem phương thức xét tuyển và tiêu chí phụ cụ thể do trường quy định.`,
  ];

  const admissionParagraphs = [
    latestYear !== null && minScore !== null && maxScore !== null
      ? `Trong kỳ tuyển sinh năm ${latestYear}, điểm chuẩn theo thang điểm THPT của ${school.name} ghi nhận trong khoảng ${minScore === maxScore ? formatScore(minScore) : `${formatScore(minScore)} đến ${formatScore(maxScore)}`} điểm tùy từng ngành và chương trình đào tạo. Thí sinh nên so sánh trực tiếp với điểm dự kiến của bản thân trên công cụ đối chiếu của Trovio để phân loại nhóm An toàn, Vừa sức và Thử sức.`
      : `Ngưỡng điểm chuẩn các năm của ${school.name} phụ thuộc vào từng ngành đào tạo và phương thức xét tuyển được công bố theo từng mùa tuyển sinh.`,
    minTuition !== null && maxTuition !== null
      ? `Khung học phí tham khảo của các chương trình đang mở tại ${school.shortName || school.name} dao động ${tuitionText}, có sự khác biệt giữa chương trình chuẩn, chương trình định hướng chất lượng cao hoặc liên kết quốc tế.`
      : `Thông tin học phí cụ thể theo từng tín chỉ hoặc năm học được cập nhật tại đề án tuyển sinh chính thức của ${school.name}.`,
  ];

  const sections: SchoolSeoSection[] = [
    {
      id: "tong-quan-truong",
      heading: `1. Giới thiệu tổng quan về ${school.name} (${school.code})`,
      paragraphs: [leadParagraph],
      highlights: overviewHighlights,
    },
    {
      id: "nganh-dao-tao-to-hop",
      heading: `2. Ngành đào tạo và tổ hợp xét tuyển tại ${school.shortName || school.name}`,
      paragraphs: academicParagraphs,
    },
    {
      id: "diem-chuan-hoc-phi",
      heading: `3. Mặt bằng điểm chuẩn và học phí tham khảo`,
      paragraphs: admissionParagraphs,
    },
  ];

  const faqs: SeoFaqItem[] = [
    {
      question: `Mã trường và loại hình đào tạo của ${school.name} là gì?`,
      answer: `${school.name} có mã trường xét tuyển là ${school.code}, thuộc loại hình ${typeLabel} tại ${locationLabel}.`,
    },
    {
      question: `${school.name} hiện có bao nhiêu ngành và tổ hợp xét tuyển?`,
      answer:
        programs.length > 0
          ? `Trên Trovio hiện ghi nhận ${uniqueMajors.length} ngành với ${programs.length} chương trình đào tạo${uniqueCombos.length > 0 ? `, xét tuyển qua các tổ hợp như ${topCombosPreview.join(", ")}` : ""}.`
          : `Danh mục ngành và tổ hợp chi tiết của ${school.name} đang được cập nhật theo đề án tuyển sinh mới nhất.`,
    },
    {
      question: `Điểm chuẩn và học phí tham khảo tại ${school.name} khoảng bao nhiêu?`,
      answer: `Điểm chuẩn gần nhất ghi nhận ${cutoffText}. Mức học phí tham khảo: ${tuitionText}.`,
    },
    {
      question: `Làm sao so sánh ${school.shortName || school.name} với các trường khác?`,
      answer: `Bạn có thể nhấn nút "So sánh trường" ở đầu trang để đặt tối đa 4 trường cạnh nhau về học phí, khu vực, phương thức xét tuyển và biểu đồ điểm chuẩn nhiều năm.`,
    },
  ];

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollegeOrUniversity",
        name: school.name,
        alternateName: uniqueStrings([school.shortName, school.code]),
        description,
        url: `https://triovo.vn/truong/${school.slug}`,
        ...(school.website ? { sameAs: [school.website] } : {}),
        address: {
          "@type": "PostalAddress",
          addressLocality: school.city || regionLabel,
          addressCountry: "VN",
        },
        ...(school.founded > 0 ? { foundingDate: String(school.founded) } : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: "https://triovo.vn/" },
          { "@type": "ListItem", position: 2, name: "Tìm trường", item: "https://triovo.vn/truong" },
          { "@type": "ListItem", position: 3, name: school.name, item: `https://triovo.vn/truong/${school.slug}` },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer,
          },
        })),
      },
    ],
  };

  return {
    title,
    description,
    keywords: uniqueStrings([
      school.name,
      school.shortName,
      school.code,
      `điểm chuẩn ${school.name}`,
      `học phí ${school.name}`,
      `ngành đào tạo ${school.code}`,
      typeLabel,
      school.city,
    ]),
    sections,
    faqs,
    jsonLd,
  };
}

/** Tạo dữ liệu bài viết chuẩn SEO & Schema.org cho trang danh mục Tìm trường (/truong). */
export function buildSchoolDirectorySeo(totalSchools: number): {
  sections: SchoolSeoSection[];
  faqs: SeoFaqItem[];
  jsonLd: Record<string, unknown>;
} {
  const countText = totalSchools > 0 ? `${totalSchools} trường đại học, học viện` : "hệ thống trường đại học, học viện";

  const sections: SchoolSeoSection[] = [
    {
      id: "gioi-thieu-danh-muc-truong",
      heading: "1. Tổng quan công cụ tìm trường đại học & cao đẳng trên Trovio",
      paragraphs: [
        `Danh mục Tìm trường trên Trovio tổng hợp thông tin từ ${countText} thuộc khối công lập, tư thục và trường quốc tế trên cả 3 miền Bắc – Trung – Nam. Tại một màn hình tra cứu duy nhất, thí sinh và phụ huynh có thể kiểm tra nhanh mã trường quy ước, loại hình đào tạo, khu vực địa lý, khung học phí và khoảng điểm chuẩn cập nhật.`,
      ],
      highlights: [
        "Tìm nhanh theo tên trường, tên viết tắt, mã trường (VD: BKA, KHA, QSB) hoặc tỉnh/thành phố.",
        "Lọc đồng thời theo khu vực (Miền Bắc, Miền Trung, Miền Nam), loại hình trường (Công lập, Tư thục, Quốc tế) và khung học phí / năm.",
        "Cho phép chọn từ 2 đến 4 trường đại học để so sánh trực tiếp trên 10 nhóm tiêu chí chuẩn ở cấp trường.",
      ],
    },
    {
      id: "tieu-chi-chon-truong-hieu-qua",
      heading: "2. Ba tiêu chí cốt lõi khi tìm và so sánh trường đại học",
      paragraphs: [
        "Trước khi lựa chọn trường đại học phù hợp, học sinh và phụ huynh nên đối chiếu đồng thời ba nhóm yếu tố cấp trường: mức học phí dự kiến kèm chi phí sinh hoạt tại tỉnh/thành phố đặt cơ sở đào tạo, mô hình trường (công lập, tư thục hay quốc tế), và môi trường học tập – cơ sở vật chất – ký túc xá.",
        "Từ mỗi thẻ trường, bạn có thể bấm So sánh để đưa trường vào bàn cân 2–4 trường hoặc mở trang chi tiết để tra cứu địa chỉ cơ sở, học bổng và liên kết trực tiếp tới website chính thức của nhà trường.",
      ],
    },
  ];

  const faqs: SeoFaqItem[] = [
    {
      question: "Có thể lọc tìm trường theo những tiêu chí nào trên Trovio?",
      answer:
        "Bạn có thể tìm theo tên trường, viết tắt, mã trường (VD: BKA, KHA, UEL) hoặc thành phố, đồng thời kết hợp lọc theo khu vực, loại hình (Trường công lập, Tư thục, Quốc tế) và khung học phí tham khảo.",
    },
    {
      question: "Thông tin điểm chuẩn và học phí trên trang tìm trường lấy từ đâu?",
      answer:
        "Dữ liệu được Trovio tổng hợp từ đề án tuyển sinh và thông báo công khai của từng cơ sở giáo dục đại học. Thí sinh luôn nên đối chiếu lại ở website chính thức của trường trước khi nộp hồ sơ.",
    },
    {
      question: "Làm sao so sánh nhiều trường đại học cùng lúc?",
      answer:
        'Ở mỗi thẻ trường hoặc ngay trong ô gợi ý tìm kiếm, nhấn nút "So sánh" để chọn từ 2 đến 4 trường rồi bấm "So sánh ngay" để đối chiếu học phí, chi phí sinh hoạt, vị trí, kiểm định, cơ sở vật chất và ký túc xá.',
    },
  ];

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "Tìm trường đại học & học viện tại Việt Nam — Trovio",
        description: `Tra cứu ${countText} tại Việt Nam theo khu vực, loại hình, khung học phí và điểm chuẩn cấp trường.`,
        url: "https://triovo.vn/truong",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: "https://triovo.vn/" },
          { "@type": "ListItem", position: 2, name: "Tìm trường", item: "https://triovo.vn/truong" },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer,
          },
        })),
      },
    ],
  };

  return { sections, faqs, jsonLd };
}
