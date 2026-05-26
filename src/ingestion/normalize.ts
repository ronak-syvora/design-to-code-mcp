// Minimal subset of the Figma REST API node shape we care about.
// Reference: https://www.figma.com/developers/api#node-types
export interface FigmaPaint {
  type: string;
  color?: { r: number; g: number; b: number; a?: number };
  opacity?: number;
}

export interface FigmaTypeStyle {
  fontFamily?: string;
  fontWeight?: number;
  fontSize?: number;
  lineHeightPx?: number;
  letterSpacing?: number;
  textAlignHorizontal?: string;
}

export interface FigmaNode {
  id: string;
  name: string;
  type: string;
  visible?: boolean;
  children?: FigmaNode[];
  absoluteBoundingBox?: { x: number; y: number; width: number; height: number };
  layoutMode?: "NONE" | "HORIZONTAL" | "VERTICAL";
  primaryAxisAlignItems?: string;
  counterAxisAlignItems?: string;
  itemSpacing?: number;
  paddingLeft?: number;
  paddingRight?: number;
  paddingTop?: number;
  paddingBottom?: number;
  cornerRadius?: number;
  rectangleCornerRadii?: number[];
  fills?: FigmaPaint[];
  strokes?: FigmaPaint[];
  strokeWeight?: number;
  characters?: string;
  style?: FigmaTypeStyle;
  componentId?: string;
  componentProperties?: Record<string, { value: unknown; type: string }>;
  constraints?: { vertical: string; horizontal: string };
}

export interface NormalizedSource {
  fileKey: string;
  nodeId: string;
  root: FigmaNode;
}

/**
 * Walk a node tree and return the first descendant whose id matches (Figma URLs encode `:` as `-`).
 */
export function findNodeById(root: FigmaNode, nodeId: string): FigmaNode | null {
  const canonical = nodeId.replace(/-/g, ":");
  if (root.id === canonical || root.id === nodeId) return root;
  for (const child of root.children ?? []) {
    const hit = findNodeById(child, nodeId);
    if (hit) return hit;
  }
  return null;
}

/**
 * Walk a node tree and return the first descendant whose name matches (case-insensitive exact).
 */
export function findNodeByName(root: FigmaNode, name: string): FigmaNode | null {
  if (root.name.toLowerCase() === name.toLowerCase()) return root;
  for (const child of root.children ?? []) {
    const hit = findNodeByName(child, name);
    if (hit) return hit;
  }
  return null;
}

/**
 * Parse a Figma URL like:
 *   https://www.figma.com/design/<fileKey>/<title>?node-id=12-34
 *   https://www.figma.com/file/<fileKey>/<title>?node-id=12-34
 */
export function parseFigmaUrl(url: string): { fileKey: string; nodeId: string | null } {
  const m = url.match(/figma\.com\/(?:file|design|proto)\/([A-Za-z0-9]+)/);
  if (!m || !m[1]) throw new Error(`Could not parse Figma file key from URL: ${url}`);
  const fileKey = m[1];
  const nodeIdMatch = url.match(/[?&]node-id=([^&]+)/);
  const nodeId = nodeIdMatch && nodeIdMatch[1] ? decodeURIComponent(nodeIdMatch[1]) : null;
  return { fileKey, nodeId };
}
