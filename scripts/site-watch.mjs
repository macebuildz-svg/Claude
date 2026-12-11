#!/usr/bin/env node
// Site Watch: checks that macebuildz.com and each client site load, and that their
// HTTPS certificates are valid and not about to expire. No dependencies.
//
//   node scripts/site-watch.mjs
//
// Writes site-watch-report.md (a table for people) and site-watch-problems.txt (one stable
// line per problem, used to tell whether the problems changed since yesterday), prints the
// report, and exits 1 if any site has a problem. Run daily by .github/workflows/site-watch.yml.
//
// New client? Add their live site to SITES below (their case study is in public/work/).

import tls from "node:tls";
import { writeFile } from "node:fs/promises";

const SITES = [
  { name: "macebuildz.com", url: "https://macebuildz.com/" },
  { name: "Delivery By Chams LLC", url: "https://deliverybychamsllc.com/" },
  { name: "Urgent Care of NJ", url: "https://urgentcareofnj.com/" },
  { name: "$.P.A. 4.0", url: "https://swaggpointavrg.com/" },
  // Hosted on Adobe Express, which looks after its own certificate: only check that it loads.
  { name: "UNFAZEDREALITY", url: "https://new.express.adobe.com/webpage/sY9KW8hGJbBlg", skipCert: true },
];
const WARN_DAYS = 14; // warn when a certificate expires within this many days
const SLOW_MS = 8000;
const UA = "Mozilla/5.0 (compatible; MaceBuildzSiteWatch/1.0; +https://macebuildz.com)";
const CERT_ERRORS = /CERT|SELF_SIGNED|UNABLE_TO_VERIFY|ALTNAME|ERR_TLS/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const day = (d) => d.toISOString().slice(0, 10);

function certInfo(host) {
  return new Promise((done) => {
    const socket = tls.connect({ host, port: 443, servername: host, rejectUnauthorized: false, timeout: 15000 }, () => {
      const cert = socket.getPeerCertificate();
      const hasCert = cert && Object.keys(cert).length > 0;
      const nameError = hasCert ? tls.checkServerIdentity(host, cert) : new Error("no certificate");
      done({
        connected: true,
        ok: socket.authorized && !nameError,
        error: socket.authorizationError ? String(socket.authorizationError) : nameError ? nameError.message : null,
        validTo: hasCert && cert.valid_to ? new Date(cert.valid_to) : null,
      });
      socket.end();
    });
    socket.on("timeout", () => {
      socket.destroy();
      done({ connected: false, ok: false, error: "timed out", validTo: null });
    });
    socket.on("error", (e) => done({ connected: false, ok: false, error: e.code || e.message, validTo: null }));
  });
}

// Loads a page, trying twice (10 seconds apart) before calling it down.
async function load(url) {
  let last;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const started = Date.now();
    try {
      const res = await fetch(url, {
        redirect: "follow",
        headers: { "user-agent": UA, accept: "text/html,*/*" },
        signal: AbortSignal.timeout(25000),
      });
      await res.arrayBuffer();
      last = { status: res.status, ms: Date.now() - started };
      if (res.ok) return last;
    } catch (e) {
      last = { status: 0, ms: Date.now() - started, error: e.name === "TimeoutError" ? "timed out" : e.cause?.code || e.message };
    }
    if (attempt === 1) await sleep(10000);
  }
  return last;
}

const rows = [];
const problems = []; // stable keys, e.g. "deliverybychamsllc.com certificate-expired"
const advice = []; // plain-language lines for the issue

for (const site of SITES) {
  const host = new URL(site.url).hostname;
  const row = { site: `[${site.name}](${site.url})`, loads: "", cert: "n/a (the host's certificate)" };
  let certBroken = false;

  if (!site.skipCert) {
    const c = await certInfo(host);
    const days = c.validTo ? Math.floor((c.validTo.getTime() - Date.now()) / 86400000) : null;
    if (!c.connected) {
      // Couldn't reach the server at all: the "Loads" check below reports that.
      row.cert = `– couldn't connect (${c.error})`;
    } else if (c.validTo && days < 0) {
      certBroken = true;
      row.cert = `❌ expired ${day(c.validTo)}`;
      problems.push(`${host} certificate-expired`);
      advice.push(`**${host}**: the security certificate expired on ${day(c.validTo)}, so visitors get a "not secure" warning. It needs renewing where the site is hosted.`);
    } else if (!c.ok) {
      certBroken = true;
      row.cert = `❌ ${c.error || "not valid"}`;
      problems.push(`${host} certificate-invalid`);
      advice.push(`**${host}**: the security certificate isn't valid (${c.error || "unknown reason"}), so visitors may get a warning.`);
    } else if (days !== null && days < WARN_DAYS) {
      row.cert = `⚠️ expires in ${days} day${days === 1 ? "" : "s"} (${day(c.validTo)})`;
      problems.push(`${host} certificate-expiring`);
      advice.push(`**${host}**: the security certificate expires on ${day(c.validTo)}. Most hosts renew it on their own; if it isn't renewed in a few days, renew it where the site is hosted.`);
    } else {
      row.cert = c.validTo ? `✅ valid until ${day(c.validTo)}` : "✅ valid";
    }
  }

  const r = await load(site.url);
  if (r.status >= 200 && r.status < 400) {
    row.loads = `✅ ${r.status} in ${(r.ms / 1000).toFixed(1)}s${r.ms > SLOW_MS ? " (slow)" : ""}`;
  } else if (certBroken && r.status === 0 && CERT_ERRORS.test(String(r.error))) {
    row.loads = "❌ blocked by the certificate problem";
  } else if ([401, 403, 429].includes(r.status)) {
    // Bot protection on some hosts turns away automated checks; that isn't an outage.
    row.loads = `⚠️ ${r.status}: the host turned the checker away (the site is probably fine)`;
  } else {
    row.loads = `❌ ${r.status || r.error}`;
    problems.push(`${host} down`);
    advice.push(`**${site.name}** (${site.url}) didn't load twice in a row (${r.status ? `HTTP ${r.status}` : r.error}).`);
  }
  rows.push(row);
}

const today = day(new Date());
const report = [
  `## Site Watch, ${today}`,
  "",
  "| Site | Loads | HTTPS certificate |",
  "| --- | --- | --- |",
  ...rows.map((r) => `| ${r.site} | ${r.loads} | ${r.cert} |`),
  "",
  problems.length ? "### Needs attention" : "Every site loads and every certificate is fine.",
  ...advice.map((a) => `- ${a}`),
  "",
].join("\n");

await writeFile("site-watch-report.md", report);
await writeFile("site-watch-problems.txt", problems.sort().join("\n") + (problems.length ? "\n" : ""));
console.log(report);
process.exit(problems.length ? 1 : 0);
