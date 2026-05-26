import { lucideStubSvg, stubFor } from "./shadcn_stubs.js";

/**
 * Convert a JSX snippet (as emitted by the planner) into a plain HTML string for
 * preview rendering. This is a *light* transformer — it handles the JSX shapes
 * the planner emits but does NOT implement a full JSX parser. Assumptions:
 *   - All shadcn components appear as `<Name ...>...</Name>` or `<Name .../>`.
 *   - className is always written as `className="..."` (no template literals).
 *   - JSX expressions are limited to attribute values like `size={16}` which we
 *     convert to plain attributes.
 *   - There are no inline component definitions.
 *
 * The result is wrapped in `<div id="preview-root">` by the scaffold step.
 */
export function jsxToHtml(jsx: string): string {
  let out = jsx;

  // Strip JSX comments {/* ... */}
  out = out.replace(/\{\/\*[\s\S]*?\*\/\}/g, "");

  // Replace lucide-react icons (any PascalCase 1-word tag we don't otherwise handle
  // gets caught by the catchall below; we patch the few we emit by name here first).
  out = out.replace(/<Square([^/>]*)\/>/g, (_m, attrs) => {
    const sizeMatch = /size=\{(\d+)\}/.exec(attrs);
    const size = sizeMatch && sizeMatch[1] ? parseInt(sizeMatch[1], 10) : 16;
    return lucideStubSvg(size);
  });

  // className → class, JSX-expr attrs → plain attrs (number/string).
  out = out.replace(/className=/g, "class=");
  out = out.replace(/=\{(\d+)\}/g, '="$1"');
  out = out.replace(/=\{"([^"]*)"\}/g, '="$1"');

  // Self-closing / paired shadcn replacements. We do a fixed-point loop because
  // components can be nested.
  let prev = "";
  while (prev !== out) {
    prev = out;
    out = out.replace(/<([A-Z][A-Za-z]*)((?:\s+[a-zA-Z-]+(?:="[^"]*")?)*)\s*\/>/g, (m, name, attrs) => {
      return replaceShadcn(name as string, attrs as string, null);
    });
    out = out.replace(
      /<([A-Z][A-Za-z]*)((?:\s+[a-zA-Z-]+(?:="[^"]*")?)*)\s*>([\s\S]*?)<\/\1>/g,
      (m, name, attrs, body) => {
        return replaceShadcn(name as string, attrs as string, body as string);
      },
    );
  }

  return out;
}

function readAttr(attrs: string, key: string): string | undefined {
  const re = new RegExp(`\\s${key}="([^"]*)"`);
  const m = re.exec(attrs);
  return m ? m[1] : undefined;
}

function mergedClass(stubClasses: string, userClass: string | undefined): string {
  return [stubClasses, userClass].filter(Boolean).join(" ");
}

function replaceShadcn(name: string, attrs: string, body: string | null): string {
  const variant = readAttr(attrs, "variant");
  const userClass = readAttr(attrs, "class");
  const stub = stubFor(name, variant);
  if (!stub) {
    // Unknown PascalCase component: render as a div with whatever class the user set.
    const cls = userClass ?? "";
    return body === null ? `<div${cls ? ` class="${cls}"` : ""}></div>` : `<div${cls ? ` class="${cls}"` : ""}>${body}</div>`;
  }
  const cls = mergedClass(stub.classes, userClass);
  // Preserve plain attrs that aren't variant/class.
  const extra = preserveExtraAttrs(attrs);
  if (body === null) {
    return `<${stub.tag} class="${cls}"${extra}></${stub.tag}>`;
  }
  return `<${stub.tag} class="${cls}"${extra}>${body}</${stub.tag}>`;
}

function preserveExtraAttrs(attrs: string): string {
  // Pull every name="value" except variant and class.
  const out: string[] = [];
  const re = /\s([a-zA-Z-]+)="([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrs)) !== null) {
    const k = m[1]!;
    if (k === "variant" || k === "class") continue;
    out.push(`${k}="${m[2]}"`);
  }
  return out.length ? " " + out.join(" ") : "";
}
