#!/usr/bin/env node
// Build full-book and standalone per-chapter PDFs for a course using XeLaTeX.
//
// Usage:
//   node scripts/build.mjs [course] [--full-only] [--chapters-only] [--only NN] [--book-aux PATH]
//
// Outputs into dist/<course>/:
//   <course>-notes-full.pdf
//   <course>-ch01-<slug>.pdf ... <course>-chNN-<slug>.pdf
import { execFile } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const args = process.argv.slice(2);
const hasFlag = (f) => args.includes(f);
const getOpt = (f) => {
  const i = args.indexOf(f);
  return i >= 0 ? args[i + 1] : null;
};

const fullOnly = hasFlag("--full-only");
const chaptersOnly = hasFlag("--chapters-only");
const only = getOpt("--only");
const bookAuxOpt = getOpt("--book-aux");
const course = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--only" && args[i - 1] !== "--book-aux") ?? "ee44";

const courseDir = join(root, course);
const chaptersDir = join(courseDir, "chapters");
const buildRoot = join(root, "build", course);
const distDir = join(root, "dist", course);

if (!existsSync(chaptersDir)) {
  console.error(`Course chapters not found: ${chaptersDir}`);
  process.exit(1);
}

mkdirSync(distDir, { recursive: true });

const chapterFiles = readdirSync(chaptersDir)
  .filter((f) => /^\d{2}-.*\.tex$/.test(f))
  .sort();

const texmfCnf = "extra_mem_top = 10000000\nextra_mem_bot = 10000000\npool_size = 12000000\n";

async function runXeLaTeX(workDir, texFile, passes = 2) {
  writeFileSync(join(workDir, "texmf.cnf"), texmfCnf);
  const env = { ...process.env, TEXMFCNF: `${workDir}:` };
  for (let pass = 0; pass < passes; pass++) {
    try {
      await run("xelatex", ["-interaction=nonstopmode", "-halt-on-error", texFile], {
        cwd: workDir,
        env,
        maxBuffer: 1 << 26,
      });
    } catch (e) {
      const log = String(e.stdout ?? "");
      const at = log.indexOf("\n!");
      const excerpt = log.slice(at >= 0 ? at : Math.max(0, log.length - 2000), (at >= 0 ? at : log.length - 2000) + 2000);
      throw new Error(`xelatex failed for ${texFile} in ${workDir}:\n${excerpt}`);
    }
  }
}

let fullBookAuxPath = bookAuxOpt ? resolve(bookAuxOpt) : null;

if (!chaptersOnly && !only) {
  const work = join(buildRoot, "full");
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  cpSync(courseDir, work, { recursive: true });
  writeFileSync(join(work, "chapters.tex"), chapterFiles.map((f) => `\\input{chapters/${f}}`).join("\n") + "\n");
  console.log(`[full] compiling ${course} (${chapterFiles.length} chapters)...`);
  await runXeLaTeX(work, "book.tex", 2);
  const outPdf = join(distDir, `${course}-notes-full.pdf`);
  copyFileSync(join(work, "book.pdf"), outPdf);
  fullBookAuxPath = join(work, "book.aux");
  console.log(`[full] wrote ${outPdf}`);
}

if (!fullOnly) {
  const bookTex = readFileSync(join(courseDir, "book.tex"), "utf8");
  const docSplit = bookTex.indexOf("\\begin{document}");
  if (docSplit < 0) {
    throw new Error("Could not locate \\begin{document} in book.tex");
  }
  const basePreamble = bookTex.slice(0, docSplit);
  const fullAuxText = fullBookAuxPath && existsSync(fullBookAuxPath) ? readFileSync(fullBookAuxPath, "utf8") : "";

  const targets = chapterFiles.filter((f) => !only || f.startsWith(only.padStart(2, "0")));
  if (!targets.length) {
    console.error(`No chapters matched --only ${only}`);
    process.exit(1);
  }

  let next = 0;
  const errors = [];
  const workers = Math.min(6, cpus().length, targets.length);

  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (next < targets.length) {
        const file = targets[next++];
        const stem = file.replace(/\.tex$/, "");
        const chNum = Number(stem.slice(0, 2));
        const work = join(buildRoot, `ch-${stem}`);
        try {
          rmSync(work, { recursive: true, force: true });
          mkdirSync(work, { recursive: true });
          cpSync(courseDir, work, { recursive: true });

          const chapterSrc = readFileSync(join(chaptersDir, file), "utf8");
          const localLabels = new Set([...chapterSrc.matchAll(/\\label\{([^}]+)\}/g)].map((m) => m[1]));

          let preamble = basePreamble;
          if (fullAuxText) {
            const externalLines = fullAuxText
              .split("\n")
              .filter((line) => {
                const m = line.match(/^\\newlabel\{([^}]+)\}/);
                return m && !localLabels.has(m[1]);
              });
            writeFileSync(join(work, "external-refs.aux"), `\\relax\n${externalLines.join("\n")}\n`);
            preamble = preamble.replace(
              "\\usepackage[hidelinks]{hyperref}",
              "\\usepackage{xr-hyper}\n\\usepackage[hidelinks]{hyperref}\n\\externaldocument{external-refs}",
            );
          }

          const chapterTex = `${preamble}\\begin{document}\n\\setcounter{chapter}{${chNum - 1}}\n\\input{chapters/${file}}\n\\end{document}\n`;
          writeFileSync(join(work, "chapter.tex"), chapterTex);

          await runXeLaTeX(work, "chapter.tex", 2);
          const outPdf = join(distDir, `${course}-ch${stem}.pdf`);
          copyFileSync(join(work, "chapter.pdf"), outPdf);
          console.log(`[ch${stem}] wrote ${outPdf}`);
        } catch (err) {
          errors.push(err);
        }
      }
    }),
  );

  if (errors.length) {
    for (const err of errors) console.error(err.message);
    process.exit(1);
  }
}
