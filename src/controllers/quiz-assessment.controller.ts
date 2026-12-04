/**
 * CONTROLLER LAYER (MVC Architecture) — QuizAssessmentController
 *
 * Điều phối toàn bộ API trắc nghiệm Holland Mini-IP 30 câu & đối chiếu O*NET 31.0:
 * - POST   /api/v1/quiz/submit          : chỉ nhận `{ answers }`, backend tự chấm điểm & lưu lịch sử mới.
 * - GET    /api/v1/quiz/results         : lấy lịch sử kết quả của người dùng / phiên khách hiện tại.
 * - GET    /api/v1/quiz/results/[id]    : xem lại báo cáo cụ thể (kiểm tra quyền sở hữu).
 * - DELETE /api/v1/quiz/results/[id]    : xóa kết quả cụ thể (kiểm tra quyền sở hữu).
 * - POST   /api/v1/quiz/recommendations : tính lại báo cáo theo bộ lọc Job Zone / mở rộng >200 nghề,
 *                                         hoặc khám phá tách biệt theo nhóm sở thích (Scale ID = IH).
 */
import { getCurrentUser } from "@/lib/auth";
import { apiError, apiOk, withApiErrors } from "@/lib/api-response";
import { jsonBody } from "@/lib/http";
import { attachQuizGuestCookie, quizDraftIdentity } from "@/lib/quiz-guest";
import { RIASEC_ORDER } from "@/domain/riasec";
import type { RiasecType } from "@/domain/types";
import type { MatchedFitTier } from "@/domain/onet-riasec";
import { sanitizeRiasecResult } from "@/services/riasec.service";
import { riasecAssessmentService } from "@/services/riasec-assessment.service";
import {
  exploreOnetByTopInterest,
  getRiasecRecommendationReport,
} from "@/services/riasec-major-suggestion.service";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };
const VALID_TIERS: readonly MatchedFitTier[] = ["BEST", "GOOD", "OKAY"];

function parseJobZonesParam(raw: unknown): number[] {
  if (typeof raw === "string") {
    return raw
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 5);
  }
  if (Array.isArray(raw)) {
    return raw
      .map((v) => Number(v))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 5);
  }
  return [];
}

function parseFitTiersParam(raw: unknown): MatchedFitTier[] {
  const list = typeof raw === "string" ? raw.split(",").map((s) => s.trim().toUpperCase()) : Array.isArray(raw) ? raw : [];
  return list.filter((v): v is MatchedFitTier => typeof v === "string" && (VALID_TIERS as readonly string[]).includes(v));
}

export class QuizAssessmentController {
  /** POST /api/v1/quiz/submit — Chỉ tiếp nhận `{ answers }`, tuyệt đối không tin điểm do client gửi. */
  static async submit(request: Request): Promise<Response> {
    return withApiErrors(async () => {
      const { body, error } = await jsonBody<{ answers?: unknown }>(request, 32 * 1024);
      if (error) return error;

      const user = await getCurrentUser();
      if (!user) {
        const res = apiError(401, "UNAUTHORIZED", "Vui lòng đăng nhập tài khoản để làm bài và lưu kết quả trắc nghiệm.");
        res.headers.set("Cache-Control", "private, no-store");
        return res;
      }
      const identity = await quizDraftIdentity(user.id);

      const outcome = await riasecAssessmentService.submitAssessment(body?.answers, {
        userId: user.id,
        subject: identity.subject,
        guestSubject: identity.guestSubject,
      });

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
          report: outcome.report,
        },
        { status: 201, headers: NO_STORE_HEADERS },
      );
      return attachQuizGuestCookie(res, identity.guestToken);
    });
  }

  /** GET /api/v1/quiz/results — Liệt kê lịch sử làm bài thuộc quyền sở hữu hiện tại. */
  static async listResults(): Promise<Response> {
    return withApiErrors(async () => {
      const user = await getCurrentUser();
      if (!user) {
        const res = apiError(401, "UNAUTHORIZED", "Vui lòng đăng nhập tài khoản để xem lịch sử kết quả trắc nghiệm.");
        res.headers.set("Cache-Control", "private, no-store");
        return res;
      }
      const identity = await quizDraftIdentity(user.id);
      const rows = await riasecAssessmentService.listHistory({
        userId: user.id,
        subject: identity.subject,
        guestSubject: identity.guestSubject,
      });

      const items = rows.map((row) => ({
        id: row.id,
        scores: row.scores,
        maxScore: row.maxScore,
        answered: row.answered,
        status: row.status,
        invalidReason: row.invalidReason,
        code: row.summarySnapshot?.code ?? null,
        ranking: row.summarySnapshot?.ranking ?? null,
        topMajorNames: row.summarySnapshot?.topMajorNames ?? [],
        completedAt: row.completedAt,
        assessmentVersion: row.assessmentVersion,
        scoringModelVersion: row.scoringModelVersion,
        onetDataVersion: row.onetDataVersion,
        mappingVersion: row.mappingVersion,
      }));

      const res = apiOk({ items }, { headers: NO_STORE_HEADERS });
      return attachQuizGuestCookie(res, identity.guestToken);
    });
  }

  /** GET /api/v1/quiz/results/[id] — Xem lại báo cáo cụ thể với kiểm soát quyền sở hữu. */
  static async getResult(request: Request, resultId: string): Promise<Response> {
    return withApiErrors(async () => {
      const user = await getCurrentUser();
      if (!user) {
        const res = apiError(401, "UNAUTHORIZED", "Vui lòng đăng nhập tài khoản để xem báo cáo trắc nghiệm đã lưu.");
        res.headers.set("Cache-Control", "private, no-store");
        return res;
      }
      const identity = await quizDraftIdentity(user.id);
      const url = new URL(request.url);
      const jobZones = parseJobZonesParam(url.searchParams.get("jobZones"));
      const fitTiers = parseFitTiersParam(url.searchParams.get("fitTiers"));
      const override200Cap = url.searchParams.get("override200Cap") === "1" || url.searchParams.get("override200Cap") === "true";

      const loaded = await riasecAssessmentService.getResultReport(
        resultId,
        {
          userId: user.id,
          subject: identity.subject,
          guestSubject: identity.guestSubject,
        },
        { jobZones, fitTiers, override200Cap },
      );

      if (!loaded) {
        const res = apiError(404, "NOT_FOUND", "Không tìm thấy kết quả trắc nghiệm thuộc quyền truy cập của bạn.");
        res.headers.set("Cache-Control", "private, no-store");
        return attachQuizGuestCookie(res, identity.guestToken);
      }

      const res = apiOk(
        {
          resultId: loaded.record.id,
          result: loaded.result,
          report: loaded.report,
          answers: loaded.record.answers,
        },
        { headers: NO_STORE_HEADERS },
      );
      return attachQuizGuestCookie(res, identity.guestToken);
    });
  }

  /** DELETE /api/v1/quiz/results/[id] — Xóa một kết quả trắc nghiệm thuộc quyền sở hữu. */
  static async deleteResult(resultId: string): Promise<Response> {
    return withApiErrors(async () => {
      const user = await getCurrentUser();
      if (!user) {
        const res = apiError(401, "UNAUTHORIZED", "Vui lòng đăng nhập tài khoản để quản lý kết quả trắc nghiệm.");
        res.headers.set("Cache-Control", "private, no-store");
        return res;
      }
      const identity = await quizDraftIdentity(user.id);
      const deleted = await riasecAssessmentService.deleteResult(resultId, {
        userId: user.id,
        subject: identity.subject,
        guestSubject: identity.guestSubject,
      });

      if (!deleted) {
        const res = apiError(404, "NOT_FOUND", "Không tìm thấy kết quả trắc nghiệm cần xóa.");
        res.headers.set("Cache-Control", "private, no-store");
        return attachQuizGuestCookie(res, identity.guestToken);
      }

      const res = apiOk({ deleted: true, id: resultId }, { headers: NO_STORE_HEADERS });
      return attachQuizGuestCookie(res, identity.guestToken);
    });
  }

  /**
   * POST /api/v1/quiz/recommendations —
   * 1) Nếu truyền `exploreByInterest` (R/I/A/S/E/C): khám phá nghề nghiệp theo nhóm nổi trội đơn lẻ (Scale ID = IH),
   *    tách biệt hoàn toàn khỏi đối chiếu Pearson.
   * 2) Nếu truyền `resultId` hoặc `result`: tính đối chiếu O*NET Pearson & ngành Việt Nam đã xác minh
   *    với các tùy chọn lọc (jobZones, fitTiers, override200Cap).
   */
  static async getRecommendations(request: Request): Promise<Response> {
    return withApiErrors(async () => {
      const { body, error } = await jsonBody<{
        resultId?: unknown;
        result?: unknown;
        jobZones?: unknown;
        fitTiers?: unknown;
        override200Cap?: unknown;
        exploreByInterest?: unknown;
        limit?: unknown;
      }>(request, 16 * 1024);
      if (error) return error;

      const jobZones = parseJobZonesParam(body?.jobZones);
      const fitTiers = parseFitTiersParam(body?.fitTiers);
      const override200Cap = body?.override200Cap === true;

      if (typeof body?.exploreByInterest === "string") {
        const interest = body.exploreByInterest.trim().toUpperCase() as RiasecType;
        if (!RIASEC_ORDER.includes(interest)) {
          const res = apiError(400, "VALIDATION_ERROR", "Nhóm sở thích RIASEC không hợp lệ (chỉ chấp nhận R, I, A, S, E, C).");
          res.headers.set("Cache-Control", "private, no-store");
          return res;
        }
        const limit = typeof body.limit === "number" && Number.isInteger(body.limit) ? body.limit : 24;
        const items = await exploreOnetByTopInterest(interest, { jobZones, limit });
        return apiOk(
          {
            mode: "SINGLE_INTEREST_EXPLORATION",
            interestType: interest,
            note: "Chức năng khám phá riêng theo nhóm sở thích nổi trội (O*NET High-Point Code IH), tách biệt hoàn toàn khỏi đối chiếu Pearson Correlation 6 chiều.",
            occupations: items,
          },
          { headers: NO_STORE_HEADERS },
        );
      }

      if (typeof body?.resultId === "string" && body.resultId.trim()) {
        const user = await getCurrentUser();
        const identity = await quizDraftIdentity(user?.id);
        const loaded = await riasecAssessmentService.getResultReport(
          body.resultId.trim(),
          {
            userId: user?.id ?? null,
            subject: identity.subject,
            guestSubject: identity.guestSubject,
          },
          { jobZones, fitTiers, override200Cap },
        );
        if (!loaded) {
          const res = apiError(404, "NOT_FOUND", "Không tìm thấy kết quả trắc nghiệm thuộc quyền truy cập của bạn.");
          res.headers.set("Cache-Control", "private, no-store");
          return attachQuizGuestCookie(res, identity.guestToken);
        }
        const res = apiOk(
          { resultId: loaded.record.id, result: loaded.result, report: loaded.report },
          { headers: NO_STORE_HEADERS },
        );
        return attachQuizGuestCookie(res, identity.guestToken);
      }

      const result = sanitizeRiasecResult(body?.result);
      if (!result) {
        const res = apiError(400, "VALIDATION_ERROR", "Dữ liệu hồ sơ trắc nghiệm không hợp lệ.");
        res.headers.set("Cache-Control", "private, no-store");
        return res;
      }

      const report = await getRiasecRecommendationReport(result, {
        jobZones,
        fitTiers,
        override200Cap,
      });
      return apiOk({ result, report }, { headers: NO_STORE_HEADERS });
    });
  }
}
