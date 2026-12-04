import { NextResponse, type NextRequest } from "next/server";
import { getVietnameseOccupationDetail } from "@/services/onet-occupation-detail.service";

/** GET /api/v1/quiz/occupation-detail?code=53-2021.00 — Trả về Mô tả nghề & Công việc thường làm tiếng Việt. */
export async function GET(req: NextRequest): Promise<Response> {
  const code = req.nextUrl.searchParams.get("code")?.trim() ?? "";
  if (!code) {
    return NextResponse.json(
      { error: { code: "MISSING_CODE", message: "Thiếu mã nghề O*NET." } },
      { status: 400 },
    );
  }

  const detail = await getVietnameseOccupationDetail(code);
  if (!detail) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Không tìm thấy thông tin nghề nghiệp này." } },
      { status: 404 },
    );
  }

  return NextResponse.json(
    { data: detail },
    {
      headers: {
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    },
  );
}
