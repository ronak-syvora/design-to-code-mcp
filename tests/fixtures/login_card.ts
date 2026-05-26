import type { FigmaNode } from "../../src/ingestion/normalize.js";

/**
 * Synthetic Figma fixture: a 360x420 Card containing
 *   - a Text "Sign in"
 *   - an Input field
 *   - a Button "Continue"
 * Structure mirrors a typical Figma export with auto-layout.
 */
export const LOGIN_CARD: FigmaNode = {
  id: "0:1",
  name: "LoginCard",
  type: "FRAME",
  absoluteBoundingBox: { x: 0, y: 0, width: 360, height: 420 },
  layoutMode: "VERTICAL",
  itemSpacing: 16,
  paddingTop: 24,
  paddingBottom: 24,
  paddingLeft: 24,
  paddingRight: 24,
  primaryAxisAlignItems: "MIN",
  counterAxisAlignItems: "MIN",
  cornerRadius: 12,
  fills: [{ type: "SOLID", color: { r: 1, g: 1, b: 1, a: 1 } }],
  children: [
    {
      id: "1:1",
      name: "Title",
      type: "TEXT",
      characters: "Sign in",
      absoluteBoundingBox: { x: 0, y: 0, width: 200, height: 32 },
      fills: [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }],
      style: { fontFamily: "Inter", fontWeight: 600, fontSize: 24, lineHeightPx: 32 },
    },
    {
      id: "1:2",
      name: "EmailInput",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 312, height: 40 },
      cornerRadius: 6,
      strokes: [{ type: "SOLID", color: { r: 0.85, g: 0.85, b: 0.85 } }],
      strokeWeight: 1,
    },
    {
      id: "1:3",
      name: "PrimaryButton",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 312, height: 40 },
      cornerRadius: 6,
      fills: [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }],
      layoutMode: "HORIZONTAL",
      primaryAxisAlignItems: "CENTER",
      counterAxisAlignItems: "CENTER",
      children: [
        {
          id: "1:4",
          name: "ButtonLabel",
          type: "TEXT",
          characters: "Continue",
          absoluteBoundingBox: { x: 0, y: 0, width: 100, height: 20 },
          fills: [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }],
          style: { fontFamily: "Inter", fontWeight: 500, fontSize: 14, lineHeightPx: 20 },
        },
      ],
    },
  ],
};
