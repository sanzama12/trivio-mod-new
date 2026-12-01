import { type NextRequest } from "next/server";
import { CatalogController } from "@/controllers/catalog.controller";

/** GET /api/majors/compare?ids=major1,major2,major3,major4 */
export async function GET(req: NextRequest) {
  return CatalogController.compareMajors(req);
}
