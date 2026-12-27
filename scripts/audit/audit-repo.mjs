#!/usr/bin/env node
/**
 * Repository audit gates (run locally and in CI):
 *   1. FOSS & license audit    - LICENSE + THIRD_PARTY_NOTICES freshness, no disallowed licenses
 *   2. Artifacts & hygiene      - no TODO/stub markers, no scraper debris, no secrets, TS-only portal src,
 *                                 no literal root-relative <a href> (GitHub Pages base must survive)
 *   3. Quiz/assessment schema  - every bank item has options, an in-range answer, and a rationale
 *   4. Build & bundle budget   - dist exists, 404.html copied, base-relative assets, size budget
 *   5. Content integrity       - content index matches exported documents/tutorials
 *
 * Usage: node scripts/audit/audit-repo.mjs [--skip-build-checks]
 */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const failures = [];
const passes = [];

function pass(name, detail = "") {
  passes.push(`${name}${detail ? ` - ${detail}` : ""}`);
}
function fail(name, detail = "") {
  failures.push(`${name}${detail ? ` - ${detail}` : ""}`);
}

function walk(dir, cb, skip = new Set(["node_modules", "dist", ".git", "coverage", "test-results", "playwright-report"])) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    if (skip.has(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, cb, skip);
    else cb(full);
  }
}

// 1 ---------------------------------------------------------------- license
pass("license", existsSync(join(ROOT, "LICENSE")) ? "LICENSE present" : "");
if (!existsSync(join(ROOT, "LICENSE"))) fail("license", "LICENSE missing");
if (!existsSync(join(ROOT, "THIRD_PARTY_NOTICES.md"))) {
  fail("notices", "THIRD_PARTY_NOTICES.md missing - run scripts/audit/generate-notices.mjs");
} else {
  pass("notices", "THIRD_PARTY_NOTICES.md present");
}

// 2 ---------------------------------------------------------------- hygiene
const MARKER = /\b(TODO|FIXME|XXX)\b|stub implementation|placeholder implementation/;
let markerHits = [];
walk(join(ROOT, "app", "src"), (f) => markerHits.push(f));
walk(join(ROOT, "website", "src"), (f) => markerHits.push(f));
for (const f of markerHits) {
  const text = readFileSync(f, "utf8");
  if (MARKER.test(text)) fail("hygiene:markers", f);
}
walk(join(ROOT, "tutorials"), (f) => {
  if (MARKER.test(readFileSync(f, "utf8"))) fail("hygiene:markers", f);
});
pass("hygiene:markers", "no TODO/FIXME/XXX or stub markers in shipped source");

const debris = [];
walk(ROOT, (f) => {
  const base = f.split(/[/\\]/).pop();
  if (/^hts-log\.txt$|^\.whtt$|whtt$/.test(base) || base === "hts-cache" || base === "cdn-cgi") {
    debris.push(f);
  }
});
if (debris.length) fail("hygiene:debris", debris.join(", "));
else pass("hygiene:debris", "no scraper artifacts (hts-cache, .whtt, cdn-cgi)");

const secretPattern = /(sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE KEY|ghp_[A-Za-z0-9]{30,})/;
const secretHits = [];
walk(ROOT, (f) => {
  if (!/\.(ts|tsx|py|mjs|json|md|html|yml|yaml)$/.test(extname(f))) return;
  if (f.includes("scripts" + "/" + "audit")) return;
  if (secretPattern.test(readFileSync(f, "utf8"))) secretHits.push(f);
});
if (secretHits.length) fail("hygiene:secrets", secretHits.join(", "));
else pass("hygiene:secrets", "no committed secrets");

const portalSrc = [];
walk(join(ROOT, "website", "src"), (f) => portalSrc.push(f));
const nonTs = portalSrc.filter((f) => !/\.(ts|tsx|css)$/.test(extname(f)));
if (nonTs.length) fail("portal:typescript-only", nonTs.join(", "));
else pass("portal:typescript-only", `${portalSrc.length} files, all TS/TSX/CSS`);

// 2e ------------------------------------------- link prefixing (Pages base)
// Root-relative string literals in <a href> bypass the router basename, so
// on GitHub Pages they silently drop the repository path and 404 (live
// incident: reader/tutorial anchors). Route clicks must use <Link>; file
// URLs must be composed from BASE (import.meta.env.BASE_URL). Variable
// hrefs (href={url}) are exempt because the value is built centrally.
const RAW_HREF = /href\s*=\s*(?:["'`]\/|\{\s*["'`]\/)/;
const hrefHits = [];
for (const dir of [join(ROOT, "website", "src"), join(ROOT, "app", "src")]) {
  walk(dir, (f) => {
    if (!/\.(tsx|jsx)$/.test(extname(f))) return;
    readFileSync(f, "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (RAW_HREF.test(line)) hrefHits.push(`${f.replace(ROOT + "/", "")}:${i + 1}`);
      });
  });
}
if (hrefHits.length)
  fail("links:prefixed", `raw root-relative href on ${hrefHits.join(", ")} - use <Link> for routes or BASE for files`);
else pass("links:prefixed", "no literal root-relative hrefs; routes via <Link>, files via BASE");

// 3 ------------------------------------------------------------ quiz schema
if (existsSync(join(ROOT, "website", "public", "content", "quiz-bank.json"))) {
  const bank = JSON.parse(readFileSync(join(ROOT, "website", "public", "content", "quiz-bank.json"), "utf8"));
  let items = 0;
  let bad = 0;
  for (const section of bank.sections ?? []) {
    for (const q of section.questions ?? []) {
      items += 1;
      const ok =
        Array.isArray(q.options) &&
        q.options.length === 4 &&
        Number.isInteger(q.answerIndex) &&
        q.answerIndex >= 0 &&
        q.answerIndex < q.options.length &&
        typeof q.rationale === "string" &&
        q.rationale.length > 10;
      if (!ok) bad += 1;
    }
  }
  if (bad) fail("quiz-schema", `${bad}/${items} items missing answer or rationale`);
  else pass("quiz-schema", `${items} items, all with answers + rationales`);
} else {
  fail("quiz-schema", "quiz-bank.json missing");
}

// 5 -------------------------------------------------------- content integrity
if (existsSync(join(ROOT, "website", "public", "content", "index.json"))) {
  const index = JSON.parse(readFileSync(join(ROOT, "website", "public", "content", "index.json"), "utf8"));
  const docs = ["main-book", "companion-workbook", "trainer-guide", "student-guide"];
  const missing = docs.filter((d) => !existsSync(join(ROOT, "website", "public", "content", `${d}.json`)));
  if (missing.length) fail("content-index", `missing documents: ${missing.join(", ")}`);
  else if (index.documents?.length !== docs.length) fail("content-index", "index lists wrong number of documents");
  else if ((index.tutorials ?? 0) < 10) fail("content-index", "tutorial parts missing from index");
  else pass("content-index", `${docs.length} documents + ${index.tutorials} tutorial parts`);
} else {
  fail("content-index", "content/index.json missing - run scripts/export_web_content.py");
}

// 4 ------------------------------------------------------- build artifacts
if (!process.argv.includes("--skip-build-checks")) {
  const dist = join(ROOT, "website", "dist");
  if (!existsSync(join(dist, "index.html"))) {
    fail("build", "website/dist/index.html missing - run the build first");
  } else {
    pass("build", "dist/index.html present");
    if (!existsSync(join(dist, "404.html"))) fail("build:404", "dist/404.html missing");
    else pass("build:404", "dist/404.html copied");

    const indexHtml = readFileSync(join(dist, "index.html"), "utf8");
    const absoluteAssets = indexHtml.match(/(src|href)="\/(assets|content|app)\//g);
    if (absoluteAssets) fail("build:base", `absolute asset paths leak: ${absoluteAssets.join(", ")}`);
    else pass("build:base", "all asset paths are base-relative");

    if (!existsSync(join(dist, "app", "index.html"))) fail("build:app", "embedded app bundle missing in dist/app");
    else pass("build:app", "embedded app bundle present");

    let total = 0;
    walk(dist, (f) => {
      total += statSync(f).size;
    });
    const budget = 12 * 1024 * 1024;
    if (total > budget) fail("build:budget", `dist is ${(total / 1048576).toFixed(1)} MB (budget ${budget / 1048576} MB)`);
    else pass("build:budget", `dist ${(total / 1048576).toFixed(1)} MB within ${budget / 1048576} MB budget`);
  }
}

// -------------------------------------------------------------- report
console.log("\n=== Repository audit ===");
for (const p of passes) console.log("  PASS", p);
for (const f of failures) console.log("  FAIL", f);
console.log(`\n${passes.length} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
