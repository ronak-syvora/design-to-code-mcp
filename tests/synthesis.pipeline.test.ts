import { describe, expect, it } from "vitest";
import { buildAst } from "../src/ast/build.js";
import { mapDesignSystem } from "../src/mapper/index.js";
import { renderPlan } from "../src/synthesis/codegen.js";
import { plan } from "../src/synthesis/planner.js";
import { jsxToHtml } from "../src/validation/jsx_to_html.js";
import { LOGIN_CARD } from "./fixtures/login_card.js";

describe("synthesis pipeline", () => {
  it("produces a .tsx file with imports + exported component", async () => {
    const doc = buildAst(LOGIN_CARD);
    const { mappings } = await mapDesignSystem(doc, { skipLlm: true });
    const componentPlan = plan(doc, mappings);
    const rendered = await renderPlan(componentPlan);
    expect(rendered.length).toBe(1);
    const src = rendered[0]!.source;
    expect(src).toMatch(/export function LoginCard/);
    expect(src).toMatch(/import \{ Button \} from "@\/components\/ui\/button"/);
    expect(src).toMatch(/import \{ Input \} from "@\/components\/ui\/input"/);
    expect(src).toMatch(/<Button[^>]*>Continue<\/Button>/);
  });

  it("emits the right shadcn install list", async () => {
    const doc = buildAst(LOGIN_CARD);
    const { mappings } = await mapDesignSystem(doc, { skipLlm: true });
    const componentPlan = plan(doc, mappings);
    expect(componentPlan.shadcnComponents).toContain("button");
    expect(componentPlan.shadcnComponents).toContain("input");
  });

  it("converts the planner JSX into plain HTML for the validation preview", async () => {
    const doc = buildAst(LOGIN_CARD);
    const { mappings } = await mapDesignSystem(doc, { skipLlm: true });
    const componentPlan = plan(doc, mappings);
    const html = jsxToHtml(componentPlan.rootFile.jsx);
    // Button becomes <button class="...">
    expect(html).toMatch(/<button class="[^"]*bg-slate-900[^"]*"[^>]*>Continue<\/button>/);
    // Input becomes <input class="...">
    expect(html).toMatch(/<input class="[^"]*"/);
  });
});
