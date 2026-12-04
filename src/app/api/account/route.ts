import { AccountController } from "@/controllers/account.controller";

/** GET /api/account — uỷ quyền AccountController */
export async function GET() {
  return AccountController.getProfile();
}

/** PATCH /api/account — uỷ quyền AccountController */
export async function PATCH(req: Request) {
  return AccountController.patchProfile(req);
}

/** DELETE /api/account — uỷ quyền AccountController (yêu cầu xác thực lại) */
export async function DELETE(req: Request) {
  return AccountController.deleteAccount(req);
}
