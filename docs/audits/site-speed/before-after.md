# Site speed: before and after

The site runs on one VPS in Germany behind Cloudflare's Free plan. This page holds the figures from before the speed work, and says how to take the same figures afterwards.

Live changes so far (UTC):

| When | Change |
|---|---|
| 2026-12-28 14:27 | Smart Tiered Cache turned on |
| 2026-12-28, by 14:32 | Early Hints on, and a first cache rule added |

## 1. Real visitors, all countries

Source: Cloudflare analytics for the zone, verified bots left out. Unverified bots are still in it. Cloudflare keeps about 30 days, so take each "after" within that time.

Before: 2026-12-21 14:27 to 2026-12-28 14:27 UTC.

### Answered from Cloudflare's own cache

| Type | Requests | From the edge, before | After |
|---|---|---|---|
| HTML pages | 32,242 | 0% | |
| Next page data (`htc`) | 54,190 | 0% | |
| JavaScript | 45,347 | 67.0% | |
| CSS | 2,451 | 70.1% | |
| Fonts (`woff2`) | 3,224 | 76.7% | |
| PNG | 998 | 0.2% | |
| SVG | 995 | 0% | |

### How long Cloudflare waited for Germany, in ms

Successful HTML pages only (13,310 requests).

| Visitors in | Pages | Median | 75th | 95th | After, median |
|---|---|---|---|---|---|
| Everywhere | 13,310 | 291 | 690 | 1,143 | |
| United States | 3,505 | 317 | 562 | 1,153 | |
| India | 1,763 | 388 | 771 | 1,208 | |
| Netherlands | 1,451 | 149 | 288 | 1,257 | |
| Singapore | 785 | 768 | 986 | 1,283 | |
| Germany | 676 | 113 | 259 | 795 | |
| United Kingdom | 489 | 138 | 196 | 423 | |
| Japan | 262 | 576 | 1,044 | 1,194 | |
| Brazil | 233 | 792 | 935 | 1,330 | |

| Page | Pages | Median | 75th | 95th | After, median |
|---|---|---|---|---|---|
| `/` | 1,267 | 251 | 704 | 1,003 | |
| `/flashcards` | 462 | 413 | 838 | 1,095 | |
| `/resources` | 363 | 275 | 767 | 940 | |
| `/notes` | 250 | 398 | 640 | 1,136 | |
| `/resources/physics` | 249 | 260 | 735 | 1,024 | |
| `/past-papers` | 166 | 212 | 365 | 743 | |
| `/learn/cambridge/as-level/physics/9702` | 137 | 428 | 721 | 1,165 | |
| `/practice` | 102 | 540 | 994 | 1,096 | |

JavaScript files missing from the edge (10,046 requests): median 566, 75th 811, 95th 1,179. Setting up the connection to Germany averaged 135 ms for TCP and 329 ms for TLS.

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
