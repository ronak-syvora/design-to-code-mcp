// The shadcn/ui components we know how to emit. Each entry lists:
//  - the canonical component name (matches the file under @/components/ui/<name>)
//  - the shadcn CLI install name (usually the same)
//  - extra npm packages required (e.g. lucide-react for icons)
//  - the JSX import path the codegen emits

export interface ShadcnEntry {
  name: string; // PascalCase JSX name (Button, Card, Input...)
  installName: string; // shadcn CLI name (kebab-case)
  importPath: string; // import { Button } from "@/components/ui/button"
  variants: string[]; // shadcn variants we may set
  extraNpmDeps: string[]; // packages beyond shadcn dependencies
}

export const SHADCN_CATALOG: ShadcnEntry[] = [
  {
    name: "Button",
    installName: "button",
    importPath: "@/components/ui/button",
    variants: ["default", "destructive", "outline", "secondary", "ghost", "link"],
    extraNpmDeps: [],
  },
  {
    name: "Card",
    installName: "card",
    importPath: "@/components/ui/card",
    variants: [],
    extraNpmDeps: [],
  },
  {
    name: "Input",
    installName: "input",
    importPath: "@/components/ui/input",
    variants: [],
    extraNpmDeps: [],
  },
  {
    name: "Label",
    installName: "label",
    importPath: "@/components/ui/label",
    variants: [],
    extraNpmDeps: [],
  },
  {
    name: "Badge",
    installName: "badge",
    importPath: "@/components/ui/badge",
    variants: ["default", "secondary", "destructive", "outline"],
    extraNpmDeps: [],
  },
  {
    name: "Alert",
    installName: "alert",
    importPath: "@/components/ui/alert",
    variants: ["default", "destructive"],
    extraNpmDeps: [],
  },
  {
    name: "Separator",
    installName: "separator",
    importPath: "@/components/ui/separator",
    variants: [],
    extraNpmDeps: [],
  },
  {
    name: "Avatar",
    installName: "avatar",
    importPath: "@/components/ui/avatar",
    variants: [],
    extraNpmDeps: [],
  },
  {
    name: "Dialog",
    installName: "dialog",
    importPath: "@/components/ui/dialog",
    variants: [],
    extraNpmDeps: [],
  },
];

export const SHADCN_BY_NAME = new Map(SHADCN_CATALOG.map((e) => [e.name, e]));

// Components allowed as a mapping target. The mapper is constrained to this
// set so it can't hallucinate non-existent shadcn primitives.
export const VALID_COMPONENTS = [...SHADCN_CATALOG.map((e) => e.name), "DIV", "ICON", "IMAGE", "TEXT"] as const;

export type ComponentName = (typeof VALID_COMPONENTS)[number];
