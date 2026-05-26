import type { FigmaNode, FigmaPaint, FigmaTypeStyle } from "../ingestion/normalize.js";
import type {
  AstDocument,
  AstNode,
  BoxStyle,
  Color,
  FlexLayout,
  LayoutBox,
  TextStyle,
} from "./types.js";

const TWO_HEX = (n: number) => Math.round(n * 255).toString(16).padStart(2, "0");

function paintToColor(paint: FigmaPaint | undefined): Color | undefined {
  if (!paint || paint.type !== "SOLID" || !paint.color) return undefined;
  const { r, g, b, a = 1 } = paint.color;
  const alpha = (paint.opacity ?? 1) * a;
  const hex = `#${TWO_HEX(r)}${TWO_HEX(g)}${TWO_HEX(b)}`;
  return alpha >= 0.999 ? hex : `${hex}${TWO_HEX(alpha)}`;
}

function firstSolid(paints: FigmaPaint[] | undefined): Color | undefined {
  if (!paints) return undefined;
  for (const p of paints) {
    const c = paintToColor(p);
    if (c) return c;
  }
  return undefined;
}

function layoutOf(node: FigmaNode): LayoutBox {
  const box = node.absoluteBoundingBox;
  return {
    width: box?.width ?? 0,
    height: box?.height ?? 0,
    x: box?.x,
    y: box?.y,
  };
}

function boxStyleOf(node: FigmaNode): BoxStyle {
  const style: BoxStyle = {};
  const fill = firstSolid(node.fills);
  if (fill) style.fill = fill;
  const stroke = firstSolid(node.strokes);
  if (stroke) style.stroke = stroke;
  if (node.strokeWeight !== undefined) style.strokeWidth = node.strokeWeight;
  if (node.cornerRadius !== undefined) style.radius = node.cornerRadius;
  else if (node.rectangleCornerRadii && node.rectangleCornerRadii.length === 4) {
    const [a, b, c, d] = node.rectangleCornerRadii;
    if (a === b && b === c && c === d) style.radius = a;
  }
  return style;
}

function textStyleOf(style: FigmaTypeStyle | undefined, fillColor?: Color): TextStyle {
  const out: TextStyle = {};
  if (!style) return fillColor ? { color: fillColor } : out;
  if (style.fontFamily) out.fontFamily = style.fontFamily;
  if (style.fontWeight) out.fontWeight = style.fontWeight;
  if (style.fontSize) out.fontSize = style.fontSize;
  if (style.lineHeightPx) out.lineHeight = style.lineHeightPx;
  if (fillColor) out.color = fillColor;
  switch (style.textAlignHorizontal) {
    case "LEFT":
      out.align = "left";
      break;
    case "CENTER":
      out.align = "center";
      break;
    case "RIGHT":
      out.align = "right";
      break;
  }
  return out;
}

function flexOf(node: FigmaNode): FlexLayout | undefined {
  if (!node.layoutMode || node.layoutMode === "NONE") return undefined;
  const direction: "row" | "column" = node.layoutMode === "HORIZONTAL" ? "row" : "column";
  const alignMap: Record<string, FlexLayout["alignItems"]> = {
    MIN: "start",
    CENTER: "center",
    MAX: "end",
    BASELINE: "stretch",
  };
  const justifyMap: Record<string, FlexLayout["justifyContent"]> = {
    MIN: "start",
    CENTER: "center",
    MAX: "end",
    SPACE_BETWEEN: "between",
  };
  return {
    direction,
    gap: node.itemSpacing ?? 0,
    paddingTop: node.paddingTop ?? 0,
    paddingRight: node.paddingRight ?? 0,
    paddingBottom: node.paddingBottom ?? 0,
    paddingLeft: node.paddingLeft ?? 0,
    alignItems: alignMap[node.counterAxisAlignItems ?? ""] ?? "start",
    justifyContent: justifyMap[node.primaryAxisAlignItems ?? ""] ?? "start",
  };
}

function classifyAndBuild(node: FigmaNode, depth: number, byId: Map<string, AstNode>): AstNode | null {
  if (node.visible === false) return null;

  const base = {
    id: node.id,
    figmaName: node.name,
    layout: layoutOf(node),
  };

  // TEXT
  if (node.type === "TEXT" && typeof node.characters === "string") {
    const fill = firstSolid(node.fills);
    const out: AstNode = {
      ...base,
      kind: "Text",
      text: node.characters,
      textStyle: textStyleOf(node.style, fill),
    };
    byId.set(out.id, out);
    return out;
  }

  // VECTOR-ish (icons, shapes the user drew)
  if (
    node.type === "VECTOR" ||
    node.type === "BOOLEAN_OPERATION" ||
    node.type === "LINE" ||
    node.type === "STAR" ||
    node.type === "REGULAR_POLYGON"
  ) {
    const { width, height } = base.layout;
    const isLikelyIcon = width > 0 && height > 0 && width <= 40 && height <= 40;
    const out: AstNode = { ...base, kind: "Vector", isLikelyIcon };
    byId.set(out.id, out);
    return out;
  }

  // Containers: FRAME / GROUP / COMPONENT / INSTANCE / SECTION / RECTANGLE
  // The mapper later distinguishes Button/Card/etc from a generic container.
  const childAsts: AstNode[] = [];
  for (const child of node.children ?? []) {
    const built = classifyAndBuild(child, depth + 1, byId);
    if (built) childAsts.push(built);
  }

  const style = boxStyleOf(node);
  const flex = flexOf(node);

  // Heuristic: a container that is exactly one TEXT child wrapped in a styled
  // rectangle is a Button candidate. The mapper will confirm.
  const singleTextChild =
    childAsts.length === 1 && childAsts[0] && childAsts[0].kind === "Text" ? childAsts[0] : null;
  if (
    singleTextChild &&
    (node.type === "FRAME" || node.type === "GROUP" || node.type === "INSTANCE" || node.type === "COMPONENT") &&
    (style.fill || style.stroke) &&
    base.layout.height > 0 &&
    base.layout.height <= 80
  ) {
    const out: AstNode = {
      ...base,
      kind: "Button",
      label: singleTextChild.text,
      style,
      textStyle: singleTextChild.textStyle,
    };
    byId.set(out.id, out);
    return out;
  }

  // Heuristic: an empty styled rectangle with no children and no fill image is
  // either a divider, badge background, or input field. We lean "Input" only if
  // it's wide+short; everything else stays Unknown for the mapper.
  if (childAsts.length === 0 && node.type !== "TEXT") {
    const { width, height } = base.layout;
    const isInputShape = width >= 120 && height >= 24 && height <= 64 && (style.stroke || style.radius !== undefined);
    if (isInputShape) {
      const out: AstNode = { ...base, kind: "Input", style };
      byId.set(out.id, out);
      return out;
    }
  }

  // Top-level page
  if (depth === 0) {
    const out: AstNode = { ...base, kind: "Page", flex, style, children: childAsts };
    byId.set(out.id, out);
    return out;
  }

  // Default: Section (rich container) or Unknown (no fill/no flex)
  if (flex || style.fill || style.stroke || style.radius !== undefined) {
    const out: AstNode = { ...base, kind: "Section", flex, style, children: childAsts };
    byId.set(out.id, out);
    return out;
  }

  const out: AstNode = {
    ...base,
    kind: "Unknown",
    style,
    children: childAsts,
    description: `${node.type} "${node.name}" (${base.layout.width}x${base.layout.height})`,
  };
  byId.set(out.id, out);
  return out;
}

export function buildAst(figmaRoot: FigmaNode): AstDocument {
  const byId = new Map<string, AstNode>();
  const root = classifyAndBuild(figmaRoot, 0, byId);
  if (!root) {
    throw new Error("Figma root node is not visible — cannot build AST");
  }
  return { root, byId };
}
