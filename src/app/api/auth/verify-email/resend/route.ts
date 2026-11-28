import { AuthController } from "@/controllers/auth.controller";

/** POST /api/auth/verify-email/resend — uỷ quyền AuthController */
export async function POST(req: Request) {
  return AuthController.resendEmailVerification(req);
}
