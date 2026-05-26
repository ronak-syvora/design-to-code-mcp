import { z } from "zod";
import type { AstNode, Mapping } from "../ast/types.js";
import { mistralJson } from "../llm/mistral.js";
import { VALID_COMPONENTS } from "./shadcn_catalog.js";

interface Summary {
  id: string;
  figmaName: string;
  kind: AstNode["kind"];
  width: number;
  height: number;
  childCount: number;
  fill?: string;
  stroke?: string;
  radius?: number;
  description?: string;
}

function summarize(node: AstNode): Summary {
  const childCount =
    node.kind === "Page" || node.kind === "Section" || node.kind === "Unknown" ? node.children.length : 0;
  const style =
    "style" in node && (node.kind === "Page" || node.kind === "Section" || node.kind === "Unknown" || node.kind === "Input" || node.kind === "Button")
      ? node.style
      : undefined;
  const summary: Summary = {
    id: node.id,
    figmaName: node.figmaName,
    kind: node.kind,
    width: Math.round(node.layout.width),
    height: Math.round(node.layout.height),
    childCount,
  };
  if (style?.fill) summary.fill = style.fill;
  if (style?.stroke) summary.stroke = style.stroke;
  if (style?.radius !== undefined) summary.radius = style.radius;
  if (node.kind === "Unknown") summary.description = node.description;
  return summary;
}

const ResponseSchema = z.object({
  mappings: z
    .array(
      z.object({
        id: z.string(),
        component: z.enum(VALID_COMPONENTS as unknown as [string, ...string[]]),
        rationale: z.string(),
        variant: z.string().optional(),
      }),
    )
    .min(0),
});

const SYSTEM_PROMPT = `You are a senior frontend engineer mapping Figma layers to shadcn/ui components.
You will be given a JSON array of unidentified layers. For each, pick ONE component from this allowed set:
${VALID_COMPONENTS.join(", ")}

Rules:
- Prefer the most specific component that fits (e.g. Badge over DIV for small pills).
- If nothing fits, return "DIV".
- Use ICON only for small square decorative shapes.
- Keep rationale short (one sentence).
- Output JSON: { "mappings": [{ "id": "...", "component": "Button", "rationale": "...", "variant": "default" }] }
- Output ONLY valid JSON, no markdown fences, no commentary.`;

/** Batch-call Mistral to classify all unmapped nodes in a single request. */
export async function llmMapUnknowns(nodes: AstNode[]): Promise<Map<string, Mapping>> {
  const out = new Map<string, Mapping>();
  if (nodes.length === 0) return out;

  const summaries = nodes.map(summarize);
  const parsed = await mistralJson(
    {
      system: SYSTEM_PROMPT,
      user: `Layers to map:\n${JSON.stringify(summaries, null, 2)}`,
      temperature: 0.1,
      maxTokens: 2048,
    },
    (v) => ResponseSchema.parse(v),
  );

  for (const m of parsed.mappings) {
    out.set(m.id, {
      component: m.component,
      source: "llm",
      rationale: m.rationale,
      variant: m.variant,
    });
  }

  // Anything the LLM didn't return → DIV fallback so downstream never sees undefined.
  for (const node of nodes) {
    if (!out.has(node.id)) {
      out.set(node.id, {
        component: "DIV",
        source: "llm",
        rationale: "LLM omitted this node; defaulted to div",
      });
    }
  }
  return out;
}
