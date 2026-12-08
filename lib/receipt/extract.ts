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

export const MODEL = process.env.AI_MODEL || process.env.RECEIPT_MODEL || "claude-sonnet-5-5";
/** The provider's key. AI_API_KEY is the name to use; the older name still works so nothing breaks. */
const apiKey = () => process.env.AI_API_KEY || process.env.ANTHROPIC_API_KEY;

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
Read it, then answer by calling the record_receipt tool exactly once. Rules:
- Copy what is printed. Don't guess. Use null for anything you can't see, and list it in "unreadable".
- Money as plain numbers (12.5, not "$12.50"). Discounts as negative line items.
- Taxes: GST is 5%, PST (also called RST) is 7%. Keep them apart. Don't count tax inside line items.
- Only the last 4 digits of any card number.
- Look for the supplier's GST/HST number. It's often small, near the top or bottom.
- If it's not a receipt or invoice, set is_receipt to false and leave the rest null.`;

export class ReadError extends Error {}

export function hasReader() {
  return Boolean(apiKey());
}

export async function readReceipt(image: { base64: string; mime: FileMime }): Promise<{ read: AiRead; ms: number; model: string }> {
  if (!hasReader()) throw new ReadError("The AI reader isn't set up yet. Add AI_API_KEY, or type the receipt in by hand.");
  const client = new Anthropic({ apiKey: apiKey(), maxRetries: 2, timeout: 60_000 });
  const started = Date.now();
  let msg: Anthropic.Message;
  try {
    msg = await client.messages.create({
      model: MODEL,
      max_tokens: 8000,
      tools: [TOOL],
      // Newer models don't allow forcing a tool, so the prompt asks for it and the answer is checked below.
      tool_choice: { type: "auto" },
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
    throw new ReadError(explainAiError(e));
  }
  const block = msg.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use" && b.name === TOOL.name);
  const text = msg.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n");
  const input = block?.input ?? jsonFromText(text);
  if (!input) {
    console.error(`[ai-reader] no fields returned (stop: ${msg.stop_reason}): ${text.slice(0, 200)}`);
    throw new ReadError("The AI reader didn't return any fields. Try again, or type it in by hand.");
  }
  return { read: parseRead(input), ms: Date.now() - started, model: msg.model };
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

/**
 * Turns an AI error into a plain sentence that says what to fix, and logs the details for the server logs.
 * The key itself is never logged.
 */
export function explainAiError(e: unknown): string {
  const api = e instanceof Anthropic.APIError ? e : null;
  const status = api?.status;
  const detail = api ? String((api.error as { error?: { message?: string } } | undefined)?.error?.message ?? api.message) : e instanceof Error ? e.message : String(e);
  console.error(`[ai-reader] ${status ?? "no status"} ${e instanceof Error ? e.name : "error"}: ${detail.slice(0, 300)}`);
  const d = detail.toLowerCase();
  if (status === 401) return "The AI key was refused. Check AI_API_KEY in Vercel: it may be mistyped or deleted.";
  if (status === 403) return "This AI key isn't allowed to do this. Check the key's permissions with your AI provider.";
  if (d.includes("credit balance") || d.includes("billing")) return "Your AI account is out of credit. Add credit with your AI provider, then try again.";
  if (status === 404 || (d.includes("model") && /not found|does not exist|not available|no access/.test(d))) return "The AI model isn't available on this key. Set AI_MODEL in Vercel to a model your account can use.";
  if (status === 429) return "Too many receipts at once, or the account's rate limit was hit. Wait a minute and try again.";
  if (status === 413) return "That photo or PDF is too large for the AI. Try a smaller one.";
  if (status === 400) return `The AI couldn't read this file: ${detail.slice(0, 160)}`;
  if (status === 529 || (status && status >= 500)) return "The AI service is busy right now. Try again in a minute.";
  if (api instanceof Anthropic.APIConnectionTimeoutError || d.includes("timed out")) return "The AI took too long. Try again, or use a clearer photo.";
  if (api instanceof Anthropic.APIConnectionError) return "Couldn't reach the AI service. Try again in a minute.";
  return "The AI reader didn't answer. Try again, or type it in by hand.";
}

/** A tiny, cheap call that proves the key, credit and model all work. Used by the Settings test button. */
export async function checkReader(): Promise<{ ok: true; ms: number } | { ok: false; error: string }> {
  if (!hasReader()) return { ok: false, error: "No AI key is set. Add AI_API_KEY in Vercel, then redeploy." };
  const started = Date.now();
  try {
    const msg = await new Anthropic({ apiKey: apiKey(), maxRetries: 0, timeout: 20_000 }).messages.create({ model: MODEL, max_tokens: 5, messages: [{ role: "user", content: "Reply with OK." }] });
    if (!msg.content.length) return { ok: false, error: "The AI reader answered, but with nothing. Try again." };
    return { ok: true, ms: Date.now() - started };
  } catch (e) {
    return { ok: false, error: explainAiError(e) };
  }
}

/** If the model answered in plain text instead of the tool, pull out the first JSON object it wrote. */
export function jsonFromText(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
}
