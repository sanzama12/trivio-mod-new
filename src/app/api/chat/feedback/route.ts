import { ChatbotController } from "@/controllers/chatbot.controller";

/** POST /api/chat/feedback — uỷ quyền ChatbotController */
export async function POST(req: Request) {
  return ChatbotController.submitFeedback(req);
}
