// Clears Cloudflare's copies of the site's pages once the new build is the one answering.
// Run by .github/workflows/docker-build-push-website.yml after Coolify is told to deploy.
//
// A page points at scripts that exist only in the image that built it, so clearing before the
// swap would let the old pages straight back in. If it fails, most old pages last 4 minutes at most.
// Pages kept for hours are also cleared by the new server itself when it starts. docs/CLOUDFLARE.md.
//
// Only pages are cleared (they carry the tag "page"). The old scripts and images stay, which helps
// anyone who still has an old page open.
const {
  RELEASE_ID,
  CLOUDFLARE_CACHE_PURGE_TOKEN: token,
  CLOUDFLARE_ZONE_ID: zone,
  RELEASE_URL = "https://www.ralevel.com/api/release",
  CLOUDFLARE_API = "https://api.cloudflare.com/client/v4",
  WAIT_SECONDS = "600",
  POLL_SECONDS = "5",
} = process.env;

const sleep = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));
const say = (level, text) => console.log(level ? `::${level}::${text}` : text);

async function serving() {
  try {
    const res = await fetch(`${RELEASE_URL}?t=${Date.now()}`, { signal: AbortSignal.timeout(10_000) });
    return res.ok ? (await res.json()).release : null;
  } catch {
    return null; // The site is restarting, or the build before this one has no such address.
  }
}

/**
 * Three answers in a row, so one from a container that is about to stop doesn't count. The site can restart twice for one
 * push, with a 503 each time and the old build in between: neither is the new release, so both start the count again.
 */
async function waitForRelease() {
  const end = Date.now() + Number(WAIT_SECONDS) * 1000;
  let inARow = 0;
  while (Date.now() < end) {
    inARow = (await serving()) === RELEASE_ID ? inARow + 1 : 0;
    if (inARow === 3) return true;
    await sleep(Number(POLL_SECONDS));
  }
  return false;
}

async function purge() {
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (attempt > 1) await sleep(Number(POLL_SECONDS) * attempt);
    try {
      const res = await fetch(`${CLOUDFLARE_API}/zones/${zone}/purge_cache`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ tags: ["page"] }),
        signal: AbortSignal.timeout(20_000),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok && body.success) return true;
      say("", `Attempt ${attempt}: HTTP ${res.status} ${JSON.stringify(body.errors ?? [])}`);
    } catch (error) {
      say("", `Attempt ${attempt}: ${error.message}`);
    }
  }
  return false;
}

if (!token) {
  say("notice", "No CLOUDFLARE_CACHE_PURGE_TOKEN, so Cloudflare's copies of pages were left to expire by themselves.");
} else if (!RELEASE_ID || !zone) {
  say("error", "RELEASE_ID and CLOUDFLARE_ZONE_ID are needed.");
  process.exitCode = 1;
} else {
  const live = await waitForRelease();
  say(
    live ? "" : "error",
    live
      ? `Release ${RELEASE_ID} is live.`
      : `Release ${RELEASE_ID} was not seen at ${RELEASE_URL} within ${WAIT_SECONDS}s. Check the deploy in Coolify, or whether a newer one replaced it.`,
  );
  const cleared = await purge(); // Worth doing either way: it only ever makes pages fresher.
  say(cleared ? "" : "error", cleared ? "Cleared Cloudflare's copies of pages." : "Couldn't clear Cloudflare's copies of pages. Most expire by themselves within 4 minutes. For the rest, see \"Undo\" in docs/CLOUDFLARE.md.");
  if (!live || !cleared) process.exitCode = 1;
}
