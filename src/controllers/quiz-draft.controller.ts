/**
 * CONTROLLER LAYER (MVC Architecture) — QuizDraftController
 * Điều phối lưu/tải tiến độ làm bài trắc nghiệm RIASEC giữa HTTP và QuizDraftService.
 */
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { BodyTooLargeError, readJson, tooLarge } from "@/lib/http";
import { attachQuizGuestCookie, quizDraftIdentity } from "@/lib/quiz-guest";
import { quizDraftService } from "@/services/quiz-draft.service";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

export class QuizDraftController {
  static async get(): Promise<Response> {
    try {
      const user = await getCurrentUser();
      if (!user) {
        return NextResponse.json(
          { ok: false, message: "Vui lòng đăng nhập tài khoản để sử dụng và lưu tiến độ bài trắc nghiệm." },
          { status: 401, headers: NO_STORE_HEADERS },
        );
      }
      const identity = await quizDraftIdentity(user.id);
      const data = await quizDraftService.load(identity.subject, identity.guestSubject, true);
      return attachQuizGuestCookie(
        NextResponse.json({ ok: true, ...data }, { headers: NO_STORE_HEADERS }),
        identity.guestToken,
      );
    } catch (error) {
      console.error("[trovio:quiz-draft] GET failed:", error);
      return NextResponse.json(
        { ok: false, message: "Không tải được tiến độ trắc nghiệm từ cơ sở dữ liệu." },
        { status: 500 },
      );
    }
  }

  static async save(req: Request): Promise<Response> {
    let body: { draft?: unknown; submittedAnswers?: unknown } | null = null;
    try {
      body = await readJson<{ draft?: unknown; submittedAnswers?: unknown }>(req, 32 * 1024);
    } catch (error) {
      if (error instanceof BodyTooLargeError) return tooLarge();
      return NextResponse.json({ ok: false, message: "Dữ liệu không hợp lệ." }, { status: 400 });
    }
    if (!body || typeof body !== "object") {
      return NextResponse.json({ ok: false, message: "Thiếu dữ liệu cần lưu." }, { status: 400 });
    }

    try {
      const user = await getCurrentUser();
      if (!user) {
        return NextResponse.json(
          { ok: false, message: "Vui lòng đăng nhập tài khoản để lưu tiến độ bài trắc nghiệm." },
          { status: 401, headers: NO_STORE_HEADERS },
        );
      }
      const identity = await quizDraftIdentity(user.id);
      const saved = await quizDraftService.save(identity.subject, body);
      return attachQuizGuestCookie(
        NextResponse.json({ ok: true, ...saved }, { headers: NO_STORE_HEADERS }),
        identity.guestToken,
      );
    } catch (error) {
      console.error("[trovio:quiz-draft] SAVE failed:", error);
      return NextResponse.json(
        { ok: false, message: "Chưa lưu được tiến độ trắc nghiệm lên cơ sở dữ liệu." },
        { status: 500 },
      );
    }
  }

  static async remove(req: Request): Promise<Response> {
    try {
      const user = await getCurrentUser();
      if (!user) {
        return NextResponse.json(
          { ok: false, message: "Vui lòng đăng nhập tài khoản để xóa nháp bài trắc nghiệm." },
          { status: 401, headers: NO_STORE_HEADERS },
        );
      }
      const identity = await quizDraftIdentity(user.id);
      const scope = new URL(req.url).searchParams.get("scope");
      await quizDraftService.remove(identity.subject, scope);
      return attachQuizGuestCookie(
        NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS }),
        identity.guestToken,
      );
    } catch (error) {
      console.error("[trovio:quiz-draft] DELETE failed:", error);
      return NextResponse.json({ ok: false, message: "Chưa xóa được dữ liệu trắc nghiệm." }, { status: 500 });
    }
  }
}
