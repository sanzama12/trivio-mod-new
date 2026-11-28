import { type NextRequest } from "next/server";
import { AuthController } from "@/controllers/auth.controller";

/** GET /api/auth/google/callback — uỷ quyền AuthController */
export async function GET(req: NextRequest) {
  return AuthController.handleGoogleCallback(req);
}
