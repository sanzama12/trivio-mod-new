import { AuthController } from "@/controllers/auth.controller";

/** POST /api/auth/register — uỷ quyền AuthController */
export async function POST(req: Request) {
  return AuthController.register(req);
}
