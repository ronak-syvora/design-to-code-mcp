import { describe, expect, it } from "vitest";
import { buildAst } from "../src/ast/build.js";
import { LOGIN_CARD } from "./fixtures/login_card.js";

describe("ast.build", () => {
  it("treats a vertical auto-layout frame as a Page (top-level)", () => {
    const { root, byId } = buildAst(LOGIN_CARD);
    expect(root.kind).toBe("Page");
    expect(byId.size).toBeGreaterThanOrEqual(4);
  });

  it("classifies the primary button as a Button node with its label", () => {
    const { byId } = buildAst(LOGIN_CARD);
    const btn = byId.get("1:3");
    expect(btn?.kind).toBe("Button");
    if (btn?.kind === "Button") {
      expect(btn.label).toBe("Continue");
    }
  });

  it("classifies the bordered empty frame as an Input", () => {
    const { byId } = buildAst(LOGIN_CARD);
    const input = byId.get("1:2");
    expect(input?.kind).toBe("Input");
  });

  it("classifies the title characters as a Text node", () => {
    const { byId } = buildAst(LOGIN_CARD);
    const title = byId.get("1:1");
    expect(title?.kind).toBe("Text");
    if (title?.kind === "Text") {
      expect(title.text).toBe("Sign in");
    }
  });
});
