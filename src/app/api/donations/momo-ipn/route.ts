import { type NextRequest } from "next/server";
import { DonationController } from "@/controllers/donation.controller";

export const dynamic = "force-dynamic";

/** POST /api/donations/momo-ipn — Webhook Instant Payment Notification (HMAC-SHA256) từ MoMo */
export async function POST(req: NextRequest) {
  return DonationController.handleMomoIpn(req);
}
