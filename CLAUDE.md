# Mace Buildz — macebuildz.com

Business site for Mace Buildz (owner: Malachi H, GitHub `macebuildz-svg`): flat-rate small-business websites
(from $700, $75 paid consultation), and client case studies. (The Local SEO Bootcamp was retired in Dec 2026; its old URL 301-redirects home.)
Hosted on Netlify. Contact email on the site: founder@macebuildz.com. Netlify form notifications still go to the
old inbox, macebuildz@gmail.com (set in the Netlify dashboard), so keep that address where the code refers to them.

## How the owner wants to work

- **Claude does the code. Malachi approves changes and handles money.** Every change goes through a pull
  request. Never push straight to the production branch: it deploys to macebuildz.com automatically.
  The production (default) branch is currently `claude/mace-buildz-website-azandq`. If it gets renamed
  to `main`, update this line, `.github/workflows/site-checks.yml` and `.github/workflows/indexnow.yml`.
  Base every PR on the default branch.
- Write PR descriptions in plain language (the owner isn't deeply technical). Fill in the PR template,
  and always say under **Needs Malachi** what only the owner can do (Stripe, Netlify dashboard, DNS,
  client sign-off, anything that costs money). Write "Nothing" if there's nothing.
- Never change prices, the Stripe Payment Link, payment logic, or anything that sends email to clients
  without the owner asking for it in words. Never put secrets (Stripe keys, tokens) in the repo.
- Keep the PR small and focused. One change per PR is easier for the owner to approve.

## Layout

```
public/                     the whole website, served as-is (no build step)
  index.html                homepage: services, pricing, portfolio, contact
  start.html                5-step "start a build" intake → scope & price
  work/*.html               client case studies (one page per client)
  js/*.js                   all JavaScript (no inline scripts: the CSP blocks them)
  services/*.html           service landing pages (SEO): the four main ones are in every footer; newer trade
                            pages are linked from the homepage and the closest related service page
  terms.html, privacy.html  Terms of Service and Privacy Policy
  404.html                  page-not-found (root-absolute links, noindex)
  llms.txt                  plain-text summary for AI search tools; keep prices in sync
  sitemap.xml, robots.txt   SEO; every public page must be in sitemap.xml
  _headers                  security headers incl. Content-Security-Policy
  google40f2…html           Google Search Console verification — do not delete
  BingSiteAuth.xml          Bing Webmaster Tools verification — do not delete
  aa1748b6….txt             IndexNow key (public on purpose) — do not delete
scripts/check-site.mjs      site checks (see below)
scripts/site-watch.mjs      daily uptime + HTTPS certificate check of macebuildz.com and client sites
scripts/indexnow.mjs        tells Bing and other IndexNow engines which pages changed after a deploy
social/                     branded social post templates and weekly posts for Metricool (not deployed;
                            see social/README.md)
netlify.toml                publish = public, redirects
```

Pages are hand-written HTML with inline CSS. **JavaScript is never inline** (the security policy blocks it): it lives in
`public/js/*.js` (`page.js` shared page logic, `fx.js`/`fx2.js` effects, `devices.js` mockups, `home.js`, `start.js`,
`analytics-*.js`) and is loaded with `<script src="/js/NAME.js"></script>` in the same place the code used to sit. Match the existing style: light "aurora glass" look
(`--bg:#F6F8FC`, indigo accent `--accent:#4F46E5`, gradient `--grad`, white text on accent via `--on-accent`),
Space Grotesk headings, Inter body, JetBrains Mono labels (Google Fonts). Logo: white "M" with a cyan dot on an
indigo-to-cyan gradient tile (`.wordmark__mark`; `public/logo-512.png`, `apple-touch-icon.png`, inline SVG favicon).
Colors live in each page's `:root` tokens. The futuristic effects live in two marked layers on every page:
`FX:START … FX:END` (glass, aurora, spotlight, tilt, scroll bar) and `FX2:START … FX2:END` (hero constellation,
headline reveal, process line, ripple, cursor ring), CSS and a script before `</body>`. Edit them on all pages
together, and keep motion off when `prefers-reduced-motion` is set. Copy an existing page as the starting point
for a new one (a new case study → copy `public/work/spa-4-0.html`; a new service page → copy one in
`public/services/`). Share image: `public/og-image.png` (1200x630), used by og:image on every page.

## Rules that are easy to break

- **Content-Security-Policy** lives in `public/_headers`. Any new outside script, font, image host, iframe
  or analytics tag must be added to the matching directive there, or it will be silently blocked in production.
  Currently allowed: Google Tag Manager/Analytics (`G-K82MWVRFGR`), Metricool tracker, cdnjs.
  `check-site.mjs` fails a PR if a page loads a script/stylesheet/iframe from a host the CSP doesn't list,
  or if anything in the repo looks like a secret key. Security contact: `public/.well-known/security.txt` + `SECURITY.md`.
- **New page checklist:** unique `<title>` (≤ 60 chars), `<meta name="description">` (≤ 155 chars),
  `<link rel="canonical" href="https://macebuildz.com/<path>">`, exactly one `<h1>`, `og:title`,
  alt text on every image, the same analytics snippets as other pages, a link to it from somewhere
  (usually `index.html`), and an entry in `public/sitemap.xml`.

## Checks

```
node scripts/check-site.mjs          # broken internal links, SEO basics, sitemap, alt text
node scripts/check-site.mjs --live   # + live site, security headers, every external link
```

Run the first one before opening any PR. It runs automatically on every PR and production push (`.github/workflows/site-checks.yml`).
Errors fail the PR; warnings are advice.

## Automation

- **Netlify** (linked to this repo): merge to the production branch → production deploy. Every PR → deploy preview link
  posted on the PR, so the owner can see the change before approving.
- **Site checks** — every PR and every push to the production branch.
- **Weekly health** — Mondays, checks the live site and opens an issue labelled `site-health` if
  anything broke; closes it again once the check passes.
- **Site Watch** — daily, checks that macebuildz.com and every client site load and that their HTTPS
  certificates aren't expired or expiring within 14 days. Opens one `site-watch` issue, updates it only when
  the problems change, and closes it when all pass. New client site → add it to `scripts/site-watch.mjs`.
- **IndexNow** — after every production push that touches `public/`, waits for the deploy and submits the
  changed pages listed in `sitemap.xml` to IndexNow (Bing, Yandex, Seznam, Naver). Google uses the sitemap.
- **The repo is public** (since 2026-12-10, so Netlify builds Claude's commits). Never commit secrets,
  client contact details or private notes. The @claude workflow only runs for the repo owner.
- **@claude** — writing `@claude <request>` in an issue or PR comment runs Claude in GitHub Actions
  (`.github/workflows/claude.yml`), which answers or opens a PR. Needs the `CLAUDE_CODE_OAUTH_TOKEN`
  or `ANTHROPIC_API_KEY` repository secret.
