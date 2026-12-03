import { type NextRequest } from "next/server";
import { CatalogController } from "@/controllers/catalog.controller";

export const dynamic = "force-dynamic";

/** POST /api/majors/compare/ai — Phân tích AI khách quan độc lập dựa trên báo cáo Major Comparison Engine */
export async function POST(req: NextRequest) {
  return CatalogController.compareMajorsAi(req);
}
