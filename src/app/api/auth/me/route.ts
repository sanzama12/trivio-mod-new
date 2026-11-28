import { AuthController } from "@/controllers/auth.controller";

/** GET /api/auth/me — uỷ quyền AuthController */
export async function GET() {
  return AuthController.getCurrentUser();
}
