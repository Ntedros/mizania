/**
 * Subscription plans. One place for names, prices and limits, so the landing page,
 * the billing page and the usage checks (coming with Stripe) can't disagree.
 */
export type Plan = { id: "starter" | "pro" | "business"; name: string; price: number; receipts: number | null; blurb: string; features: string[]; featured?: boolean };

export const TRIAL_DAYS = 14;

export const PLANS: Plan[] = [
  {
    id: "starter",
    name: "Starter",
    price: 9,
    receipts: 50,
    blurb: "For side hustles and new businesses.",
    features: ["50 receipts a month", "AI reading, math and GST checks", "Excel, CSV and accountant zip", "Vendor memory"],
  },
  {
    id: "pro",
    name: "Pro",
    price: 19,
    receipts: 300,
    blurb: "For a busy shop, café or trade.",
    features: ["300 receipts a month", "Everything in Starter", "Reports and item price tracker", "PDF invoices"],
    featured: true,
  },
  {
    id: "business",
    name: "Business",
    price: 39,
    receipts: null,
    blurb: "For high volume and teams.",
    features: ["Unlimited receipts", "Everything in Pro", "Google Sheets sync (coming)", "Priority help"],
  },
];
