import { type NextRequest } from "next/server";
import { AccountController } from "@/controllers/account.controller";

/** GET /api/account/share/comments — uỷ quyền AccountController */
export async function GET(req: NextRequest) {
  return AccountController.listShareComments(req);
}

/** DELETE /api/account/share/comments — uỷ quyền AccountController */
export async function DELETE(req: NextRequest) {
  return AccountController.deleteShareComment(req);
}
