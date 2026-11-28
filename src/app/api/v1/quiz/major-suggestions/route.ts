import { RecommendationController } from "@/controllers/recommendation.controller";

/** POST /api/v1/quiz/major-suggestions — uỷ quyền RecommendationController */
export async function POST(request: Request) {
  return RecommendationController.getQuizMajorSuggestions(request);
}
