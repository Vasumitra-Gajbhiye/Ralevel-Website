# Cloudflare settings

## Page cache

**Status: prepared, not switched on.** Nothing in this section is live until someone follows "Go live" below and
fills in the log.

| Time (UTC) | Change | Rule or ruleset ID |
|---|---|---|
| | Response rules `page_ttl`, `page_refuse`, `page_tag` | |
| | Cache rule `page_html` | |
| | Cache rule `page_rsc` | |
| | Site token in Coolify (clears pages when content changes) | |
| | Response rule `page_ttl_long` | |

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
the new build three times in a row, then clears the tag `page` on the whole zone: both addresses, every city and the
upper tier. If the clearing fails, old pages last 4 minutes at most. In that time a page still shows, but its buttons may
not work until it is reloaded. Usually even that is avoided, because old scripts stay at Cloudflare. A redeploy or rollback
started from Coolify doesn't run the workflow. Once the site has its own token it clears pages itself whenever it starts. Before
that, clear them by hand: Caching > Configuration > Custom purge > Tag > `page`.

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

There are two tiers since Tiered Cache was switched on: the visitor's city, and one location near our server. A copy normally
carries its age from one to the other, so both run out together at 2 minutes. Cloudflare doesn't promise that in
writing, so 4 minutes assumes the second starts counting again. `Age` in the go-live check shows which it is.

This starts when the site itself has the new version. Hiding a Physics lesson does that at once (`expireDataTags`).
Resources, flashcards, blogs and the team page use `revalidateDataTags`, where the first visitor after a change still gets
the old page, as today. Cloudflare doesn't store that copy.

`expireTime: 300` in `next.config.mjs` removes the year-long `stale-while-revalidate` Next used to send. Cloudflare ignores
it next to `s-maxage`, and the rules turn stale serving off, so this is a safeguard. It changes only the header.

Pages in the long stage have their own limits, below.

### The long stage: kept for 12 hours, cleared when they change

The site clears Cloudflare itself ([`edge-cache.ts`](../apps/website/src/lib/edge-cache.ts)) and marks the pages that may be
kept for hours with `x-edge-hold: long`. `page_ttl_long` acts only on that mark. The site sends it only when all of these are true, so
the long stage turns itself off for new copies if any stops being true:

- it has a token, and its last clear worked;
- it has been running for an hour, so pages from the build have been replaced by ones with today's content;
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
| The same, for `/blogs` | About 6 minutes. Its data comes through Redis, so the site itself takes up to 5 to notice |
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

**The long stage.** Only after steps 1 to 8 have run for a few days without trouble.

10. **Owner:** create a second token as in step 1 (parts 1 to 3), named `ralevel site: clear page cache`. In Coolify > the website app >
    Environment Variables, add `CLOUDFLARE_CACHE_PURGE_TOKEN` with it. Switch **off** "Available at Buildtime" (Build Variable), leave it
    on at runtime, and lock it. Then **Redeploy** the app, so that it starts with the token.

    Two tokens rather than one: they live in different places, so either can be replaced or deleted without stopping the other,
    and Cloudflare shows which was used last. Both have the same single permission.
11. Look at the app's log in Coolify a minute later. There must be no `[edge-cache] Couldn't clear` line. After an hour, run the
    checks with `--long` on both addresses. That the mark is sent proves the token works.
12. Open `/team` twice so it is a `HIT`. Change something small about a member in the admin pages and check that `/team` shows it within a
    minute. Change it back.
13. Add `page_ttl_long` with `POST /zones/{zone}/rulesets/{id}/rules`, where `{id}` is the **response** ruleset from step 5. It
    must be last: the last rule that matches decides. It is printed by `rules.mjs` under `http_response_cache_settings_later`.
14. Ten minutes later run `--long` again. `/team` should show an age above 120, and `/learn/cambridge` never should. Repeat step 12.

### Checks

```bash
for site in https://ralevel.com https://www.ralevel.com; do
  node tools/edge-cache/check.mjs $site --html   # no flag before the rules, --rsc after page_rsc
  node tools/edge-cache/check.mjs $site --long   # only from step 11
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

**Expect less, perhaps 25 to 30%.** The replay couldn't tell who was signed in, counts pages that are still built per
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
