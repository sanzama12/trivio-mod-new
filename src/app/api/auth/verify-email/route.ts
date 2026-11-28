import { AuthController } from "@/controllers/auth.controller";

/** POST /api/auth/verify-email — uỷ quyền AuthController */
export async function POST(req: Request) {
  return AuthController.verifyEmail(req);
}
