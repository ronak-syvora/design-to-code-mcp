import { promises as fs } from "node:fs";
import path from "node:path";
import type { ComponentPlan } from "../synthesis/types.js";

export interface InstallReport {
  missingShadcnComponents: string[]; // shadcn CLI names (kebab-case)
  missingNpmPackages: string[];
  commands: string[]; // exact commands the user should run
  hasShadcnInitialized: boolean;
}

async function readJson<T>(filePath: string): Promise<T | null> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Build a list of install commands the user should run before the generated code
 * will compile. We never run these ourselves — just report them.
 */
export async function computeInstallReport(plan: ComponentPlan, targetProjectPath: string): Promise<InstallReport> {
  const root = path.resolve(targetProjectPath);
  const pkg = await readJson<{ dependencies?: Record<string, string>; devDependencies?: Record<string, string> }>(
    path.join(root, "package.json"),
  );
  const installedDeps = new Set([
    ...Object.keys(pkg?.dependencies ?? {}),
    ...Object.keys(pkg?.devDependencies ?? {}),
  ]);

  const componentsJsonExists = await fileExists(path.join(root, "components.json"));
  const uiDir = path.join(root, "components", "ui");
  const uiDirExists = await fileExists(uiDir);

  const presentShadcn = new Set<string>();
  if (uiDirExists) {
    try {
      const entries = await fs.readdir(uiDir);
      for (const e of entries) {
        presentShadcn.add(e.replace(/\.tsx?$/, ""));
      }
    } catch {
      // ignore
    }
  }

  const missingShadcn = plan.shadcnComponents.filter((c) => !presentShadcn.has(c));
  const missingNpm = plan.npmPackages.filter((p) => !installedDeps.has(p));

  const commands: string[] = [];
  if (!componentsJsonExists) {
    commands.push("npx shadcn@latest init");
  }
  if (missingShadcn.length > 0) {
    commands.push(`npx shadcn@latest add ${missingShadcn.join(" ")}`);
  }
  if (missingNpm.length > 0) {
    commands.push(`npm install ${missingNpm.join(" ")}`);
  }

  return {
    missingShadcnComponents: missingShadcn,
    missingNpmPackages: missingNpm,
    commands,
    hasShadcnInitialized: componentsJsonExists,
  };
}
