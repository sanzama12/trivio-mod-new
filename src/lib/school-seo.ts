import type { School } from "@/domain/types";
import type { ProgramView } from "@/services/program.service";
import { REGION_LABELS, SCHOOL_TYPE_LABELS } from "@/services/program.filters";
import { computeAverageTuition, formatScore, formatTuition } from "./format";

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

  const avgTuition = computeAverageTuition(programs.map((p) => p.program));
  const tuitionText =
    avgTuition !== null ? formatTuition(avgTuition) : "Đang cập nhật theo đề án";

  const cutoffText =
    latestYear !== null && minScore !== null && maxScore !== null
      ? minScore === maxScore
        ? `${formatScore(minScore)} điểm (năm ${latestYear})`
        : `${formatScore(minScore)} – ${formatScore(maxScore)} điểm (năm ${latestYear})`
      : "đang cập nhật theo công bố mới nhất";

  const title = `${school.name} (${school.code}) — Ngành học, điểm chuẩn & học phí`;
  const description = `Tổng quan ${school.name} (${school.code}), ${typeLabel.toLowerCase()} tại ${locationLabel}: ${uniqueMajors.length} ngành, ${programs.length} chương trình đào tạo, điểm chuẩn ${cutoffText} và học phí trung bình ${tuitionText}.`;

  const leadParagraph = school.description?.trim()
    ? school.description.trim()
    : `${school.name} (mã trường quy ước: ${school.code}${school.shortName && school.shortName !== school.name ? `, tên viết tắt: ${school.shortName}` : ""}) là ${typeLabel.toLowerCase()} hoạt động tại ${locationLabel}. Trang hồ sơ trên Trovio tổng hợp đầy đủ danh mục ngành học, tổ hợp xét tuyển, lịch sử điểm chuẩn và học phí trung bình tham khảo để học sinh dễ dàng tra cứu.`;

  const overviewHighlights: string[] = [
    `Mã trường tuyển sinh: ${school.code}`,
    `Loại hình & khu vực: ${typeLabel} · ${locationLabel}`,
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
      : `Thí sinh có thể kiểm tra từng chương trình bên dưới để xem phương thức xét tuyển cụ thể do trường quy định.`,
  ];

  const admissionParagraphs = [
    latestYear !== null && minScore !== null && maxScore !== null
      ? `Trong kỳ tuyển sinh năm ${latestYear}, điểm chuẩn theo thang điểm THPT của ${school.name} ghi nhận trong khoảng ${minScore === maxScore ? formatScore(minScore) : `${formatScore(minScore)} đến ${formatScore(maxScore)}`} điểm tùy từng ngành và chương trình đào tạo.`
      : `Ngưỡng điểm chuẩn các năm của ${school.name} phụ thuộc vào từng ngành đào tạo và phương thức xét tuyển được công bố theo từng mùa tuyển sinh.`,
    avgTuition !== null
      ? `Mức học phí trung bình tham khảo của các chương trình đang mở tại ${school.shortName || school.name} là khoảng ${tuitionText} (tính theo công thức chuẩn từ dữ liệu công bố của các chương trình đào tạo).`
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
      heading: `3. Mặt bằng điểm chuẩn và học phí trung bình tham khảo`,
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
      question: `Điểm chuẩn và học phí trung bình tham khảo tại ${school.name} khoảng bao nhiêu?`,
      answer: `Điểm chuẩn gần nhất ghi nhận ${cutoffText}. Mức học phí trung bình tham khảo: ${tuitionText}.`,
    },
    {
      question: `Làm sao so sánh ${school.shortName || school.name} với các trường khác?`,
      answer: `Bạn có thể nhấn nút "So sánh trường" ở đầu trang để đặt tối đa 3 trường cạnh nhau về khu vực, loại hình, học phí trung bình, khoảng điểm chuẩn, ngành đào tạo tiêu biểu và phương thức xét tuyển.`,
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

/** Tạo dữ liệu câu hỏi thường gặp chuẩn SEO & Schema.org cho trang danh mục Tìm trường (/truong). */
export function buildSchoolDirectorySeo(totalSchools: number): {
  sections: SchoolSeoSection[];
  faqs: SeoFaqItem[];
  jsonLd: Record<string, unknown>;
} {
  const countText = totalSchools > 0 ? `${totalSchools} trường đại học, học viện` : "hệ thống trường đại học, học viện";

  const sections: SchoolSeoSection[] = [];

  const faqs: SeoFaqItem[] = [
    {
      question: "Có thể tìm và lọc trường đại học theo những tiêu chí nào trên Trovio?",
      answer:
        `Danh mục tổng hợp ${countText} trên cả 3 miền Bắc – Trung – Nam. Bạn có thể tìm theo tên trường, tên viết tắt, mã trường quy ước (như BKA, KHA, UEL, QSB) hoặc thành phố, đồng thời kết hợp lọc theo khu vực, loại hình (Công lập, Tư thục, Quốc tế) và khung học phí trung bình mỗi năm.`,
    },
    {
      question: "Nên cân nhắc những yếu tố nào khi chọn và so sánh trường đại học?",
      answer:
        "Bạn nên đối chiếu đồng thời học phí trung bình, mô hình trường (công lập, tư thục hay quốc tế), khu vực địa lý, khoảng điểm chuẩn các năm và danh mục ngành đào tạo trên trang chi tiết của từng trường.",
    },
    {
      question: "Thông tin điểm chuẩn và học phí trên trang tìm trường lấy từ đâu?",
      answer:
        "Dữ liệu được Trovio tổng hợp từ đề án tuyển sinh và thông báo công khai của từng cơ sở giáo dục đại học. Thí sinh luôn nên đối chiếu lại ở website chính thức của trường trước khi nộp hồ sơ.",
    },
    {
      question: "Làm sao so sánh nhiều trường đại học cùng lúc?",
      answer:
        'Ở mỗi thẻ trường hoặc ngay trong ô gợi ý tìm kiếm, nhấn nút "So sánh" để chọn từ 2 đến 3 trường rồi bấm "So sánh ngay" để đối chiếu khu vực, loại hình, học phí trung bình, điểm chuẩn, ngành đào tạo tiêu biểu và phương thức xét tuyển.',
    },
  ];

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "Tìm trường đại học & học viện tại Việt Nam — Trovio",
        description: `Tra cứu ${countText} tại Việt Nam theo khu vực, loại hình, học phí trung bình và điểm chuẩn cấp trường.`,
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
