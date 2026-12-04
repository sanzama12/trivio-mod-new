import { AccountController } from "@/controllers/account.controller";

/** DELETE /api/account/google — uỷ quyền AccountController (yêu cầu xác thực lại) */
export async function DELETE(req: Request) {
  return AccountController.unlinkGoogle(req);
}
