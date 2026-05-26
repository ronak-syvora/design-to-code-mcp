import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { jsxToHtml } from "./jsx_to_html.js";

export interface ValidationScaffold {
  dir: string;
  htmlPath: string;
}

/**
 * Build a self-contained HTML file that renders the generated JSX as plain
 * Tailwind-styled markup using shadcn stubs. Playwright loads it via file://.
 */
export async function createScaffold(jsx: string, viewportWidthPx: number): Promise<ValidationScaffold> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dtc-validate-"));
  const htmlPath = path.join(dir, "preview.html");
  const innerHtml = jsxToHtml(jsx);
  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>preview</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    html, body { margin: 0; padding: 0; background: white; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
    #preview-root { display: inline-block; max-width: ${viewportWidthPx}px; }
  </style>
</head>
<body>
  <div id="preview-root">
${innerHtml}
  </div>
</body>
</html>
`;
  await fs.writeFile(htmlPath, html, "utf8");
  return { dir, htmlPath };
}

export async function cleanupScaffold(scaffold: ValidationScaffold): Promise<void> {
  try {
    await fs.rm(scaffold.dir, { recursive: true, force: true });
  } catch {
    // ignore
  }
}
