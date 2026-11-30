import Link from "next/link";
import { LuBookOpenCheck, LuCheck, LuChevronDown, LuCompass, LuLayers, LuScale } from "react-icons/lu";
import type { SchoolSeoSection, SeoFaqItem } from "@/lib/school-seo";

export function SchoolSeoArticle({
  kicker,
  title,
  sections,
  faqs,
  showQuickLinks = false,
}: {
  kicker: string;
  title: string;
  sections: SchoolSeoSection[];
  faqs: SeoFaqItem[];
  showQuickLinks?: boolean;
}) {
  return (
    <article
      aria-labelledby="school-seo-article-title"
      className="mt-10 rounded-[24px] border border-[#CFDFE2] bg-white p-6 shadow-xs sm:p-8"
    >
      <header className="border-b border-[#E8F1F2] pb-5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9F7CE] bg-[#E8FAE8] px-3 py-1 text-[11px] font-extrabold tracking-wider text-[#287E29] uppercase">
          <LuBookOpenCheck className="size-3.5" aria-hidden />
          {kicker}
        </span>
        <h2
          id="school-seo-article-title"
          className="mt-3 text-xl font-extrabold tracking-tight text-[#073A3B] sm:text-2xl"
        >
          {title}
        </h2>
      </header>

      <div className="mt-6 space-y-6">
        {sections.map((section) => (
          <section key={section.id} aria-labelledby={section.id} className="space-y-3">
            <h3 id={section.id} className="text-base font-extrabold text-[#073A3B] sm:text-lg">
              {section.heading}
            </h3>
            {section.paragraphs.map((text, idx) => (
              <p key={idx} className="text-sm leading-7 text-slate-700 sm:text-[15px]">
                {text}
              </p>
            ))}
            {section.highlights && section.highlights.length > 0 ? (
              <ul className="grid gap-2.5 pt-1 sm:grid-cols-2">
                {section.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 rounded-xl border border-[#E8F1F2] bg-[#F3F9FA] px-3.5 py-2.5 text-xs leading-relaxed font-medium text-[#073A3B] sm:text-[13px]"
                  >
                    <LuCheck className="mt-0.5 size-4 shrink-0 text-[#287E29]" aria-hidden />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>

      {faqs.length > 0 ? (
        <section aria-labelledby="school-seo-faq-title" className="mt-8 border-t border-[#E8F1F2] pt-6">
          <h3 id="school-seo-faq-title" className="text-base font-extrabold text-[#073A3B] sm:text-lg">
            Câu hỏi thường gặp
          </h3>
          <div className="mt-3.5 space-y-2.5">
            {faqs.map((faq) => (
              <details
                key={faq.question}
                className="group rounded-2xl border border-[#CFDFE2] bg-[#F3F9FA]/60 px-4 py-3 transition-colors open:border-[#57D061] open:bg-[#F7FFF0]"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-[#073A3B]">
                  <span>{faq.question}</span>
                  <LuChevronDown
                    className="size-4 shrink-0 text-[#0F4F50] transition-transform duration-200 group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <p className="mt-2.5 border-t border-[#E8F1F2] pt-2.5 text-xs leading-6 text-slate-700 sm:text-sm">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {showQuickLinks ? (
        <nav
          aria-label="Công cụ liên quan khi chọn trường"
          className="mt-7 flex flex-wrap items-center gap-2.5 border-t border-[#E8F1F2] pt-5"
        >
          <Link
            href="/nganh"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] px-3.5 py-2 text-xs font-bold text-[#073A3B] transition hover:border-[#57D061] hover:bg-[#E8FAE8]"
          >
            <LuLayers className="size-3.5 text-[#287E29]" aria-hidden />
            Tra cứu theo ngành học
          </Link>
          <Link
            href="/diem-cua-toi"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] px-3.5 py-2 text-xs font-bold text-[#073A3B] transition hover:border-[#57D061] hover:bg-[#E8FAE8]"
          >
            <LuCompass className="size-3.5 text-[#287E29]" aria-hidden />
            Tính điểm &amp; đối chiếu mức phù hợp
          </Link>
          <Link
            href="/so-sanh?tab=truong"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] px-3.5 py-2 text-xs font-bold text-[#073A3B] transition hover:border-[#57D061] hover:bg-[#E8FAE8]"
          >
            <LuScale className="size-3.5 text-[#287E29]" aria-hidden />
            So sánh trường đại học
          </Link>
        </nav>
      ) : null}
    </article>
  );
}
