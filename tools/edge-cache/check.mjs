// Checks how a running site answers, with light GET requests:
//
//   node tools/edge-cache/check.mjs http://127.0.0.1:3210     a local production build
//   node tools/edge-cache/check.mjs https://ralevel.com       the live site; add --html once the
//                                                             HTML rule is on, --rsc once page data is too
//   node tools/edge-cache/check.mjs https://www.ralevel.com   only that pages there redirect to ralevel.com
// --long checks which pages the site asks to have kept for hours, once its token is set and it has run for an hour.
// --time only measures: the wait for each kind of page, ten requests each, for before and after.
const [base, ...flags] = process.argv.slice(2);
const htmlOn = flags.includes("--html") || flags.includes("--rsc");
const rscOn = flags.includes("--rsc");
const pages = ["/", "/about", "/team", "/learn/cambridge"];
let failed = 0;

async function get(path, headers = {}) {
  const start = performance.now(); // Unlike curl's "first byte", fetch waits past Early Hints for the page itself.
  const res = await fetch(base + path, { headers, redirect: "manual" });
  const wait = Math.round(performance.now() - start);
  const h = (name) => res.headers.get(name);
  return { wait, status: res.status, type: h("content-type") ?? "", to: h("location"), cc: h("cache-control") ?? "", cookie: h("set-cookie"), hold: h("x-edge-hold"), age: Number(h("age") ?? 0), cf: h("cf-cache-status") ?? "-", next: h("x-nextjs-cache") ?? "-", vary: h("vary") ?? "", body: await res.text() };
}

function check(name, r, tests) {
  const wrong = Object.entries(tests).filter(([, ok]) => !ok).map(([what]) => what);
  if (wrong.length) failed++;
  console.log(`${wrong.length ? "FAIL" : "ok  "} ${name.padEnd(44)} ${r.status} ${r.type.split(";")[0] || "-"} | ${r.cc || "no cache-control"} | cf ${r.cf} next ${r.next} | ${r.wait} ms${wrong.length ? `  <- not: ${wrong.join(", ")}` : ""}`);
}

const HIT = ["HIT", "MISS", "EXPIRED", "REVALIDATED"];
const isHtml = (r) => r.type.startsWith("text/html") && /^<!doctype html/i.test(r.body);
const isData = (r) => r.type.startsWith("text/x-component") && !/^<!doctype/i.test(r.body);
const privately = (r) => /private|no-store/.test(r.cc);
const notKept = (r) => !["HIT", "REVALIDATED", "EXPIRED", "UPDATING", "STALE"].includes(r.cf);

if (new URL(base).host === "www.ralevel.com") {
  for (const path of ["/", "/about", "/learn/cambridge?a=1&b=2", "/boards", "/this-is-not-a-page", "/about?_rsc=check"]) {
    const r = await get(path, path.includes("_rsc") ? { RSC: "1" } : {});
    check(path, r, { "301": r.status === 301, [`sent to ralevel.com${path}`]: r.to === `https://ralevel.com${path}`, "not kept": notKept(r) });
  }
  const api = await get("/api/ping");
  check("/api/ping", api, { "answered, not redirected": api.status === 200, "not kept": notKept(api) });
  console.log(failed ? `${failed} failed` : "All as expected");
  process.exit(failed ? 1 : 0);
}

if (flags.includes("--time")) {
  const data = { RSC: "1", "Next-Router-Prefetch": "1", "Next-Router-Segment-Prefetch": "/_tree" };
  await get("/api/ping"); // Connects first, so only the wait for the answer is counted.
  for (const [path, headers] of [...pages.map((p) => [p, {}]), ["/scholarships", {}], ["/about?_rsc=timing", data]]) {
    const runs = [];
    for (let i = 0; i < 10; i++) runs.push(await get(path, headers));
    const waits = runs.map((r) => r.wait).sort((a, b) => a - b);
    const count = Object.entries(Object.groupBy(runs, (r) => r.cf)).map(([cf, list]) => `${cf} ${list.length}`);
    console.log(`${path.padEnd(22)} median ${Math.round((waits[4] + waits[5]) / 2)} ms (${waits[0]}-${waits[9]})  ${count.join(", ")}`);
  }
  process.exit();
}

if (flags.includes("--long")) {
  for (const [path, long] of [["/", true], ["/team", true], ["/resources/physics", true], ["/learn/cambridge", false], ["/revision-notes", false], ["/practice", false], ["/flashcards", false], ["/notes", false]]) {
    const r = await get(path);
    check(path, r, { [`asked to be kept ${long ? "for hours" : "briefly"}`]: (r.hold === "long") === long, "not older than allowed": r.age <= (long ? 43200 : 120) });
    if (r.age) console.log(`     age ${r.age}s`);
  }
  console.log(failed ? `${failed} failed` : "All as expected");
  process.exit(failed ? 1 : 0);
}

for (const page of pages) {
  const first = await get(page);
  check(page, first, { "200 HTML": first.status === 200 && isHtml(first), "no cookie": !first.cookie, "shared cache time": first.cc.includes("s-maxage="), "browsers told nothing": !/max-age/.test(first.cc.replace("s-maxage", "")), "no long stale time": !(Number(/stale-while-revalidate=(\d+)/.exec(first.cc)?.[1] ?? 0) > 300) });

  const data = await get(page, { RSC: "1" });
  check(`${page} + RSC header, no query`, data, { "page data": isData(data), "not kept": notKept(data) });
  const query = await get(`${page}?_rsc=check`);
  check(`${page}?_rsc, no header`, query, { HTML: isHtml(query), "not kept": notKept(query) });
  const again = await get(page);
  check(`${page} again`, again, { "still HTML": isHtml(again), ...(htmlOn && { "from the edge": HIT.includes(again.cf) }) });
  if (htmlOn) {
    const signedIn = await get(page, { Cookie: "__client_uat=1700000000" });
    check(`${page} + session cookie`, signedIn, { "skips the cache": ["DYNAMIC", "BYPASS"].includes(signedIn.cf) });
  }

  // The same address with different Next headers must never give one answer for the other.
  const url = `${page}?_rsc=check${Date.now()}`;
  const tree = { RSC: "1", "Next-Router-Prefetch": "1", "Next-Router-Segment-Prefetch": "/_tree" };
  const [segment, full, segment2] = [await get(url, tree), await get(url, { RSC: "1" }), await get(url, tree)];
  check(`${page} data, two kinds at one address`, segment2, { "page data": isData(segment) && isData(full), "kept apart": segment.body !== full.body && segment2.body === segment.body, "Vary lists the headers": ["rsc", "next-router-state-tree", "next-router-prefetch", "next-router-segment-prefetch"].every((h) => segment.vary.includes(h)), ...(rscOn && { "from the edge": HIT.includes(segment2.cf) }) });
}

for (const [path, status] of [["/scholarships", 200], ["/sign-in", 200], ["/this-is-not-a-page", 404], ["/learn/cambridge/nope", 404], ["/boards", 308], ["/api/release", 200]]) {
  for (const headers of [{}, { RSC: "1" }]) {
    const r = await get(path, headers);
    check(path + (headers.RSC ? " + RSC header" : ""), r, { // Next streams a "not found" inside a 200 when only page data was asked for.
      // A 404 under a kept page carries that page's s-maxage. page_refuse is what keeps it out, so "not kept" is the check.
      [`${status}`]: r.status === status || (headers.RSC && status === 404 && r.status === 200), "not kept": notKept(r), "private or no cache-control": privately(r) || !r.cc || r.status === 404 });
  }
}
console.log(failed ? `${failed} failed` : "All as expected");
process.exitCode = failed ? 1 : 0;
