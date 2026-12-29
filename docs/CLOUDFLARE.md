# Cloudflare settings

What is set on the `ralevel.com` zone (Free plan) to make the site faster, why, and how to undo it.
These settings live in Cloudflare, not in this repo, so deploying or reverting code doesn't change them.

- **Files, pictures, connections and the redirect from www:** live since 2026-12-28. Everything up to "Left off on purpose".
- **Pages:** prepared, not switched on. See [Page cache](#page-cache), which has its own log, go-live steps and undo.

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
| 2026-12-28 16:41:55 | Redirect rule `www_to_apex` | no redirect rules | added, temporary (302) |
| 2026-12-28 16:50:20 | The same rule | 302 | permanent (301), after the owner confirmed sign-in works |

To compare visitor data before and after, use **14:28:24** for the two cache rules and **14:38:04** for tiered caching.

## If you replace a picture

**Files in `apps/website/public`** listed in the first rule below, and anything shown through `next/image`, can stay on
Cloudflare for up to a day after the original changes. To show the new one at once, either give the file a new name, or
go to Caching > Configuration > Custom purge > URL and enter the full address, starting `https://ralevel.com/`. Visitors who already have the old file keep it for as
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
Through the API, change one rule at a time (`POST` or `PATCH .../rulesets/{id}/rules`). A `PUT` replaces every rule,
including the [page rules](#go-live) once they are in the same list.

### Early Hints

While the server builds a page, Cloudflare sends the browser the list of files it will need, taken from the page's `Link`
header. Lesson pages gain most, because their stylesheets are in that list. Chrome ignored the font hints in our tests.
Pages built in advance, such as the homepage, send no `Link` header and gain nothing. Right after a deploy, a page's first
hint in each city can name an old file; that is a wasted request, not a broken page.

Undo: Speed > Settings > Content Optimization > Early Hints.

### Redirect from `www.ralevel.com`

Rule `www_to_apex` sends every page on `www.ralevel.com` to the same address on `ralevel.com`, with a permanent redirect (301). It
applies to `GET` and `HEAD`. `/api/`, `/ingest/` and `/_next/` on www are left alone. Cloudflare keeps the two addresses apart, so
without this every page would have to be fetched from Germany once for each. About a quarter of page views were on www.

Ruleset "Redirects" `5c5e073a46144b83b1d9687d074fdc9b` (phase `http_request_dynamic_redirect`), rule
`fded2585badc4761bef5ddcc9bf2285d`.

Undo: Rules > Overview > `www_to_apex` > disable. A browser that has seen the 301 may remember it and keep going to `ralevel.com`.
Pages on www would then come from the server, because the [page rules](#page-cache) cover `ralevel.com` only.

## Measured from Mumbai, 2026-12-28

Wait after the secure connection is made, in milliseconds. The computer was under heavy load (load average 27–52), which
affects browser timings far more than these network ones.

| Request | Before: median (range) | After: median (range) |
|---|---|---|
| `/alevel.svg` (logo) | 243 (235–1,099), n=8, 0 edge hits | 26 (25–101), n=10, 10 edge hits |
| `/study-desk.webp` (homepage picture) | 268 (239–913), n=8, 0 edge hits | 34 (27–109), n=10, 10 edge hits |
| `/_next/image`, webp | 274 (226–1,103), n=10, never cached | 32 (23–119), n=10, 10 edge hits |
| Script missing from the whole edge | 856 (815–1,652), n=20 | 342 (235–389), n=8 |
| Script missing here but already near our server | 873 (818–984), n=15 | 292 (169–344), n=11 |

Early Hints was compared within one run on lesson pages, since only some loads got the hint (24 did, 8 didn't).
Stylesheets were ready 17 ms after the HTML with the hint and 68 ms without. First paint came 135 ms and 170 ms after the
HTML, which is too close to call with this much noise.

Pages and API routes are not cached by any of this, so their wait is unchanged. [Page cache](#page-cache) is what changes it for pages. Other countries were not tested.

## Left off on purpose

| Setting | Why |
|---|---|
| 0-RTT | Saves about one trip to the nearest Cloudflare city (25 ms from Mumbai), for returning visitors only. In exchange, a request can be replayed by someone on the network, and some of our `GET` routes handle sign-in codes. |
| Speed Brain | Only prefetches pages already in Cloudflare's cache, and pages aren't cached yet. Look again once the [page cache](#page-cache) is on. |
| Cloudflare Fonts | It replaces Google Fonts links. Our fonts are already served from our own site. |
| Rocket Loader | Delays and reorders scripts, which can break a React site. |
| Browser cache time (4 hours) | Longer would leave visitors with old pictures that a purge can't reach. |

## Page cache

**Status: on since 2026-12-28 17:27 UTC**, for HTML and, since 2026-12-29 13:07 UTC, page data, at the 2 minute
limit. Since 2026-12-29 15:04 UTC, pages the site marks are kept for 12 hours. All "Go live" steps are done.

Steps 12 and 14: a team member's name was changed on 2026-12-29 and changed back, with `/team` asked for every four seconds. Visitors had the new
page at 15:08:22 and the old one again at 15:11:59 UTC, each time about a second after the site itself showed it. Two earlier saves, before the
12-hour rule, each cleared Cloudflare too (its audit log: 14:56:06 and 14:56:41 UTC).

Step 8 was checked on the deploy of PR #106 (2026-12-29). The site was unreachable for about 20 seconds twice. Seven public pages, asked
for from Mumbai every five seconds, loaded throughout with every script and style they name.

| Time (UTC) | Change | Rule or ruleset ID |
|---|---|---|
| 2026-12-28 17:27:01 | Response rules `page_ttl`, `page_refuse`, `page_tag` | Ruleset `4677fe4f584e49f5b7f76abcfc7fc7d6`: `3cf13d38b89945cc8d04295b6b5cc254`, `d38efecdeb444c1295ad1b87ad34d41e`, `ab191f91a5164bc7baedce71cd33f402` |
| 2026-12-28 17:27:03 | Cache rule `page_html`, for `/about` only. All public pages from 17:27:30 | `3bb820f85528424ba7f17bbe2acee538` |
| 2026-12-29 13:07:00 | Cache rule `page_rsc`, for `/about` only. All public pages from 13:07:37 | `d53b5d74c28843e8905cd007405f72ae` |
| 2026-12-28 17:23 | Site token in Coolify (clears pages when content changes), read by the deploy of PR #102 | |
| 2026-12-29 15:03:53 | Response rule `page_ttl_long`, added last. Tag `page` cleared once at 15:04:02 | `b760a155de9e4873b8ae5712c82129ed` |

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
| `page_html` | request | Lets HTML be stored for signed-out visitors, on `ralevel.com`. Pages on www [redirect](#redirect-from-wwwralevelcom) first |
| `page_rsc` | request | The same for page data (RSC). Second stage |
| `page_ttl_long` | response | Keeps pages the site marks `x-edge-hold: long` for 12 hours. Long stage, see below |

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
the new build three times in a row, then clears the tag `page` on the whole zone: every city and the
upper tier. If the clearing fails, old pages last 4 minutes at most. In that time a page still shows, but its buttons may
not work until it is reloaded. Usually even that is avoided, because old scripts stay at Cloudflare. A redeploy or rollback
started from Coolify doesn't run the workflow. Once the site has its own token it clears pages itself whenever it starts. Before
that, clear them by hand: Caching > Configuration > Custom purge > Tag > `page`.

**The site restarts twice for one merge.** Seen on 2026-12-28: at the push itself (07:23:53) and again when the workflow calls Coolify
about three minutes later. Each time every address answers 503 "no available server" for up to a minute, and in between the old
build is back. Coolify's own Auto Deploy probably causes the first one.
- A 503 is never stored: only 200 and 304 are. Pages already at the edge keep opening for signed-out visitors meanwhile.
- The deploy step asks for the new build by name, so a 503 or the old build only makes it wait. It clears once, after the second restart.
- The first restart also happens for a push the workflow ignores, such as one that only changes docs.

The owner decided to keep Auto Deploy on (2026-12-28), so expect both restarts at every merge.

**A page with no `Cache-Control`.** After a restart, Next has forgotten how long a page built on its first visit (such as
`/learn/aqa`) may be kept. Until it is built again it is sent as `x-nextjs-cache: STALE` with no `Cache-Control`, which
Cloudflare would normally keep for two hours. Two separate locks refuse it: the cache rules use "bypass if there is no
`Cache-Control`", and `page_refuse` needs `s-maxage` and refuses `STALE`. Tests pin both.

**Browsers.** The zone's Browser Cache TTL is 4 hours and would otherwise be stamped on every stored page, where no purge can
reach it. The rules say to respect the site's own header, which gives browsers no storage time.

### How long an old page can be seen

| Where | Longest |
|---|---|
| Opening or reloading a page | **2 minutes** expected, **4 minutes** at worst |
| Moving around in a tab that is already open | 5 minutes, from Next's own memory in the browser. This is already so today |
| The same, once `page_rsc` is on | 9 minutes at worst (4 + 5). A reload shows the new page |

There are two tiers since [Tiered Cache](#tiered-cache-with-smart-topology) was switched on: the visitor's city, and one location near our server. A copy normally
carries its age from one to the other, so both run out together at 2 minutes. Cloudflare doesn't promise that in
writing, so 4 minutes assumes the second starts counting again. `Age` in the go-live check shows which it is.

This starts when the site itself has the new version. Hiding a Physics lesson in the staff pages, or
publishing or unpublishing a flashcard deck, does that at once (`expireDataTags`). A lesson or deck changed by a script takes the
site up to 5 minutes more to notice. Resources, blogs and the team page use `revalidateDataTags`, where the first visitor after a change still gets
the old page, as today. Cloudflare doesn't store that copy.

`expireTime: 300` in `next.config.mjs` removes the year-long `stale-while-revalidate` Next used to send. Cloudflare ignores
it next to `s-maxage`, and the rules turn stale serving off, so this is a safeguard. It changes only the header.

Pages in the long stage have their own limits, below.

### The long stage: kept for 12 hours, cleared when they change

The site clears Cloudflare itself ([`edge-cache.ts`](../apps/website/src/lib/edge-cache.ts)) and marks the pages that may be
kept for hours with `x-edge-hold: long`. `page_ttl_long` acts only on that mark. The site sends it only when all of these are true, so
the long stage turns itself off for new copies if any stops being true:

- it has a token, and its last clear worked;
- it has been running for an hour, which every merge starts again, so pages from the build have been replaced by ones with today's content;
- the page is on the list in that file. **A page not on the list is kept for 2 minutes.**

| Kept for 12 hours | Kept for 2 minutes |
|---|---|
| `/`, `/about`, `/team`, `/resources` and its subjects, `/past-papers`, `/blogs` and its posts, `/legal/…`, `/apply`, `/mcq-practice`, `/theory-practice` | Lessons, chapters and courses (`/learn/…`), `/revision-notes`, `/practice…`, `/notes`, `/flashcards…`, `/scholarships…`, `/author…`, `/blogs/v2/…`, `/minecraft-funding`, `/apply/…` forms, anything new |

The page's own headers still decide whether it is stored at all, so the list doesn't need changing when a page becomes prerendered.

**When it clears.** Every `revalidateDataTags` and `expireDataTags`, the `/apply` changes that use `revalidatePath`
directly, and each server start. All pages are cleared, not only the changed one, because the free plan allows five clears a minute.
The first is 3 seconds after the request that made the change ends, by when the site has dropped its own copy. It repeats after 1, 6 and
15 minutes for pages that were being built or still held the old data at the time. Changes close together share one clear, at most two a
minute. If Cloudflare refuses, the site logs it and tries again for as long as it runs, at least every half hour. Staff saves
never wait for any of this and can't fail because of it. If you add a direct `revalidatePath` for a public page, call
`clearEdgePages()` after it.

**How long a change can take to show**

| | Longest |
|---|---|
| Clearing works | About 30 seconds, for visitors loading the page |
| The same, for a team change made through the old `/api/team` address | About 6 minutes. That data comes through Redis, so the site itself takes up to 5 to notice. The admin pages don't have this delay |
| Clearing fails for a while | Until the next try that works: half an hour at most after Cloudflare answers again |
| Clearing never works | **12 hours expected, 24 at worst** (if the second tier starts counting again). A form just closed would still look open on `/apply`, but sending it is refused |

12 hours and not 24 because of that last row. In the replay below it costs 2 points of page views and halves the worst case.

**What changes without the site knowing**

| Change | What happens |
|---|---|
| Scripts and direct database edits (`apps/website/scripts`, `scripts/db`, topics, glossary, multiple-choice questions) | Not noticed. Clear by hand (see "Undo") after the site shows the new version, which takes up to an hour today. For lessons use "Refresh student pages now" |
| Discord bot | Writes only form and task records, which no public page shows. `/add-resource` goes through the site and clears |
| Scholarships | Depend on today's date (deadlines), so kept for 2 minutes |
| Newer blog posts (`/blogs/v2`), author pages | Publishing doesn't drop any cached copy, so kept for 2 minutes |
| Minecraft funding total | Changed by Stripe, so kept for 2 minutes |
| Lessons and flashcards | Clearing works for them, but a mistake taken out must not depend on it, so kept for 2 minutes |

### Go live

Do these in order. Steps marked **owner** need the owner.

1. **Owner:** create the token that can clear the cache.
   1. Cloudflare > My Profile > API Tokens > Create Token > Create Custom Token.
   2. Name: `ralevel deploy: clear page cache`. Permissions: one row only, **Zone / Cache Purge / Purge**.
   3. Zone Resources: **Include / Specific zone / ralevel.com**. Leave the rest empty and create it.
   4. GitHub > this repo > Settings > Environments > **Production** > Add environment secret. Name:
      `CLOUDFLARE_CACHE_PURGE_TOKEN`. Paste the token there and nowhere else.

   It can clear this one site's cache and nothing else. Without it, deploys work and the step is skipped. Don't put this one
   in Coolify: the long stage gets its own.
2. **Owner:** approve merging the PR, which deploys it.
3. Wait for the workflow to finish: the site is down for up to a minute twice, and the old build answers in between. Check that
   the last step says "Release … is live" and "Cleared Cloudflare's copies of pages", and that
   `curl https://ralevel.com/api/release` matches.
4. Run the checks with no flags (below). All should pass with `cf DYNAMIC`, and every page on www should answer 301.
5. Add the three **response** rules. They do nothing on their own. With the Cloudflare API, where `rules` is the output of
   `node tools/edge-cache/rules.mjs`: read `GET /zones/{zone}/rulesets/phases/http_response_cache_settings/entrypoint`.
   If it is a 404, `POST /zones/{zone}/rulesets` with
   `{ "name": "Page cache", "kind": "zone", "phase": "http_response_cache_settings", "rules": rules.http_response_cache_settings }`.
   If it exists, add each with `POST /zones/{zone}/rulesets/{id}/rules`.
6. Add `page_html` with `POST /zones/{zone}/rulesets/969c0b4211eb48e59525a2f5cfa7ba54/rules`. **Never `PUT` that ruleset:** it
   would delete `edge_cache_public_files` and `edge_cache_next_image`. First add ` and http.request.uri.path eq "/about"` to the end of the
   expression, check `/about`, then `PATCH` the rule with the full expression.
7. Run the checks with `--html`, then in a browser: sign in and out, open a lesson, move between pages.
8. Run one deploy with `page_html` on, and confirm pages load with no missing scripts just after it.
9. After a day without trouble, add `page_rsc` the same way, trying it on `/about` first. Run the checks with `--rsc`. The
   "two kinds at one address" lines are the ones that matter: if one fails, delete the rule.

**The long stage.** Only after steps 1 to 8 have run for a few days without trouble.

10. **Owner:** create a second token as in step 1 (parts 1 to 3), named `ralevel site: clear page cache`. In Coolify > the website app >
    Environment Variables, add `CLOUDFLARE_CACHE_PURGE_TOKEN` with it. Switch **off** "Available at Buildtime" (Build Variable), leave it
    on at runtime, and lock it. Then **Redeploy** the app, so that it starts with the token.

    Two tokens rather than one: they live in different places, so either can be replaced or deleted without stopping the other,
    and Cloudflare shows which was used last. Both have the same single permission.
11. Look at the app's log in Coolify a minute later. There must be no `[edge-cache] Couldn't clear` line. After an hour, run the
    checks with `--long`. That the mark is sent proves the token works.
12. Open `/team` twice so it is a `HIT`. Change something small about a member in the admin pages and check that `/team` shows it within a
    minute. Change it back.
13. Add `page_ttl_long` with `POST /zones/{zone}/rulesets/{id}/rules`, where `{id}` is the **response** ruleset from step 5. It
    must be last: the last rule that matches decides. It is printed by `rules.mjs` under `http_response_cache_settings_later`.
    Then clear the tag `page` once. When Cloudflare refreshes a copy it already has and the page hasn't changed, it keeps the copy's old
    headers, so a busy page stored before the mark can go on without it (seen on `/`, 2026-12-28 18:27 UTC). That is on the safe side:
    the page stays at 2 minutes. For the same reason, one page failing `--long` while the others pass doesn't mean the token is broken.
    Clear, then run it again.
14. Ten minutes later run `--long` again. `/team` should show an age above 120, and `/learn/cambridge` never should. Repeat step 12.

### Checks

```bash
node tools/edge-cache/check.mjs https://ralevel.com --html   # no flag before the rules, --rsc after page_rsc
node tools/edge-cache/check.mjs https://ralevel.com --long   # only from step 11
node tools/edge-cache/check.mjs https://ralevel.com --time   # waits, to compare with the table below
node tools/edge-cache/check.mjs https://www.ralevel.com      # pages there must answer 301
```

| Request | `cf-cache-status` before | after |
|---|---|---|
| Prerendered page (`/`, `/about`, `/team`, `/learn/cambridge`) | `DYNAMIC` | `MISS` or `EXPIRED`, then `HIT` with `Age` at most 120 |
| The same with a session cookie | `DYNAMIC` | `DYNAMIC` |
| The same with an `RSC` header and no `_rsc` | `DYNAMIC` | `DYNAMIC` |
| Page data with `_rsc` | `DYNAMIC` | `DYNAMIC`; `HIT` after `page_rsc` |
| Per-request page (`/scholarships`), 404 | `DYNAMIC` | `BYPASS` or `MISS` every time, never `HIT` |
| Redirect (`/boards`) | `DYNAMIC` | `BYPASS` or `MISS` every time, never `HIT` |
| `/sign-in`, `/admin`, `/api/release` | `DYNAMIC` | `DYNAMIC` |
| Any page on `www.ralevel.com` | 301, no status | 301, no status |

Also look at `cache-control` on a `HIT`: it must not contain `max-age=14400`.

Don't use curl's "first byte" time for pages. Early Hints is on, so for some pages that is the hint and not the page.

### Measured before, from Mumbai

2026-12-28 14:50 UTC, before www redirected. Wait for the answer on an open connection, ten requests each. All 120 were `DYNAMIC`.

| Page | `ralevel.com`: median (range) | `www.ralevel.com`: median (range) |
|---|---|---|
| `/` | 259 ms (227–521) | 246 ms (238–456) |
| `/about` | 263 ms (229–295) | 261 ms (233–288) |
| `/team` | 284 ms (228–535) | 261 ms (235–288) |
| `/learn/cambridge` | 261 ms (233–293) | 262 ms (237–285) |
| `/notes` (built per request at the time) | 265 ms (250–377) | 262 ms (251–325) |
| Page data for `/about` | 225 ms (217–262) | 254 ms (231–291) |

In the 23 hours to 14:41 UTC the two addresses served 2,121 HTML pages and 7,732 page data answers, none from the edge.

### What to expect

Replaying those 23 hours with each city keeping a page for two minutes, and pretending every public page could be
stored: 18% of page views would have been hits, and 63% of those in Mumbai. For page data it is 61%, and 80%
in Mumbai. The real figures will be lower at first, since many pages are still built per request, some of those visitors
were signed in, and page data is stored separately for each set of headers.

The site's visitors are spread over many cities and pages, so most page views are the first in their city for a
while. That is what the long stage is for. Two replays of the week to 28 December, both HTML only, by city, address and page, without
private pages. The first is the best possible with every page kept equally long:

| Kept for | 5 minutes | 1 hour | 6 hours | 24 hours | 7 days |
|---|---|---|---|---|---|
| From the edge | 14% | 24% | 33% | 42% | 58% |

The second follows this design: 16,769 page views, only listed pages kept long (57% of views), and everything
cleared at each of that week's deploys, with no long copies in the hour after:

| Listed pages kept for | 2 minutes (first stage) | 6 hours | **12 hours** | 24 hours |
|---|---|---|---|---|
| From the edge | 15.5% | 32.7% | **35.6%** | 37.6% |

Both were made when the two addresses were stored apart. The second, run again after the redirect went live:

| | 2 minutes | 6 hours | **12 hours** | 24 hours |
|---|---|---|---|---|
| Two addresses, as before | 13.0% | 31.2% | 34.2% | 36.3% |
| One address, since www redirects | 14.6% | 35.1% | **38.6%** | 40.8% |

Cloudflare samples these figures, so the same week moves by a point or two between runs.

**Expect less, perhaps 25 to 35%.** The replay couldn't tell who was signed in, counts pages that are still built per
request, and leaves out clears caused by staff edits. To compare for real: Cloudflare > Caching > Overview, or the same count of HTML
answers by cache status, for a week before and after step 13.

### Undo

- **Stop serving stored pages:** Caching > Cache Rules > switch off `page_html` and `page_rsc`. Pages come from the server again
  within seconds. The other rules in the list are not affected.
- **Stop the long stage:** delete `page_ttl_long`, then clear as in the next line. Or remove the token from Coolify and restart; the
  site then stops marking pages, but clear by hand first, since it can no longer do that itself.
- **An old or wrong page is showing:** Caching > Configuration > Custom purge > Tag > `page`.
- **Remove it all:** delete those two rules first, then the response rules. In the other order, lessons could be
  stored for a day.
- **The tokens:** stop the long stage first. Then delete them under My Profile > API Tokens, with the GitHub secret and the Coolify
  variable. Deploys and the site keep working.
