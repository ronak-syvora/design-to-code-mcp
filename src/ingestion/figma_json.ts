import type { FigmaNode } from "./normalize.js";

/**
 * Validate a raw JSON object loosely matches the Figma node shape.
 * We don't enforce every field — Figma's response is large — just the minimum
 * to confirm the user pasted a node tree and not random JSON.
 */
export function validateFigmaJson(value: unknown): FigmaNode {
  if (!value || typeof value !== "object") {
    throw new Error("Figma JSON must be an object");
  }
  const node = value as Record<string, unknown>;
  if (typeof node.id !== "string" || typeof node.type !== "string" || typeof node.name !== "string") {
    throw new Error("Figma JSON missing required fields (id, type, name)");
  }
  return value as FigmaNode;
}
