import type { BoxStyle, FlexLayout, LayoutBox, TextStyle } from "../ast/types.js";

// Map raw pixel values to the nearest Tailwind spacing scale step (4px = 1).
function spacing(px: number | undefined): string | null {
  if (px === undefined || px <= 0) return null;
  const step = Math.round(px / 4);
  if (step === 0) return null;
  return String(step);
}

function widthClass(box: LayoutBox): string | null {
  if (!box.width) return null;
  if (box.width >= 1200) return "w-full";
  return `w-[${Math.round(box.width)}px]`;
}

function heightClass(box: LayoutBox): string | null {
  if (!box.height) return null;
  return `h-[${Math.round(box.height)}px]`;
}

function radiusClass(radius: number | undefined): string | null {
  if (radius === undefined) return null;
  if (radius === 0) return "rounded-none";
  if (radius <= 4) return "rounded-sm";
  if (radius <= 6) return "rounded";
  if (radius <= 10) return "rounded-md";
  if (radius <= 16) return "rounded-lg";
  if (radius <= 24) return "rounded-xl";
  if (radius >= 9999) return "rounded-full";
  return `rounded-[${Math.round(radius)}px]`;
}

function colorClass(prefix: string, color: string | undefined): string | null {
  if (!color) return null;
  return `${prefix}-[${color}]`;
}

function flexClasses(flex: FlexLayout | undefined): string[] {
  if (!flex) return [];
  const out: string[] = ["flex"];
  out.push(flex.direction === "row" ? "flex-row" : "flex-col");
  const gap = spacing(flex.gap);
  if (gap) out.push(`gap-${gap}`);
  const pt = spacing(flex.paddingTop);
  const pr = spacing(flex.paddingRight);
  const pb = spacing(flex.paddingBottom);
  const pl = spacing(flex.paddingLeft);
  if (pt && pt === pr && pr === pb && pb === pl) out.push(`p-${pt}`);
  else {
    if (pt) out.push(`pt-${pt}`);
    if (pr) out.push(`pr-${pr}`);
    if (pb) out.push(`pb-${pb}`);
    if (pl) out.push(`pl-${pl}`);
  }
  const itemsMap = { start: "items-start", center: "items-center", end: "items-end", stretch: "items-stretch" };
  out.push(itemsMap[flex.alignItems]);
  const justifyMap = {
    start: "justify-start",
    center: "justify-center",
    end: "justify-end",
    between: "justify-between",
    around: "justify-around",
  };
  out.push(justifyMap[flex.justifyContent]);
  return out;
}

function textClasses(style: TextStyle | undefined): string[] {
  if (!style) return [];
  const out: string[] = [];
  if (style.fontSize) out.push(`text-[${Math.round(style.fontSize)}px]`);
  if (style.lineHeight) out.push(`leading-[${Math.round(style.lineHeight)}px]`);
  if (style.fontWeight) {
    const weights: Record<number, string> = {
      100: "font-thin",
      200: "font-extralight",
      300: "font-light",
      400: "font-normal",
      500: "font-medium",
      600: "font-semibold",
      700: "font-bold",
      800: "font-extrabold",
      900: "font-black",
    };
    const closest = Object.keys(weights)
      .map(Number)
      .reduce((prev, cur) => (Math.abs(cur - style.fontWeight!) < Math.abs(prev - style.fontWeight!) ? cur : prev));
    const w = weights[closest];
    if (w) out.push(w);
  }
  if (style.color) out.push(`text-[${style.color}]`);
  if (style.align && style.align !== "left") out.push(`text-${style.align}`);
  return out;
}

export function boxClasses(layout: LayoutBox, style: BoxStyle, flex?: FlexLayout): string {
  const parts: string[] = [];
  const w = widthClass(layout);
  const h = heightClass(layout);
  if (w) parts.push(w);
  if (h) parts.push(h);
  const fill = colorClass("bg", style.fill);
  if (fill) parts.push(fill);
  const stroke = colorClass("border", style.stroke);
  if (stroke) {
    parts.push("border", `border-[${Math.max(1, Math.round(style.strokeWidth ?? 1))}px]`, stroke);
  }
  const r = radiusClass(style.radius);
  if (r) parts.push(r);
  parts.push(...flexClasses(flex));
  return parts.filter(Boolean).join(" ");
}

export function textOnlyClasses(style: TextStyle | undefined): string {
  return textClasses(style).join(" ");
}
