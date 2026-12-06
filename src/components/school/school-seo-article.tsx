import Link from "next/link";
import { LuChevronDown } from "react-icons/lu";
import type { SchoolSeoSection, SeoFaqItem } from "@/lib/school-seo";
import { cn } from "@/lib/cn";

export function SchoolSeoArticle({
  title = "Câu hỏi thường gặp",
  description,
  sections = [],
  faqs,
  showQuickLinks = false,
  variant = "light",
}: {
  kicker?: string;
  title?: string;
  description?: string;
  sections?: SchoolSeoSection[];
  faqs: SeoFaqItem[];
  showQuickLinks?: boolean;
  variant?: "light" | "cosmic";
}) {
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

  const cosmic = variant === "cosmic";

  return (
    <section
      aria-labelledby="school-seo-faq-title"
      className={cn(
        "mt-10 rounded-[26px] border p-6 sm:p-8 lg:p-10",
        cosmic
          ? "border-white/10 bg-[#061D24]/85 text-slate-100 shadow-[0_24px_56px_rgba(0,0,0,0.42)] backdrop-blur-xl"
          : "border-[#D4E4E6] bg-white shadow-[0_10px_28px_-18px_rgba(7,58,59,0.08)]",
      )}
    >
      <div className="grid gap-8 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)] lg:items-start lg:gap-12">
        <div>
          <span
            className={cn(
              "text-[11px] font-extrabold tracking-[0.14em] uppercase",
              cosmic ? "text-[#96D962]" : "text-[#287E29]",
            )}
          >
            Giải đáp nhanh
          </span>
          <h2
            id="school-seo-faq-title"
            className={cn(
              "mt-2 text-xl font-extrabold tracking-tight sm:text-2xl",
              cosmic ? "text-white" : "text-[#073A3B]",
            )}
          >
            {title}
          </h2>
          {description ? (
            <p className={cn("mt-2.5 text-sm leading-6", cosmic ? "text-slate-300" : "text-[#456365]")}>{description}</p>
          ) : null}

          {showQuickLinks ? (
            <nav
              aria-label="Công cụ liên quan khi chọn trường"
              className={cn(
                "mt-5 flex flex-col gap-2 border-t pt-4",
                cosmic ? "border-white/10" : "border-[#E8F1F2]",
              )}
            >
              {[
                { href: "/nganh", label: "Tra cứu theo ngành học" },
                { href: "/trac-nghiem", label: "Trắc nghiệm hướng nghiệp RIASEC" },
                { href: "/so-sanh?tab=truong", label: "So sánh trường đại học & cao đẳng" },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex min-h-[42px] items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-bold transition",
                    cosmic
                      ? "border-white/12 bg-[#041319]/85 text-slate-100 hover:border-[#96D962]/60 hover:bg-[#092730]"
                      : "border-[#D4E4E6] bg-[#FBFEFE] text-[#073A3B] hover:border-[#68BF70] hover:bg-[#F7FCF8]",
                  )}
                >
                  <span>{item.label}</span>
                  <span aria-hidden className={cosmic ? "text-[#96D962]" : "text-[#287E29]"}>
                    →
                  </span>
                </Link>
              ))}
            </nav>
          ) : null}
        </div>

        <div className="min-w-0 space-y-3">
          {faqItems.map((faq) => (
            <details
              key={faq.question}
              className={cn(
                "group rounded-2xl border px-5 py-4 transition-colors sm:px-6",
                cosmic
                  ? "border-white/10 bg-[#041319]/80 open:border-[#96D962]/55 open:bg-[#08222B]"
                  : "border-[#D4E4E6] bg-[#FBFEFE] open:border-[#68BF70] open:bg-[#F7FCF8]",
              )}
            >
              <summary
                className={cn(
                  "flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold sm:text-[15px]",
                  cosmic ? "text-white" : "text-[#073A3B]",
                )}
              >
                <h3>{faq.question}</h3>
                <LuChevronDown
                  className={cn(
                    "size-4 shrink-0 transition-transform duration-200 group-open:rotate-180",
                    cosmic ? "text-[#96D962]" : "text-[#0F4F50]",
                  )}
                  aria-hidden
                />
              </summary>
              <p
                className={cn(
                  "mt-3 max-w-[68ch] border-t pt-3 text-sm leading-7",
                  cosmic ? "border-white/10 text-slate-300" : "border-[#E6F0F1] text-[#456365]",
                )}
              >
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
