// Renders Mace Buildz social images from a week's posts.json.
//
//   node social/render.mjs social/posts/2026-12-14/posts.json
//
// For every post and every format it lists (landscape 1200x900 for Google, portrait
// 1080x1350 for Instagram, Facebook and LinkedIn, square 1080x1080), it writes
// <id>-<format>.png next to posts.json. Uses the Playwright + Chromium that come with
// Claude's cloud environment (no install step). Brand rules: social/README.md.
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  ({ chromium } = await import("playwright"));
}

const SIZES = { landscape: [1200, 900], portrait: [1080, 1350], square: [1080, 1080] };
const here = dirname(fileURLToPath(import.meta.url));
const template = pathToFileURL(join(here, "templates", "post.html")).href;

const file = process.argv[2];
if (!file) {
  console.error("usage: node social/render.mjs <posts.json>");
  process.exit(1);
}
const outDir = dirname(resolve(file));
const { posts } = JSON.parse(await readFile(file, "utf8"));

const browser = await chromium.launch();
let problems = 0;
try {
  for (const post of posts) {
    for (const format of post.formats || ["landscape"]) {
      const [width, height] = SIZES[format];
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
      await page.goto(template);
      const { fits, scale } = await page.evaluate((spec) => window.renderPost(spec), { ...post.design, format });
      const out = join(outDir, `${post.id}-${format}.png`);
      await page.locator(".canvas").screenshot({ path: out });
      await page.close();
      console.log(`${fits ? "ok      " : "TOO LONG"}  text scale ${scale}  ${out}`);
      if (!fits) problems++;
    }
  }
} finally {
  await browser.close();
}
if (problems) {
  console.error(`${problems} image(s) had text that did not fit. Shorten the copy and render again.`);
  process.exit(1);
}
