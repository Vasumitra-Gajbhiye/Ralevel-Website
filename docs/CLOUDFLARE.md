# Cloudflare settings

## Page cache

**Status: prepared, not switched on.** Nothing in this section is live until someone follows "Go live" below and
fills in the log.

| Time (UTC) | Change | Rule or ruleset ID |
|---|---|---|
| | Response rules `page_ttl`, `page_refuse`, `page_tag` | |
| | Cache rule `page_html` | |
| | Cache rule `page_rsc` | |

### What it does

Someone signed out gets a public page from the Cloudflare city near them instead of from Germany. Cloudflare only keeps
pages that the site itself marks as shared (`s-maxage`), which Next does for pages built ahead of time. A page that
becomes prerendered later is picked up by itself. A page that answers `private, no-store` is left alone.

The rules are in [`tools/edge-cache/rules.mjs`](../tools/edge-cache/rules.mjs), which prints the exact JSON. Tests run
their expressions against sample requests. If you change a rule, change it there first.

| Rule | Phase | Job |
|---|---|---|
| `page_ttl` | response | Cloudflare keeps a page for 120 seconds, whatever the page asks for (lessons ask for a day) |
| `page_refuse` | response | Never store errors, redirects, anything with `Set-Cookie`, private pages, or a copy the site is already rebuilding |
| `page_tag` | response | Tags stored pages `page`, so a deploy can clear pages and leave scripts and pictures |
| `page_html` | request | Lets HTML be stored for signed-out visitors, on both `ralevel.com` and `www.ralevel.com` |
| `page_rsc` | request | The same for page data (RSC). Second stage |

### How each risk is handled

**Signed-in visitors** skip the cache. Clerk shows a session with `__session` and a non-zero `__client_uat`, each also with
a suffix made from the production publishable key (`_eM2n4HTU`). A signed-out browser keeps `__client_uat=0`, so checking
only that the cookie exists would shut out most returning visitors. When a session has expired, the cookies are still
there, so that visitor also skips the cache and gets what they get today: a redirect through Clerk that renews the session.
If the Clerk production key ever changes, update `CLERK_SUFFIX` in `rules.mjs`. Until then a few signed-in visitors
could be given the public page, and Clerk would sign them in once it loads. Prerendered pages hold nobody's details.

**Page data (RSC)** uses the page's own address with extra headers. Three separate things keep it apart from the HTML:
a request with any of those headers, or with `_rsc` in the address, never matches `page_html`; `page_rsc` needs both the
header and `_rsc`, so the two never share an address; and `page_refuse` looks at the actual `Content-Type` and refuses
page data at a page's address, and the reverse. Within page data, Next's `_rsc` value is a hash of the headers it varies
on, and the Vary setting makes Cloudflare compare those headers too, in case someone sends a false hash.

**Deploys.** An old page points at scripts that only its own image has. The deploy workflow waits until `/api/release` gives
the new build three times in a row, then clears the tag `page` on the whole zone: both addresses, every city and the
upper tier. If the clearing fails, old pages last 4 minutes at most. In that time a page still shows, but its buttons may
not work until it is reloaded. Usually even that is avoided, because old scripts stay at Cloudflare. A redeploy or rollback
started from Coolify doesn't run the workflow, so clear pages by hand: Caching > Configuration > Custom purge > Tag > `page`.

**Browsers.** The zone's Browser Cache TTL is 4 hours and would otherwise be stamped on every stored page, where no purge can
reach it. The rules say to respect the site's own header, which gives browsers no storage time.

### How long an old page can be seen

| Where | Longest |
|---|---|
| Opening or reloading a page | **2 minutes** expected, **4 minutes** at worst |
| Moving around in a tab that is already open | 5 minutes, from Next's own memory in the browser. This is already so today |
| The same, once `page_rsc` is on | 9 minutes at worst (4 + 5). A reload shows the new page |

There are two tiers since Tiered Cache was switched on: the visitor's city, and one location near our server. A copy normally
carries its age from one to the other, so both run out together at 2 minutes. Cloudflare doesn't promise that in
writing, so 4 minutes assumes the second starts counting again. `Age` in the go-live check shows which it is.

This starts when the site itself has the new version. Hiding a Physics lesson does that at once (`expireDataTags`).
Resources, flashcards, blogs and the team page use `revalidateDataTags`, where the first visitor after a change still gets
the old page, as today. Cloudflare doesn't store that copy.

`expireTime: 300` in `next.config.mjs` removes the year-long `stale-while-revalidate` Next used to send. Cloudflare ignores
it next to `s-maxage`, and the rules turn stale serving off, so this is a safeguard. It changes only the header.

The site doesn't clear Cloudflare when content changes. With a 2-minute limit it would gain little and would put a
Cloudflare token on the server. It would be needed for a longer limit; see "What to expect".

### Go live

Do these in order. Steps marked **owner** need the owner.

1. **Owner:** create the token that can clear the cache.
   1. Cloudflare > My Profile > API Tokens > Create Token > Create Custom Token.
   2. Name: `ralevel deploy: clear page cache`. Permissions: one row only, **Zone / Cache Purge / Purge**.
   3. Zone Resources: **Include / Specific zone / ralevel.com**. Leave the rest empty and create it.
   4. GitHub > this repo > Settings > Environments > **Production** > Add environment secret. Name:
      `CLOUDFLARE_CACHE_PURGE_TOKEN`. Paste the token there and nowhere else.

   It can clear this one site's cache and nothing else. Without it, deploys work and the step is skipped.
2. **Owner:** approve merging the PR, which deploys it.
3. Check the last workflow step says "Release … is live" and "Cleared Cloudflare's copies of pages", and that
   `curl https://www.ralevel.com/api/release` matches.
4. Run the checks with no flags on both addresses (below). All should pass with `cf DYNAMIC`.
5. Add the three **response** rules. They do nothing on their own. With the Cloudflare API, where `rules` is the output of
   `node tools/edge-cache/rules.mjs`: read `GET /zones/{zone}/rulesets/phases/http_response_cache_settings/entrypoint`.
   If it is a 404, `POST /zones/{zone}/rulesets` with
   `{ "name": "Page cache", "kind": "zone", "phase": "http_response_cache_settings", "rules": rules.http_response_cache_settings }`.
   If it exists, add each with `POST /zones/{zone}/rulesets/{id}/rules`.
6. Add `page_html` with `POST /zones/{zone}/rulesets/969c0b4211eb48e59525a2f5cfa7ba54/rules`. **Never `PUT` that ruleset:** it
   would delete the picture and public file rules. First add ` and http.request.uri.path eq "/about"` to the end of the
   expression, check `/about`, then `PATCH` the rule with the full expression.
7. Run the checks with `--html` on both addresses, then in a browser: sign in and out, open a lesson, move between pages.
8. Run one deploy with `page_html` on, and confirm pages load with no missing scripts just after it.
9. After a day without trouble, add `page_rsc` the same way, trying it on `/about` first. Run the checks with `--rsc`. The
   "two kinds at one address" lines are the ones that matter: if one fails, delete the rule.

### Checks

```bash
for site in https://ralevel.com https://www.ralevel.com; do
  node tools/edge-cache/check.mjs $site --html   # no flag before the rules, --rsc after page_rsc
  node tools/edge-cache/check.mjs $site --time   # waits, to compare with the table below
done
```

| Request | `cf-cache-status` before | after |
|---|---|---|
| Prerendered page (`/`, `/about`, `/team`, `/learn/cambridge`) | `DYNAMIC` | `MISS` or `EXPIRED`, then `HIT` with `Age` at most 120 |
| The same with a session cookie | `DYNAMIC` | `DYNAMIC` |
| The same with an `RSC` header and no `_rsc` | `DYNAMIC` | `DYNAMIC` |
| Page data with `_rsc` | `DYNAMIC` | `DYNAMIC`; `HIT` after `page_rsc` |
| Per-request page (`/notes` today), 404 | `DYNAMIC` | `BYPASS` or `MISS` every time, never `HIT` |
| Redirect (`/boards`) | `DYNAMIC` | `BYPASS` or `MISS` every time, never `HIT` |
| `/sign-in`, `/admin`, `/api/release` | `DYNAMIC` | `DYNAMIC` |

Also look at `cache-control` on a `HIT`: it must not contain `max-age=14400`.

Don't use curl's "first byte" time for pages. Early Hints is on, so for some pages that is the hint and not the page.

### Measured before, from Mumbai

2026-12-28 14:50 UTC, wait for the answer on an open connection, ten requests each. All 120 were `DYNAMIC`.

| Page | `ralevel.com`: median (range) | `www.ralevel.com`: median (range) |
|---|---|---|
| `/` | 259 ms (227–521) | 246 ms (238–456) |
| `/about` | 263 ms (229–295) | 261 ms (233–288) |
| `/team` | 284 ms (228–535) | 261 ms (235–288) |
| `/learn/cambridge` | 261 ms (233–293) | 262 ms (237–285) |
| `/notes` (per request) | 265 ms (250–377) | 262 ms (251–325) |
| Page data for `/about` | 225 ms (217–262) | 254 ms (231–291) |

In the 23 hours to 14:41 UTC the two addresses served 2,121 HTML pages and 7,732 page data answers, none from the edge.

### What to expect

Replaying those 23 hours with each city keeping a page for two minutes, and pretending every public page could be
stored: 18% of page views would have been hits, and 63% of those in Mumbai. For page data it is 61%, and 80%
in Mumbai. The real figures will be lower at first, since many pages are still built per request, some of those visitors
were signed in, and page data is stored separately for each set of headers.

The site's visitors are spread over 63 cities and 256 pages, so most page views are the first in their city for a
while. Five minutes would give 19.5% and an hour 32%, so a slightly longer limit isn't worth an older page. A real step up needs pages kept
for hours and cleared as soon as they change.

### Undo

- **Stop serving stored pages:** Caching > Cache Rules > switch off `page_html` and `page_rsc`. Pages come from the server again
  within seconds. The other rules in the list are not affected.
- **An old or wrong page is showing:** Caching > Configuration > Custom purge > Tag > `page`.
- **Remove it all:** delete those two rules first, then the three response rules. In the other order, lessons could be
  stored for a day.
- **The token:** delete it under My Profile > API Tokens, and delete the GitHub secret. Deploys keep working.
