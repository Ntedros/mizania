import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { aiRead, type AiRead } from "./types";
import { CATEGORIES } from "./categories";
import type { FileMime } from "./image";

/**
 * Reads one receipt photo with a vision model and returns structured fields.
 * The model must answer through a tool, so the output is JSON we can validate, not free text.
 * Nothing is saved from here: the person reviews every field before it counts.
 */

export const MODEL = process.env.RECEIPT_MODEL || "claude-sonnet-5-5";

const num = { type: ["number", "null"] } as const;
const str = { type: ["string", "null"] } as const;

const TOOL: Anthropic.Tool = {
  name: "record_receipt",
  description: "Record what is printed on the receipt.",
  input_schema: {
    type: "object",
    required: ["is_receipt", "confidence", "vendor", "receipt_date", "total", "line_items", "unreadable"],
    properties: {
      is_receipt: { type: "boolean", description: "False if the image is not a receipt or invoice." },
      confidence: { type: "string", enum: ["high", "medium", "low"], description: "low if the photo is blurry, cut off or faded." },
      unreadable: { type: "array", items: { type: "string" }, description: "Fields you could not read clearly, in plain words." },
      vendor: { ...str, description: "Business name as printed." },
      vendor_address: str,
      supplier_gst_number: { ...str, description: "The supplier's GST/HST registration number, usually printed as GST# or HST#: 9 digits, then RT, then 4 digits." },
      billed_to: { ...str, description: "The buyer's name, if the invoice is made out to someone (Bill to, Sold to, Customer)." },
      receipt_date: { ...str, description: "YYYY-MM-DD. Canadian receipts may print DD/MM/YY or MM/DD/YY: use the context to decide." },
      receipt_number: { ...str, description: "Invoice, transaction or receipt number." },
      payment_method: { type: ["string", "null"], enum: ["cash", "debit", "credit", "cheque", "e-transfer", "other", null] },
      card_last4: { ...str, description: "Last 4 digits of the card only. Never the full number." },
      subtotal: num,
      gst: { ...num, description: "GST (5%). If the receipt shows HST, put it here and say so in unreadable." },
      pst: { ...num, description: "PST or RST (Manitoba retail sales tax, 7%)." },
      other_tax: { ...num, description: "Any other tax, levy, deposit or environmental fee." },
      tip: num,
      total: { ...num, description: "The amount actually paid. Negative for a refund." },
      category: { ...str, enum: [...CATEGORIES, null], description: "The best single category for the whole receipt." },
      line_items: {
        type: "array",
        items: {
          type: "object",
          required: ["description", "amount"],
          properties: { description: { type: "string" }, quantity: num, unit_price: num, amount: num, category: { ...str, enum: [...CATEGORIES, null] } },
        },
      },
    },
  },
};

const PROMPT = `This is a receipt or invoice (a photo or a PDF) for a small restaurant in Winnipeg, Manitoba.
Read it and call record_receipt. Rules:
- Copy what is printed. Don't guess. Use null for anything you can't see, and list it in "unreadable".
- Money as plain numbers (12.5, not "$12.50"). Discounts as negative line items.
- Taxes: GST is 5%, PST (also called RST) is 7%. Keep them apart. Don't count tax inside line items.
- Only the last 4 digits of any card number.
- Look for the supplier's GST/HST number. It's often small, near the top or bottom.
- If it's not a receipt or invoice, set is_receipt to false and leave the rest null.`;

export class ReadError extends Error {}

export function hasReader() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export async function readReceipt(image: { base64: string; mime: FileMime }): Promise<{ read: AiRead; ms: number; model: string }> {
  if (!hasReader()) throw new ReadError("The AI reader isn't set up yet. Add ANTHROPIC_API_KEY, or type the receipt in by hand.");
  const client = new Anthropic({ maxRetries: 2, timeout: 60_000 });
  const started = Date.now();
  let msg: Anthropic.Message;
  try {
    msg = await client.messages.create({
      model: MODEL,
      max_tokens: 4000,
      tools: [TOOL],
      tool_choice: { type: "tool", name: TOOL.name },
      messages: [
        {
          role: "user",
          content: [
            image.mime === "application/pdf"
              ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: image.base64 } }
              : { type: "image", source: { type: "base64", media_type: image.mime, data: image.base64 } },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    });
  } catch (e) {
    const status = e instanceof Anthropic.APIError ? e.status : undefined;
    throw new ReadError(status === 401 ? "The AI key was refused. Check ANTHROPIC_API_KEY." : status === 429 ? "Too many receipts at once. Wait a minute and try again." : "The AI reader didn't answer. Try again, or type it in by hand.");
  }
  const block = msg.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
  if (!block) throw new ReadError("The AI reader didn't return any fields.");
  return { read: parseRead(block.input), ms: Date.now() - started, model: msg.model };
}

/** Validates the model's answer. Bad line items are dropped rather than failing the whole receipt. */
export function parseRead(input: unknown): AiRead {
  const raw = (input ?? {}) as Record<string, unknown>;
  const items = Array.isArray(raw.line_items) ? raw.line_items : [];
  const cleanItems = items.flatMap((i) => {
    const r = aiRead.shape.line_items.element.safeParse(i);
    return r.success ? [r.data] : [];
  });
  const merged = { unreadable: [], is_receipt: true, confidence: "medium", ...raw, line_items: cleanItems };
  for (const k of ["supplier_gst_number", "billed_to", "vendor_address", "receipt_number", "payment_method", "card_last4", "subtotal", "gst", "pst", "other_tax", "tip", "category", "notes"]) if (!(k in merged)) (merged as Record<string, unknown>)[k] = null;
  const r = aiRead.safeParse(merged);
  if (r.success) return r.data;
  // Keep what's valid: null out each field that failed.
  const bad = new Set(r.error.issues.map((i) => String(i.path[0])));
  const fixed = { ...merged } as Record<string, unknown>;
  for (const k of bad) fixed[k] = k === "line_items" || k === "unreadable" ? [] : k === "confidence" ? "low" : k === "is_receipt" ? true : null;
  const again = aiRead.safeParse(fixed);
  if (!again.success) throw new ReadError("The AI reader's answer didn't make sense. Type it in by hand.");
  return { ...again.data, unreadable: [...again.data.unreadable, ...[...bad].filter((k) => k !== "unreadable").map((k) => k.replace(/_/g, " "))] };
}
