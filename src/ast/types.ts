// Canonical Design AST. Small on purpose — every parser path converges here,
// and every generator path consumes from here. Keep it concrete; do not nest
// raw Figma payloads inside.

export type Color = string; // hex like "#aabbcc" or "#aabbccff"

export interface LayoutBox {
  width: number;
  height: number;
  x?: number;
  y?: number;
}

export interface FlexLayout {
  direction: "row" | "column";
  gap: number;
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
  alignItems: "start" | "center" | "end" | "stretch";
  justifyContent: "start" | "center" | "end" | "between" | "around";
}

export interface BoxStyle {
  fill?: Color;
  stroke?: Color;
  strokeWidth?: number;
  radius?: number;
}

export interface TextStyle {
  fontFamily?: string;
  fontWeight?: number;
  fontSize?: number;
  lineHeight?: number;
  color?: Color;
  align?: "left" | "center" | "right";
}

interface NodeBase {
  id: string;
  figmaName: string;
  layout: LayoutBox;
}

export interface PageNode extends NodeBase {
  kind: "Page";
  flex?: FlexLayout;
  style: BoxStyle;
  children: AstNode[];
}

export interface SectionNode extends NodeBase {
  kind: "Section";
  flex?: FlexLayout;
  style: BoxStyle;
  children: AstNode[];
}

export interface TextNode extends NodeBase {
  kind: "Text";
  text: string;
  textStyle: TextStyle;
}

export interface ImageNode extends NodeBase {
  kind: "Image";
  // For Phase 1 we don't actually export the image; we just preserve a placeholder.
  placeholder: true;
  altHint?: string;
}

export interface VectorNode extends NodeBase {
  kind: "Vector";
  // Hint for the mapper: most isolated vectors at small sizes are icons.
  isLikelyIcon: boolean;
}

export interface InputNode extends NodeBase {
  kind: "Input";
  placeholder?: string;
  style: BoxStyle;
}

export interface ButtonNode extends NodeBase {
  kind: "Button";
  label: string;
  style: BoxStyle;
  textStyle: TextStyle;
}

export interface UnknownNode extends NodeBase {
  kind: "Unknown";
  style: BoxStyle;
  children: AstNode[];
  // Free-form description fed to the LLM mapper.
  description: string;
}

export type AstNode =
  | PageNode
  | SectionNode
  | TextNode
  | ImageNode
  | VectorNode
  | InputNode
  | ButtonNode
  | UnknownNode;

// The mapper attaches a Mapping to each node after running.
// A mapping rewrites the kind into a concrete shadcn/ui component.
export interface Mapping {
  component: string; // e.g. "Button", "Card", "Input", "Badge", "DIV"
  source: "rule" | "llm" | "trivial"; // "trivial" = Text/Image/Vector, no decision needed
  rationale: string; // 1-line explanation for the assumptions report
  variant?: string; // shadcn variant if applicable
  props?: Record<string, string | number | boolean>;
}

export type MappedAst = Map<string, Mapping>; // keyed by node id

export interface AstDocument {
  root: AstNode;
  // Lookup table from id to node for O(1) parent/child traversal during mapping & planning.
  byId: Map<string, AstNode>;
}
