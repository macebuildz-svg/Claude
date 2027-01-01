# Social posts

Branded images and captions for Mace Buildz social media, scheduled through Metricool.
Nothing in this folder is part of the website: it lives outside `public/`, so it never deploys.

## How a week of posts is made

1. Write `social/posts/<monday date>/posts.json` (copy last week's file as the starting point).
2. Render the images: `node social/render.mjs social/posts/<monday date>/posts.json`.
   It writes `<id>-landscape.png` (1200x900, Google Business Profile) and `<id>-portrait.png`
   (1080x1350, Instagram, Facebook, LinkedIn) next to the file, and fails if any text doesn't fit.
3. Look at every image before it is used. Fix anything cramped, cut off or off-brand.
4. Commit the folder and push it, then schedule each post in Metricool with the image's
   `https://raw.githubusercontent.com/macebuildz-svg/Claude/<commit sha>/social/posts/...` URL.
   Pin the URL to the commit sha, not a branch name, so it keeps working.

## Cadence

Three posts a week: Monday, Wednesday and Friday at 12:20 PM Eastern. Same days, same time,
every week, so the profiles never go quiet. Every network connected to the Metricool brand
`macebuildz` (id 6825672) gets each post: Google Business Profile with the landscape image,
the others with the portrait image.

## Layouts (`design.layout`)

| Layout | Use it for | Extra fields |
| --- | --- | --- |
| `headline` | a big promise or announcement | `lead`, `chips`, optional `visual: "phone"` (`phone.toastIcon: "eye"` swaps the phone icon in the pop-up) |
| `list` | tips, checklists, "3 things" | `items: [{title, text}]` (3 is best, 4 at most) |
| `price` | one service and its price | `price`, `per`, `note`, optional `visual: "care"` with `checks` (`care.chart: false` hides the graph) |
| `statement` | a short, punchy line | `lead`, `byline` |

Every layout takes `pill` (top-right label), `eyebrow`, `title` and `footer`. In any text,
`*words*` turn into gradient text and `**words**` into bold. Alternate `theme: "light"` and
`theme: "dark"` so the feed has rhythm, and don't repeat a layout two posts in a row.

## Rules

- Prices, delivery times and plan details must match macebuildz.com exactly on the day of posting.
- No made-up numbers, reviews, quotes or results. A statistic needs a named, checkable source.
- Mock-ups (like the plumber phone) are clearly fictional businesses; never show a real business
  that isn't a Mace Buildz client, and name a client only if they agreed to it.
- No phone numbers in Google Business Profile text (Google rejects those posts).
- Every image gets alt text that says what the image says.
- Write like Mace: short, direct, plain words, one idea per post.
