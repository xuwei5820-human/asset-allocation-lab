// 本機預覽用的靜態伺服器：以專案根目錄為根，http://localhost:5178/web/index.html
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, normalize, extname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".mp3": "audio/mpeg", ".webp": "image/webp" };
createServer(async (req, res) => {
  const p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([\/])+/, "");
  if (p.startsWith("..")) { res.writeHead(403).end(); return; }
  try { const b = await readFile(join(ROOT, p && p !== "." ? p : "web/index.html")); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }).end(b); }
  catch { res.writeHead(404).end("not found"); }
}).listen(+process.env.PORT || 5178, function () { console.log("http://localhost:" + this.address().port + "/web/index.html"); });   // PORT 可覆寫（多個工作區同時預覽）
