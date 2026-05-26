import { promises as fs } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { buildAst } from "../ast/build.js";
import { ingest, type ToolSource } from "../ingestion/index.js";
import type { AstNode } from "../ast/types.js";
import type { McpTool } from "./types.js";

const SourceSchema = z.union([
  z.object({ url: z.string(), frameName: z.string().optional() }),
  z.object({ fileKey: z.string(), nodeId: z.string() }),
  z.object({ fileKey: z.string(), frameName: z.string() }),
  z.object({ json: z.unknown() }),
]);

const InputSchema = z.object({
  source: SourceSchema,
  targetProjectPath: z.string(),
  mergeIntoTailwindConfig: z.boolean().optional(),
});

interface DesignTokens {
  colors: Record<string, string>;
  spacing: Record<string, string>;
  typography: {
    fontFamilies: string[];
    fontSizes: number[];
    lineHeights: number[];
  };
}

function rgbaToToken(color: string, slot: number): string {
  const safe = color.replace("#", "").slice(0, 6).toLowerCase();
  return `color-${safe}-${slot}`;
}

function collectTokens(byId: Map<string, AstNode>): DesignTokens {
  const colors = new Set<string>();
  const spacing = new Set<number>();
  const fontFamilies = new Set<string>();
  const fontSizes = new Set<number>();
  const lineHeights = new Set<number>();

  for (const node of byId.values()) {
    if ("style" in node) {
      if (node.style.fill) colors.add(node.style.fill);
      if (node.style.stroke) colors.add(node.style.stroke);
    }
    if ("flex" in node && node.flex) {
      const f = node.flex;
      [f.gap, f.paddingTop, f.paddingRight, f.paddingBottom, f.paddingLeft].forEach((v) => {
        if (v > 0) spacing.add(v);
      });
    }
    if (node.kind === "Text") {
      if (node.textStyle.color) colors.add(node.textStyle.color);
      if (node.textStyle.fontFamily) fontFamilies.add(node.textStyle.fontFamily);
      if (node.textStyle.fontSize) fontSizes.add(node.textStyle.fontSize);
      if (node.textStyle.lineHeight) lineHeights.add(node.textStyle.lineHeight);
    }
    if (node.kind === "Button") {
      if (node.textStyle.color) colors.add(node.textStyle.color);
      if (node.textStyle.fontSize) fontSizes.add(node.textStyle.fontSize);
    }
  }

  const colorMap: Record<string, string> = {};
  [...colors].forEach((c, i) => {
    colorMap[rgbaToToken(c, i)] = c;
  });
  const spacingMap: Record<string, string> = {};
  [...spacing]
    .sort((a, b) => a - b)
    .forEach((px) => {
      spacingMap[`s${Math.round(px)}`] = `${px}px`;
    });
  return {
    colors: colorMap,
    spacing: spacingMap,
    typography: {
      fontFamilies: [...fontFamilies],
      fontSizes: [...fontSizes].sort((a, b) => a - b),
      lineHeights: [...lineHeights].sort((a, b) => a - b),
    },
  };
}

export const extractDesignTokensTool: McpTool = {
  name: "extract_design_tokens",
  description:
    "Pull colors, spacing, and typography tokens from a Figma file. Writes tokens.json into the target project.",
  inputSchema: {
    type: "object",
    properties: {
      source: { type: "object" },
      targetProjectPath: { type: "string" },
      mergeIntoTailwindConfig: { type: "boolean" },
    },
    required: ["source", "targetProjectPath"],
    additionalProperties: false,
  },
  handler: async (args) => {
    const input = InputSchema.parse(args);
    const normalized = await ingest(input.source as ToolSource);
    const ast = buildAst(normalized.root);
    const tokens = collectTokens(ast.byId);
    const root = path.resolve(input.targetProjectPath);
    await fs.mkdir(root, { recursive: true });
    const filePath = path.join(root, "design-tokens.json");
    await fs.writeFile(filePath, JSON.stringify(tokens, null, 2), "utf8");
    return {
      filePath,
      tokens,
      mergedIntoTailwindConfig: false,
      note: input.mergeIntoTailwindConfig
        ? "tailwind.config merging is not yet implemented; the tokens file was written for manual import."
        : undefined,
    };
  },
};
