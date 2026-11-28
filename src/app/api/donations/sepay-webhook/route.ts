import { DonationController } from "@/controllers/donation.controller";

/** POST /api/donations/sepay-webhook — uỷ quyền DonationController */
export async function POST(request: Request) {
  return DonationController.handleSepayWebhook(request);
}
