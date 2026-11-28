import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { jsonBody, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { notificationService } from "@/services/notification.service";

export const dynamic = "force-dynamic";

/** GET /api/admin/notifications — lịch sử gửi thông báo và danh sách người nhận. */
export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;
  const [batches, recipients] = await Promise.all([
    notificationService.listAdminBatches(30),
    notificationService.listRecipientOptions(),
  ]);
  return NextResponse.json(
    { ok: true, batches, recipients },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

/** POST /api/admin/notifications — admin gửi thông báo lên chuông của người dùng. */
export async function POST(req: Request) {
  const { user, error } = await requireAdmin();
  if (error) return error;

  const wait = await rateLimit(`admin-notify:${user.id}`, 30, 3600);
  if (wait) return tooMany(wait);

  const parsed = await jsonBody<{
    target?: unknown;
    userIds?: unknown;
    title?: unknown;
    body?: unknown;
    href?: unknown;
    sendEmail?: unknown;
  }>(req, 16 * 1024);
  if (parsed.error) return parsed.error;

  const payload = parsed.body ?? {};
  const target = payload.target === "user" ? "user" : "all";
  const userIds = Array.isArray(payload.userIds)
    ? payload.userIds.filter((item): item is string => typeof item === "string")
    : [];

  const result = await notificationService.sendFromAdmin(user, {
    target,
    userIds,
    title: typeof payload.title === "string" ? payload.title : "",
    body: typeof payload.body === "string" ? payload.body : "",
    href: typeof payload.href === "string" ? payload.href : null,
    sendEmail: payload.sendEmail === true,
  });

  return NextResponse.json(result, { status: result.ok ? 200 : result.status });
}
