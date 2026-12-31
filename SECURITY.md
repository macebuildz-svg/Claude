# Security

If you find a security problem with macebuildz.com or this repository, please report it privately:

- Use GitHub's **Report a vulnerability** button on this repository's Security tab, or
- email **founder@macebuildz.com**.

Please don't open a public issue for it, don't test against client websites, and don't access or
change anyone else's data. We'll reply as soon as we can.

## What's in place

- The site is static HTML served by Netlify over HTTPS only (HSTS), with no database or login.
- Strict security headers in `public/_headers`: a Content-Security-Policy that only allows known hosts,
  no framing (clickjacking), no MIME sniffing, and browser features like camera/mic/location turned off.
- Payments go through Stripe's hosted Payment Link; card details never touch this site.
- The "start a build" form goes to Netlify Forms with a hidden honeypot field, length limits, and
  Netlify's built-in spam filter.
- Every pull request runs `scripts/check-site.mjs`, which also fails if a secret (API key, token)
  is committed or a page loads a script from a host the security policy doesn't allow.
- Dependabot keeps the GitHub Actions used by this repo up to date.
