/** Checks an upload by its first bytes, not by what the browser claims. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export type FileMime = "image/jpeg" | "image/png" | "image/webp" | "application/pdf";

export function sniffImage(b: Uint8Array): FileMime | null {
  if (b.length >= 5 && String.fromCharCode(...b.slice(0, 5)) === "%PDF-") return "application/pdf";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length >= 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}
