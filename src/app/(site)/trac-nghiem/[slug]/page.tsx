import type { Metadata } from "next";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { repositories } from "@database/repositories";
import { Breadcrumb } from "@/components/ui/misc";
import {
  CuratedAssessmentStudio,
  type CatalogMajorBrief,
  type CatalogSchoolBrief,
} from "@/components/quiz/curated-assessment-studio";
import { getCuratedAssessment } from "@/domain/curated-assessments";
import { catalogService } from "@/services/catalog.service";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const assessment = getCuratedAssessment(slug);
  if (!assessment) {
    return { title: "Trắc nghiệm chọn ngành & trường" };
  }
  return {
    title: assessment.title,
    description: assessment.subtitle,
  };
}

export default async function CuratedAssessmentPage({ params }: Props) {
  const { slug } = await params;
  if (slug === "holland" || slug === "riasec") {
    redirect("/trac-nghiem");
  }

  const assessment = getCuratedAssessment(slug);
  if (!assessment) {
    notFound();
  }

  const [discovery, searchRows] = await Promise.all([
    catalogService.getDiscoveryPage(),
    typeof repositories.catalog.findSchoolSearchRows === "function"
      ? repositories.catalog.findSchoolSearchRows().catch(() => [])
      : Promise.resolve([]),
  ]);

  const majorToGroup = new Map(discovery.items.map((item) => [item.major.id, item.group.id]));
  const groupToSchoolSet = new Map<string, Set<string>>();

  for (const row of searchRows) {
    const groupId = majorToGroup.get(row.majorId);
    if (!groupId || !row.schoolId) continue;
    let set = groupToSchoolSet.get(groupId);
    if (!set) {
      set = new Set<string>();
      groupToSchoolSet.set(groupId, set);
    }
    set.add(row.schoolId);
  }

  const schoolIdsByGroup: Record<string, string[]> = {};
  for (const [groupId, idSet] of groupToSchoolSet.entries()) {
    schoolIdsByGroup[groupId] = [...idSet];
  }

  const schools: CatalogSchoolBrief[] = discovery.schools.map((s) => ({
    id: s.id,
    slug: s.slug,
    code: s.code,
    name: s.name,
    shortName: s.shortName,
    region: s.region,
    city: s.city,
    type: s.type,
  }));

  const majors: CatalogMajorBrief[] = discovery.items.map((item) => ({
    id: item.major.id,
    slug: item.major.slug,
    code: item.major.code,
    name: item.major.name,
    groupId: item.group.id,
    groupName: item.group.name,
    programCount: item.programCount,
    schoolCount: item.schoolCount,
  }));

  return (
    <div className="relative min-h-screen pb-20 text-slate-900">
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

      <div className="container-page pt-5 md:pt-7">
        <Breadcrumb
          items={[
            { label: "Trang chủ", href: "/" },
            { label: "Trắc nghiệm chọn ngành & trường", href: "/trac-nghiem" },
            { label: assessment.shortTitle },
          ]}
        />
        <CuratedAssessmentStudio
          key={assessment.slug}
          slug={assessment.slug}
          groups={discovery.groups.map((g) => g.group)}
          schools={schools}
          majors={majors}
          schoolIdsByGroup={schoolIdsByGroup}
        />
      </div>
    </div>
  );
}
