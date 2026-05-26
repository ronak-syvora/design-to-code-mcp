import { fetchFigmaFile, fetchFigmaNode } from "./figma_api.js";
import { validateFigmaJson } from "./figma_json.js";
import {
  findNodeById,
  findNodeByName,
  parseFigmaUrl,
  type FigmaNode,
  type NormalizedSource,
} from "./normalize.js";

export type ToolSource =
  | { url: string; frameName?: string }
  | { fileKey: string; nodeId: string }
  | { fileKey: string; frameName: string }
  | { json: FigmaNode };

/**
 * Normalize any accepted input shape into { fileKey, nodeId, root: FigmaNode }.
 * For raw JSON input, fileKey is "json" and nodeId is the node's own id —
 * downstream code that depends on Figma image fetching must guard against this.
 */
export async function ingest(source: ToolSource): Promise<NormalizedSource> {
  if ("json" in source) {
    const root = validateFigmaJson(source.json);
    return { fileKey: "json", nodeId: root.id, root };
  }

  if ("url" in source) {
    const { fileKey, nodeId } = parseFigmaUrl(source.url);
    return resolveByKeyAndNode(fileKey, nodeId, source.frameName);
  }

  if ("nodeId" in source) {
    return resolveByKeyAndNode(source.fileKey, source.nodeId);
  }

  if ("frameName" in source) {
    const root = await fetchFigmaFile(source.fileKey);
    const hit = findNodeByName(root, source.frameName);
    if (!hit) throw new Error(`Frame named "${source.frameName}" not found in file ${source.fileKey}`);
    return { fileKey: source.fileKey, nodeId: hit.id, root: hit };
  }

  throw new Error("Unsupported source shape");
}

async function resolveByKeyAndNode(
  fileKey: string,
  nodeId: string | null,
  frameName?: string,
): Promise<NormalizedSource> {
  if (nodeId) {
    const root = await fetchFigmaNode(fileKey, nodeId);
    if (frameName) {
      const hit = findNodeByName(root, frameName);
      if (hit) return { fileKey, nodeId: hit.id, root: hit };
    }
    return { fileKey, nodeId: root.id, root };
  }
  const doc = await fetchFigmaFile(fileKey);
  if (frameName) {
    const hit = findNodeByName(doc, frameName);
    if (!hit) throw new Error(`Frame named "${frameName}" not found in file ${fileKey}`);
    return { fileKey, nodeId: hit.id, root: hit };
  }
  return { fileKey, nodeId: doc.id, root: doc };
}

export { findNodeById, findNodeByName, parseFigmaUrl };
export type { FigmaNode, NormalizedSource };
