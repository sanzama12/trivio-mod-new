import { ProgramController } from "@/controllers/program.controller";

export const dynamic = "force-dynamic";

/** GET /api/programs/years?ids=a,b — uỷ quyền ProgramController */
export async function GET(req: Request) {
  return ProgramController.listYears(req);
}
