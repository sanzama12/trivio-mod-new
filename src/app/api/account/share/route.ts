import { AccountController } from "@/controllers/account.controller";

/** GET /api/account/share — uỷ quyền AccountController */
export async function GET(req: Request) {
  return AccountController.getShare(req);
}

/** POST /api/account/share — uỷ quyền AccountController */
export async function POST(req: Request) {
  return AccountController.createShare(req);
}

/** DELETE /api/account/share — uỷ quyền AccountController */
export async function DELETE() {
  return AccountController.revokeShare();
}
