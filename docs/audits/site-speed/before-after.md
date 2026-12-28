# Site speed: before and after

The site runs on one VPS in Germany behind Cloudflare's Free plan. This page holds the figures from before the speed work, and says how to take the same figures afterwards.

Live changes so far (UTC):

| When | Change |
|---|---|
| 2026-12-28 14:28:24 | Edge cache for ten named public files and for `/_next/image` |
| 2026-12-28 14:32:10 | Early Hints on |
| 2026-12-28 14:38:04 | Tiered Cache on (Smart topology was set at 14:27:49 but did nothing until then) |
| 2026-12-28 16:32 | Smaller homepage and resource pictures deployed (PR #101) |
| 2026-12-28 16:41:55 | `www.ralevel.com` pages redirect to `ralevel.com` |
| 2026-12-28 16:42 | PostHog surveys off (session recordings stay on) |
| 2026-12-28 16:45 | Lighter scripts deployed, Google Analytics removed (PR #104) |
| 2026-12-28 16:55 | Notes, resources, blogs, flashcards, apply and author pages kept between visits (PR #103) |
| 2026-12-28 17:06 | Lessons, revision notes and practice kept between visits (PR #105) |
| 2026-12-28 17:23 | Site clears Cloudflare's pages after a deploy or an edit (PR #102) |
| 2026-12-28 17:27:30 | Cloudflare keeps public pages for signed-out visitors, 2 minutes each |

Details and undo steps are in `docs/CLOUDFLARE.md` (PR #100).

## 1. Real visitors, all countries

Source: Cloudflare analytics for the zone, `ralevel.com` and `www.ralevel.com` only (the zone also carries Coolify, the test site and the bot), verified bots left out. Unverified bots are still in it. Cloudflare keeps about 30 days, so take each "after" within that time.

Before: 2026-12-21 14:27 to 2026-12-28 14:27 UTC.

### Answered from Cloudflare's own cache

| Type | Requests | From the edge, before | After |
|---|---|---|---|
| HTML pages | 24,549 | 0% | |
| Next page data (`htc`) | 53,997 | 0% | |
| JavaScript | 44,082 | 68.3% | |
| CSS | 2,354 | 72.5% | |
| Fonts (`woff2`) | 3,220 | 76.7% | |
| PNG | 884 | 0.1% | |
| SVG | 775 | 0% | |

### How long Cloudflare waited for Germany, in ms

Successful HTML pages only (11,505 requests).

| Visitors in | Pages | Median | 75th | 95th | After, median |
|---|---|---|---|---|---|
| Everywhere | 11,505 | 314 | 720 | 1,172 | |
| United States | 3,214 | 340 | 583 | 1,192 | |
| India | 1,574 | 334 | 726 | 1,141 | |
| Netherlands | 996 | 108 | 334 | 1,441 | |
| Singapore | 724 | 775 | 994 | 1,285 | |
| Germany | 553 | 97 | 297 | 814 | |
| United Kingdom | 477 | 139 | 197 | 423 | |
| Japan | 244 | 582 | 1,048 | 1,206 | |
| Brazil | 204 | 792 | 943 | 1,347 | |

| Address | Pages | Median | 75th | 95th | After, median |
|---|---|---|---|---|---|
| `ralevel.com` | 8,990 | 277 | 591 | 1,090 | |
| `www.ralevel.com` | 2,500 | 522 | 804 | 1,196 | |

| Page | Pages | Median | 75th | 95th | After, median |
|---|---|---|---|---|---|
| `/` | 1,190 | 245 | 705 | 930 | |
| `/flashcards` | 447 | 458 | 840 | 1,148 | |
| `/resources` | 349 | 277 | 767 | 941 | |
| `/notes` | 235 | 404 | 640 | 1,136 | |
| `/resources/physics` | 235 | 265 | 741 | 1,024 | |
| `/past-papers` | 151 | 213 | 353 | 745 | |
| `/learn/cambridge/as-level/physics/9702` | 131 | 428 | 721 | 1,111 | |
| `/practice` | 102 | 540 | 994 | 1,096 | |

JavaScript files missing from the edge (9,140 requests): median 591, 75th 818, 95th 1,190. Setting up the connection to Germany averaged 139 ms for TCP and 339 ms for TLS.

A page answered from the edge doesn't wait for Germany at all. When filling in "after", count those as 0 ms rather than leaving them out, or the figures will look worse than they are.

## 2. Page weight and phone speed

Lighthouse 12, simulated slow phone, live site, from Mumbai. Median of five runs each, taken in turn, on 2026-12-28 at 15:19 to 15:21 UTC, on a quiet computer. The lowest and highest runs are in brackets. The Cloudflare settings above were already on; none of the code changes were.

| | `/` before | `/` after | `/notes` before | `/notes` after |
|---|---|---|---|---|
| Score | 76 (70–76) | | 75 (75–76) | |
| First content | 1.6 s (1.6–2.9) | | 1.7 s (1.6–1.7) | |
| Main content (LCP) | 6.8 s (6.7–7.2) | | 8.5 s (6.5–8.5) | |
| Blocking time | 28 ms (24–56) | | 30 ms (22–43) | |
| Downloaded | 1,594 KB | | 1,328 KB | |
| JavaScript | 1,182 KB | | 1,175 KB | |
| Images | 247 KB | | 2 KB | |
| Requests | 77 | | 70 | |

Images are from the single runs at 12:58 UTC. Those runs, before the Cloudflare settings, scored 65 for `/` (LCP 12.8 s) and 71 for `/notes` (LCP 6.4 s). The computer was busy and there was only one of each, so don't read the difference as an improvement. Compare "after" with the table.

Take "after" the same way: five runs each, in turn, on a quiet computer.

## 3. Wait from Mumbai

curl, new connection each time, 8 samples, wait after TLS. Taken 2026-12-28 at about 13:00 UTC, before any change.

| Request | Median before | After |
|---|---|---|
| Script already at the edge | 39 ms | |
| Static file missing from the edge | 836 ms | |
| `/` | 447 ms | |
| `/about` | 256 ms | |
| `/notes` | 309 ms | |
| `/practice` | 589 ms | |

## 4. What real visitors felt

Source: PostHog web vitals, both addresses, 2026-12-21 14:27 to 2026-12-28 14:27 UTC. Median, then the 75th percentile, in ms. PostHog isn't loaded for everyone and some browsers block it, so this is a sample: 442 page loads with a main content time (LCP). Rows with few loads are only a hint.

LCP is when the main content shows. FCP is when anything shows. INP is how long the page takes to react to a click.

| Visitors | Loads (LCP) | LCP before | LCP after | FCP before | FCP after | INP before | INP after |
|---|---|---|---|---|---|---|---|
| Everyone | 442 | 1,426 / 2,328 | | 1,480 / 2,502 | | 56 / 104 | |
| Desktop | 259 | 1,428 / 2,260 | | 1,540 / 2,636 | | 56 / 88 | |
| Mobile | 164 | 1,416 / 2,714 | | 1,366 / 2,272 | | 96 / 152 | |
| United Kingdom | 71 | 648 / 1,002 | | 692 / 1,552 | | 56 / 80 | |
| India | 67 | 1,852 / 2,710 | | 1,780 / 2,460 | | 48 / 96 | |
| Singapore | 61 | 1,868 / 2,316 | | 1,690 / 2,257 | | 88 / 128 | |
| Bangladesh | 35 | 1,912 / 2,660 | | 1,664 / 2,578 | | 72 / 112 | |
| United States | 25 | 1,748 / 2,280 | | 2,482 / 3,754 | | 48 / 64 | |
| Pakistan | 22 | 1,960 / 3,241 | | 1,732 / 2,165 | | 88 / 152 | |

| Page | Loads (LCP) | LCP before | LCP after |
|---|---|---|---|
| `/flashcards` | 72 | 1,950 / 2,814 | |
| `/` | 38 | 1,496 / 2,530 | |
| `/resources/chemistry` | 26 | 1,192 / 1,993 | |
| `/resources/physics` | 21 | 1,376 / 2,328 | |
| `/resources` | 20 | 1,440 / 2,004 | |
| `/notes` | 18 | 1,650 / 2,686 | |

PR #104 loads PostHog after the page, so people who leave quickly are counted less often than before. Compare the shape, not only the number of loads.

HogQL: `quantileIf(0.5)` and `quantileIf(0.75)` of `toFloat(properties.$web_vitals_LCP_value)` where it is above 0, over `$web_vitals` events with `properties.$host` in the two addresses, grouped by `$device_type`, `$geoip_country_name` or `$pathname`.

## Taking the "after" figures

Compare a full week after the last live change with the week above, so the days of the week match. A look after one day shows the direction, not the final figure.

Cloudflare GraphQL query (`POST /graphql`); change the dates, the dimension and the filter as needed:

```graphql
{ viewer { zones(filter: { zoneTag: "<zone id>" }) {
  httpRequestsAdaptiveGroups(
    limit: 60, orderBy: [count_DESC],
    filter: {
      datetime_geq: "2026-12-21T14:27:00Z", datetime_lt: "2026-12-28T14:27:00Z",
      requestSource: "eyeball", verifiedBotCategory: "",
      clientRequestHTTPHost_in: ["ralevel.com", "www.ralevel.com"],
      edgeResponseContentTypeName: "html", edgeResponseStatus: 200
    }
  ) {
    count
    quantiles { originResponseDurationMsP50 originResponseDurationMsP75 originResponseDurationMsP95 }
    dimensions { clientCountryName }
  }
} } }
```

For the share answered from the edge, drop the last two filters, group by `cacheStatus` and `edgeResponseContentTypeName`, and count `hit`, `stale` and `updating`.
