import type { Metadata } from "next";
import Image from "next/image";
import { Breadcrumb } from "@/components/ui/misc";
import { RiasecQuiz } from "@/components/quiz/riasec-quiz";
import { catalogService } from "@/services/catalog.service";
import { riasecForGroup } from "@/services/major-mapping.service";
import type { RiasecStudyGroup } from "@/domain/riasec-guidance";

export const metadata: Metadata = {
  title: "Trắc nghiệm Holland RIASEC",
  description:
    "Khám phá sáu nhóm sở thích nghề nghiệp Holland RIASEC qua 60 hoạt động và đối chiếu trực tiếp với ngành học, trường đại học thực tế trên TriOVO.",
};

export default async function RiasecPage() {
  const discovery = await catalogService.getDiscoveryPage();

  const studyGroups: RiasecStudyGroup[] = discovery.groups.flatMap(({ group, majorCount, programCount, schoolCount }) => {
    const riasec = riasecForGroup(group.id);
    return riasec
      ? [
          {
            id: group.id,
            name: group.name,
            riasec,
            majorCount,
            programCount,
            schoolCount,
          },
        ]
      : [];
  });

  return (
    <div className="relative min-h-screen pb-20 text-slate-900">
      {/* Lớp nền huyền ảo đồng bộ ngôn ngữ thiết kế toàn dự án TriOVO */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#F3F9FA]">
        <Image
          src="/images/about/about-ethereal-bg.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/50 via-[#F3F9FA]/45 to-[#F3F9FA]/85" />
      </div>

      <div id="lam-bai" className="container-page pt-5 md:pt-7">
        <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Trắc nghiệm chọn ngành & trường" }]} />
        <RiasecQuiz groups={studyGroups} />
      </div>
    </div>
  );
}
