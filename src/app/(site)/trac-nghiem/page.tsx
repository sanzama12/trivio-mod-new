import type { Metadata } from "next";
import { EtherealBackdrop } from "@/components/ui/ethereal-backdrop";
import { Breadcrumb } from "@/components/ui/misc";
import { RiasecQuiz } from "@/components/quiz/riasec-quiz";
import { quizPageService } from "@/services";

export const metadata: Metadata = {
  title: "Trắc nghiệm Holland RIASEC",
  description:
    "Khám phá sáu nhóm sở thích nghề nghiệp Holland RIASEC qua 60 hoạt động và đối chiếu trực tiếp với ngành học, trường đại học thực tế trên TriOVO.",
};

export default async function RiasecPage() {
  const studyGroups = await quizPageService.getRiasecStudyGroups();

  return (
    <div className="relative min-h-screen pb-20 text-slate-900">
      <EtherealBackdrop />

      <div id="lam-bai" className="container-page pt-5 md:pt-7">
        <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Trắc nghiệm chọn ngành & trường" }]} />
        <RiasecQuiz groups={studyGroups} />
      </div>
    </div>
  );
}
