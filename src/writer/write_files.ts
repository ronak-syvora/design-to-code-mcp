import { promises as fs } from "node:fs";
import path from "node:path";
import type { RenderedFile } from "../synthesis/codegen.js";

export interface WriteResult {
  written: string[]; // absolute paths
  skipped: { path: string; reason: string }[];
}

export interface WriteOptions {
  targetProjectPath: string;
  overwrite?: boolean;
}

export async function writeFiles(files: RenderedFile[], options: WriteOptions): Promise<WriteResult> {
  const result: WriteResult = { written: [], skipped: [] };
  const root = path.resolve(options.targetProjectPath);
  await fs.mkdir(root, { recursive: true });

  for (const file of files) {
    const dest = path.resolve(root, file.filePath);
    // Defend against path traversal in case `filePath` somehow escapes.
    if (!dest.startsWith(root + path.sep) && dest !== root) {
      result.skipped.push({ path: dest, reason: "path escapes target project root" });
      continue;
    }
    let exists = false;
    try {
      await fs.access(dest);
      exists = true;
    } catch {
      exists = false;
    }
    if (exists && !options.overwrite) {
      result.skipped.push({ path: dest, reason: "file exists; pass overwrite=true to replace" });
      continue;
    }
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.writeFile(dest, file.source, "utf8");
    result.written.push(dest);
  }
  return result;
}
