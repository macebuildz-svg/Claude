#!/usr/bin/env node
// Site checks for macebuildz.com. No dependencies: run with `node scripts/check-site.mjs`.
//
//   node scripts/check-site.mjs            local checks on public/ (runs on every PR)
//   node scripts/check-site.mjs --live     also checks the live site and every external link
//
// Errors fail the run (exit 1). Warnings are printed but don't fail it.

import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative, dirname, resolve, posix } from "node:path";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "..");
const PUBLIC = join(ROOT, "public");
const SITE = "https://macebuildz.com";
const LIVE = process.argv.includes("--live");

// Pages that are not real content and should be skipped by the SEO checks.
const NON_CONTENT = new Set(["google40f2cada0403c2e0.html"]);
// Pages that are deliberately left out of sitemap.xml. Add a page here only on purpose.
const SITEMAP_EXEMPT = new Set([]);

const errors = [];
const warnings = [];
const err = (file, msg) => errors.push(`${file}: ${msg}`);
const warn = (file, msg) => warnings.push(`${file}: ${msg}`);

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

async function exists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"));
  return m ? (m[2] ?? m[3]) : null;
}

// Keys that appear more than once in the same JSON object (JSON.parse silently keeps the last one).
function duplicateJsonKeys(text) {
  const dups = new Set();
  const stack = []; // one entry per open { or [: a Set of keys for objects, null for arrays
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === "\\" ? 2 : 1;
      const str = text.slice(i + 1, j);
      let k = j + 1;
      while (/\s/.test(text[k] || "")) k++;
      const top = stack[stack.length - 1];
      if (text[k] === ":" && top) {
        if (top.has(str)) dups.add(str);
        top.add(str);
      }
      i = j + 1;
      continue;
    }
    if (c === "{") stack.push(new Set());
    else if (c === "[") stack.push(null);
    else if (c === "}" || c === "]") stack.pop();
    i++;
  }
  return [...dups];
}

// Strip HTML comments and <script>/<style> bodies so commented-out markup isn't checked.
function stripNoise(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (m) => m.replace(/>[\s\S]*<\/script>/i, "></script>"))
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "<style></style>");
}

const files = (await walk(PUBLIC)).filter((f) => f.endsWith(".html"));
const pages = files.map((f) => relative(PUBLIC, f).split("\\").join("/"));
const externalLinks = new Map(); // url -> first page that uses it

// ---- sitemap ----
const sitemapXml = await readFile(join(PUBLIC, "sitemap.xml"), "utf8");
const sitemapUrls = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
const sitemapPaths = new Set(
  sitemapUrls.map((u) => {
    const p = u.replace(SITE, "").replace(/^\//, "");
    return p === "" ? "index.html" : p;
  })
);
for (const u of sitemapUrls) {
  if (!u.startsWith(SITE + "/")) err("sitemap.xml", `URL is not on ${SITE}: ${u}`);
}
for (const p of sitemapPaths) {
  if (!(await exists(join(PUBLIC, p)))) err("sitemap.xml", `lists a page that doesn't exist: ${p}`);
}

// ---- per-page checks ----
for (let i = 0; i < files.length; i++) {
  const file = files[i];
  const page = pages[i];
  const name = posix.basename(page);
  if (NON_CONTENT.has(name)) continue;

  const raw = await readFile(file, "utf8");
  const html = stripNoise(raw);

  // SEO basics
  const titles = [...html.matchAll(/<title>([\s\S]*?)<\/title>/gi)].map((m) => m[1].trim());
  if (titles.length !== 1) err(page, `needs exactly one <title> (found ${titles.length})`);
  else if (titles[0].length > 70) warn(page, `<title> is ${titles[0].length} chars (Google shows ~60)`);

  const descTag = html.match(/<meta\s[^>]*name=["']description["'][^>]*>/i);
  const desc = descTag ? attr(descTag[0], "content") : null;
  if (!desc) err(page, "missing <meta name=\"description\">");
  else if (desc.length > 170) warn(page, `meta description is ${desc.length} chars (Google shows ~155)`);

  const canonTag = html.match(/<link\s[^>]*rel=["']canonical["'][^>]*>/i);
  const canonical = canonTag ? attr(canonTag[0], "href") : null;
  const expected = page === "index.html" ? `${SITE}/` : `${SITE}/${page}`;
  if (!canonical) err(page, "missing <link rel=\"canonical\">");
  else if (canonical !== expected) err(page, `canonical is ${canonical}, expected ${expected}`);

  const h1s = (html.match(/<h1[\s>]/gi) || []).length;
  if (h1s !== 1) err(page, `needs exactly one <h1> (found ${h1s})`);

  if (!/<html[^>]*\slang=/i.test(html)) err(page, "<html> is missing a lang attribute");
  if (!/<meta\s[^>]*name=["']viewport["']/i.test(html)) err(page, "missing viewport meta tag");
  if (!/<meta\s[^>]*property=["']og:title["']/i.test(html)) warn(page, "missing og:title (link previews on social)");

  const noindex = /<meta\s[^>]*name=["']robots["'][^>]*noindex/i.test(html);
  if (!noindex && !sitemapPaths.has(page) && !SITEMAP_EXEMPT.has(name)) {
    err(page, "isn't in sitemap.xml (add it, or add it to SITEMAP_EXEMPT in scripts/check-site.mjs on purpose)");
  }

  // Images need alt text
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    if (attr(m[0], "alt") === null) err(page, `image without alt text: ${m[0].slice(0, 80)}`);
  }

  // Structured data (JSON-LD) must parse, with no key twice in one object. Google reports a repeated
  // key as "Duplicate unique property" (Unparsable structured data) and ignores the whole block.
  const visibleText = raw.replace(/<script\b[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&");
  for (const m of raw.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try {
      data = JSON.parse(m[1]);
    } catch (e) {
      err(page, `structured data (JSON-LD) doesn't parse: ${e.message}`);
      continue;
    }
    for (const key of duplicateJsonKeys(m[1])) err(page, `structured data has "${key}" twice in one object (Google: "Duplicate unique property")`);
    // FAQ rich results only count questions that are also visible on the page.
    const nodes = Array.isArray(data["@graph"]) ? data["@graph"] : [data];
    for (const n of nodes) {
      if (n["@type"] !== "FAQPage") continue;
      for (const q of n.mainEntity || []) {
        if (q.name && !visibleText.includes(q.name)) warn(page, `FAQ schema question isn't visible on the page: "${q.name}"`);
      }
    }
  }

  // Links and assets
  for (const m of html.matchAll(/<(a|link|script|img|source|iframe)\b[^>]*>/gi)) {
    const tag = m[0];
    const url = attr(tag, "href") ?? attr(tag, "src");
    if (!url) continue;
    if (/^(mailto:|tel:|data:|javascript:|#|sms:)/i.test(url)) continue;
    if (/\{\{|\$\{/.test(url)) continue; // template placeholders inside inline scripts
    if (/^https?:\/\//i.test(url)) {
      if (url.startsWith("http://") && !url.startsWith("http://localhost")) warn(page, `insecure http:// link: ${url}`);
      if (/^https?:\/\/(fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com)\/?$/i.test(url)) continue; // preconnect hints
      // Links back to macebuildz.com itself (og:url etc.) are covered by the page checks.
      if (!url.startsWith(SITE) && !externalLinks.has(url)) externalLinks.set(url, page);
      continue;
    }
    if (url.startsWith("//")) continue;
    // Internal link: resolve relative to this page, drop query/hash
    const clean = url.split("#")[0].split("?")[0];
    if (!clean) continue;
    if (clean.startsWith("/api/") || clean.startsWith("/.netlify/")) continue; // Netlify Functions
    const target = clean.startsWith("/") ? clean.slice(1) : posix.join(posix.dirname(page), clean);
    let path = join(PUBLIC, target);
    if (clean.endsWith("/")) path = join(path, "index.html");
    if (!(await exists(path))) err(page, `broken internal link: ${url}`);
  }
}

// ---- live checks (weekly health check) ----
async function check(url, opts = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  try {
    let res = await fetch(url, { method: "HEAD", redirect: "follow", signal: ctrl.signal, headers: { "user-agent": "Mozilla/5.0 (site-health-check)" } });
    if (res.status === 405 || res.status === 403 || res.status === 404) {
      res = await fetch(url, { method: "GET", redirect: "follow", signal: ctrl.signal, headers: { "user-agent": "Mozilla/5.0 (site-health-check)" } });
    }
    return res;
  } catch (e) {
    return { ok: false, status: 0, error: e.name === "AbortError" ? "timed out" : e.cause?.code || e.message };
  } finally {
    clearTimeout(t);
  }
}

// ---- security ----
// 1. Secrets must never be committed (this repo is public). Scans every text file in the repo.
const SECRET_PATTERNS = [
  [/\b(sk|rk)_(live|test)_[0-9a-zA-Z]{16,}/, "Stripe secret key"],
  [/\bwhsec_[0-9a-zA-Z]{16,}/, "Stripe webhook secret"],
  [/\bsk-ant-[0-9a-zA-Z_-]{20,}/, "Anthropic API key"],
  [/\b(ghp|gho|ghu|ghs|ghr)_[0-9A-Za-z]{30,}|\bgithub_pat_[0-9A-Za-z_]{40,}/, "GitHub token"],
  [/\bnfp_[0-9A-Za-z]{30,}/, "Netlify access token"],
  [/\bAKIA[0-9A-Z]{16}\b/, "AWS access key"],
  [/\bxox[abposr]-[0-9A-Za-z-]{10,}/, "Slack token"],
  [/-----BEGIN (RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/, "private key"],
];
const repoFiles = (await walk(ROOT)).filter(
  (f) => !/[\\/](\.git|node_modules)[\\/]/.test(f) && /\.(html|js|mjs|cjs|ts|json|toml|ya?ml|md|txt|xml|env|_headers|_redirects)$|[\\/](_headers|_redirects|\.env[^\\/]*)$/.test(f)
);
for (const f of repoFiles) {
  const text = await readFile(f, "utf8");
  for (const [re, label] of SECRET_PATTERNS) {
    if (re.test(text)) err(relative(ROOT, f), `looks like it contains a ${label}. Never commit secrets: remove it and rotate the key.`);
  }
}

// 2. Every script/stylesheet/iframe host a page loads must be allowed by the CSP in public/_headers,
//    or the browser silently blocks it in production.
const headersText = await readFile(join(PUBLIC, "_headers"), "utf8").catch(() => "");
const cspLine = headersText.match(/^\s*Content-Security-Policy:\s*(.+)$/im)?.[1] ?? "";
if (!cspLine) err("public/_headers", "no Content-Security-Policy found");
for (const h of ["X-Frame-Options", "X-Content-Type-Options", "Strict-Transport-Security", "Referrer-Policy", "Permissions-Policy"]) {
  if (!new RegExp(`^\\s*${h}:`, "im").test(headersText)) err("public/_headers", `missing the ${h} header`);
}
const csp = Object.fromEntries(
  cspLine.split(";").map((d) => d.trim().split(/\s+/)).filter((d) => d[0]).map(([k, ...v]) => [k.toLowerCase(), v])
);
function cspAllows(directive, url) {
  const list = csp[directive] ?? csp["default-src"] ?? [];
  let host;
  try { host = new URL(url).host; } catch { return true; }
  return list.some((src) => {
    const m = src.match(/^(https?:\/\/)?(\*\.)?([^/]+)/);
    if (!m || src.startsWith("'")) return false;
    return m[2] ? host.endsWith("." + m[3]) : host === m[3];
  });
}
for (const [i, file] of files.entries()) {
  const page = pages[i];
  const raw = await readFile(file, "utf8");
  const html = raw.replace(/<!--[\s\S]*?-->/g, "");
  const loads = [];
  for (const m of html.matchAll(/<script\b[^>]*\ssrc=["'](https?:\/\/[^"']+)/gi)) loads.push(["script-src", m[1]]);
  // Scripts added from JavaScript, e.g. s.src = 'https://cdn.../lib.js'
  for (const m of html.matchAll(/\.src\s*=\s*["'](https?:\/\/[^"']+\.js[^"']*)/gi)) loads.push(["script-src", m[1]]);
  for (const m of html.matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi)) {
    const href = attr(m[0], "href");
    if (href && /^https?:/.test(href)) loads.push(["style-src", href]);
  }
  for (const m of html.matchAll(/<iframe\b[^>]*\ssrc=["'](https?:\/\/[^"']+)/gi)) loads.push(["frame-src", m[1]]);
  for (const [dir, url] of loads) {
    if (!cspAllows(dir, url)) err(page, `loads ${url}, but its host isn't in ${dir} in public/_headers, so it will be blocked in production`);
  }
  // The CSP allows no inline JavaScript: scripts must be files in public/js/ loaded with src="...".
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = m[1];
    if (/\ssrc\s*=/.test(attrs) || /type=["'](application\/ld\+json|application\/json|text\/template)["']/i.test(attrs)) continue;
    if (m[2].trim()) err(page, `inline <script> found (${m[2].trim().slice(0, 50)}...). Move it to a file in public/js/ and load it with <script src="/js/NAME.js"></script>, or the security policy will block it`);
  }
  for (const m of html.matchAll(/<[a-z][^>]*\son[a-z]+\s*=\s*["'][^>]*>/gi)) {
    err(page, `inline event handler (onclick= etc.) is blocked by the security policy: ${m[0].slice(0, 80)}. Use addEventListener in a public/js/ file`);
  }
  if (/\bhref\s*=\s*["']\s*javascript:/i.test(html)) err(page, `javascript: link is blocked by the security policy`);

  // Links that open a new tab should not give that tab control of ours.
  for (const m of html.matchAll(/<a\b[^>]*target=["']_blank["'][^>]*>/gi)) {
    if (!/noopener|noreferrer/i.test(attr(m[0], "rel") ?? "")) warn(page, `target="_blank" link without rel="noopener": ${m[0].slice(0, 80)}`);
  }
}

if (LIVE) {
  // Every page on the live site loads
  for (const page of pages) {
    if (NON_CONTENT.has(posix.basename(page))) continue;
    const url = page === "index.html" ? `${SITE}/` : `${SITE}/${page}`;
    const res = await check(url);
    if (!res.ok) err("live", `${url} returned ${res.status}${res.error ? ` (${res.error})` : ""}`);
  }
  // Security headers are being served
  try {
    const home = await fetch(`${SITE}/`);
    for (const h of ["content-security-policy", "strict-transport-security", "x-frame-options", "x-content-type-options"]) {
      if (!home.headers.get(h)) err("live", `homepage is missing the ${h} header (check public/_headers)`);
    }
  } catch (e) {
    err("live", `couldn't load ${SITE}/ (${e.cause?.code || e.message})`);
  }
  for (const f of ["sitemap.xml", "robots.txt"]) {
    const res = await check(`${SITE}/${f}`);
    if (!res.ok) err("live", `${SITE}/${f} returned ${res.status}`);
  }
  // External links (client sites, Stripe, Instagram...). Social sites often block bots, so those only warn.
  const flaky = /instagram\.com|facebook\.com|tiktok\.com|linkedin\.com|x\.com|twitter\.com/i;
  for (const [url, page] of externalLinks) {
    if (/fonts\.googleapis\.com\/css/.test(url)) continue;
    const res = await check(url);
    if (!res.ok) {
      const msg = `external link ${url} returned ${res.status}${res.error ? ` (${res.error})` : ""}`;
      if (flaky.test(url) || res.status === 429 || res.status === 999) warn(page, msg);
      else err(page, msg);
    }
  }
}

// ---- report ----
console.log(`Checked ${pages.length} pages${LIVE ? ` + live site + ${externalLinks.size} external links` : ""}.`);
if (warnings.length) {
  console.log(`\nWarnings (${warnings.length}):`);
  for (const w of warnings) console.log(`  ⚠ ${w}`);
}
if (errors.length) {
  console.log(`\nErrors (${errors.length}):`);
  for (const e of errors) console.log(`  ✗ ${e}`);
  process.exit(1);
}
console.log("\nAll checks passed.");
