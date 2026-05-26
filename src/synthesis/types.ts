// Output contract from the planner. The codegen step turns this into .tsx text.

export interface PlannedImport {
  // e.g. { specifiers: ["Button"], from: "@/components/ui/button" }
  specifiers: string[];
  from: string;
}

export interface PlannedFile {
  filePath: string; // relative to <targetProjectPath>, e.g. "components/generated/LoginCard.tsx"
  componentName: string; // exported PascalCase name
  imports: PlannedImport[];
  /**
   * Pre-rendered JSX body (everything inside the `return (...)` of the default export).
   * The planner produces it deterministically; the codegen step may run it through
   * an LLM polish pass but is allowed to skip the LLM if the deterministic output
   * is already valid.
   */
  jsx: string;
  /** Child component files this file imports from other generated files (relative). */
  childComponents: string[];
}

export interface ComponentPlan {
  rootFile: PlannedFile;
  childFiles: PlannedFile[];
  // Aggregated shadcn install names + npm deps for the install report.
  shadcnComponents: string[];
  npmPackages: string[];
}
