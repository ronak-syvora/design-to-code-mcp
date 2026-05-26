import { promises as fs } from "node:fs";
import path from "node:path";
import { logger } from "../logger.js";
import { cleanupScaffold, createScaffold } from "./scaffold.js";
import { diffImages, type DiffResult } from "./diff.js";
import { downloadFigmaImage } from "./figma_image.js";
import { copyTo, renderPreview } from "./render.js";

export interface ValidationInput {
  jsx: string;
  fileKey: string;
  nodeId: string;
  viewportWidthPx?: number;
  artifactsDir: string; // where to copy the preview + diff for the user
}

export interface ValidationReport {
  fidelity: "approximate";
  score: number;
  mismatchedPixels: number;
  totalPixels: number;
  previewPath: string;
  referencePath: string;
  diffImagePath: string;
  notes: string[];
}

export interface ValidationSkipped {
  fidelity: "skipped";
  reason: string;
}

export async function runValidation(
  input: ValidationInput,
): Promise<ValidationReport | ValidationSkipped> {
  if (input.fileKey === "json") {
    return {
      fidelity: "skipped",
      reason: "Raw-JSON inputs have no Figma reference image; skipping validation.",
    };
  }

  const viewportWidthPx = input.viewportWidthPx ?? 1024;
  const scaffold = await createScaffold(input.jsx, viewportWidthPx);
  try {
    await fs.mkdir(input.artifactsDir, { recursive: true });
    const reference = await downloadFigmaImage(input.fileKey, input.nodeId, input.artifactsDir);
    const rendered = await renderPreview(scaffold.htmlPath, viewportWidthPx);
    const previewCopy = await copyTo(rendered.screenshotPath, input.artifactsDir, "preview.png");
    const diff: DiffResult = await diffImages(reference.filePath, rendered.screenshotPath, input.artifactsDir);

    const notes: string[] = [
      "Score is approximate: shadcn primitives are rendered with stubbed Tailwind classes, not your project's actual shadcn theme.",
      "If your shadcn theme heavily customizes colors/spacing, expect lower scores even when output is correct.",
    ];
    return {
      fidelity: "approximate",
      score: Number(diff.score.toFixed(3)),
      mismatchedPixels: diff.mismatchedPixels,
      totalPixels: diff.totalPixels,
      previewPath: previewCopy,
      referencePath: reference.filePath,
      diffImagePath: path.join(input.artifactsDir, "diff.png"),
      notes,
    };
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : String(err) }, "validation failed");
    return {
      fidelity: "skipped",
      reason: err instanceof Error ? err.message : String(err),
    };
  } finally {
    await cleanupScaffold(scaffold);
  }
}
