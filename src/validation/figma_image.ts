import axios from "axios";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fetchFigmaImageUrl } from "../ingestion/figma_api.js";

export interface FigmaSourceImage {
  filePath: string;
  width: number;
  height: number;
}

/** Download the Figma source image for a node and save to disk. */
export async function downloadFigmaImage(
  fileKey: string,
  nodeId: string,
  outDir: string,
): Promise<FigmaSourceImage> {
  if (fileKey === "json") {
    throw new Error("Cannot fetch Figma image for raw-JSON input — provide a Figma URL/fileKey instead");
  }
  const url = await fetchFigmaImageUrl(fileKey, nodeId, { scale: 2, format: "png" });
  const res = await axios.get<ArrayBuffer>(url, { responseType: "arraybuffer", timeout: 60_000 });
  const buf = Buffer.from(res.data);
  await fs.mkdir(outDir, { recursive: true });
  const filePath = path.join(outDir, "figma-source.png");
  await fs.writeFile(filePath, buf);
  // We could parse PNG dimensions here, but the diff step reads them anyway.
  return { filePath, width: 0, height: 0 };
}
