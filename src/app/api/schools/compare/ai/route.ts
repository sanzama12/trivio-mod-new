import { type NextRequest } from "next/server";
import { CatalogController } from "@/controllers/catalog.controller";

export const dynamic = "force-dynamic";

/** POST /api/schools/compare/ai — Phân tích AI khách quan độc lập dựa trên báo cáo Comparison Engine */
export async function POST(req: NextRequest) {
  return CatalogController.compareSchoolsAi(req);
}
