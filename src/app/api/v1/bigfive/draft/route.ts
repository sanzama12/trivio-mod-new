import { BigFiveAssessmentController } from "@/controllers/bigfive-assessment.controller";

export const dynamic = "force-dynamic";

export async function GET() {
  return BigFiveAssessmentController.getDraft();
}

export async function PUT(request: Request) {
  return BigFiveAssessmentController.saveDraft(request);
}

export async function POST(request: Request) {
  return BigFiveAssessmentController.saveDraft(request);
}

export async function DELETE() {
  return BigFiveAssessmentController.removeDraft();
}
