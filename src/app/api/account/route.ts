import { AccountController } from "@/controllers/account.controller";

/** GET /api/account — uỷ quyền AccountController */
export async function GET() {
  return AccountController.getProfile();
}

/** PATCH /api/account — uỷ quyền AccountController */
export async function PATCH(req: Request) {
  return AccountController.patchProfile(req);
}

/** DELETE /api/account — người dùng không có quyền tự xoá tài khoản (403 Forbidden) */
export async function DELETE() {
  return AccountController.deleteAccount();
}
