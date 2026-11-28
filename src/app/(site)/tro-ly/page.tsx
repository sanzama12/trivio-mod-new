import type { Metadata } from "next";
import { ChatWorkspace } from "@/components/chat/chat-workspace";

export const metadata: Metadata = {
  title: "Trợ lý TriOVO GPT",
  description: "Hỏi đáp ngành học, điểm chuẩn tuyển sinh TriOVO và tri thức mở rộng với giao diện ChatGPT nền pixel.",
};

export default function ChatbotPage() {
  return (
    <main className="w-full bg-slate-950">
      <ChatWorkspace variant="page" active />
    </main>
  );
}
