# Mace Buildz — macebuildz.com

Business site for Mace Buildz (owner: Malachi H, GitHub `macebuildz-svg`): flat-rate small-business websites
(from $700, $75 paid consultation), client case studies, and the Local SEO Bootcamp ($497 preorder).
Hosted on Netlify. Contact email on the site: macebuildz@gmail.com.

## How the owner wants to work

- **Claude does the code. Malachi approves changes and handles money.** Every change goes through a pull
  request. Never push straight to the production branch: it deploys to macebuildz.com automatically.
  The production (default) branch is currently `claude/mace-buildz-website-azandq`. If it gets renamed
  to `main`, update this line and `.github/workflows/site-checks.yml`. Base every PR on the default branch.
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
  bootcamp-course.html      Local SEO Bootcamp preorder + student area (see comment block at top of file)
  work/*.html               client case studies (one page per client)
  sitemap.xml, robots.txt   SEO; every public page must be in sitemap.xml
  _headers                  security headers incl. Content-Security-Policy
  google40f2…html           Google Search Console verification — do not delete
netlify/functions/          serverless API for the bootcamp (/api/*)
  _shared/config.mjs        preorder drop date + price (also duplicated in bootcamp-course.html)
  _shared/students.mjs      student records in Netlify Blobs ("bootcamp-students")
  verify-purchase.mts       checks a Stripe Checkout session (STRIPE_SECRET_KEY env var)
  lessons/progress/download/my-status.mts   need a logged-in Netlify Identity user who bought
scripts/check-site.mjs      site checks (see below)
netlify.toml                publish = public, functions dir
```

Pages are hand-written single-file HTML with inline CSS/JS. Match the existing style: dark background,
orange accent `#FF8A00`, Space Grotesk headings, Inter body (Google Fonts). Copy an existing page as the
starting point for a new one (e.g. a new case study → copy `public/work/spa-4-0.html`).

## Rules that are easy to break

- **Content-Security-Policy** lives in `public/_headers`. Any new outside script, font, image host, iframe
  or analytics tag must be added to the matching directive there, or it will be silently blocked in production.
  Currently allowed: Google Tag Manager/Analytics (`G-K82MWVRFGR`), Metricool tracker, cdnjs, Netlify Identity.
- **New page checklist:** unique `<title>` (≤ 60 chars), `<meta name="description">` (≤ 155 chars),
  `<link rel="canonical" href="https://macebuildz.com/<path>">`, exactly one `<h1>`, `og:title`,
  alt text on every image, the same analytics snippets as other pages, a link to it from somewhere
  (usually `index.html`), and an entry in `public/sitemap.xml`.
- `bootcamp-course.html` is deliberately left out of the sitemap (listed in `SITEMAP_EXEMPT` in the check script).
- The bootcamp drop date and price exist in two places: `netlify/functions/_shared/config.mjs` and the
  `DROP_DATE_ISO` in `public/bootcamp-course.html`. Change both together. The price must also match the
  Stripe Payment Link, which only the owner can change.
- Functions need a real Netlify build (git deploy), not a drag-and-drop zip upload, because the
  `@netlify/blobs` dependency has to be installed. Netlify Identity must be enabled in the dashboard.

## Checks

```
node scripts/check-site.mjs          # broken internal links, SEO basics, sitemap, alt text
node scripts/check-site.mjs --live   # + live site, security headers, every external link
```

Run the first one before opening any PR. It runs automatically on every PR and production push (`.github/workflows/site-checks.yml`),
along with a compile check of the Functions. Errors fail the PR; warnings are advice.

## Automation

- **Netlify** (linked to this repo): merge to the production branch → production deploy. Every PR → deploy preview link
  posted on the PR, so the owner can see the change before approving.
- **Site checks** — every PR and every push to the production branch.
- **Weekly health** — Mondays, checks the live site and opens an issue labelled `site-health` if
  anything broke; closes it again once the check passes.
- **@claude** — writing `@claude <request>` in an issue or PR comment runs Claude in GitHub Actions
  (`.github/workflows/claude.yml`), which answers or opens a PR. Needs the `CLAUDE_CODE_OAUTH_TOKEN`
  or `ANTHROPIC_API_KEY` repository secret.
