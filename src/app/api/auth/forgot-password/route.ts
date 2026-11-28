import { AuthController } from "@/controllers/auth.controller";

/** POST /api/auth/forgot-password — uỷ quyền AuthController */
export async function POST(req: Request) {
  return AuthController.forgotPassword(req);
}
