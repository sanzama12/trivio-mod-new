import { AuthController } from "@/controllers/auth.controller";

/** POST /api/auth/reset-password — uỷ quyền AuthController */
export async function POST(req: Request) {
  return AuthController.resetPassword(req);
}
