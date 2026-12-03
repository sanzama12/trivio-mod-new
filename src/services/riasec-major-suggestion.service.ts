import "server-only";
import type { RiasecResult } from "@/domain/types";
import { suggestRiasecMajors, type RiasecSuggestedSchool } from "@/domain/riasec-guidance";
import { riasecForGroup } from "./major-mapping.service";
import { repositories } from "@database/repositories";

export async function getRiasecMajorSuggestions(result: RiasecResult) {
  if (result.isFlatProfile) return [];
  const { groups, majors, schools, stats } = await repositories.catalog.findDiscoveryCatalog();
  const studyGroups = groups.flatMap((group) => {
    const riasec = riasecForGroup(group.id);
    return riasec ? [{ id: group.id, name: group.name, riasec }] : [];
  });

  const baseSuggestions = suggestRiasecMajors(result, studyGroups, majors, stats, 6);
  if (!baseSuggestions.length || !schools.length || typeof repositories.catalog.findSchoolSearchRows !== "function") {
    return baseSuggestions;
  }

  try {
    const searchRows = await repositories.catalog.findSchoolSearchRows();
    const schoolById = new Map(schools.map((school) => [school.id, school]));
    const schoolIdsByMajor = new Map<string, Set<string>>();

    for (const row of searchRows) {
      if (!row.majorId || !row.schoolId) continue;
      let set = schoolIdsByMajor.get(row.majorId);
      if (!set) {
        set = new Set<string>();
        schoolIdsByMajor.set(row.majorId, set);
      }
      set.add(row.schoolId);
    }

    return baseSuggestions.map((item) => {
      const matchedIds = schoolIdsByMajor.get(item.major.id);
      if (!matchedIds || matchedIds.size === 0) return item;

      const realSchools: RiasecSuggestedSchool[] = [...matchedIds]
        .map((id) => schoolById.get(id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s))
        .sort((a, b) => a.code.localeCompare(b.code, "vi") || a.name.localeCompare(b.name, "vi"))
        .slice(0, 4)
        .map((s) => ({
          id: s.id,
          slug: s.slug,
          code: s.code,
          name: s.name,
          shortName: s.shortName,
          region: s.region,
          type: s.type,
        }));

      return {
        ...item,
        schoolCount: item.schoolCount > 0 ? item.schoolCount : matchedIds.size,
        schools: realSchools,
      };
    });
  } catch {
    return baseSuggestions;
  }
}
