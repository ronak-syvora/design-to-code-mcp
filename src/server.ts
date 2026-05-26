#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { logger } from "./logger.js";
import { figmaToComponentTool } from "./tools/figma_to_component.js";
import { designToPageTool } from "./tools/design_to_page.js";
import { extractDesignTokensTool } from "./tools/extract_design_tokens.js";
import { validateComponentTool } from "./tools/validate_component.js";

const tools = [figmaToComponentTool, designToPageTool, extractDesignTokensTool, validateComponentTool];

async function main() {
  const server = new Server(
    {
      name: "design-to-code-mcp",
      version: "0.1.0",
    },
    {
      capabilities: { tools: {} },
    },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: tools.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const tool = tools.find((t) => t.name === request.params.name);
    if (!tool) {
      throw new Error(`Unknown tool: ${request.params.name}`);
    }
    try {
      const result = await tool.handler(request.params.arguments ?? {});
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error({ tool: request.params.name, err: message }, "tool execution failed");
      return {
        isError: true,
        content: [{ type: "text", text: `Error in ${request.params.name}: ${message}` }],
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger.info({ tools: tools.map((t) => t.name) }, "design-to-code-mcp ready");
}

main().catch((err) => {
  logger.fatal({ err: err instanceof Error ? err.message : String(err) }, "server crashed");
  process.exit(1);
});
