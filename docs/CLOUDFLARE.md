# Cloudflare settings

What is set on the `ralevel.com` zone (Free plan) to make the site faster, why, and how to undo it.
These settings live in Cloudflare, not in this repo, so deploying or reverting code doesn't change them.

## Change log

Times are UTC.

| Time | Setting | Old | New |
|---|---|---|---|
| 2026-12-28 14:27:49 | Smart Tiered Cache (`cache/tiered_cache_smart_topology_enable`) | off | on (no effect until 14:38:04) |
| 2026-12-28 14:28:24 | Cache rule `edge_cache_public_files` | no cache rules at all | added |
| 2026-12-28 14:28:24 | Cache rule `edge_cache_next_image` | no cache rules at all | added |
| 2026-12-28 14:29:05 and 14:29:06 | "Don't store" status range in those two rules | 201–599 | 400–599 |
| 2026-12-28 14:32:10 | Early Hints (`settings/early_hints`) | off | on |
| 2026-12-28 14:38:04 | Tiered Cache (`argo/tiered_caching`) | off | on |

To compare visitor data before and after, use **14:28:24** for the two cache rules and **14:38:04** for tiered caching.

## If you replace a picture

**Files in `apps/website/public`** listed in the first rule below, and anything shown through `next/image`, can stay on
Cloudflare for up to a day after the original changes. To show the new one at once, either give the file a new name, or
go to Caching > Configuration > Custom purge > URL and enter the full address. Do it for both `https://ralevel.com/...`
and `https://www.ralevel.com/...`, which are stored separately. Visitors who already have the old file keep it for as
long as their browser was told to: 4 hours for `public` files, and up to 30 days for some `next/image` pictures. That
was already the case before these rules.

## What is on, and why

### Tiered Cache with Smart topology

When a Cloudflare city doesn't have a file, it asks one Cloudflare location near our server before asking the server.
Both switches are needed: with only the Smart one on, nothing changed. Neither is Argo Smart Routing, which costs money
and is off.

Undo: Caching > Tiered Cache > disable.

### Cache rule `edge_cache_public_files`

Next sends `max-age=0` for files in `public`, so Cloudflare checked with the server in Germany on every request, including
for the logo on every page. The rule keeps a named list of files at the edge for one day.

It is a list of exact paths, not "every .png", because the rule ignores the server's cache headers. A pattern could store
a private page whose address happens to end in `.png`. **A new file in `public` is not covered until you add its path**;
it still works, only slower. Errors (400–599) are never stored.

### Cache rule `edge_cache_next_image`

Keeps `/_next/image` at the edge for one day. The picture's format depends on the browser's `Accept` header, so the rule's
Vary setting stores a separate copy for each mix of avif and webp support. Any other `Vary` header skips the cache.
Errors are never stored.

Undo either rule: Caching > Cache Rules > switch it off or delete it. Other rules in the list are not affected.
Through the API, change one rule at a time (`POST` or `PATCH .../rulesets/{id}/rules`). A `PUT` replaces every rule.

### Early Hints

While the server builds a page, Cloudflare sends the browser the list of files it will need, taken from the page's `Link`
header. Lesson pages gain most, because their stylesheets are in that list. Chrome ignored the font hints in our tests.
Pages built in advance, such as the homepage, send no `Link` header and gain nothing. Right after a deploy, a page's first
hint in each city can name an old file; that is a wasted request, not a broken page.

Undo: Speed > Settings > Content Optimization > Early Hints.

## Measured from Mumbai, 2026-12-28

Wait after the secure connection is made, in milliseconds. The computer was under heavy load (load average 27–52), which
affects browser timings far more than these network ones.

| Request | Before: median (range) | After: median (range) |
|---|---|---|
| `/alevel.svg` (logo) | 243 (235–1,099), n=8, 0 edge hits | 26 (25–101), n=10, 10 edge hits |
| `/study-desk.webp` (homepage picture) | 268 (239–913), n=8, 0 edge hits | 34 (27–109), n=10, 10 edge hits |
| `/_next/image`, webp | 280 (226–1,103), n=10, never cached | 32 (23–119), n=10, 10 edge hits |
| Script missing from the whole edge | 855 (815–1,652), n=20 | 342 (235–389), n=8 |
| Script missing here but already near our server | 873 (818–984), n=15 | 292 (169–344), n=11 |

Early Hints was compared within one run on lesson pages, since only some loads got the hint (24 did, 8 didn't).
Stylesheets were ready 17 ms after the HTML with the hint and 68 ms without. First paint came 135 ms and 170 ms after the
HTML, which is too close to call with this much noise.

Pages and API routes are not cached by any of this, so their wait is unchanged. Other countries were not tested.

## Left off on purpose

| Setting | Why |
|---|---|
| 0-RTT | Saves about one trip to the nearest Cloudflare city (25 ms from Mumbai), for returning visitors only. In exchange, a request can be replayed by someone on the network, and some of our `GET` routes handle sign-in codes. |
| Speed Brain | Only prefetches pages already in Cloudflare's cache, and pages aren't cached. Look again if that changes. |
| Cloudflare Fonts | It replaces Google Fonts links. Our fonts are already served from our own site. |
| Rocket Loader | Delays and reorders scripts, which can break a React site. |
| Browser cache time (4 hours) | Longer would leave visitors with old pictures that a purge can't reach. |
