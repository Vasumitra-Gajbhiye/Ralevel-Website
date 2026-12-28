# Site speed: before and after

The site runs on one VPS in Germany behind Cloudflare's Free plan. This page holds the figures from before the speed work, and says how to take the same figures afterwards.

Live changes so far (UTC):

| When | Change |
|---|---|
| 2026-12-28 14:28:24 | Edge cache for ten named public files and for `/_next/image` |
| 2026-12-28 14:32:10 | Early Hints on |
| 2026-12-28 14:38:04 | Tiered Cache on (Smart topology was set at 14:27:49 but did nothing until then) |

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

Lighthouse 12, simulated slow phone, live site, from Mumbai. One run each on 2026-12-28 at 12:58 UTC, before any change.

| | `/` before | `/` after | `/notes` before | `/notes` after |
|---|---|---|---|---|
| Score | 65 | | 71 | |
| First content | 3.1 s | | 2.6 s | |
| Main content (LCP) | 12.8 s | | 6.4 s | |
| Blocking time | 226 ms | | 134 ms | |
| Downloaded | 1,594 KB | | 1,329 KB | |
| JavaScript | 1,182 KB | | 1,176 KB | |
| Images | 247 KB | | 2 KB | |
| Requests | 77 | | 70 | |

Sizes and request counts are steady between runs. Times are not: use the median of at least three runs on an idle computer. Before the code changes are merged, take three more runs so both sides are medians.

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
