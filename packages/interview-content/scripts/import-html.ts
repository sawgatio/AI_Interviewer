import fs from "node:fs";
import path from "node:path";

/**
 * Repeatable HTML module inspection/import helper.
 * Preserves original HTML files unchanged and prints a section inventory report
 * whenever legacy HTML interview modules are placed into a source directory.
 *
 * Usage: pnpm exec tsx packages/interview-content/scripts/import-html.ts <source-dir>
 */
const sourceDir = process.argv[2];

if (!sourceDir) {
  console.log("Usage: tsx scripts/import-html.ts <html-source-directory>");
  console.log("No source HTML directory supplied; existing JSON curriculum remains active.");
  process.exit(0);
}

const resolved = path.resolve(sourceDir);
if (!fs.existsSync(resolved)) {
  console.error(`Source directory not found: ${resolved}`);
  process.exit(1);
}

const htmlFiles = fs
  .readdirSync(resolved)
  .filter((name) => /\.html?$/i.test(name))
  .sort();

const report = htmlFiles.map((fileName) => {
  const fullPath = path.join(resolved, fileName);
  const raw = fs.readFileSync(fullPath, "utf8");
  const headings = [...raw.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)].map((m) =>
    (m[1] ?? "")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim(),
  );
  const codeBlockCount = (raw.match(/<pre|<code/gi) ?? []).length;
  return {
    fileName,
    bytes: Buffer.byteLength(raw, "utf8"),
    headingCount: headings.length,
    codeBlockCount,
    sampleHeadings: headings.slice(0, 5),
  };
});

console.log(
  JSON.stringify(
    {
      sourceDirectory: resolved,
      htmlFileCount: report.length,
      files: report,
    },
    null,
    2,
  ),
);
