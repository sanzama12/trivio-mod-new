"use client";

import dynamic from "next/dynamic";

const KnowledgeOdyssey3D = dynamic(
  () => import("./knowledge-odyssey-3d").then((mod) => mod.KnowledgeOdyssey3D),
  {
    ssr: false,
    loading: () => (
      <section
        aria-label="Đang khởi tạo không gian 3D Hải trình Học thức"
        className="relative flex min-h-[640px] w-full items-center justify-center overflow-hidden bg-[#031118] text-slate-200"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_22%_60%,rgba(87,208,97,0.2),transparent_40%),radial-gradient(circle_at_78%_40%,rgba(56,189,248,0.2),transparent_42%)]"
        />
        <div className="container-page relative z-10 py-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#96D962]/30 bg-[#062124]/80 px-3.5 py-1.5 text-xs font-extrabold tracking-widest text-[#96D962] uppercase">
            Hải trình Học thức 3D · Thuyền Tri thức → Tàu Vũ trụ
          </span>
          <h2 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Căng buồm từ biển sách, bứt tốc vào vũ trụ tương lai.
          </h2>
        </div>
      </section>
    ),
  },
);

export function KnowledgeOdysseySection(props: {
  schoolCount: number;
  majorCount: number;
  programCount: number;
}) {
  return <KnowledgeOdyssey3D {...props} />;
}
