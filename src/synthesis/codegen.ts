import { format } from "./prettier.js";
import type { ComponentPlan, PlannedFile } from "./types.js";

function importLine(file: PlannedFile): string[] {
  return file.imports.map((imp) => `import { ${imp.specifiers.join(", ")} } from "${imp.from}";`);
}

function fileToSource(file: PlannedFile): string {
  const imports = importLine(file);
  const header = imports.length ? imports.join("\n") + "\n\n" : "";
  return `${header}export function ${file.componentName}() {
  return (
${file.jsx}
  );
}
`;
}

export interface RenderedFile {
  filePath: string;
  source: string;
}

/**
 * Turn a ComponentPlan into formatted .tsx source per file.
 * This is deterministic — we do NOT call the LLM here. The planner already
 * produced the JSX body; we just wrap it in imports + a function declaration.
 *
 * If a future enhancement wants an LLM polish pass, it should happen here on
 * the rendered string, gated by a config flag.
 */
export async function renderPlan(plan: ComponentPlan): Promise<RenderedFile[]> {
  const all: PlannedFile[] = [plan.rootFile, ...plan.childFiles];
  const rendered: RenderedFile[] = [];
  for (const file of all) {
    const raw = fileToSource(file);
    const formatted = await format(raw);
    rendered.push({ filePath: file.filePath, source: formatted });
  }
  return rendered;
}
