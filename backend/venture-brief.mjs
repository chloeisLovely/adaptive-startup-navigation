// Separate scheduled Worker. The feed consists only of reviewed bilingual facts.
// No delivery adapter is active unless the operator installs a service binding.
const key = "daily:latest";
export function clean(rows, hosts, now) {
  const allowed = new Set(
      hosts
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean),
    ),
    seen = new Set(),
    items = [];
  for (const x of rows.slice(0, 300)) {
    if (
      !Array.isArray(x) ||
      x.length !== 8 ||
      !Array.isArray(x[0]) ||
      !x[0].length ||
      !x[0].every((n) => Number.isInteger(n) && n >= 0 && n < 17) ||
      !x
        .slice(1)
        .every((v) => typeof v === "string" && v.trim() && v.length < 500)
    )
      continue;
    let link;
    try {
      link = new URL(x[3]);
    } catch {
      continue;
    }
    if (
      !allowed.has(link.hostname) ||
      link.protocol !== "https:" ||
      link.username ||
      link.password
    )
      continue;
    link.hash = "";
    for (const k of [...link.searchParams.keys()])
      if (k.startsWith("utm_")) link.searchParams.delete(k);
    const date = Date.parse(x[2]);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(x[2]) ||
      !Number.isFinite(date) ||
      date > now ||
      now - date > 30 * 86400000 ||
      seen.has(link.href)
    )
      continue;
    seen.add(link.href);
    items.push([x[0], x[1], x[2], link.href, ...x.slice(4)]);
  }
  return items.sort((a, b) => b[2].localeCompare(a[2])).slice(0, 30);
}
export async function run(env, now) {
  const url = new URL(env.REVIEWED_FEED);
  if (url.protocol !== "https:") throw Error("HTTPS only");
  const r = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw Error("Source unavailable");
  const data = await r.text();
  if (data.length > 1000000) throw Error("Feed too large");
  const feed = clean(JSON.parse(data), env.ALLOWED_HOSTS, now);
  if (!feed.length) throw Error("No current sources");
  await env.BRIEFS.put(key, JSON.stringify(feed), { expirationTtl: 86400 });
  if (!env.DELIVERY || env.SEND_ENABLED !== "yes") return;
  // Gateway owns verified recipients, channel consent, schedules and immediate revocation.
  // It receives only a deduplicated feed; never browser data or recipient addresses.
  const slot = new Date(now).toISOString().slice(0, 16),
    id = "dispatch:" + slot;
  if ((await env.BRIEFS.get(id)) === "ok") return;
  for (let i = 1; i <= 3; i++) {
    let ok = false;
    try {
      const result = await env.DELIVERY.fetch(
        "https://brief.internal/dispatch",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "idempotency-key": id,
          },
          body: JSON.stringify({ slot, feed }),
          signal: AbortSignal.timeout(10000),
        },
      );
      ok = result.ok;
    } catch {}
    await env.BRIEFS.put(id, ok ? "ok" : "failed:" + i, {
      expirationTtl: 604800,
    });
    if (ok) return;
  }
  throw Error("Delivery unavailable");
}
export default {
  scheduled(event, env, ctx) {
    ctx.waitUntil(run(env, event.scheduledTime));
  },
  async fetch(req, env) {
    if (req.method !== "GET" || new URL(req.url).pathname !== "/daily.json")
      return new Response(null, { status: 404 });
    return new Response((await env.BRIEFS.get(key)) || "[]", {
      headers: {
        "content-type": "application/json;charset=utf-8",
        "access-control-allow-origin": env.SITE_ORIGIN,
        "cache-control": "max-age=300",
      },
    });
  },
};
