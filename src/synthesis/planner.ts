import type { AstDocument, AstNode, Mapping } from "../ast/types.js";
import { SHADCN_BY_NAME } from "../mapper/shadcn_catalog.js";
import { boxClasses, textOnlyClasses } from "./tailwind.js";
import type { ComponentPlan, PlannedFile, PlannedImport } from "./types.js";

function pascalCase(input: string): string {
  // Insert a space before any uppercase that follows a lowercase/digit, so
  // "LoginCard" / "loginCard" both split into ["Login", "Card"].
  const withBoundaries = input
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim();
  if (!withBoundaries) return "Generated";
  return withBoundaries
    .split(/\s+/)
    .map((w) => w[0]!.toUpperCase() + w.slice(1).toLowerCase())
    .join("");
}

function escapeJsxText(text: string): string {
  return text.replace(/[{<>]/g, (c) => `{"${c}"}`);
}

function jsxAttrs(attrs: Record<string, string | number | boolean | undefined>): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (v === true) {
      parts.push(k);
      continue;
    }
    if (typeof v === "number") {
      parts.push(`${k}={${v}}`);
    } else {
      parts.push(`${k}="${v.replace(/"/g, "&quot;")}"`);
    }
  }
  return parts.length ? " " + parts.join(" ") : "";
}

interface PlanCtx {
  doc: AstDocument;
  mappings: Map<string, Mapping>;
  importsAcc: Map<string, Set<string>>; // path → specifiers
  shadcnAcc: Set<string>;
  npmAcc: Set<string>;
}

function registerImport(ctx: PlanCtx, componentName: string) {
  const entry = SHADCN_BY_NAME.get(componentName);
  if (!entry) return;
  const set = ctx.importsAcc.get(entry.importPath) ?? new Set();
  set.add(componentName);
  ctx.importsAcc.set(entry.importPath, set);
  ctx.shadcnAcc.add(entry.installName);
  for (const dep of entry.extraNpmDeps) ctx.npmAcc.add(dep);
  // Card has subcomponents we use as a convention.
  if (componentName === "Card") {
    set.add("CardHeader");
    set.add("CardContent");
  }
  if (componentName === "Alert") {
    set.add("AlertTitle");
    set.add("AlertDescription");
  }
  if (componentName === "Dialog") {
    set.add("DialogContent");
    set.add("DialogHeader");
    set.add("DialogTitle");
  }
}

function renderNode(node: AstNode, ctx: PlanCtx, indent: number): string {
  const pad = "  ".repeat(indent);
  const mapping = ctx.mappings.get(node.id);
  const comp = mapping?.component ?? "DIV";

  // Leaf-ish kinds first.
  if (node.kind === "Text") {
    const cls = textOnlyClasses(node.textStyle);
    const text = escapeJsxText(node.text);
    return `${pad}<span${cls ? ` className="${cls}"` : ""}>${text}</span>`;
  }
  if (node.kind === "Vector") {
    if (mapping?.component === "ICON") {
      ctx.npmAcc.add("lucide-react");
      ctx.importsAcc.set("lucide-react", (ctx.importsAcc.get("lucide-react") ?? new Set()).add("Square"));
      const size = Math.max(12, Math.round(Math.min(node.layout.width, node.layout.height)));
      return `${pad}<Square${jsxAttrs({ size, "aria-hidden": "true" })} />`;
    }
    return `${pad}<div${jsxAttrs({ className: `w-[${Math.round(node.layout.width)}px] h-[${Math.round(node.layout.height)}px]`, "aria-hidden": "true" })} />`;
  }
  if (node.kind === "Image") {
    return `${pad}<img${jsxAttrs({ alt: node.altHint ?? "", className: `w-[${Math.round(node.layout.width)}px] h-[${Math.round(node.layout.height)}px] object-cover` })} />`;
  }
  if (node.kind === "Input") {
    registerImport(ctx, "Input");
    return `${pad}<Input${jsxAttrs({ placeholder: node.figmaName })} />`;
  }
  if (node.kind === "Button") {
    registerImport(ctx, "Button");
    return `${pad}<Button${jsxAttrs({ variant: mapping?.variant ?? "default" })}>${escapeJsxText(node.label)}</Button>`;
  }

  // Container kinds (Page / Section / Unknown) with possible specialized mapping.
  const children =
    node.kind === "Page" || node.kind === "Section" || node.kind === "Unknown"
      ? node.children.map((c) => renderNode(c, ctx, indent + 1)).join("\n")
      : "";

  const style = "style" in node ? node.style : {};
  const flex = "flex" in node ? node.flex : undefined;
  const baseClasses = boxClasses(node.layout, style, flex);

  if (comp === "Card") {
    registerImport(ctx, "Card");
    return [
      `${pad}<Card${baseClasses ? ` className="${baseClasses}"` : ""}>`,
      `${pad}  <CardContent className="flex flex-col gap-4">`,
      children,
      `${pad}  </CardContent>`,
      `${pad}</Card>`,
    ].join("\n");
  }
  if (comp === "Badge") {
    registerImport(ctx, "Badge");
    const label = node.kind === "Section" || node.kind === "Unknown" ? node.figmaName : "";
    return `${pad}<Badge${jsxAttrs({ variant: mapping?.variant ?? "default" })}>${escapeJsxText(label)}</Badge>`;
  }
  if (comp === "Alert") {
    registerImport(ctx, "Alert");
    return [
      `${pad}<Alert${jsxAttrs({ variant: mapping?.variant ?? "default" })}>`,
      `${pad}  <AlertTitle>${escapeJsxText(node.figmaName)}</AlertTitle>`,
      children ? `${pad}  <AlertDescription>` : "",
      children,
      children ? `${pad}  </AlertDescription>` : "",
      `${pad}</Alert>`,
    ]
      .filter(Boolean)
      .join("\n");
  }
  if (comp === "Separator") {
    registerImport(ctx, "Separator");
    return `${pad}<Separator${jsxAttrs({ orientation: node.layout.width <= 2 ? "vertical" : "horizontal" })} />`;
  }

  // Default: plain div with Tailwind classes.
  if (!children) {
    return `${pad}<div${baseClasses ? ` className="${baseClasses}"` : ""} />`;
  }
  return [`${pad}<div${baseClasses ? ` className="${baseClasses}"` : ""}>`, children, `${pad}</div>`].join("\n");
}

function buildImports(importsAcc: Map<string, Set<string>>): PlannedImport[] {
  const out: PlannedImport[] = [];
  for (const [from, specs] of importsAcc) {
    out.push({ from, specifiers: [...specs].sort() });
  }
  out.sort((a, b) => a.from.localeCompare(b.from));
  return out;
}

export interface PlannerOptions {
  componentName?: string;
}

/** Build a single-file ComponentPlan from the AST + mappings. */
export function plan(doc: AstDocument, mappings: Map<string, Mapping>, options: PlannerOptions = {}): ComponentPlan {
  const ctx: PlanCtx = {
    doc,
    mappings,
    importsAcc: new Map(),
    shadcnAcc: new Set(),
    npmAcc: new Set(),
  };
  const jsx = renderNode(doc.root, ctx, 2); // indent=2 since the body sits inside `return (...)`
  const componentName = pascalCase(options.componentName ?? doc.root.figmaName ?? "Generated");
  const rootFile: PlannedFile = {
    filePath: `components/generated/${componentName}.tsx`,
    componentName,
    imports: buildImports(ctx.importsAcc),
    jsx,
    childComponents: [],
  };
  return {
    rootFile,
    childFiles: [],
    shadcnComponents: [...ctx.shadcnAcc].sort(),
    npmPackages: [...ctx.npmAcc].sort(),
  };
}
