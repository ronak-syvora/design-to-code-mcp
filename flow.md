# How to run and try this

A 5-step guide. No prior Figma or MCP knowledge needed.

---

## 1. Get two free tokens (5 min)

You need two API keys. Both are free.

- **Figma token** — go to https://www.figma.com/developers/api#access-tokens, sign in, click "Get personal access token", copy it. Starts with `figd_`.
- **Mistral API key** — go to https://console.mistral.ai/, sign up (free tier), make an API key, copy it.

---

## 2. Install (2 min)

In this folder, run:

```bash
npm install
npm run build
npx playwright install chromium
```

The last command downloads a headless browser (~150MB). One-time only.

Then create your `.env`:

```bash
cp .env.example .env
```

Open `.env` and paste in your two tokens.

---

## 3. Check it boots (30 sec)

```bash
npm test
```

You should see `11 passed`. That confirms the code is healthy.

---

## 4. Connect to Claude Code (2 min)

> **What's an MCP server?** Think of it as a plugin that gives Claude new tools. Once registered, Claude can call this server's tools (like `figma_to_component`) when you ask.

Open (or create) your Claude Code MCP config:

- **Mac:** `~/Library/Application Support/Claude/claude_desktop_config.json`

Add (or merge into) this:

```json
{
  "mcpServers": {
    "design-to-code": {
      "command": "node",
      "args": ["/Users/ronakkadam/Work/design-to-code/design-to-code-mcp/dist/server.js"],
      "env": {
        "FIGMA_TOKEN": "figd_your_token_here",
        "MISTRAL_API_KEY": "your_mistral_key_here"
      }
    }
  }
}
```

Restart Claude Code. Then type `/mcp` — you should see `design-to-code` listed with 4 tools.

---

## 5. Try it (5 min)

**A. Get a Figma frame URL.**

If you don't have one, use Figma's free public community files: https://www.figma.com/community. Open any file, click a frame in the left sidebar, then **right-click → Copy link**. The URL looks like:

```
https://www.figma.com/design/AbC123xyz/Some-File?node-id=12-34
```

**B. Set up a target project** (where the generated code will land):

```bash
npx create-next-app@latest ~/my-test-app --typescript --tailwind --eslint --app --no-src-dir --import-alias "@/*"
cd ~/my-test-app
npx shadcn@latest init -d
```

**C. Ask Claude Code in chat:**

```
Use design-to-code to convert this Figma frame
https://www.figma.com/design/AbC123xyz/Some-File?node-id=12-34
into ~/my-test-app
```

Claude will call the `figma_to_component` tool. You should see:

- A new file at `~/my-test-app/components/generated/<Name>.tsx`
- A list of `npx shadcn@latest add ...` commands to run
- A `~/my-test-app/.dtc-validation/<Name>/` folder containing `figma-source.png`, `preview.png`, `diff.png`, plus a similarity score

**D. Check the output:**

Run the shadcn install commands Claude printed, then `npm run dev` in `~/my-test-app` and import the generated component anywhere to see it on screen.

---

## If something fails

- **"FIGMA_TOKEN is required"** — your `.env` (or MCP config `env`) is missing the token.
- **"Failed to launch Playwright chromium"** — re-run `npx playwright install chromium`.
- **"Frame named X not found"** — the URL's `node-id` doesn't match anything; copy the link again from Figma.
- **Validation score is low** — expected. The preview uses approximate shadcn styling, not your real theme. The *code* is still correct; only the diff image is fuzzy.
