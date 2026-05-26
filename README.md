# design-to-code-mcp

MCP server that converts Figma frames into production React + Tailwind + shadcn/ui components, with an automatic render+visual-diff validation loop.

## What it does

You give it a Figma frame (via URL, file key + node id, or raw JSON) and a target project path. It:

1. Fetches / parses the Figma node tree
2. Builds a canonical Design AST
3. Maps nodes to shadcn/ui primitives (rules first, Mistral LLM as fallback for ambiguous nodes)
4. Generates a `.tsx` file using React + Tailwind + shadcn/ui imports
5. Writes the file into your project (no clobber by default)
6. Reports any missing shadcn components / npm packages with exact install commands
7. Renders a preview headlessly via Playwright and visual-diffs it against the Figma reference image

## Tool surface

| Tool | What it does |
|------|--------------|
| `figma_to_component` | End-to-end: Figma frame → generated `.tsx` in `<targetProject>/components/generated/<Name>.tsx` + validation |
| `design_to_page`     | Same, but also emits `app/<slug>/page.tsx` for Next.js App Router |
| `extract_design_tokens` | Pulls colors / spacing / typography into `<targetProject>/design-tokens.json` |
| `validate_component` | Re-runs the visual-diff loop against an already-generated file (useful after manual edits) |

## Setup

```bash
npm install
npm run build
npx playwright install chromium   # one-time, ~150MB download
cp .env.example .env              # then fill in FIGMA_TOKEN and MISTRAL_API_KEY
```

Get tokens:
- **Figma:** https://www.figma.com/developers/api#access-tokens
- **Mistral (free tier works):** https://console.mistral.ai/

## Register with Claude Code / Desktop

Add to your MCP client config (e.g. `~/Library/Application Support/Claude/claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "design-to-code": {
      "command": "node",
      "args": ["/absolute/path/to/design-to-code-mcp/dist/server.js"],
      "env": {
        "FIGMA_TOKEN": "figd_...",
        "MISTRAL_API_KEY": "..."
      }
    }
  }
}
```

Restart Claude Code, then `/mcp` should list `design-to-code` with 4 tools.

## Example usage from your client

```
Generate the "Login Card" frame from
https://www.figma.com/design/AbC123/My-File?node-id=12-34
into ~/projects/my-app
```

The tool will:
- Write `~/projects/my-app/components/generated/LoginCard.tsx`
- Tell you to run e.g. `npx shadcn@latest add button input card`
- Save validation artifacts to `~/projects/my-app/.dtc-validation/LoginCard/`
  (`figma-source.png`, `preview.png`, `diff.png`)

## Validation fidelity

The validation step renders an **approximate** preview using stubbed shadcn class lists + Tailwind via CDN. It does *not* compile your project's actual shadcn theme, so the similarity score reflects layout + structure, not exact pixel matching to your design system. The score is labeled `fidelity: "approximate"` in the tool result.

## Target project requirements

Your target project must already have:
- Tailwind CSS configured (`tailwind.config.{js,ts,cjs}`)
- shadcn/ui initialized (`components.json` at the project root + an `@/components/ui/*` path alias)

The tool **does not** scaffold these for you. If they're missing, the install report will tell you exactly what to run (`npx shadcn@latest init`, etc.).

## Limitations (MVP)

- No screenshot / image-input path (Figma URL or fileKey only, plus raw JSON for testing)
- No responsive-breakpoint inference
- No interaction logic generation (state, handlers, validation)
- No accessibility audit beyond the semantic mappings the catalog already picks
- Validation is layout-approximate, not exact

## Development

```bash
npm run dev        # run via tsx, no build step
npm run typecheck  # tsc --noEmit
npm test           # vitest (no network, no LLM)
```

## Architecture

```
ingestion → AST → mapper (rules + LLM) → planner → codegen → writer
                                                            ↓
                                       validation (Playwright + pixelmatch)
```

See `project-specification.md` for the broader vision (this MVP covers Phases 1, 2, and 5 from that spec).
