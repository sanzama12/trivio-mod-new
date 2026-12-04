import { ProfileHubController } from "@/controllers/profile-hub.controller";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return ProfileHubController.handleEmailChange(req);
}
