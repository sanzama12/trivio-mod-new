import Link from "next/link";
import { LuChevronDown } from "@/components/ui/icons";
import type { SchoolSeoSection, SeoFaqItem } from "@/lib/school-seo";

export function SchoolSeoArticle({
  title = "Câu hỏi thường gặp",
  description,
  sections = [],
  faqs,
  showQuickLinks = false,
}: {
  kicker?: string;
  title?: string;
  description?: string;
  sections?: SchoolSeoSection[];
  faqs: SeoFaqItem[];
  showQuickLinks?: boolean;
}) {
  // Defensive fallback in case any caller still supplies prose sections.
  const sectionFaqs: SeoFaqItem[] = sections.map((section) => ({
    question: section.heading.replace(/^\d+\.\s*/, ""),
    answer: [
      ...section.paragraphs,
      ...(section.highlights && section.highlights.length > 0 ? [section.highlights.join(" • ")] : []),
    ].join(" "),
  }));
  const faqItems = [...sectionFaqs, ...faqs];

  if (faqItems.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="school-seo-faq-title"
      className="mt-10 rounded-[24px] border border-[#D3E3F7] bg-white p-6 shadow-[0_10px_28px_-18px_rgba(6, 27, 66,0.08)] sm:p-8 lg:p-10"
    >
      <div className="grid gap-8 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)] lg:items-start lg:gap-12">
        <div>
          <span className="text-[11px] font-extrabold tracking-[0.14em] text-[#3576BC] uppercase">
            Giải đáp nhanh
          </span>
          <h2
            id="school-seo-faq-title"
            className="mt-2 text-xl font-extrabold tracking-tight text-[#061B42] sm:text-2xl"
          >
            {title}
          </h2>
          {description ? (
            <p className="mt-2.5 text-sm leading-6 text-[#475B78]">{description}</p>
          ) : null}

          {showQuickLinks ? (
            <nav
              aria-label="Công cụ liên quan khi chọn trường"
              className="mt-5 flex flex-col gap-2 border-t border-[#E5EFFC] pt-4"
            >
              <Link
                href="/nganh"
                className="inline-flex items-center justify-between rounded-xl border border-[#D3E3F7] bg-[#F8FBFF] px-3.5 py-2.5 text-xs font-bold text-[#061B42] transition hover:border-[#7CC0EE] hover:bg-[#F2F8FF]"
              >
                <span>Tra cứu theo ngành học</span>
                <span aria-hidden className="text-[#3576BC]">→</span>
              </Link>
              <Link
                href="/trac-nghiem"
                className="inline-flex items-center justify-between rounded-xl border border-[#D3E3F7] bg-[#F8FBFF] px-3.5 py-2.5 text-xs font-bold text-[#061B42] transition hover:border-[#7CC0EE] hover:bg-[#F2F8FF]"
              >
                <span>Trắc nghiệm hướng nghiệp RIASEC</span>
                <span aria-hidden className="text-[#3576BC]">→</span>
              </Link>
              <Link
                href="/so-sanh?tab=truong"
                className="inline-flex items-center justify-between rounded-xl border border-[#D3E3F7] bg-[#F8FBFF] px-3.5 py-2.5 text-xs font-bold text-[#061B42] transition hover:border-[#7CC0EE] hover:bg-[#F2F8FF]"
              >
                <span>So sánh trường đại học</span>
                <span aria-hidden className="text-[#3576BC]">→</span>
              </Link>
            </nav>
          ) : null}
        </div>

        <div className="min-w-0 space-y-3">
          {faqItems.map((faq) => (
            <details
              key={faq.question}
              className="group rounded-2xl border border-[#D3E3F7] bg-[#F8FBFF] px-5 py-4 transition-colors open:border-[#7CC0EE] open:bg-[#F2F8FF] sm:px-6"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-[#061B42] sm:text-[15px]">
                <h3>{faq.question}</h3>
                <LuChevronDown
                  className="size-4 shrink-0 text-[#0A3D82] transition-transform duration-200 group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <p className="mt-3 max-w-[68ch] border-t border-[#E5EFFC] pt-3 text-sm leading-7 text-[#475B78]">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
