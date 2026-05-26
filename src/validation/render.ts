import { chromium } from "playwright";
import { promises as fs } from "node:fs";
import path from "node:path";
import { logger } from "../logger.js";

export interface RenderResult {
  screenshotPath: string;
  width: number;
  height: number;
}

/**
 * Open the preview HTML in headless Chromium and screenshot the #preview-root
 * element. The screenshot lives next to the HTML file in the scaffold dir.
 */
export async function renderPreview(htmlPath: string, viewportWidthPx: number): Promise<RenderResult> {
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Failed to launch Playwright chromium: ${msg}\nRun "npx playwright install chromium" once to download the browser.`,
    );
  }

  try {
    const ctx = await browser.newContext({ viewport: { width: viewportWidthPx, height: 1200 } });
    const page = await ctx.newPage();
    const fileUrl = "file://" + htmlPath;
    await page.goto(fileUrl, { waitUntil: "networkidle", timeout: 20_000 });
    // Wait for Tailwind CDN to apply styles.
    await page.waitForTimeout(400);
    const root = await page.locator("#preview-root").elementHandle();
    if (!root) {
      throw new Error("Preview root element not found");
    }
    const screenshotPath = path.join(path.dirname(htmlPath), "preview.png");
    await root.screenshot({ path: screenshotPath, omitBackground: false });
    const box = await root.boundingBox();
    logger.debug({ screenshotPath, box }, "preview screenshot captured");
    return {
      screenshotPath,
      width: box ? Math.round(box.width) : 0,
      height: box ? Math.round(box.height) : 0,
    };
  } finally {
    await browser.close();
  }
}

export async function copyTo(src: string, destDir: string, name: string): Promise<string> {
  await fs.mkdir(destDir, { recursive: true });
  const dest = path.join(destDir, name);
  await fs.copyFile(src, dest);
  return dest;
}
