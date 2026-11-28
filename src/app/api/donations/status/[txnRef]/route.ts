import { DonationController } from "@/controllers/donation.controller";

export const dynamic = "force-dynamic";

/** GET /api/donations/status/[txnRef] — uỷ quyền DonationController */
export async function GET(request: Request, context: { params: Promise<{ txnRef: string }> }) {
  const { txnRef } = await context.params;
  return DonationController.getPaymentStatus(request, txnRef);
}
