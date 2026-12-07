import type { Metadata } from "next";
import { LuCompass, LuFilter, LuScale, LuTriangleAlert } from "@/components/ui/icons";
import { ADMISSION_METHODS, METHOD_KEYS } from "@/services";
import { Card, SectionHeading } from "@/components/ui/card";
import { Breadcrumb } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Cách Trovio gợi ý & nguồn dữ liệu" };

const sources = [
  {
    title: "Đề án tuyển sinh từ trường",
    desc: "Thông tin chỉ tiêu, tổ hợp, mã ngành và điều kiện xét tuyển lấy từ văn bản đề án công bố chính thức.",
  },
  {
    title: "Học phí trung bình chuẩn hóa",
    desc: "Học phí trung bình cấp trường và cấp ngành được tổng hợp theo công thức thuật toán chuẩn từ các chương trình đã công bố học phí.",
  },
  {
    title: "Điểm chuẩn THPT & Học bạ",
    desc: "Lịch sử điểm chuẩn theo phương thức điểm thi tốt nghiệp THPT và xét học bạ trên thang điểm 30 chuẩn hóa.",
  },
];

const steps = [
  {
    icon: LuCompass,
    title: "Định hướng Holland RIASEC & O*NET",
    desc: "Đối chiếu kết quả bài trắc nghiệm hướng nghiệp với cơ sở dữ liệu nghề nghiệp chuẩn quốc tế O*NET 31.0 và danh mục ngành Bộ GD&ĐT.",
  },
  {
    icon: LuFilter,
    title: "Lọc theo khu vực, loại hình & học phí",
    desc: "Thu hẹp nhanh các trường và chương trình đào tạo phù hợp với khu vực địa lý, bậc đào tạo và khung học phí trung bình.",
  },
  {
    icon: LuScale,
    title: "Đối chiếu điểm chuẩn & so sánh trực quan",
    desc: "So sánh tối đa 3 trường đại học hoặc 3 ngành học song song trên các tiêu chí cốt lõi đã xác minh.",
  },
];

const levels = [
  {
    name: "An toàn",
    rule: "Mức điểm tham khảo cao hơn điểm chuẩn gần nhất từ 1,0 điểm trở lên (thang 30).",
    cls: "border-success-100 bg-success-50 text-success-700",
  },
  {
    name: "Vừa sức",
    rule: "Chênh lệch so với điểm chuẩn gần nhất trong khoảng −0,5 đến dưới +1,0 điểm (thang 30).",
    cls: "border-primary-200 bg-primary-50 text-primary-700",
  },
  {
    name: "Thử sức",
    rule: "Mức điểm tham khảo thấp hơn điểm chuẩn gần nhất hơn 0,5 điểm (thang 30).",
    cls: "border-accent-200 bg-accent-50 text-accent-700",
  },
];

export default function HowItWorksPage() {
  return (
    <>
      <section className="bg-gradient-to-b from-primary-50 to-slate-50">
        <div className="container-page pt-6 pb-14">
          <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Cách gợi ý & dữ liệu" }]} />
          <div className="mt-8 text-center">
            <span className="inline-flex rounded-full bg-primary-600 px-3 py-1 text-[11px] font-bold tracking-wider text-white uppercase">
              Hệ thống dữ liệu minh bạch
            </span>
            <h1 className="mt-5 text-3xl font-bold tracking-tight md:text-4xl">Cách Trovio tổng hợp &amp; gợi ý</h1>
            <p className="mx-auto mt-3 max-w-2xl text-slate-600">
              Nguồn dữ liệu tuyển sinh, công thức học phí trung bình và phương pháp đối chiếu hướng nghiệp khoa học.
            </p>
          </div>
        </div>
      </section>

      <div className="container-page space-y-16 py-12">
        <section id="nguon-du-lieu">
          <SectionHeading title="Nguồn dữ liệu" subtitle="Mỗi trang chương trình ghi rõ nguồn và thời điểm kiểm tra gần nhất." />
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {sources.map((s) => (
              <Card key={s.title} className="p-6">
                <h3 className="font-bold">{s.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{s.desc}</p>
              </Card>
            ))}
          </div>
        </section>

        <section>
          <SectionHeading title="Quy trình 3 bước" subtitle="Kết hợp định hướng nghề nghiệp, lọc danh mục và so sánh thực tế." />
          <ol className="mt-6 grid gap-5 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                <span className="rounded-full bg-primary-600 px-2.5 py-1 text-[11px] font-bold text-white">BƯỚC {i + 1}</span>
                <h3 className="mt-4 flex items-center gap-2 font-bold">
                  <s.icon className="size-5 text-primary-600" aria-hidden /> {s.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600">{s.desc}</p>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <SectionHeading title="Ý nghĩa nhãn đối chiếu điểm chuẩn tham khảo" />
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {levels.map((l) => (
              <div key={l.name} className={`rounded-2xl border p-5 ${l.cls}`}>
                <p className="font-bold">{l.name}</p>
                <p className="mt-1 text-sm text-slate-700">{l.rule}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="phuong-thuc">
          <SectionHeading
            title="Phương thức điểm chuẩn hỗ trợ tra cứu"
            subtitle="Hệ thống chuẩn hóa điểm chuẩn công bố chính thức trên thang điểm 30."
          />
          <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3">Phương thức</th>
                  <th scope="col" className="px-4 py-3">Thang điểm</th>
                  <th scope="col" className="px-4 py-3">An toàn khi cao hơn chuẩn</th>
                  <th scope="col" className="px-4 py-3">Thử sức khi thấp hơn chuẩn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {METHOD_KEYS.map((k) => {
                  const m = ADMISSION_METHODS[k];
                  return (
                    <tr key={k}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{m.label}</td>
                      <td className="px-4 py-3">{m.max}</td>
                      <td className="px-4 py-3">≥ 1,0 điểm</td>
                      <td className="px-4 py-3">&gt; 0,5 điểm</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <SectionHeading title="Giới hạn hệ thống & khuyến cáo" />
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {[
              [
                "Giá trị tham khảo khách quan",
                "Mọi dữ liệu điểm chuẩn dựa trên kết quả công bố các năm trước. Điểm chuẩn thực tế phụ thuộc chỉ tiêu và phổ điểm từng năm.",
              ],
              [
                "Đối chiếu đề án mới nhất",
                "Trường có thể điều chỉnh tổ hợp, phương thức và học phí theo từng mùa tuyển sinh. Thí sinh luôn nên kiểm tra tại cổng tuyển sinh chính thức của trường.",
              ],
            ].map(([t, d]) => (
              <div key={t} className="flex gap-3 rounded-2xl border border-accent-200 bg-accent-50 p-5">
                <LuTriangleAlert className="mt-0.5 size-5 shrink-0 text-accent-700" aria-hidden />
                <div>
                  <p className="font-bold text-accent-700">{t}</p>
                  <p className="mt-1 text-sm text-slate-700">{d}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
