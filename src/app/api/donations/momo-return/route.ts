import { type NextRequest } from "next/server";
import { DonationController } from "@/controllers/donation.controller";

export const dynamic = "force-dynamic";

/** GET /api/donations/momo-return — Redirect URL sau khi người dùng thanh toán xong trên MoMo */
export async function GET(req: NextRequest) {
  return DonationController.handleMomoReturn(req);
}
