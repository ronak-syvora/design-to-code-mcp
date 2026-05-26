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
  routeSlug: z.string().optional(),
  overwrite: z.boolean().optional(),
});

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "page";
}

export const designToPageTool: McpTool = {
  name: "design_to_page",
  description:
    "Same as figma_to_component but treats the frame as a full Next.js App Router page; emits app/<slug>/page.tsx wrapping the generated component.",
  inputSchema: {
    type: "object",
    properties: {
      source: { type: "object" },
      targetProjectPath: { type: "string" },
      routeSlug: {
        type: "string",
        description: "Route segment name, e.g. 'login' → app/login/page.tsx. Defaults to a slug of the frame name.",
      },
      overwrite: { type: "boolean" },
    },
    required: ["source", "targetProjectPath"],
    additionalProperties: false,
  },
  handler: async (args) => {
    const input = InputSchema.parse(args);
    const normalized = await ingest(input.source as ToolSource);
    const ast = buildAst(normalized.root);
    const { mappings, assumptions } = await mapDesignSystem(ast);
    const componentPlan = plan(ast, mappings, { componentName: ast.root.figmaName });
    const rendered = await renderPlan(componentPlan);

    // Compose a tiny page that imports the generated component.
    const slug = slugify(input.routeSlug ?? ast.root.figmaName);
    const componentName = componentPlan.rootFile.componentName;
    const pageFile = {
      filePath: `app/${slug}/page.tsx`,
      source: `import { ${componentName} } from "@/components/generated/${componentName}";\n\nexport default function Page() {\n  return <${componentName} />;\n}\n`,
    };

    const writeResult = await writeFiles([...rendered, pageFile], {
      targetProjectPath: input.targetProjectPath,
      overwrite: input.overwrite,
    });
    const installReport = await computeInstallReport(componentPlan, input.targetProjectPath);

    const artifactsDir = path.join(
      path.resolve(input.targetProjectPath),
      ".dtc-validation",
      componentName,
    );
    const validation = await runValidation({
      jsx: componentPlan.rootFile.jsx,
      fileKey: normalized.fileKey,
      nodeId: normalized.nodeId,
      artifactsDir,
    });

    return {
      pageSlug: slug,
      componentName,
      filesWritten: writeResult.written,
      filesSkipped: writeResult.skipped,
      installReport,
      validation,
      assumptions,
    };
  },
};
