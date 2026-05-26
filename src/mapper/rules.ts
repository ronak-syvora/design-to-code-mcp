import type { AstNode, Mapping } from "../ast/types.js";

type Rule = (node: AstNode) => Mapping | null;

const nameMatches = (node: AstNode, ...needles: string[]) => {
  const n = node.figmaName.toLowerCase();
  return needles.some((needle) => n.includes(needle));
};

const inferButtonVariant = (node: AstNode): string => {
  if (node.kind !== "Button") return "default";
  const n = node.figmaName.toLowerCase();
  if (n.includes("destructive") || n.includes("danger") || n.includes("delete")) return "destructive";
  if (n.includes("ghost")) return "ghost";
  if (n.includes("link")) return "link";
  if (n.includes("outline") || n.includes("secondary-outline")) return "outline";
  if (n.includes("secondary")) return "secondary";
  if (!node.style.fill && node.style.stroke) return "outline";
  if (!node.style.fill && !node.style.stroke) return "ghost";
  return "default";
};

const buttonRule: Rule = (node) => {
  if (node.kind !== "Button") return null;
  return {
    component: "Button",
    source: "rule",
    rationale: `Single TEXT child inside a styled container (${node.layout.width}x${node.layout.height}) → Button`,
    variant: inferButtonVariant(node),
  };
};

const inputRule: Rule = (node) => {
  if (node.kind !== "Input") return null;
  return {
    component: "Input",
    source: "rule",
    rationale: `Empty wide+short box with border/radius (${node.layout.width}x${node.layout.height}) → Input`,
  };
};

const textRule: Rule = (node) => {
  if (node.kind !== "Text") return null;
  return {
    component: "TEXT",
    source: "trivial",
    rationale: "Figma TEXT node",
  };
};

const iconRule: Rule = (node) => {
  if (node.kind !== "Vector") return null;
  if (node.isLikelyIcon) {
    return {
      component: "ICON",
      source: "rule",
      rationale: `Small vector (${node.layout.width}x${node.layout.height}) → icon placeholder`,
    };
  }
  return {
    component: "DIV",
    source: "rule",
    rationale: "Large vector → keep as decorative div",
  };
};

const imageRule: Rule = (node) => {
  if (node.kind !== "Image") return null;
  return { component: "IMAGE", source: "trivial", rationale: "Image placeholder" };
};

const cardRule: Rule = (node) => {
  if (node.kind !== "Section") return null;
  // A Section with a fill, radius >= 6, and >= 2 children is very likely a Card.
  const looksCardish =
    (node.style.fill || node.style.stroke) &&
    (node.style.radius ?? 0) >= 6 &&
    node.children.length >= 2;
  if (looksCardish) {
    return {
      component: "Card",
      source: "rule",
      rationale: `Section with radius ${node.style.radius ?? 0} + ${node.children.length} children → Card`,
    };
  }
  return null;
};

const badgeRule: Rule = (node) => {
  if (node.kind !== "Section" && node.kind !== "Unknown") return null;
  const looksBadge =
    node.layout.width > 0 &&
    node.layout.width <= 120 &&
    node.layout.height > 0 &&
    node.layout.height <= 32 &&
    (node.style.radius ?? 0) >= 8 &&
    (node.style.fill || node.style.stroke);
  if (!looksBadge) return null;
  return {
    component: "Badge",
    source: "rule",
    rationale: `Small pill (${node.layout.width}x${node.layout.height}, radius ${node.style.radius}) → Badge`,
  };
};

const alertRule: Rule = (node) => {
  if (node.kind !== "Section") return null;
  if (nameMatches(node, "alert", "warning", "notice", "banner")) {
    return {
      component: "Alert",
      source: "rule",
      rationale: `Layer name "${node.figmaName}" → Alert`,
    };
  }
  return null;
};

const separatorRule: Rule = (node) => {
  if (node.kind !== "Section" && node.kind !== "Unknown") return null;
  const { width, height } = node.layout;
  const isHorizontalLine = height <= 2 && width >= 40;
  const isVerticalLine = width <= 2 && height >= 40;
  if (isHorizontalLine || isVerticalLine) {
    return {
      component: "Separator",
      source: "rule",
      rationale: `Thin line (${width}x${height}) → Separator`,
    };
  }
  return null;
};

const sectionFallback: Rule = (node) => {
  if (node.kind === "Section" || node.kind === "Page") {
    return {
      component: "DIV",
      source: "rule",
      rationale: `${node.kind} container with no specialized mapping → div`,
    };
  }
  return null;
};

const RULES: Rule[] = [
  buttonRule,
  inputRule,
  textRule,
  iconRule,
  imageRule,
  alertRule, // before cardRule because names are more specific
  separatorRule,
  badgeRule,
  cardRule,
  sectionFallback,
];

/** Run rules against the AST. Returns a mapping for each node it could classify;
 *  callers should send remaining (unmapped) Unknown nodes to the LLM fallback. */
export function applyRules(byId: Map<string, AstNode>): Map<string, Mapping> {
  const out = new Map<string, Mapping>();
  for (const node of byId.values()) {
    for (const rule of RULES) {
      const m = rule(node);
      if (m) {
        out.set(node.id, m);
        break;
      }
    }
  }
  return out;
}

/** Returns the node ids that no rule matched. */
export function unmappedIds(byId: Map<string, AstNode>, mapped: Map<string, Mapping>): string[] {
  const ids: string[] = [];
  for (const id of byId.keys()) {
    if (!mapped.has(id)) ids.push(id);
  }
  return ids;
}
