/**
 * CONTROLLER LAYER (MVC Architecture) — AdminOperationsController
 * Quản lý tài khoản người dùng, kiểm duyệt hỏi đáp, nguồn AI, từ đồng nghĩa chatbot và xuất khảo sát SUS.
 */
import { NextResponse } from "next/server";
import { appOrigin, requireAdmin } from "@/lib/auth";
import { jsonBody, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { aiSourceService } from "@/services";
import { analyticsService, SUS_ROLES } from "@/services/analytics.service";
import { chatbotService } from "@/services/chatbot.service";
import { qaService } from "@/services/community.service";
import { userAdminService } from "@/services/user-admin.service";

const sanitizeCsvCell = (value: unknown) => {
  let str = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  return /[",\n\r;]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

export class AdminOperationsController {
  /** POST /api/admin/users */
  static async createUser(req: Request): Promise<Response> {
    const { user, error } = await requireAdmin();
    if (error) return error;
    const wait = await rateLimit(`admin-create-user:${user.id}`, 20, 3600);
    if (wait) return tooMany(wait);
    const parsed = await jsonBody<Record<string, unknown>>(req, 4096);
    if (parsed.error) return parsed.error;
    const origin = appOrigin(req);
    const res = await userAdminService.create(
      user,
      parsed.body ?? {},
      (token) => `${origin}/quen-mat-khau?token=${encodeURIComponent(token)}`,
    );
    return NextResponse.json(res, { status: res.ok ? 200 : res.status });
  }

  /** GET /api/admin/users/[id] */
  static async getUserDetail(id: string): Promise<Response> {
    const { error } = await requireAdmin();
    if (error) return error;
    const data = await userAdminService.detail(id);
    return data
      ? NextResponse.json({ ok: true, ...data })
      : NextResponse.json({ ok: false, message: "Không tìm thấy tài khoản." }, { status: 404 });
  }

  /** POST /api/admin/users/[id] */
  static async handleUserAction(req: Request, id: string): Promise<Response> {
    const { user, error } = await requireAdmin();
    if (error) return error;
    const parsed = await jsonBody<Record<string, unknown>>(req, 2048);
    if (parsed.error) return parsed.error;
    const origin = appOrigin(req);
    const res = await userAdminService.action(
      user,
      id,
      parsed.body ?? {},
      (token) => `${origin}/quen-mat-khau?token=${encodeURIComponent(token)}`,
    );
    return NextResponse.json(res, { status: res.ok ? 200 : res.status });
  }

  /** GET /api/admin/qa */
  static async listPendingQa(): Promise<Response> {
    const { error } = await requireAdmin();
    if (error) return error;
    return NextResponse.json({ ok: true, items: await qaService.pending() });
  }

  /** POST /api/admin/qa */
  static async moderateQa(req: Request): Promise<Response> {
    const { user, error } = await requireAdmin();
    if (error) return error;
    const { body, error: tooBig } = await jsonBody(req, 2 * 1024);
    if (tooBig) return tooBig;
    const res = await qaService.moderate(user, body ?? {});
    return res.ok ? NextResponse.json(res) : NextResponse.json(res, { status: res.status });
  }

  /** POST /api/admin/ai-sources */
  static async manageAiSources(req: Request): Promise<Response> {
    const { user, error } = await requireAdmin();
    if (error) return error;
    const parsed = await jsonBody<Record<string, unknown>>(req, 8 * 1024);
    if (parsed.error) return parsed.error;
    const body = parsed.body ?? {};
    if (body.action === "save") {
      const res = await aiSourceService.save(user, body);
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }
    if (body.action === "delete") {
      const ok = typeof body.id === "string" && (await aiSourceService.remove(user, body.id));
      return NextResponse.json({ ok, message: ok ? undefined : "Không tìm thấy nguồn cần xoá." }, { status: ok ? 200 : 404 });
    }
    return NextResponse.json({ ok: false, message: "Thao tác không hợp lệ." }, { status: 400 });
  }

  /** POST /api/admin/chat-aliases */
  static async addChatAlias(req: Request): Promise<Response> {
    const { user, error } = await requireAdmin();
    if (error) return error;
    const { body, error: bodyError } = await jsonBody<Record<string, unknown>>(req, 2 * 1024);
    if (bodyError) return bodyError;
    const result = await chatbotService.addAlias(user, body ?? {});
    return NextResponse.json(result, { status: result.ok ? 201 : 400 });
  }

  /** DELETE /api/admin/chat-aliases/[id] */
  static async deleteChatAlias(id: string): Promise<Response> {
    const { user, error } = await requireAdmin();
    if (error) return error;
    const ok = await chatbotService.deleteAlias(user, id);
    return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
  }

  /** GET /api/admin/survey/export */
  static async exportSurveyCsv(): Promise<Response> {
    const { error } = await requireAdmin();
    if (error) return error;
    const list = await analyticsService.listSurveyResponses();
    const header = ["thoi_gian", "vai_tro", ...Array.from({ length: 10 }, (_, i) => `cau_${i + 1}`), "diem_sus", "gop_y"];
    const rows = list.map((r) =>
      [r.at, r.role ? SUS_ROLES[r.role] ?? r.role : "", ...r.answers, r.score, r.comment ?? ""].map(sanitizeCsvCell).join(","),
    );
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\r\n");
    const day = new Date().toISOString().slice(0, 10);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="khao-sat-sus-${day}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }
}
