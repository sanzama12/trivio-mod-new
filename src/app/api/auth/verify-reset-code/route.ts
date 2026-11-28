import { AuthController } from "@/controllers/auth.controller";

/** POST /api/auth/verify-reset-code — uỷ quyền AuthController */
export async function POST(req: Request) {
  return AuthController.verifyResetCode(req);
}
