import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { extname, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";
import worker from "./worker.mjs";
import { openDatabase } from "./local-db.mjs";

const port = Number(process.env.LEADERBOARD_PORT || 8787);
const host = "127.0.0.1";
const origin = "http://" + host + ":" + port;
const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const sql = new DatabaseSync(process.env.LEADERBOARD_DB || fileURLToPath(new URL("./pilot.sqlite", import.meta.url)));
sql.exec(await readFile(new URL("./migrations/0001.sql", import.meta.url), "utf8"));
const env = { DB: openDatabase(sql), ALLOWED_ORIGIN: process.env.LEADERBOARD_ALLOWED_ORIGIN || origin };
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".mp3": "audio/mpeg", ".wav": "audio/wav",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml",
  ".mp4": "video/mp4", ".webm": "video/webm", ".ogg": "audio/ogg",
  ".ttf": "font/ttf", ".woff": "font/woff", ".woff2": "font/woff2" };

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    if (url.pathname === "/leaderboard-config.js" && req.method === "GET") {
      const apiOrigin = JSON.stringify(process.env.LEADERBOARD_PAGE_API || "");
      res.writeHead(200, { "Content-Type": types[".js"] }).end("globalThis.LeaderboardApiOrigin = " + apiOrigin + ";");
      return;
    }
    if (["/api/scores", "/api/events", "/api/record-bridge", "/records", "/records/submit"].includes(url.pathname)) {
      const request = new Request(url, { method: req.method, headers: req.headers,
        ...(req.method === "POST" ? { body: req, duplex: "half" } : {}) });
      const response = await worker.fetch(request, env);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    const file = resolve(root, "." + decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
    const extension = extname(file);
    if (!file.startsWith(root + sep) || file.slice(root.length + 1).startsWith("api" + sep) ||
        !types[extension] || !["GET", "HEAD"].includes(req.method)) {
      res.writeHead(404).end();
      return;
    }
    const data = await readFile(file);
    res.setHeader("Content-Type", types[extension]);
    res.setHeader("Accept-Ranges", "bytes");
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || "");
    if (range) {
      const start = Number(range[1]);
      const end = Math.min(range[2] ? Number(range[2]) : data.length - 1, data.length - 1);
      if (start > end) {
        res.writeHead(416, { "Content-Range": "bytes */" + data.length }).end();
        return;
      }
      res.writeHead(206, { "Content-Range": "bytes " + start + "-" + end + "/" + data.length,
        "Content-Length": end - start + 1 });
      res.end(req.method === "HEAD" ? undefined : data.subarray(start, end + 1));
      return;
    }
    res.writeHead(200, { "Content-Length": data.length });
    res.end(req.method === "HEAD" ? undefined : data);
  } catch (error) {
    res.writeHead(error.code === "ENOENT" ? 404 : 500).end();
  }
}).listen(port, host, () => console.log("Game:", origin));
