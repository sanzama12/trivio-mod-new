import { AuthController } from "@/controllers/auth.controller";

/** POST /api/auth/refresh — uỷ quyền AuthController */
export async function POST() {
  return AuthController.refreshSession();
}
