const ttlSeconds = 30;
const maxMemoryPages = 24;
const recent = new Map();
const pending = new Map();

function isFresh(page) {
  return page?.expiresAt > Date.now() && Array.isArray(page.rows);
}

async function loadRows(cache, key, read) {
  const request = new Request(key);
  let page;
  try {
    const response = await cache.match(request);
    if (response?.ok) page = await response.json();
  } catch { /* A missing cache uses D1. */ }

  if (!isFresh(page)) {
    page = { rows: await read(), expiresAt: Date.now() + ttlSeconds * 1000 };
    try {
      await cache.put(request, Response.json(page, { headers: { "Cache-Control": `public, max-age=${ttlSeconds}` } }));
    } catch { /* Cache storage is optional even when D1 is available. */ }
  }
  if (recent.size >= maxMemoryPages) recent.delete(recent.keys().next().value);
  recent.set(key, page);
  return page.rows;
}

export async function readPublicScoreRows(origin, offset, pageSize, read) {
  const cache = globalThis.caches?.default;
  if (!cache || offset % pageSize !== 0 || offset > 10 * pageSize) return read();

  // Bound cache keys to the standard pages used by the game and its public snapshot.
  const key = `${origin}/_leaderboard-cache/scores-v1/${pageSize}/${offset}`;
  const cached = recent.get(key);
  if (isFresh(cached)) return cached.rows;
  recent.delete(key);

  // Share plain rows, never Request or Response objects, across requests in this isolate.
  if (pending.has(key)) return pending.get(key);
  const lookup = loadRows(cache, key, read);
  pending.set(key, lookup);
  try { return await lookup; }
  finally { pending.delete(key); }
}
