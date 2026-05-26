// Approximate default class lists for shadcn components, used by the validation
// preview to render components without depending on the user's actual node_modules.
// These mirror the default shadcn-ui templates as of late 2024. Fidelity is
// "approximate" — the validation report flags this.

interface StubExpansion {
  tag: string;
  classes: string;
}

const VARIANT_CLASSES: Record<string, Record<string, string>> = {
  Button: {
    default: "bg-slate-900 text-white hover:bg-slate-800",
    destructive: "bg-red-500 text-white hover:bg-red-600",
    outline: "border border-slate-200 bg-transparent hover:bg-slate-100",
    secondary: "bg-slate-100 text-slate-900 hover:bg-slate-200",
    ghost: "hover:bg-slate-100",
    link: "text-slate-900 underline-offset-4 hover:underline",
  },
  Badge: {
    default: "bg-slate-900 text-white",
    secondary: "bg-slate-100 text-slate-900",
    destructive: "bg-red-500 text-white",
    outline: "border border-slate-200",
  },
  Alert: {
    default: "bg-white text-slate-900 border-slate-200",
    destructive: "border-red-500 text-red-600",
  },
};

export function stubFor(component: string, variant?: string): StubExpansion | null {
  switch (component) {
    case "Button": {
      const v = variant && VARIANT_CLASSES.Button?.[variant] ? variant : "default";
      return {
        tag: "button",
        classes: `inline-flex items-center justify-center rounded-md text-sm font-medium h-10 px-4 py-2 ${VARIANT_CLASSES.Button![v]}`,
      };
    }
    case "Card":
      return { tag: "div", classes: "rounded-lg border border-slate-200 bg-white text-slate-950 shadow-sm" };
    case "CardHeader":
      return { tag: "div", classes: "flex flex-col space-y-1.5 p-6" };
    case "CardContent":
      return { tag: "div", classes: "p-6 pt-0" };
    case "Input":
      return {
        tag: "input",
        classes:
          "flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm placeholder:text-slate-500",
      };
    case "Label":
      return { tag: "label", classes: "text-sm font-medium leading-none" };
    case "Badge": {
      const v = variant && VARIANT_CLASSES.Badge?.[variant] ? variant : "default";
      return {
        tag: "span",
        classes: `inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${VARIANT_CLASSES.Badge![v]}`,
      };
    }
    case "Alert": {
      const v = variant && VARIANT_CLASSES.Alert?.[variant] ? variant : "default";
      return {
        tag: "div",
        classes: `relative w-full rounded-lg border p-4 ${VARIANT_CLASSES.Alert![v]}`,
      };
    }
    case "AlertTitle":
      return { tag: "h5", classes: "mb-1 font-medium leading-none tracking-tight" };
    case "AlertDescription":
      return { tag: "div", classes: "text-sm" };
    case "Separator":
      return { tag: "div", classes: "shrink-0 bg-slate-200 h-[1px] w-full" };
    case "Avatar":
      return { tag: "span", classes: "relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full" };
    case "Dialog":
    case "DialogContent":
      return { tag: "div", classes: "fixed inset-0 z-50 grid place-items-center bg-black/50" };
    case "DialogHeader":
      return { tag: "div", classes: "flex flex-col space-y-1.5 text-center" };
    case "DialogTitle":
      return { tag: "h2", classes: "text-lg font-semibold" };
    default:
      return null;
  }
}

// Lucide icons → simple SVG square fallback so HTML doesn't break.
export function lucideStubSvg(size = 16): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"></rect></svg>`;
}
