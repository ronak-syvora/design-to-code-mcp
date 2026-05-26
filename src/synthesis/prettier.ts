import prettier from "prettier";

export async function format(source: string, parser: "typescript" | "babel-ts" = "typescript"): Promise<string> {
  try {
    return await prettier.format(source, {
      parser,
      singleQuote: false,
      semi: true,
      trailingComma: "all",
      printWidth: 100,
    });
  } catch {
    // Don't fail the pipeline because prettier choked on imperfect input.
    return source;
  }
}
