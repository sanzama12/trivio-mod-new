/**
 * SERVICE LAYER (MVC Architecture) — QuizPageService
 * Cung cấp các Read-Model chuẩn hoá cho các trang Trắc nghiệm (Holland RIASEC, Big Five, O*NET).
 * Giữ cho tầng View (Server Components) mỏng nhẹ, không bao giờ truy cập trực tiếp Repository.
 */
import { repositories } from "@database/repositories";
import { getCuratedAssessment } from "@/domain/curated-assessments";
import type { RiasecStudyGroup } from "@/domain/riasec-guidance";
import type {
  CatalogMajorBrief,
  CatalogSchoolBrief,
  CuratedAssessmentPageData,
} from "@/models/dtos";
import { catalogService } from "./catalog.service";
import { riasecForGroup } from "./major-mapping.service";

export const quizPageService = {
  /** Chuẩn bị danh sách nhóm ngành kèm nhãn RIASEC và thống kê trường/ngành cho trang /trac-nghiem. */
  async getRiasecStudyGroups(): Promise<RiasecStudyGroup[]> {
    const discovery = await catalogService.getDiscoveryPage();

    return discovery.groups.flatMap(({ group, majorCount, programCount, schoolCount }) => {
      const riasec = riasecForGroup(group.id);
      if (!riasec) return [];
      return [
        {
          id: group.id,
          name: group.name,
          riasec,
          majorCount,
          programCount,
          schoolCount,
        },
      ];
    });
  },

  /** Chuẩn bị toàn bộ dữ liệu trường/ngành thật theo khối ngành cho trang /trac-nghiem/[slug]. */
  async getCuratedAssessmentPageData(slug: string): Promise<CuratedAssessmentPageData | null> {
    const assessment = getCuratedAssessment(slug);
    if (!assessment) return null;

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
      let schoolSet = groupToSchoolSet.get(groupId);
      if (!schoolSet) {
        schoolSet = new Set<string>();
        groupToSchoolSet.set(groupId, schoolSet);
      }
      schoolSet.add(row.schoolId);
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

    return {
      assessment,
      groups: discovery.groups.map((g) => g.group),
      schools,
      majors,
      schoolIdsByGroup,
    };
  },
};
