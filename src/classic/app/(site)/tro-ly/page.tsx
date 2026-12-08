import type { Metadata } from "next";
import { ChatWorkspace } from "@/classic/components/chat/chat-workspace";

export const metadata: Metadata = {
  title: "Trợ lý TriOVO GPT",
  description: "Hỏi đáp ngành học, điểm chuẩn tuyển sinh TriOVO và tri thức mở rộng với giao diện ChatGPT nền pixel.",
};

type Props = { searchParams: Promise<{ c?: string }> };

export default async function ChatbotPage({ searchParams }: Props) {
  const { c } = await searchParams;
  return (
    <main className="w-full bg-slate-950">
      <ChatWorkspace variant="page" active initialConversationId={typeof c === "string" ? c : undefined} />
    </main>
  );
}
