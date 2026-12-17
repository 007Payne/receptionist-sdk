import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const req = createRequire(import.meta.url);
export function icon(name) {
  return readFileSync(
    req.resolve("@tabler/icons/outline/" + name + ".svg"),
    "utf8",
  )
    .replace(/\s+/g, " ")
    .replace("<svg", '<svg aria-hidden="true"');
}
export async function buildWidget(outfile) {
  const icons = Object.fromEntries(
    [
      "microphone",
      "volume-off",
      "volume",
      "x",
      "arrow-up",
      "minus",
      "messages",
      "chevron-left",
    ].map((n) => [n, icon(n)]),
  );
  await build({
    entryPoints: [fileURLToPath(new URL("widget.ts", import.meta.url))],
    outfile,
    bundle: true,
    minify: true,
    define: { ICONS: JSON.stringify(icons) },
    loader: { ".css": "text" },
  });
}
if (import.meta.main) await buildWidget("widget.js");
