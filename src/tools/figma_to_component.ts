import path from "node:path";
import { z } from "zod";
import { buildAst } from "../ast/build.js";
import { ingest, type ToolSource } from "../ingestion/index.js";
import { mapDesignSystem } from "../mapper/index.js";
import { renderPlan } from "../synthesis/codegen.js";
import { plan } from "../synthesis/planner.js";
import { runValidation } from "../validation/index.js";
import { computeInstallReport } from "../writer/install_report.js";
import { writeFiles } from "../writer/write_files.js";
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
  componentName: z.string().optional(),
  overwrite: z.boolean().optional(),
});

export const figmaToComponentTool: McpTool = {
  name: "figma_to_component",
  description:
    "Convert a Figma frame into a production React + Tailwind + shadcn/ui component. Writes files into the target project directory and runs a render+visual-diff validation loop against the Figma source frame.",
  inputSchema: {
    type: "object",
    properties: {
      source: {
        type: "object",
        description:
          "One of: { url: string, frameName?: string }, { fileKey: string, nodeId: string }, { fileKey: string, frameName: string }, or { json: <Figma node JSON> }.",
      },
      targetProjectPath: {
        type: "string",
        description: "Absolute path to the user's frontend project. Must have shadcn/ui + Tailwind installed.",
      },
      componentName: {
        type: "string",
        description: "Optional override for the generated component name (PascalCase). Defaults to the Figma frame name.",
      },
      overwrite: {
        type: "boolean",
        description: "If true, overwrite existing files. Default false.",
      },
    },
    required: ["source", "targetProjectPath"],
    additionalProperties: false,
  },
  handler: async (args) => {
    const input = InputSchema.parse(args);

    const normalized = await ingest(input.source as ToolSource);
    const ast = buildAst(normalized.root);
    const { mappings, assumptions } = await mapDesignSystem(ast);
    const componentPlan = plan(ast, mappings, { componentName: input.componentName });
    const rendered = await renderPlan(componentPlan);

    const writeResult = await writeFiles(rendered, {
      targetProjectPath: input.targetProjectPath,
      overwrite: input.overwrite,
    });
    const installReport = await computeInstallReport(componentPlan, input.targetProjectPath);

    const artifactsDir = path.join(
      path.resolve(input.targetProjectPath),
      ".dtc-validation",
      componentPlan.rootFile.componentName,
    );
    const validation = await runValidation({
      jsx: componentPlan.rootFile.jsx,
      fileKey: normalized.fileKey,
      nodeId: normalized.nodeId,
      artifactsDir,
    });

    return {
      componentName: componentPlan.rootFile.componentName,
      filesWritten: writeResult.written,
      filesSkipped: writeResult.skipped,
      installReport,
      validation,
      assumptions,
    };
  },
};
