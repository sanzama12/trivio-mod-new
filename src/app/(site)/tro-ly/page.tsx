import { getUiVersion } from "@/lib/ui-version.server";
import ClassicPageView from "@/classic/app/(site)/tro-ly/page";
import type { Metadata } from "next";
import { ChatWorkspace } from "@/components/chat/chat-workspace";

export const metadata: Metadata = {
  title: "Trợ lý TriOVO GPT",
  description: "Hỏi đáp ngành học, điểm chuẩn tuyển sinh TriOVO và tri thức mở rộng trực tuyến 24/7.",
};

type Props = { searchParams: Promise<{ c?: string }> };

export default async function ChatbotPage(props: Props) {
  if ((await getUiVersion()) === "classic") return <ClassicPageView {...props} />;
  const { searchParams } = props;
  const { c } = await searchParams;
  return (
    <main className="w-full border-t-2 border-[#041E42] bg-[#F3F8FF]">
      <ChatWorkspace variant="page" active initialConversationId={typeof c === "string" ? c : undefined} />
    </main>
  );
}
