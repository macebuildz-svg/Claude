#!/usr/bin/env node
// Tells IndexNow search engines (Bing, Yandex, Seznam, Naver) which pages of macebuildz.com
// changed, so they re-crawl them soon instead of whenever they next pass by.
// Google doesn't use IndexNow; it reads sitemap.xml. No dependencies.
//
// Run by .github/workflows/indexnow.yml after every push to the production branch:
//   BEFORE=<sha> AFTER=<sha> node scripts/indexnow.mjs   submit the pages changed between two commits
//   ALL=true node scripts/indexnow.mjs                    submit every page in sitemap.xml
//   add --dry-run to print what would be sent and send nothing
//
// The key below is public by design (it is not a secret): search engines confirm it by
// loading https://macebuildz.com/<key>.txt, which must contain exactly the key.

import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { join, dirname, resolve } from "node:path";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "..");
const HOST = "macebuildz.com";
const SITE = `https://${HOST}`;
const KEY = "aa1748b60e3b544aec7150f6780f7cb0";
const KEY_URL = `${SITE}/${KEY}.txt`;
const DRY = process.argv.includes("--dry-run");
const ALL = process.env.ALL === "true" || process.argv.includes("--all");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" });

const sitemap = await readFile(join(ROOT, "public", "sitemap.xml"), "utf8");
const sitemapUrls = [...sitemap.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);

// public/index.html -> https://macebuildz.com/, public/work/a.html -> https://macebuildz.com/work/a.html
function fileToUrl(file) {
  const path = file.replace(/^public\//, "");
  if (path === "index.html") return `${SITE}/`;
  if (path.endsWith("/index.html")) return `${SITE}/${path.slice(0, -"index.html".length)}`;
  return `${SITE}/${path}`;
}

let before = process.env.BEFORE;
const after = process.env.AFTER || "HEAD";
let changedPages = []; // [{ file, url }]

if (!ALL) {
  // A brand-new branch or a rewritten history has no usable "before": compare with the parent.
  const usable = (sha) => {
    if (!sha || /^0+$/.test(sha)) return false;
    try {
      git("cat-file", "-e", `${sha}^{commit}`);
      return true;
    } catch {
      return false;
    }
  };
  if (!usable(before)) before = `${after}~1`;
  const changed = git("diff", "--name-only", "--diff-filter=AMR", before, after, "--", "public/")
    .split("\n")
    .filter((f) => f.endsWith(".html"));
  changedPages = changed.map((file) => ({ file, url: fileToUrl(file) })).filter((p) => sitemapUrls.includes(p.url));
}

const urls = ALL ? sitemapUrls : [...new Set(changedPages.map((p) => p.url))];
if (!urls.length) {
  console.log("No page listed in sitemap.xml changed, so there's nothing to submit.");
  process.exit(0);
}
console.log(`Pages to submit (${urls.length}):\n  ${urls.join("\n  ")}`);
if (DRY) process.exit(0);

async function get(url) {
  const res = await fetch(url, {
    headers: { "user-agent": "MaceBuildz-IndexNow/1.0 (+https://macebuildz.com)", "cache-control": "no-cache" },
    signal: AbortSignal.timeout(20000),
  });
  return { status: res.status, text: await res.text() };
}

async function waitFor(label, test, { tries = 40, every = 15000 } = {}) {
  for (let i = 1; i <= tries; i++) {
    try {
      if (await test()) {
        console.log(`${label}: yes`);
        return true;
      }
    } catch {
      // network hiccup: try again
    }
    if (i < tries) await sleep(every);
  }
  console.log(`::warning::${label}: still not seen after ${Math.round((tries * every) / 60000)} minutes`);
  return false;
}

// A line this push added to a changed page, used to tell when Netlify is serving the new version.
// Lines Netlify may rewrite (forms) and very short or very long lines are skipped.
function probeLine() {
  let best = null;
  for (const { file, url } of changedPages) {
    let diff;
    try {
      diff = git("diff", "-U0", before, after, "--", file);
    } catch {
      continue;
    }
    for (const raw of diff.split("\n")) {
      if (!raw.startsWith("+") || raw.startsWith("+++")) continue;
      const text = raw.slice(1).trim();
      if (text.length < 25 || text.length > 300) continue;
      if (/netlify|<form|<input|<\/?script|<!--/i.test(text)) continue;
      if (!best || text.length > best.text.length) best = { url, text };
    }
  }
  return best;
}

// 1. The key file has to be live, or IndexNow rejects the submission.
const keyLive = await waitFor(`Key file live at ${KEY_URL}`, async () => {
  const r = await get(KEY_URL);
  return r.status === 200 && r.text.trim() === KEY;
});
if (!keyLive) {
  console.log("::error::The IndexNow key file isn't live on macebuildz.com, so nothing was sent.");
  process.exit(1);
}

// 2. Wait until Netlify serves the new version, so search engines crawl the change itself.
if (!ALL) {
  const probe = probeLine();
  if (probe) {
    await waitFor(`New version live at ${probe.url}`, async () => (await get(probe.url)).text.includes(probe.text));
  } else {
    await sleep(60000);
  }
}

// 3. Submit.
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: KEY_URL, urlList: urls }),
  signal: AbortSignal.timeout(30000),
});
console.log(`IndexNow answered ${res.status} ${res.statusText}`);
if (res.status === 200 || res.status === 202) process.exit(0);

const why =
  {
    400: "the request was malformed",
    403: "the key wasn't accepted (key file missing or different)",
    422: "the URLs don't belong to macebuildz.com, or the key doesn't match",
    429: "too many submissions; the next push will catch up",
  }[res.status] || "unexpected answer";
if (res.status === 429 || res.status >= 500) {
  console.log(`::warning::IndexNow ${res.status}: ${why}`);
  process.exit(0);
}
console.log(`::error::IndexNow ${res.status}: ${why}`);
process.exit(1);
