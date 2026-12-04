/**
 * SERVICE LAYER (MVC Architecture) — QuizPageService
 * Cung cấp Read-Model chuẩn hoá cho trang Trắc nghiệm hướng nghiệp Holland RIASEC.
 * Giữ cho tầng View (Server Components) mỏng nhẹ, không bao giờ truy cập trực tiếp Repository.
 */
import type { RiasecStudyGroup } from "@/domain/riasec-guidance";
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
};
