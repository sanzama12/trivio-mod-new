import { AuthController } from "@/controllers/auth.controller";

/** POST /api/auth/firebase — uỷ quyền AuthController */
export async function POST(req: Request) {
  return AuthController.loginWithFirebase(req);
}
