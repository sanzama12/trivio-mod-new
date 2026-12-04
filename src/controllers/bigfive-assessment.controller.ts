/**
 * CONTROLLER LAYER (MVC Architecture) — BigFiveAssessmentController
 *
 * Điều phối toàn bộ API trắc nghiệm Big Five OCEAN (IPIP-BFM-50):
 * - GET/PUT/POST/DELETE /api/v1/bigfive/draft       : lưu/khôi phục tiến độ 50 câu.
 * - POST                /api/v1/bigfive/submit      : chỉ nhận `{ answers, assessmentVersion? }`, backend tự chấm điểm.
 * - GET                 /api/v1/bigfive/results     : lịch sử làm bài Big Five của chủ sở hữu hiện tại.
 * - GET / DELETE        /api/v1/bigfive/results/[id]: xem lại / xóa báo cáo (kiểm soát quyền sở hữu).
 */
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { apiError, apiOk, withApiErrors } from "@/lib/api-response";
import { BodyTooLargeError, jsonBody, readJson, tooLarge } from "@/lib/http";
import { attachQuizGuestCookie, quizDraftIdentity } from "@/lib/quiz-guest";
import { bigFiveAssessmentService } from "@/services/bigfive-assessment.service";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

export class BigFiveAssessmentController {
  static async getDraft(): Promise<Response> {
    try {
      const user = await getCurrentUser();
      if (!user) {
        return NextResponse.json(
          { ok: false, message: "Vui lòng đăng nhập tài khoản để làm bài và lưu tiến độ Big Five." },
          { status: 401, headers: NO_STORE_HEADERS },
        );
      }
      const identity = await quizDraftIdentity(user.id);
      const data = await bigFiveAssessmentService.loadDraft(
        identity.subject,
        identity.guestSubject,
        true,
      );
      return attachQuizGuestCookie(
        NextResponse.json({ ok: true, ...data }, { headers: NO_STORE_HEADERS }),
        identity.guestToken,
      );
    } catch (error) {
      console.error("[trovio:bigfive-draft] GET failed:", error);
      return NextResponse.json(
        { ok: false, message: "Không tải được tiến độ Big Five từ cơ sở dữ liệu." },
        { status: 500 },
      );
    }
  }

  static async saveDraft(req: Request): Promise<Response> {
    let body: { draft?: unknown } | null = null;
    try {
      body = await readJson<{ draft?: unknown }>(req, 32 * 1024);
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
          { ok: false, message: "Vui lòng đăng nhập tài khoản để lưu tiến độ Big Five." },
          { status: 401, headers: NO_STORE_HEADERS },
        );
      }
      const identity = await quizDraftIdentity(user.id);
      const saved = await bigFiveAssessmentService.saveDraft(identity.subject, body.draft ?? null);
      return attachQuizGuestCookie(
        NextResponse.json({ ok: true, ...saved }, { headers: NO_STORE_HEADERS }),
        identity.guestToken,
      );
    } catch (error) {
      console.error("[trovio:bigfive-draft] SAVE failed:", error);
      return NextResponse.json(
        { ok: false, message: "Chưa lưu được tiến độ Big Five." },
        { status: 500 },
      );
    }
  }

  static async removeDraft(): Promise<Response> {
    try {
      const user = await getCurrentUser();
      if (!user) {
        return NextResponse.json(
          { ok: false, message: "Vui lòng đăng nhập tài khoản để xóa nháp Big Five." },
          { status: 401, headers: NO_STORE_HEADERS },
        );
      }
      const identity = await quizDraftIdentity(user.id);
      await bigFiveAssessmentService.removeDraft(identity.subject);
      return attachQuizGuestCookie(
        NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS }),
        identity.guestToken,
      );
    } catch (error) {
      console.error("[trovio:bigfive-draft] DELETE failed:", error);
      return NextResponse.json({ ok: false, message: "Chưa xóa được nháp Big Five." }, { status: 500 });
    }
  }

  /** POST /api/v1/bigfive/submit — Chỉ tiếp nhận câu trả lời thô, backend tự đảo điểm & lưu lịch sử mới. */
  static async submit(request: Request): Promise<Response> {
    return withApiErrors(async () => {
      const { body, error } = await jsonBody<{ answers?: unknown; assessmentVersion?: unknown }>(
        request,
        32 * 1024,
      );
      if (error) return error;

      const user = await getCurrentUser();
      if (!user) {
        const res = apiError(401, "UNAUTHORIZED", "Vui lòng đăng nhập tài khoản để làm bài và lưu kết quả Big Five.");
        res.headers.set("Cache-Control", "private, no-store");
        return res;
      }
      const identity = await quizDraftIdentity(user.id);

      const outcome = await bigFiveAssessmentService.submitAssessment(
        { rawAnswers: body?.answers, assessmentVersion: body?.assessmentVersion },
        {
          userId: user.id,
          subject: identity.subject,
          guestSubject: identity.guestSubject,
        },
      );

      if (!outcome.ok) {
        const details = [
          ...(outcome.error.missingQuestionIds ?? []).map((id) => ({ field: id, message: "Câu hỏi chưa được trả lời." })),
          ...(outcome.error.invalidQuestionIds ?? []).map((id) => ({ field: id, message: "Giá trị câu trả lời không hợp lệ." })),
        ];
        const res = apiError(400, outcome.error.code, outcome.error.message, { details });
        res.headers.set("Cache-Control", "private, no-store");
        return attachQuizGuestCookie(res, identity.guestToken);
      }

      const res = apiOk(
        {
          resultId: outcome.resultId,
          result: outcome.result,
          hollandContext: outcome.hollandContext,
        },
        { status: 201, headers: NO_STORE_HEADERS },
      );
      return attachQuizGuestCookie(res, identity.guestToken);
    });
  }

  static async listResults(): Promise<Response> {
    return withApiErrors(async () => {
      const user = await getCurrentUser();
      if (!user) {
        const res = apiError(401, "UNAUTHORIZED", "Vui lòng đăng nhập tài khoản để xem lịch sử Big Five.");
        res.headers.set("Cache-Control", "private, no-store");
        return res;
      }
      const identity = await quizDraftIdentity(user.id);
      const items = await bigFiveAssessmentService.listHistory({
        userId: user.id,
        subject: identity.subject,
        guestSubject: identity.guestSubject,
      });

      const summaries = items.map((item) => ({
        id: item.resultId!,
        rawScores: item.rawScores,
        oceanRaw: item.oceanRaw,
        oceanNormalized: item.oceanNormalized,
        status: item.validity.status,
        completedAt: item.completedAt,
        assessmentVersion: item.assessmentVersion,
        scoringModelVersion: item.scoringModelVersion,
      }));

      const res = apiOk({ items: summaries }, { headers: NO_STORE_HEADERS });
      return attachQuizGuestCookie(res, identity.guestToken);
    });
  }

  static async getResult(resultId: string): Promise<Response> {
    return withApiErrors(async () => {
      const user = await getCurrentUser();
      if (!user) {
        const res = apiError(401, "UNAUTHORIZED", "Vui lòng đăng nhập tài khoản để xem báo cáo Big Five.");
        res.headers.set("Cache-Control", "private, no-store");
        return res;
      }
      const identity = await quizDraftIdentity(user.id);
      const loaded = await bigFiveAssessmentService.getResultDetail(resultId, {
        userId: user.id,
        subject: identity.subject,
        guestSubject: identity.guestSubject,
      });

      if (!loaded) {
        const res = apiError(404, "NOT_FOUND", "Không tìm thấy kết quả Big Five thuộc quyền truy cập của bạn.");
        res.headers.set("Cache-Control", "private, no-store");
        return attachQuizGuestCookie(res, identity.guestToken);
      }

      const res = apiOk(
        {
          resultId: loaded.result.resultId,
          result: loaded.result,
          hollandContext: loaded.hollandContext,
        },
        { headers: NO_STORE_HEADERS },
      );
      return attachQuizGuestCookie(res, identity.guestToken);
    });
  }

  static async deleteResult(resultId: string): Promise<Response> {
    return withApiErrors(async () => {
      const user = await getCurrentUser();
      if (!user) {
        const res = apiError(401, "UNAUTHORIZED", "Vui lòng đăng nhập tài khoản để quản lý kết quả Big Five.");
        res.headers.set("Cache-Control", "private, no-store");
        return res;
      }
      const identity = await quizDraftIdentity(user.id);
      const deleted = await bigFiveAssessmentService.deleteResult(resultId, {
        userId: user.id,
        subject: identity.subject,
        guestSubject: identity.guestSubject,
      });

      if (!deleted) {
        const res = apiError(404, "NOT_FOUND", "Không tìm thấy kết quả Big Five cần xóa.");
        res.headers.set("Cache-Control", "private, no-store");
        return attachQuizGuestCookie(res, identity.guestToken);
      }

      const res = apiOk({ deleted: true, id: resultId }, { headers: NO_STORE_HEADERS });
      return attachQuizGuestCookie(res, identity.guestToken);
    });
  }
}
