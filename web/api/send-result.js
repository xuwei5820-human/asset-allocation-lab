// POST /api/send-result：把試算紀錄寄到玩家輸入的信箱（Vercel serverless function）。
// 寄信走 Brevo 的 SMTP relay（2026-12-13 由 Gmail 改為 Brevo）。帳號放在 Vercel 環境變數，不寫進程式碼：
//   SMTP_USER＝Brevo 的 SMTP 登入帳號（Brevo 後台 SMTP & API 頁面上的 Login）
//   SMTP_PASS＝Brevo 的 SMTP 金鑰（不是 API 金鑰，也不是 Brevo 登入密碼）
//   MAIL_FROM＝在 Brevo 驗證過的寄件信箱
//   SMTP_HOST、SMTP_PORT 可省略，預設 smtp-relay.brevo.com:587
// 目前（2026-12-13）Brevo 的 SMTP 還沒啟用，先用既有 Gmail：SMTP_HOST＝smtp.gmail.com、SMTP_PORT＝465、
//   SMTP_USER 與 MAIL_FROM＝該 Gmail 地址、SMTP_PASS＝Gmail 應用程式密碼（需先開兩步驟驗證）。換服務只改環境變數。
// 測試時以 getTransport 傳入假的寄送物件。
// 不保存信箱與試算內容，也不把它們寫進 log。
import nodemailer from "nodemailer";
import { validEmail, validateReport, buildMail, taipeiDay } from "./_lib/mail-report.js";

const MAX_BODY = 20000;                 // 位元組
const WINDOW_MS = 10 * 60 * 1000;       // 同一個 IP 10 分鐘內最多 3 封
const PER_IP = 3;
const PER_INSTANCE_HOUR = 60;           // 單一執行個體每小時上限（serverless 可能有多個執行個體，只是粗略保護；Brevo 免費方案本身也有每日上限）

/** 依環境變數建立 SMTP 寄送物件（預設 Brevo） */
export function smtpTransport(env) {
  const t = (v) => (typeof v === "string" ? v.trim() : v);
  const port = Number(t(env.SMTP_PORT)) || 587;
  return nodemailer.createTransport({
    host: t(env.SMTP_HOST) || "smtp-relay.brevo.com", port, secure: port === 465,
    // Gmail 應用程式密碼顯示時每 4 碼有空格，貼上時常一起帶入，這裡一律去掉
    auth: { user: t(env.SMTP_USER), pass: typeof env.SMTP_PASS === "string" ? env.SMTP_PASS.replace(/\s+/g, "") : env.SMTP_PASS },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000
  });
}

export function createHandler({ getTransport, env = process.env, now = () => Date.now() } = {}) {
  const hits = new Map();               // ip → 時間戳記陣列（只存在記憶體，執行個體回收就消失）
  let hour = [];
  return async function handler(req, res) {
    const send = (status, body) => {
      res.statusCode = status;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.end(JSON.stringify(body));
      console.log("send-result:", status, body.ok ? "ok" : body.error);   // 只記結果代碼，方便在 Vercel 查問題
    };
    if (req.method !== "POST") { res.setHeader("Allow", "POST"); return send(405, { ok: false, error: "method" }); }
    const ct = String(req.headers["content-type"] || "");
    if (!ct.includes("application/json")) return send(415, { ok: false, error: "content_type" });
    // 只接受同網站送出的請求（瀏覽器會帶 Origin）
    const origin = req.headers.origin, host = req.headers["x-forwarded-host"] || req.headers.host;
    if (origin) { try { if (new URL(origin).host !== host) return send(403, { ok: false, error: "origin" }); } catch (e) { return send(403, { ok: false, error: "origin" }); } }

    let body = req.body;
    if (typeof body === "string" || Buffer.isBuffer(body)) {
      if (body.length > MAX_BODY) return send(413, { ok: false, error: "too_large" });
      try { body = JSON.parse(String(body)); } catch (e) { return send(400, { ok: false, error: "bad_json" }); }
    }
    if (body == null || typeof body !== "object") return send(400, { ok: false, error: "bad_json" });
    if (JSON.stringify(body).length > MAX_BODY) return send(413, { ok: false, error: "too_large" });

    // 防機器人欄位：真人看不到，填了就當作成功但不寄
    if (body.website) return send(200, { ok: true });
    if (body.consent !== true) return send(400, { ok: false, error: "consent" });
    const to = validEmail(body.email);
    if (!to) return send(400, { ok: false, error: "email" });
    let report;
    try { report = validateReport(body.report); } catch (e) { return send(400, { ok: false, error: "bad_report" }); }

    const t = now();
    const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "").split(",")[0].trim() || "unknown";
    const list = (hits.get(ip) || []).filter((x) => t - x < WINDOW_MS);
    hour = hour.filter((x) => t - x < 3600 * 1000);
    if (list.length >= PER_IP || hour.length >= PER_INSTANCE_HOUR) return send(429, { ok: false, error: "rate" });

    if (!env.SMTP_USER || !env.SMTP_PASS || !validEmail(env.MAIL_FROM)) return send(503, { ok: false, error: "not_configured" });
    const mail = buildMail(report, taipeiDay(new Date(t)));
    try {
      const tr = (getTransport || smtpTransport)(env);
      await tr.sendMail({ from: { name: "資產配置實驗室", address: env.MAIL_FROM.trim() }, to, subject: mail.subject, text: mail.text, html: mail.html });
    } catch (e) {
      // 只記錯誤代碼（如 EAUTH 535、ETIMEDOUT），不記信箱、密碼與內容
      console.error("send-result: 寄送失敗", [e && e.code, e && e.responseCode, e && e.command].filter(Boolean).join(" ") || "unknown");
      return send(502, { ok: false, error: "send_failed" });
    }
    list.push(t); hits.set(ip, list); hour.push(t);
    return send(200, { ok: true });
  };
}

export default createHandler();
