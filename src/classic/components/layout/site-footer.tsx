import Link from "next/link";
import { LuMail, LuPhone } from "@/components/ui/icons";
import { siteContact } from "@/lib/site-contact";
import { Logo } from "./logo";
import { TurningBook } from "@/components/layout/turning-book";

const cols = [
  {
    title: "Về hệ thống",
    links: [
      { label: "Giới thiệu chung", href: "/gioi-thieu" },
      { label: "Cách Trovio gợi ý", href: "/cach-goi-y" },
      { label: "Liên hệ & Hỗ trợ", href: "/lien-he" },
      { label: "Ủng hộ Trovio", href: "/ung-ho" },
    ],
  },
  {
    title: "Quy tắc gợi ý & Dữ liệu",
    links: [
      { label: "Biến động điểm chuẩn", href: "/xu-huong-diem-chuan" },
      { label: "Trắc nghiệm Holland RIASEC", href: "/trac-nghiem" },
      { label: "Nguồn dữ liệu đề án", href: "/cach-goi-y#nguon-du-lieu" },
    ],
  },
  {
    title: "Điều khoản & Bảo mật",
    links: [
      { label: "Điều khoản sử dụng", href: "/dieu-khoan" },
      { label: "Chính sách riêng tư", href: "/chinh-sach-rieng-tu" },
      { label: "Quy trình giải quyết khiếu nại", href: "/tro-giup#lien-he" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer data-site-footer className="relative z-10 isolate bg-[#073A3B] pb-24 text-[#C6DFDC]">
      <div className="relative isolate overflow-hidden">
        <TurningBook />
      <div className="container-page relative z-10 grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr_1.2fr]">
        <div>
          <Logo tone="white" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#B0D0CC]">
            Tra cứu tuyển sinh, so sánh trường &amp; ngành học và khám phá sở thích nghề nghiệp.
          </p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <h2 className="mb-4 text-sm font-bold text-white">{c.title}</h2>
            <ul className="space-y-3 text-sm">
              {c.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="transition-colors hover:text-[#96D962]">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <h2 className="mb-4 text-sm font-bold text-white">Liên hệ</h2>
          <ul className="space-y-3 text-sm">
            <li className="flex items-center gap-2">
              <LuMail className="size-4 shrink-0 text-[#57D061]" />
              {siteContact.demo ? <span>Chưa có email hỗ trợ</span> : <a href={`mailto:${siteContact.email}`} className="hover:text-[#96D962]">{siteContact.email}</a>}
            </li>
{siteContact.phone && <li className="flex items-center gap-2"><LuPhone className="size-4 text-[#57D061]" /><a href={`tel:${siteContact.phone}`} className="hover:text-[#96D962]">{siteContact.phone}</a></li>}

          </ul>
        </div>
      </div>
      </div>
      <div className="border-t border-[#0F4F50] py-6 text-center text-xs text-[#A3C7C3]">
        <div className="container-page flex flex-col items-center justify-between gap-4 sm:flex-row">
          <p>© {new Date().getFullYear()} Trovio. Nền tảng dữ liệu tuyển sinh mở.</p>
          <p>Dữ liệu chỉ mang tính chất tham khảo · Luôn đối chiếu đề án chính thức của trường.</p>
        </div>
      </div>
    </footer>
  );
}
