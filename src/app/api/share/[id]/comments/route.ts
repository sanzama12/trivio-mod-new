import { CommunityController } from "@/controllers/community.controller";

/** POST /api/share/[id]/comments — uỷ quyền CommunityController */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return CommunityController.addShareComment(req, id);
}
