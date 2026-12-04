import { ProfileHubController } from "@/controllers/profile-hub.controller";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return ProfileHubController.exportData(req);
}
