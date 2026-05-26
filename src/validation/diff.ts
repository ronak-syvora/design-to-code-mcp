import { promises as fs } from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";

export interface DiffResult {
  score: number; // 0..1, higher = closer match
  mismatchedPixels: number;
  totalPixels: number;
  diffImagePath: string;
}

function resampleNearest(src: PNG, targetWidth: number, targetHeight: number): PNG {
  if (src.width === targetWidth && src.height === targetHeight) return src;
  const out = new PNG({ width: targetWidth, height: targetHeight });
  for (let y = 0; y < targetHeight; y++) {
    const srcY = Math.min(src.height - 1, Math.floor((y / targetHeight) * src.height));
    for (let x = 0; x < targetWidth; x++) {
      const srcX = Math.min(src.width - 1, Math.floor((x / targetWidth) * src.width));
      const srcIdx = (srcY * src.width + srcX) * 4;
      const dstIdx = (y * targetWidth + x) * 4;
      out.data[dstIdx] = src.data[srcIdx]!;
      out.data[dstIdx + 1] = src.data[srcIdx + 1]!;
      out.data[dstIdx + 2] = src.data[srcIdx + 2]!;
      out.data[dstIdx + 3] = src.data[srcIdx + 3]!;
    }
  }
  return out;
}

async function loadPng(filePath: string): Promise<PNG> {
  const buf = await fs.readFile(filePath);
  return PNG.sync.read(buf);
}

export async function diffImages(referencePath: string, candidatePath: string, outDir: string): Promise<DiffResult> {
  const ref = await loadPng(referencePath);
  const cand = await loadPng(candidatePath);

  // Resize both to the smaller of (ref, cand) so we have matching pixel dims.
  const w = Math.min(ref.width, cand.width);
  const h = Math.min(ref.height, cand.height);
  const a = resampleNearest(ref, w, h);
  const b = resampleNearest(cand, w, h);
  const diff = new PNG({ width: w, height: h });

  const mismatched = pixelmatch(a.data, b.data, diff.data, w, h, { threshold: 0.2, includeAA: true });
  const total = w * h;
  const score = total === 0 ? 0 : 1 - mismatched / total;

  await fs.mkdir(outDir, { recursive: true });
  const diffImagePath = path.join(outDir, "diff.png");
  await fs.writeFile(diffImagePath, PNG.sync.write(diff));

  return { score, mismatchedPixels: mismatched, totalPixels: total, diffImagePath };
}
