// The Cloudflare rules that keep public pages near students. Prints them as JSON:
//
//   node tools/edge-cache/rules.mjs
//
// This file changes nothing at Cloudflare. How to apply, check and undo: docs/CLOUDFLARE.md, "Page cache".
// apps/website/src/__tests__/edge-cache.test.ts runs these expressions against sample requests.

/** How long one Cloudflare tier keeps a page. There are two tiers, so an old page can last twice this at worst. */
const SECONDS = 120;
/** The same for pages the site marks "x-edge-hold: long", which it does only while it can clear them (src/lib/edge-cache.ts). */
const LONG_SECONDS = 12 * 60 * 60;

// Clerk names its cookies after the production publishable key: the first 8 characters of base64(sha1(key)).
const CLERK_SUFFIX = "eM2n4HTU";

const any = (...parts) => `(${parts.join(" or ")})`;
const all = (...parts) => `(${parts.join(" and ")})`;
const not = (part) => `not ${part}`;
const set = (values) => `{${values.map((v) => `"${v}"`).join(" ")}}`;

// A second lock. These already answer "private, no-store", which is what really keeps them out.
const PRIVATE = [
  "/admin", "/api/", "/auth/", "/ban-appeal", "/blogs/v2/preview", "/canceled", "/certificates", "/cdn-cgi/",
  "/dashboard", "/discord-appeal-form", "/flashcards/review", "/ingest/", "/playground", "/practice/mistakes",
  "/practice/rehearsal-check", "/practice/session", "/profile", "/scholarships/saved", "/sign-in", "/sign-up",
  "/study", "/success", "/tasks", "/testBuild", "/trpc", "/_next/", "/__clerk",
];

const page = all(
  `http.host eq "ralevel.com"`, // Pages on www redirect here before any of these rules run.
  `http.request.method in ${set(["GET", "HEAD"])}`,
  `http.request.uri.path.extension eq ""`, // Not a script, image, sitemap or feed.
  ...PRIVATE.map((path) => not(`starts_with(http.request.uri.path, "${path}")`)),
  not(`ends_with(http.request.uri.path, "/study")`), // Studying one flashcard deck.
);

// A signed-out browser keeps "__client_uat=0". Signed in, it is the sign-in time, which starts with 1 until 2033.
// "__session" and "__refresh" outlast the session they belong to, so an expired one is caught too.
const signedOut = all(
  ...["__session", "__refresh", "__clerk_handshake", "__client_uat=1", `__client_uat_${CLERK_SUFFIX}=1`, "__prerender_bypass"]
    .map((cookie) => not(`http.cookie contains "${cookie}"`)),
  not(`http.request.uri.query contains "__clerk"`),
);

// Next sends page data (RSC) from the page's own address when these are present.
const RSC_HEADERS = ["rsc", "next-router-state-tree", "next-router-prefetch", "next-router-segment-prefetch", "next-url"];
const rscQuery = `any(http.request.uri.args.names[*] == "_rsc")`;
const headerIn = (names) => `any(lower(http.request.headers.names[*])[*] in ${set(names)})`;
const allHeadersSeen = not("http.request.headers.truncated");

const cache = {
  cache: true,
  edge_ttl: { mode: "bypass_by_default" }, // Follow the page's own Cache-Control. None (a redirect) means not kept.
  browser_ttl: { mode: "respect_origin" }, // Otherwise the zone's 4 hours is stamped on pages, and browsers can't be purged.
  serve_stale: { disable_stale_while_updating: true },
};

// The answer decides, not the request: this also catches page data that reached the HTML rule by some other way.
const header = (name) => `http.response.headers["${name}"][0]`;
const shared = all(
  `${header("cache-control")} contains "s-maxage="`,
  not(`${header("cache-control")} contains "private"`),
  not(`${header("cache-control")} contains "no-store"`),
  not(`any(lower(http.response.headers.names[*])[*] == "set-cookie")`),
  not(`${header("x-nextjs-cache")} eq "STALE"`), // The site is still building the new version of this page.
);
const rightKind = any(
  all(`${header("content-type")} contains "text/html"`, not(rscQuery)),
  all(`${header("content-type")} contains "text/x-component"`, rscQuery),
);
// 304: Cloudflare asked whether its own copy is still right. It carries no Content-Type.
const keep = all(shared, any("http.response.code eq 304", all("http.response.code eq 200", rightKind)));

// With expireTime at 300, Next adds stale-while-revalidate only to a page it rebuilds within five minutes, such as one
// that found nothing to show. That page is short-lived for a reason.
const long = all(`${header("x-edge-hold")} eq "long"`, not(`${header("cache-control")} contains "stale-while-revalidate"`));

const rules = {
  // Applied first. They do nothing until a request rule below makes pages eligible.
  http_response_cache_settings: [
    {
      ref: "page_ttl",
      description: "Pages: keep at the edge for 2 minutes at most",
      expression: all(page, keep),
      action: "set_cache_control",
      action_parameters: { "s-maxage": { operation: "set", value: SECONDS, cloudflare_only: true } },
    },
    {
      ref: "page_refuse",
      description: "Pages: never keep errors, redirects, cookies, private or mismatched answers",
      expression: all(page, not(keep)),
      action: "set_cache_control",
      action_parameters: { "no-store": { operation: "set", cloudflare_only: true } },
    },
    {
      ref: "page_tag",
      description: "Pages: tag them so a deploy can clear pages alone",
      expression: all(page, keep),
      action: "set_cache_tags",
      action_parameters: { operation: "add", values: ["page"] },
    },
  ],
  // The long stage. Goes last in http_response_cache_settings, once clearing from the site is known to work.
  http_response_cache_settings_later: [
    {
      ref: "page_ttl_long",
      description: "Pages without lesson content: keep at the edge for 12 hours, cleared by the site when they change",
      expression: all(page, keep, long),
      action: "set_cache_control",
      action_parameters: { "s-maxage": { operation: "set", value: LONG_SECONDS, cloudflare_only: true } },
    },
  ],
  http_request_cache_settings: [
    {
      ref: "page_html",
      description: "Pages: cache HTML for signed-out visitors",
      expression: all(page, signedOut, allHeadersSeen, not(headerIn(RSC_HEADERS)), not(rscQuery)),
      action: "set_cache_settings",
      action_parameters: cache,
    },
    {
      // Stage 2, after the HTML rule has been checked. Each combination of these headers is its own copy.
      ref: "page_rsc",
      description: "Pages: cache page data (RSC) for signed-out visitors",
      expression: all(page, signedOut, allHeadersSeen, `any(http.request.headers["rsc"][*] == "1")`, rscQuery),
      action: "set_cache_settings",
      action_parameters: {
        ...cache,
        vary: {
          default: { action: "bypass" },
          headers: {
            ...Object.fromEntries(RSC_HEADERS.map((name) => [name, { action: "passthrough" }])),
            "accept-encoding": { action: "normalize" },
          },
        },
      },
    },
  ],
};

console.log(JSON.stringify(rules, null, 2));
