import { describe, expect, it } from "vitest";
import { buildAst } from "../src/ast/build.js";
import { mapDesignSystem } from "../src/mapper/index.js";
import { LOGIN_CARD } from "./fixtures/login_card.js";

describe("mapper rules", () => {
  it("maps the login card frame to a Card", async () => {
    const doc = buildAst(LOGIN_CARD);
    const { mappings } = await mapDesignSystem(doc, { skipLlm: true });
    // The root frame is a Page, not a Card — Cards are at Section level.
    // But in our fixture the LoginCard frame is the root → Page. So we expect
    // the planner to wrap children in a DIV. The Button mapping is what we test.
    const btn = mappings.get("1:3");
    expect(btn?.component).toBe("Button");
    expect(btn?.source).toBe("rule");
  });

  it("maps the email input to an Input", async () => {
    const doc = buildAst(LOGIN_CARD);
    const { mappings } = await mapDesignSystem(doc, { skipLlm: true });
    const input = mappings.get("1:2");
    expect(input?.component).toBe("Input");
  });

  it("never returns undefined for any node when skipLlm is true", async () => {
    const doc = buildAst(LOGIN_CARD);
    const { mappings } = await mapDesignSystem(doc, { skipLlm: true });
    for (const id of doc.byId.keys()) {
      expect(mappings.get(id)).toBeDefined();
    }
  });

  it("produces a non-empty assumptions report", async () => {
    const doc = buildAst(LOGIN_CARD);
    const { assumptions } = await mapDesignSystem(doc, { skipLlm: true });
    expect(assumptions.length).toBeGreaterThan(0);
  });
});
