import { AccountController } from "@/controllers/account.controller";

/** DELETE /api/account/google — uỷ quyền AccountController */
export async function DELETE() {
  return AccountController.unlinkGoogle();
}
