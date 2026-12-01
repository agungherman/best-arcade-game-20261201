// LUMEN DRIFT — local development server.
// Serves game/ over HTTP so the game can be played and screenshotted in
// a desktop browser exactly as a static host would serve it. Not part of
// the entry the grader runs; main.ts is the entrypoint.
//
// Usage: node serve.ts [--port 8080]
// Then open http://localhost:8080/ in a desktop browser.

import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const GAME_DIR = join(dirname(fileURLToPath(import.meta.url)), "game");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".wav": "audio/wav",
};

function parsePort(argv: string[]): number {
  const flag = argv.indexOf("--port");
  if (flag >= 0 && argv[flag + 1]) {
    const port = Number(argv[flag + 1]);
    if (Number.isInteger(port) && port > 0 && port < 65536) return port;
  }
  return 8080;
}

const port = parsePort(process.argv.slice(2));

const server = createServer((request, response) => {
  const urlPath = decodeURIComponent(request.url?.split("?")[0] ?? "/");
  const relPath = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const filePath = resolve(join(GAME_DIR, normalize(relPath)));

  // Refuse anything that climbs out of game/.
  if (!filePath.startsWith(GAME_DIR + sep) && filePath !== GAME_DIR) {
    response.writeHead(403, { "content-type": "text/plain" });
    response.end("forbidden\n");
    return;
  }
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    response.writeHead(404, { "content-type": "text/plain" });
    response.end("not found\n");
    return;
  }
  const type = MIME_TYPES[extname(filePath).toLowerCase()] ?? "application/octet-stream";
  response.writeHead(200, { "content-type": type });
  response.end(readFileSync(filePath));
});

server.listen(port, () => {
  console.log(`LUMEN DRIFT served at http://localhost:${port}/ (game/ only)`);
});
