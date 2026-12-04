/**
 * CONTROLLER LAYER — ProfileHubController
 * Quản lý Trung tâm Hồ sơ Cá nhân: tổng quan, thông tin cá nhân, ảnh đại diện, đổi email xác minh OTP,
 * yêu thích, so sánh đã lưu, nguyện vọng cá nhân, lịch sử trắc nghiệm, quyền riêng tư và xuất dữ liệu.
 */
import { NextResponse } from "next/server";
import sharp from "sharp";
import { authService, profileHubService } from "@/services";
import { attachSession, requireUser } from "@/lib/auth";
import { clientIp, jsonBody, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { isChatImageMime, matchesChatImageSignature } from "@/domain/chat-image";
import { MAX_AVATAR_BYTES } from "@/domain/profile-hub";

const NO_STORE = { "Cache-Control": "private, no-store" };

export class ProfileHubController {
  /** GET /api/account/profile-hub */
  static async getHub(): Promise<Response> {
    const { user, error } = await requireUser();
    if (error) return error;
    try {
      const hub = await profileHubService.getHub(user.id);
      return NextResponse.json({ ok: true, user, hub }, { headers: NO_STORE });
    } catch (err) {
      console.error("[profile-hub] lỗi tải hồ sơ:", err);
      return NextResponse.json(
        { ok: false, message: "Không thể tải dữ liệu hồ sơ cá nhân lúc này. Vui lòng thử lại." },
        { status: 500, headers: NO_STORE },
      );
    }
  }

  /** POST /api/account/profile-hub — điều phối hành động cập nhật của chính chủ tài khoản */
  static async handleAction(req: Request): Promise<Response> {
    const { user, error } = await requireUser();
    if (error) return error;
    const wait = await rateLimit(`profile-hub:${user.id}:${clientIp(req)}`, 40, 60);
    if (wait) return tooMany(wait);

    const parsed = await jsonBody<Record<string, unknown>>(req, 16 * 1024);
    if (parsed.error) return parsed.error;
    const body = parsed.body ?? {};
    const action = typeof body.action === "string" ? body.action : "";

    try {
      switch (action) {
        case "update-personal": {
          const res = await profileHubService.updatePersonalInfo(user.id, {
            name: body.name,
            province: body.province,
            gradYear: body.gradYear,
            phone: body.phone,
            gradeLevel: body.gradeLevel,
          });
          return NextResponse.json(res, { status: res.ok ? 200 : 400, headers: NO_STORE });
        }
        case "delete-assessment": {
          const id = typeof body.id === "string" ? body.id : "";
          const res = await profileHubService.deleteAssessment(user.id, id);
          return NextResponse.json(res, { status: res.ok ? 200 : 400, headers: NO_STORE });
        }
        case "toggle-favorite": {
          const kind = body.kind === "school" ? "school" : body.kind === "major" ? "major" : null;
          const op = body.op === "add" ? "add" : body.op === "remove" ? "remove" : null;
          const entityId = typeof body.entityId === "string" ? body.entityId : "";
          if (!kind || !op || !entityId) {
            return NextResponse.json({ ok: false, message: "Thiếu tham số yêu thích." }, { status: 400 });
          }
          const res = await profileHubService.toggleFavorite(user.id, kind, entityId, op);
          return NextResponse.json(res, { status: res.ok ? 200 : 400, headers: NO_STORE });
        }
        case "save-comparison": {
          const kind = body.kind === "school" ? "school" : body.kind === "major" ? "major" : null;
          const name = typeof body.name === "string" ? body.name : "";
          const itemIds = Array.isArray(body.itemIds)
            ? body.itemIds.filter((x): x is string => typeof x === "string")
            : [];
          if (!kind) return NextResponse.json({ ok: false, message: "Loại so sánh không hợp lệ." }, { status: 400 });
          const res = await profileHubService.saveComparison(user.id, { kind, name, itemIds });
          return NextResponse.json(res, { status: res.ok ? 200 : 400, headers: NO_STORE });
        }
        case "rename-comparison": {
          const id = typeof body.id === "string" ? body.id : "";
          const name = typeof body.name === "string" ? body.name : "";
          const res = await profileHubService.renameComparison(user.id, id, name);
          return NextResponse.json(res, { status: res.ok ? 200 : 400, headers: NO_STORE });
        }
        case "delete-comparison": {
          const id = typeof body.id === "string" ? body.id : "";
          const res = await profileHubService.deleteComparison(user.id, id);
          return NextResponse.json(res, { status: res.ok ? 200 : 400, headers: NO_STORE });
        }
        case "add-choice": {
          const schoolId = typeof body.schoolId === "string" ? body.schoolId : "";
          const majorId = typeof body.majorId === "string" ? body.majorId : "";
          const admissionYear = Number(body.admissionYear);
          const note = typeof body.note === "string" ? body.note : "";
          const res = await profileHubService.addChoice(user.id, { schoolId, majorId, admissionYear, note });
          return NextResponse.json(res, { status: res.ok ? 200 : 400, headers: NO_STORE });
        }
        case "update-choice": {
          const id = typeof body.id === "string" ? body.id : "";
          const res = await profileHubService.updateChoice(user.id, id, {
            ...(body.admissionYear !== undefined ? { admissionYear: Number(body.admissionYear) } : {}),
            ...(typeof body.note === "string" ? { note: body.note } : {}),
          });
          return NextResponse.json(res, { status: res.ok ? 200 : 400, headers: NO_STORE });
        }
        case "reorder-choices": {
          const orderedIds = Array.isArray(body.orderedIds)
            ? body.orderedIds.filter((x): x is string => typeof x === "string")
            : [];
          const res = await profileHubService.reorderChoices(user.id, orderedIds);
          return NextResponse.json(res, { status: res.ok ? 200 : 400, headers: NO_STORE });
        }
        case "delete-choice": {
          const id = typeof body.id === "string" ? body.id : "";
          const res = await profileHubService.deleteChoice(user.id, id);
          return NextResponse.json(res, { status: res.ok ? 200 : 400, headers: NO_STORE });
        }
        case "update-privacy": {
          const res = await profileHubService.updatePrivacySettings(user.id, {
            ...(typeof body.notificationsEnabled === "boolean" ? { notificationsEnabled: body.notificationsEnabled } : {}),
            ...(typeof body.admissionAlertsEnabled === "boolean" ? { admissionAlertsEnabled: body.admissionAlertsEnabled } : {}),
            ...(typeof body.aiPersonalizationEnabled === "boolean" ? { aiPersonalizationEnabled: body.aiPersonalizationEnabled } : {}),
          });
          return NextResponse.json(res, { headers: NO_STORE });
        }
        default:
          return NextResponse.json({ ok: false, message: "Hành động không được hỗ trợ." }, { status: 400 });
      }
    } catch (err) {
      console.error("[profile-hub] lỗi xử lý hành động:", err);
      return NextResponse.json(
        { ok: false, message: "Không thể cập nhật dữ liệu lúc này. Vui lòng thử lại." },
        { status: 500, headers: NO_STORE },
      );
    }
  }

  /** POST /api/account/avatar — kiểm định định dạng, chữ ký byte, dung lượng ≤ 2 MB và nén WebP 256×256 */
  static async uploadAvatar(req: Request): Promise<Response> {
    const { user, error } = await requireUser();
    if (error) return error;
    const wait = await rateLimit(`acct-avatar:${user.id}:${clientIp(req)}`, 10, 300);
    if (wait) return tooMany(wait);

    const contentType = req.headers.get("content-type") ?? "";
    if (!contentType.startsWith("multipart/form-data")) {
      return NextResponse.json({ ok: false, message: "Vui lòng gửi tệp ảnh hợp lệ." }, { status: 400 });
    }
    const declared = Number(req.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > MAX_AVATAR_BYTES + 256 * 1024) {
      return NextResponse.json({ ok: false, message: "Ảnh đại diện tối đa 2 MB." }, { status: 413 });
    }

    const form = await req.formData().catch(() => null);
    const file = form?.get("avatar");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ ok: false, message: "Chưa chọn ảnh đại diện." }, { status: 400 });
    }
    if (file.size > MAX_AVATAR_BYTES) {
      return NextResponse.json({ ok: false, message: "Ảnh đại diện vượt quá giới hạn 2 MB." }, { status: 413 });
    }
    if (!isChatImageMime(file.type)) {
      return NextResponse.json({ ok: false, message: "Chỉ hỗ trợ định dạng JPG, PNG hoặc WebP." }, { status: 400 });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!matchesChatImageSignature(bytes, file.type)) {
      return NextResponse.json({ ok: false, message: "Nội dung tệp ảnh không hợp lệ." }, { status: 400 });
    }

    let webpBuf: Buffer;
    try {
      webpBuf = await sharp(bytes, { limitInputPixels: 25_000_000, failOn: "error" })
        .rotate()
        .resize({ width: 256, height: 256, fit: "cover", position: "center" })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      return NextResponse.json({ ok: false, message: "Không đọc được ảnh này. Hãy chọn tệp khác." }, { status: 400 });
    }

    const dataUrl = `data:image/webp;base64,${webpBuf.toString("base64")}`;
    const result = await authService.updateAvatar(user.id, dataUrl);
    return NextResponse.json(result, { status: result.ok ? 200 : 400, headers: NO_STORE });
  }

  /** DELETE /api/account/avatar */
  static async removeAvatar(): Promise<Response> {
    const { user, error } = await requireUser();
    if (error) return error;
    const result = await authService.updateAvatar(user.id, null);
    return NextResponse.json(result, { status: result.ok ? 200 : 400, headers: NO_STORE });
  }

  /** POST /api/account/email — yêu cầu hoặc xác minh mã OTP đổi email */
  static async handleEmailChange(req: Request): Promise<Response> {
    const { user, error } = await requireUser();
    if (error) return error;
    const wait = await rateLimit(`acct-email:${user.id}:${clientIp(req)}`, 8, 900);
    if (wait) return tooMany(wait);

    const parsed = await jsonBody<{ action?: unknown; newEmail?: unknown; currentPassword?: unknown; code?: unknown }>(req, 4 * 1024);
    if (parsed.error) return parsed.error;
    const body = parsed.body ?? {};

    if (body.action === "request") {
      const res = await authService.requestEmailChange(
        user.id,
        typeof body.newEmail === "string" ? body.newEmail : "",
        typeof body.currentPassword === "string" ? body.currentPassword : undefined,
      );
      return NextResponse.json(res, { status: res.ok ? 200 : 400, headers: NO_STORE });
    }

    if (body.action === "verify") {
      const res = await authService.confirmEmailChange(
        user.id,
        typeof body.code === "string" ? body.code : "",
      );
      if (!res.ok) return NextResponse.json(res, { status: 400, headers: NO_STORE });
      return attachSession(NextResponse.json(res, { headers: NO_STORE }), user.id);
    }

    return NextResponse.json({ ok: false, message: "Thao tác đổi email không hợp lệ." }, { status: 400 });
  }

  /** GET /api/account/export — tải xuống dữ liệu cá nhân (JSON an toàn) */
  static async exportData(req: Request): Promise<Response> {
    const { user, error } = await requireUser();
    if (error) return error;
    const wait = await rateLimit(`acct-export:${user.id}:${clientIp(req)}`, 5, 300);
    if (wait) return tooMany(wait);

    const payload = await profileHubService.exportPersonalData(user.id);
    if (!payload) return NextResponse.json({ ok: false, message: "Không tìm thấy hồ sơ." }, { status: 404 });

    return new Response(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="trovio-ho-so-ca-nhan.json"',
        ...NO_STORE,
      },
    });
  }
}
