import type { AstDocument, Mapping } from "../ast/types.js";
import { applyRules, unmappedIds } from "./rules.js";
import { llmMapUnknowns } from "./llm_mapper.js";

export interface MapperResult {
  mappings: Map<string, Mapping>;
  assumptions: string[]; // human-readable rationale list for the final report
}

export interface MapperOptions {
  /** If true, skip the LLM and use a DIV fallback for unknown nodes. Used for tests. */
  skipLlm?: boolean;
}

export async function mapDesignSystem(doc: AstDocument, options: MapperOptions = {}): Promise<MapperResult> {
  const ruleMappings = applyRules(doc.byId);
  const remainingIds = unmappedIds(doc.byId, ruleMappings);

  const merged = new Map(ruleMappings);

  if (remainingIds.length > 0) {
    if (options.skipLlm) {
      for (const id of remainingIds) {
        merged.set(id, {
          component: "DIV",
          source: "rule",
          rationale: "skipLlm=true; defaulted to div",
        });
      }
    } else {
      const unknownNodes = remainingIds.map((id) => doc.byId.get(id)!).filter(Boolean);
      const llmMappings = await llmMapUnknowns(unknownNodes);
      for (const [id, m] of llmMappings) merged.set(id, m);
    }
  }

  const assumptions: string[] = [];
  for (const [id, mapping] of merged) {
    const node = doc.byId.get(id);
    if (!node) continue;
    if (mapping.source !== "trivial") {
      assumptions.push(`"${node.figmaName}" → <${mapping.component}>: ${mapping.rationale}`);
    }
  }

  return { mappings: merged, assumptions };
}

export { applyRules, unmappedIds } from "./rules.js";
export { SHADCN_CATALOG, SHADCN_BY_NAME } from "./shadcn_catalog.js";
