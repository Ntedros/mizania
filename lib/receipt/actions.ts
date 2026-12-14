"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireSignedIn } from "@/lib/auth";
import { receiptFields } from "./types";
import { deleteReceipt, deleteRule, reviewQueue, saveFields } from "./store";

export type SaveState = { error?: string; fieldErrors?: Record<string, string> } | null;

/** The review form posts its fields as one JSON blob, so line items come along in one piece. */
export async function saveReceiptAction(_prev: SaveState, form: FormData): Promise<SaveState> {
  const { bid } = await requireSignedIn();
  const id = Number(form.get("id"));
  if (!Number.isInteger(id)) return { error: "Missing receipt." };
  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("fields") ?? "{}"));
  } catch {
    return { error: "The form didn't send properly. Try again." };
  }
  const parsed = receiptFields.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.path[0] === "line_items" ? "Check the items: each needs a description." : i.message;
    return { error: "Some fields need fixing.", fieldErrors };
  }
  const done = form.get("intent") === "save";
  if (done && (!parsed.data.vendor || !parsed.data.receipt_date || parsed.data.total == null))
    return { error: "Add the vendor, date and total before saving. Or keep it as a draft.", fieldErrors: { ...(!parsed.data.vendor && { vendor: "Required" }), ...(!parsed.data.receipt_date && { receipt_date: "Required" }), ...(parsed.data.total == null && { total: "Required" }) } };
  if (!(await saveFields(bid, id, parsed.data, done))) return { error: "This receipt no longer exists." };
  revalidatePath("/app");
  revalidatePath("/app/receipts");
  if (!done) redirect(`/app/receipts/${id}?draft=1`);
  // Save and next: walk straight through everything waiting, then land on the list.
  const queue = await reviewQueue(bid, id);
  redirect(queue.length ? `/app/receipts/${queue[0].id}?saved=${id}&left=${queue.length}` : `/app/receipts?saved=${id}`);
}

export async function forgetVendorAction(form: FormData) {
  const { bid } = await requireSignedIn();
  const key = String(form.get("key") ?? "");
  if (key) await deleteRule(bid, key);
  revalidatePath("/app/settings");
}

export async function deleteReceiptAction(form: FormData) {
  const { bid } = await requireSignedIn();
  const id = Number(form.get("id"));
  if (Number.isInteger(id)) await deleteReceipt(bid, id);
  revalidatePath("/app");
  redirect("/app/receipts?deleted=1");
}
