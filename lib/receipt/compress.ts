/**
 * Browser-only helpers: shrink a phone photo before upload, and flag blurry ones.
 * A 12 MP photo is ~4 MB; at 1800 px on the long side it's ~300 KB and still easy to read.
 */
export const MAX_SIDE = 1800;

export async function shrinkPhoto(file: File): Promise<{ blob: Blob; width: number; height: number; sharpness: number }> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This browser can't open that photo. Try a JPEG or PNG, or take the photo with the camera button.");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const width = Math.round(bmp.width * scale);
  const height = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't prepare photos.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bmp, 0, 0, width, height);
  bmp.close();
  const sharpness = measureSharpness(ctx, width, height);
  let quality = 0.85;
  let blob = await toJpeg(canvas, quality);
  while (blob.size > 1.5 * 1024 * 1024 && quality > 0.5) blob = await toJpeg(canvas, (quality -= 0.1));
  return { blob, width, height, sharpness };
}

const toJpeg = (c: HTMLCanvasElement, q: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't prepare the photo."))), "image/jpeg", q));

/** Variance of the Laplacian on a small grey copy. Low numbers mean soft edges, so likely blurry. */
function measureSharpness(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const s = Math.min(1, 500 / Math.max(w, h));
  const sw = Math.max(3, Math.round(w * s));
  const sh = Math.max(3, Math.round(h * s));
  const c = document.createElement("canvas");
  c.width = sw;
  c.height = sh;
  const g = c.getContext("2d");
  if (!g) return Infinity;
  g.drawImage(ctx.canvas, 0, 0, sw, sh);
  const d = g.getImageData(0, 0, sw, sh).data;
  const grey = new Float32Array(sw * sh);
  for (let i = 0; i < grey.length; i++) grey[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  return laplacianVariance(grey, sw, sh);
}

export function laplacianVariance(grey: ArrayLike<number>, w: number, h: number) {
  let sum = 0;
  let sq = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const v = grey[i - w] + grey[i + w] + grey[i - 1] + grey[i + 1] - 4 * grey[i];
      sum += v;
      sq += v * v;
      n++;
    }
  if (!n) return 0;
  const mean = sum / n;
  return sq / n - mean * mean;
}

/** Below this, warn that the photo may be blurry. Tuned on phone photos of till receipts. */
export const BLUR_THRESHOLD = 60;
