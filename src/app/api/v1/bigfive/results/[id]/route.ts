import { BigFiveAssessmentController } from "@/controllers/bigfive-assessment.controller";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return BigFiveAssessmentController.getResult(id);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return BigFiveAssessmentController.deleteResult(id);
}
