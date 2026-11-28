import { AccountController } from "@/controllers/account.controller";

/** DELETE /api/account/sessions — uỷ quyền AccountController */
export async function DELETE() {
  return AccountController.revokeOtherSessions();
}
