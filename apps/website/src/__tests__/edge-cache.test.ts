// The Cloudflare page rules and the clear-after-deploy step, run here without Cloudflare: the rules'
// own expressions are read as JavaScript, and a small local server stands in for the site and the API.
import { execFile, execFileSync } from "node:child_process";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const TOOLS = path.resolve(__dirname, "../../../../tools/edge-cache");

type Rule = { ref: string; expression: string; action_parameters: Record<string, unknown> };
const rules: Record<string, Rule[]> = JSON.parse(execFileSync(process.execPath, [path.join(TOOLS, "rules.mjs")], { encoding: "utf8" }));
const rule = (ref: string) => Object.values(rules).flat().find((r) => r.ref === ref)!;

type Visit = { method?: string; host?: string; cookie?: string; headers?: Record<string, string>; truncated?: boolean };
type Answer = { status: number; headers: Record<string, string> };

/** Only the parts of Cloudflare's rule language these rules use. */
function matches(ref: string, url: string, visit: Visit = {}, answer?: Answer) {
  const { pathname, searchParams, search } = new URL(url, "http://x");
  const lists = (headers: Record<string, string> = {}) => Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), [v]]));
  const fields: Record<string, unknown> = {
    "http.host": visit.host ?? "www.ralevel.com",
    "http.cookie": visit.cookie ?? "",
    "http.request.method": visit.method ?? "GET",
    "http.request.uri.path.extension": /[^/]\.([^./]+)$/.exec(pathname)?.[1].toLowerCase() ?? "",
    "http.request.uri.path": pathname,
    "http.request.uri.query": search.slice(1),
    "http.request.uri.args.names": [...searchParams.keys()],
    "http.request.headers.truncated": visit.truncated ?? false,
    "http.request.headers.names": Object.keys(visit.headers ?? {}),
    "http.request.headers": lists(visit.headers),
    "http.response.code": answer?.status,
    "http.response.headers.names": Object.keys(answer?.headers ?? {}),
    "http.response.headers": lists(answer?.headers),
  };
  const js = rule(ref)
    .expression.replace(/any\(lower\(([\w.]+)\[\*\]\)\[\*\] in \{([^}]*)\}\)/g, (_, f, list) => `f("${f}").some((v) => [${list.replace(/" "/g, '","')}].includes(v.toLowerCase()))`)
    .replace(/any\(lower\(([\w.]+)\[\*\]\)\[\*\] == ("[^"]*")\)/g, (_, f, v) => `f("${f}").some((v) => v.toLowerCase() === ${v})`)
    .replace(/any\(([\w.]+)(\["[\w-]+"\])?\[\*\] == ("[^"]*")\)/g, (_, f, key = "", v) => `(f("${f}")${key} ?? []).includes(${v})`)
    .replace(/(http\.response\.headers)(\["[\w-]+"\])\[0\] (contains|eq) ("[^"]*")/g, (_, f, key, op, v) => (op === "eq" ? `(f("${f}")${key}?.[0] === ${v})` : `!!f("${f}")${key}?.[0].includes(${v})`))
    .replace(/(starts|ends)_with\(([\w.]+), ("[^"]*")\)/g, (_, end, f, v) => `f("${f}").${end}With(${v})`)
    .replace(/(http[\w.]+) in \{([^}]*)\}/g, (_, f, list) => `[${list.replace(/" "/g, '","')}].includes(f("${f}"))`)
    .replace(/(http[\w.]+) contains ("[^"]*")/g, (_, f, v) => `f("${f}").includes(${v})`)
    .replace(/(http[\w.]+) eq ("[^"]*"|\d+)/g, (_, f, v) => `(f("${f}") === ${v})`)
    .replace(/not http\.request\.headers\.truncated/g, `!f("http.request.headers.truncated")`)
    .replace(/\bnot /g, "!")
    .replace(/ and /g, " && ")
    .replace(/ or /g, " || ");
  return Boolean(new Function("f", `return ${js}`)((name: string) => fields[name]));
}

const html = (url: string, visit?: Visit) => matches("page_html", url, visit);
const rsc = (url: string, visit?: Visit) => matches("page_rsc", url, visit);

describe("the request rules", () => {
  it("cache a public page for someone signed out, new or returning", () => {
    for (const url of ["/", "/about", "/learn/cambridge/as-level/physics/9702/kinematics", "/resources/physics", "/flashcards", "/practice", "/?utm_source=reddit"]) {
      expect([url, html(url)]).toEqual([url, true]);
      expect([url, html(url, { cookie: "__client_uat=0; __client_uat_eM2n4HTU=0; _ga=GA1.1" })]).toEqual([url, true]);
    }
    expect(html("/", { host: "ralevel.com" })).toBe(true);
  });

  it("leave anyone with a session alone, live or expired", () => {
    for (const cookie of ["__session=ey", "__session_eM2n4HTU=ey", "__client_uat=1766900000", "__client_uat=0; __client_uat_eM2n4HTU=1766900000", "__refresh_eM2n4HTU=x", "__clerk_handshake=x", "__clerk_handshake_nonce=x"]) {
      expect([cookie, html("/", { cookie }), rsc("/?_rsc=a", { cookie, headers: { rsc: "1" } })]).toEqual([cookie, false, false]);
    }
    expect(html("/?__clerk_handshake=x")).toBe(false);
  });

  it("leave staff, account, sign-in, API, practice session and preview addresses alone", () => {
    for (const url of [
      "/admin", "/admin/courses/physics-9702", "/tasks", "/tasks/my", "/api/ping", "/api/release", "/sign-in", "/sign-up/verify-email-address", "/auth/switch",
      "/dashboard", "/profile", "/study", "/flashcards/review", "/flashcards/physics/kinematics/study", "/practice/session", "/practice/mistakes",
      "/scholarships/saved", "/blogs/v2/preview/1", "/admin/courses/physics-9702/preview/section/1/2/3", "/certificates/1", "/_next/image", "/_next/static/chunks/a.js", "/sitemap.xml", "/ingest/e",
    ]) {
      expect([url, html(url), rsc(`${url}?_rsc=a`, { headers: { rsc: "1" } })]).toEqual([url, false, false]);
    }
    expect(html("/", { method: "POST" })).toBe(false);
    expect(html("/", { host: "clerk.ralevel.com" })).toBe(false);
  });

  it("never treat a request for page data as one for the page", () => {
    for (const headers of [{ RSC: "1" }, { rsc: "0" }, { "Next-Router-Prefetch": "1" }, { "next-router-segment-prefetch": "/_tree" }, { "Next-Router-State-Tree": "x" }, { "Next-Url": "/" }] as Record<string, string>[]) {
      expect([headers, html("/about", { headers }), html("/about?_rsc=a", { headers })]).toEqual([headers, false, false]);
    }
    expect(html("/about?_rsc=a")).toBe(false);
    expect(html("/about", { truncated: true })).toBe(false);
  });

  it("only take page data at an address of its own, so no request matches both", () => {
    expect(rsc("/about?_rsc=a", { headers: { RSC: "1" } })).toBe(true);
    expect(rsc("/about", { headers: { RSC: "1" } })).toBe(false);
    expect(rsc("/about?_rsc=a")).toBe(false);
  });
});

describe("the response rules", () => {
  const page = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "s-maxage=86400", "x-nextjs-cache": "HIT" };
  const data = { ...page, "Content-Type": "text/x-component" };
  /** What happens to an answer: kept for 2 minutes and tagged, or refused. Never both, never neither. */
  const fate = (url: string, status: number, headers: Record<string, string>) => {
    const [kept, refused, tagged] = ["page_ttl", "page_refuse", "page_tag"].map((ref) => matches(ref, url, {}, { status, headers }));
    expect(kept).toBe(!refused);
    expect(tagged).toBe(kept);
    return kept ? "kept" : "refused";
  };

  it("keep a prerendered page for 2 minutes, whatever it asked for", () => {
    expect(fate("/about", 200, page)).toBe("kept");
    expect(fate("/about?_rsc=a", 200, data)).toBe("kept");
    expect(fate("/about", 304, { "Cache-Control": "s-maxage=86400" })).toBe("kept");
    expect(rule("page_ttl").action_parameters).toEqual({ "s-maxage": { operation: "set", value: 120, cloudflare_only: true } });
  });

  it("refuse page data at a page's address, and a page at a page data address", () => {
    expect(fate("/about", 200, data)).toBe("refused");
    expect(fate("/about?_rsc=a", 200, page)).toBe("refused");
  });

  it("refuse errors, redirects, cookies, private pages and pages being rebuilt", () => {
    expect(fate("/gone", 404, page)).toBe("refused");
    expect(fate("/about", 500, page)).toBe("refused");
    expect(fate("/boards", 308, { Location: "/notes" })).toBe("refused");
    expect(fate("/about", 307, page)).toBe("refused");
    expect(fate("/about", 200, { ...page, "Set-Cookie": "a=b" })).toBe("refused");
    expect(fate("/about", 200, { ...page, "x-nextjs-cache": "STALE" })).toBe("refused");
    expect(fate("/notes", 200, { ...page, "Cache-Control": "private, no-cache, no-store, max-age=0, must-revalidate" })).toBe("refused");
  });

  // Every push to main restarts the site, and the server in front of it answers 503 until it is back.
  it("refuse the 503 of a restart, whatever headers it carries", () => {
    for (const headers of [{ "Content-Type": "text/plain; charset=utf-8" }, { "Content-Type": "text/html" }, page, data, { ...page, "x-edge-hold": "long" }] as Record<string, string>[]) {
      expect(fate("/team", 503, headers)).toBe("refused");
      expect(fate("/team?_rsc=a", 503, headers)).toBe("refused");
      expect(matches("page_ttl_long", "/team", {}, { status: 503, headers })).toBe(false);
    }
  });

  // After a restart, Next has forgotten how long a page built on its first visit may be kept, and sends no Cache-Control.
  it("refuse a page with no Cache-Control, even if one of the two locks fails", () => {
    for (const state of ["STALE", "HIT", "MISS"]) {
      expect(fate("/learn/aqa", 200, { "Content-Type": "text/html", "x-nextjs-cache": state, "x-edge-hold": "long" })).toBe("refused");
    }
    for (const ref of ["page_html", "page_rsc"]) {
      expect(rule(ref).action_parameters).toMatchObject({ cache: true, edge_ttl: { mode: "bypass_by_default" } });
    }
  });

  it("leave the cache key alone, so /blogs?page=2 is never given for /blogs", () => {
    for (const ref of ["page_html", "page_rsc"]) expect(rule(ref).action_parameters).not.toHaveProperty("cache_key");
  });

  it("keep a page for 12 hours only if the site asks, and never one that would be refused or is short-lived", () => {
    const long = (headers: Record<string, string>, status = 200) => matches("page_ttl_long", "/team", {}, { status, headers: { ...page, ...headers } });
    expect(long({ "x-edge-hold": "long" })).toBe(true);
    expect(long({ "x-edge-hold": "long" }, 304)).toBe(true);
    expect(long({})).toBe(false);
    expect(long({ "x-edge-hold": "long", "x-nextjs-cache": "STALE" })).toBe(false);
    expect(long({ "x-edge-hold": "long", "Set-Cookie": "a=b" })).toBe(false);
    expect(long({ "x-edge-hold": "long", "Cache-Control": "s-maxage=10, stale-while-revalidate=290" })).toBe(false);
    expect(long({ "x-edge-hold": "long" }, 404)).toBe(false);
    expect(rule("page_ttl_long").action_parameters).toEqual({ "s-maxage": { operation: "set", value: 43200, cloudflare_only: true } });
  });
});

describe("clearing old pages after a deploy", () => {
  let server: Server;
  afterEach(() => void server?.close());

  /** `releases`: what the site answers each time it is asked. The last one repeats. */
  async function run(releases: (string | null)[], { env = {}, purge = [200] }: { env?: Record<string, string>; purge?: number[] } = {}) {
    const asked: string[] = [];
    const bodies: string[] = [];
    server = createServer((req, res) => {
      if (req.method === "POST") {
        asked.push("purge");
        const status = purge[Math.min(bodies.length, purge.length - 1)];
        req.on("data", (chunk) => bodies.push(`${req.url} ${req.headers.authorization} ${chunk}`));
        req.on("end", () => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify({ success: status === 200 })));
        return;
      }
      asked.push("release");
      const release = releases.length > 1 ? releases.shift()! : releases[0];
      if (release === null) return void res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" }).end("no available server\n");
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ release }));
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const { code, out } = await new Promise<{ code: number; out: string }>((done) =>
      execFile(
        process.execPath,
        [path.join(TOOLS, "purge-after-deploy.mjs")],
        {
          env: {
            PATH: process.env.PATH, RELEASE_ID: "new", CLOUDFLARE_CACHE_PURGE_TOKEN: "secret-token", CLOUDFLARE_ZONE_ID: "zone",
            RELEASE_URL: `${base}/api/release`, CLOUDFLARE_API: base, POLL_SECONDS: "0.01", WAIT_SECONDS: "5", ...env,
          } as unknown as NodeJS.ProcessEnv,
        },
        (error, stdout, stderr) => done({ code: error ? Number(error.code) : 0, out: stdout + stderr }),
      ),
    );
    expect(out).not.toContain("secret-token");
    return { code, out, asked, bodies };
  }

  it("waits for the new build to answer three times in a row, then clears pages only", async () => {
    const { code, asked, bodies } = await run(["old", null, "new", "old", "new", "new", "new"]);
    expect(code).toBe(0);
    expect(asked).toEqual([...Array(7).fill("release"), "purge"]);
    expect(bodies).toEqual(['/zones/zone/purge_cache Bearer secret-token {"tags":["page"]}']);
  });

  it("isn't fooled by the restart a push causes, where the old build goes away and comes back", async () => {
    const { code, asked } = await run(["old", null, null, "old", "old", "old", null, "new", null, "new", "new", "new"]);
    expect(code).toBe(0);
    expect(asked).toEqual([...Array(12).fill("release"), "purge"]);
  });

  it("does nothing and passes when there is no token", async () => {
    const { code, out, asked } = await run(["new"], { env: { CLOUDFLARE_CACHE_PURGE_TOKEN: "" } });
    expect([code, asked]).toEqual([0, []]);
    expect(out).toContain("::notice::");
  });

  it("tries again, and says so if Cloudflare keeps refusing", async () => {
    expect((await run(["new"], { purge: [500, 200] })).code).toBe(0);
    server.close();
    const refused = await run(["new"], { purge: [403] });
    expect([refused.code, refused.bodies.length]).toEqual([1, 3]);
    expect(refused.out).toContain("expire by themselves");
  });

  it("clears anyway but fails if the new build is never seen", async () => {
    const { code, out, bodies } = await run(["old"], { env: { WAIT_SECONDS: "0.3" } });
    expect([code, bodies.length]).toEqual([1, 1]);
    expect(out).toContain("was not seen");
  });
});
