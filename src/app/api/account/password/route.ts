import { AccountController } from "@/controllers/account.controller";

/** POST /api/account/password — uỷ quyền AccountController */
export async function POST(req: Request) {
  return AccountController.setPassword(req);
}
