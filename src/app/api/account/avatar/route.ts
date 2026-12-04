import { ProfileHubController } from "@/controllers/profile-hub.controller";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return ProfileHubController.uploadAvatar(req);
}

export async function DELETE() {
  return ProfileHubController.removeAvatar();
}
