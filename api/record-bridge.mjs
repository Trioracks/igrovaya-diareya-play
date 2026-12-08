function connectToGame(gameOrigin) {
  const allowedPath = /^(?:events|scores(?:\?(?:offset=\d+|preview=1|rules=1|run=[\da-f-]+))?)$/i;
  const game = window.parent;
  if (game === window) return;
  window.addEventListener("message", async event => {
    if (event.origin !== gameOrigin || event.source !== game) return;
    const request = event.data;
    const port = event.ports[0];
    if (request?.type !== "leaderboard-request" || !Number.isSafeInteger(request.id) ||
        !port || typeof request.path !== "string" || !allowedPath.test(request.path)) return;
    if (request.payload && request.path === "scores?rules=1") return;
    const options = { credentials: "omit" };
    if (request.payload) {
      options.method = "POST";
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(request.payload);
    }
    let response;
    try {
      const result = await fetch("/api/" + request.path, options);
      const retryAfter = result.headers.get("Retry-After");
      response = { status: result.status, body: await result.json(), ...(retryAfter && { retryAfter }) };
    } catch { response = { status: 503, body: { error: "Leaderboard unavailable" } }; }
    port.postMessage({ id: request.id, ...response });
    port.close();
  });
  game.postMessage({ type: "leaderboard-ready" }, gameOrigin);
}

export function recordBridge(gameOrigin) {
  const nonce = crypto.randomUUID();
  const origin = new URL(gameOrigin).origin;
  const script = "(" + connectToGame.toString() + ")(" + JSON.stringify(origin) + ");";
  return new Response(`<!doctype html><meta charset="utf-8"><title>Leaderboard</title><script nonce="${nonce}">${script}</script>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors ${origin}; base-uri 'none'; form-action 'none'`,
      "Referrer-Policy": "no-referrer",
    },
  });
}
