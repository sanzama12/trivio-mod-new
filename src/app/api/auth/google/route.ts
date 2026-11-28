import { type NextRequest } from "next/server";
import { AuthController } from "@/controllers/auth.controller";

/** GET /api/auth/google — uỷ quyền AuthController */
export async function GET(req: NextRequest) {
  return AuthController.startGoogleOAuth(req);
}
