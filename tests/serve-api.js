// 本機預覽（含寄信 API 模擬）：以 web/ 為根，http://localhost:5179/
// /api/send-result 走真正的 web/api/send-result.js 驗證流程，但寄送換成假物件：不會真的寄信，只把信件主旨與內文印在主控台。
// 需要先在 web/ 執行 npm install。正式寄信請部署到 Vercel 並設定 SMTP_USER、SMTP_PASS、MAIL_FROM（Brevo）。
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, normalize, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHandler } from "../web/api/send-result.js";

const ROOT = fileURLToPath(new URL("../web/", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8" };
const api = createHandler({
  env: { SMTP_USER: "mock", SMTP_PASS: "mock", MAIL_FROM: "preview@example.com" },
  getTransport: () => ({ sendMail: async (m) => console.log("[模擬寄信] to=" + m.to + "\n" + m.subject + "\n" + m.text + "\n") })
});

createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  if (path === "/api/send-result") {
    const chunks = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > 50000) { res.writeHead(413).end(); return; } chunks.push(c); }
    req.body = Buffer.concat(chunks).toString("utf8");
    return api(req, res);
  }
  const p = normalize(decodeURIComponent(path)).replace(/^([\/\\])+/, "") || "index.html";
  if (p.startsWith("..") || p.startsWith("api")) { res.writeHead(403).end(); return; }
  try { const b = await readFile(join(ROOT, p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }).end(b); }
  catch { res.writeHead(404).end("not found"); }
}).listen(5179, () => console.log("http://localhost:5179/"));
