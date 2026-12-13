// 寄送試算紀錄的後端（web/api/send-result.js、web/api/_lib/mail-report.js，2026-12-13）
// 需要先在 web/ 執行 npm install（nodemailer）；測試不會真的寄信，寄送物件以假物件取代。
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import app, { computeWith } from "./load-app.js";
import { MODELS, ASSETS, validEmail, cleanName, validateReport, buildMail, taipeiDay, MAX_GOALS } from "../web/api/_lib/mail-report.js";
import { createHandler, smtpTransport } from "../web/api/send-result.js";

/** 仿照前端 buildMailReport() 從 compute() 結果組出報告 */
function reportFrom(s, journey = null) {
  const R = computeWith(s);
  return {
    age: s.age, fcf: R.FCF, sr: R.SR, nw: R.NW, assetsTotal: R.assetsTotal, liabTotal: R.liabTotal, efMonths: s.efMonths, efGap: R.efGap,
    goals: R.goals.map((g, i) => ({ name: g.name, age: s.age + g.years, gt: g.GT, need: R.funding.items[i].need, give: R.funding.items[i].give, rate: R.funding.items[i].rate })),
    totalC: R.totalC, rec: R.rec, level: R.level, investable: R.investable, journey, prev: null
  };
}
const base = () => app.clone(app.DEFAULTS);
const JOURNEY = { marry: "yes", marryAge: 32, child: "done", childAge: null, childNow: 3, house: "buy", houseAge: 38, county: "臺中市", retireAge: 65 };

describe("與前端一致", () => {
  test("MODELS、ASSETS 名稱與比例和 web/js/app.js 相同", () => {
    const plain = (x) => JSON.parse(JSON.stringify(x));   // app 在 vm 沙盒裡，物件原型不同
    assert.deepEqual(MODELS, plain(app.MODELS.map((m) => ({ name: m.name, w: m.w }))));
    assert.deepEqual(ASSETS, plain(app.ASSETS.map((a) => ({ key: a.key, name: a.name }))));
  });
});

describe("輸入驗證", () => {
  test("信箱：單一地址才接受", () => {
    assert.equal(validEmail(" someone@example.com "), "someone@example.com");
    for (const bad of ["", "a@b", "a b@example.com", "a@example.com,b@example.com", "a@example.com\nBcc:x@y.com", "a..b@example.com", 123, null, "x".repeat(250) + "@a.com"])
      assert.equal(validEmail(bad), null, String(bad));
  });
  test("目標名稱：去掉網址、角括號與控制字元，限 30 字", () => {
    assert.equal(cleanName("購屋頭期款"), "購屋頭期款");
    assert.equal(cleanName("點這裡 https://evil.example/x 領獎"), "點這裡 領獎");
    assert.equal(cleanName("看 www.evil.com 吧"), "看 吧");
    assert.equal(cleanName("evil.co 優惠"), "優惠");
    assert.equal(cleanName("<b>a</b>"), "b a /b");
    assert.equal(cleanName("年報酬 2.5% 目標"), "年報酬 2.5% 目標");
    assert.equal(cleanName("字".repeat(40)).length, 30);
    assert.equal(cleanName(""), "未命名");
  });
  test("預設範例與旅程報告可通過驗證", () => {
    const r = validateReport(reportFrom(base(), JOURNEY));
    assert.equal(r.goals.length, 3);
    assert.deepEqual(r.journey, JOURNEY);
  });
  test("不合格的報告丟出 bad_report", () => {
    const ok = reportFrom(base());
    const cases = [null, [], { ...ok, fcf: "1000" }, { ...ok, fcf: NaN }, { ...ok, level: 5 }, { ...ok, age: 10 },
      { ...ok, goals: Array(MAX_GOALS + 1).fill(ok.goals[0]) }, { ...ok, goals: [1] }, { ...ok, journey: "x" }];
    for (const c of cases) assert.throws(() => validateReport(c), (e) => e.code === "bad_report");
  });
  test("只保留允許的欄位，旅程未知代碼與縣市改為 null", () => {
    const r = validateReport({ ...reportFrom(base(), { ...JOURNEY, marry: "maybe", county: "<script>" }), extra: "x" });
    assert.equal(r.extra, undefined); assert.equal(r.journey.marry, null); assert.equal(r.journey.county, null);
  });
});

describe("信件內容", () => {
  test("含旅程選擇、目標達成率、配置與免責說明；HTML 有跳脫", () => {
    const s = base(); s.goals[0].name = "A&B <小屋>";
    const m = buildMail(validateReport(reportFrom(s, JOURNEY)), "2026-12-13");
    assert.match(m.subject, /2026-12-13/);
    for (const t of ["打算 32 歲結婚", "已經有孩子（現在 3 歲）", "38 歲在臺中市買房", "預計 65 歲退休", "達成率", "配置比例", "教學假設", "不會保存"])
      assert.ok(m.text.includes(t), t);
    assert.ok(m.html.includes("A&amp;B"), "& 跳脫");
    assert.ok(!m.html.includes("<小屋>") && !m.html.includes("&lt;小屋&gt;"), "角括號已在名稱清理時移除");
  });
  test("沒有玩旅程時不出現旅程段落", () => {
    const m = buildMail(validateReport(reportFrom(base())), "2026-12-13");
    assert.ok(!m.text.includes("人生旅程的選擇"));
  });
  test("台灣日期", () => { assert.equal(taipeiDay(new Date("2026-12-12T17:00:00Z")), "2026-12-13"); });
});

// ---- API ----
function call(handler, { method = "POST", headers = {}, body } = {}) {
  const res = { statusCode: 0, headers: {}, body: "", setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b) { this.body = b; } };
  const req = { method, headers: { "content-type": "application/json", host: "lab.example", ...headers }, body, socket: { remoteAddress: "1.2.3.4" } };
  return handler(req, res).then(() => ({ status: res.statusCode, json: res.body ? JSON.parse(res.body) : null }));
}
const ENV = { SMTP_USER: "login@smtp-brevo.example", SMTP_PASS: "test-only", MAIL_FROM: "sender@example.com" };
function setup(opts = {}) {
  const sent = [];
  const handler = createHandler({ env: ENV, getTransport: () => ({ sendMail: async (m) => { if (opts.fail) throw Object.assign(new Error("x"), { code: "EAUTH" }); sent.push(m); } }), ...opts });
  return { handler, sent };
}
const good = () => ({ email: "player@example.com", consent: true, report: reportFrom(base(), JOURNEY), website: "" });

describe("POST /api/send-result", () => {
  test("成功：寄給玩家信箱，寄件者為環境變數帳號", async () => {
    const { handler, sent } = setup();
    const r = await call(handler, { body: good() });
    assert.equal(r.status, 200); assert.equal(r.json.ok, true);
    assert.equal(sent.length, 1); assert.equal(sent[0].to, "player@example.com"); assert.equal(sent[0].from.address, ENV.MAIL_FROM);
    assert.ok(sent[0].text.includes("人生旅程的選擇"));
  });
  test("JSON 字串形式的 body 也可以", async () => {
    const { handler, sent } = setup();
    assert.equal((await call(handler, { body: JSON.stringify(good()) })).status, 200); assert.equal(sent.length, 1);
  });
  test("拒絕：非 POST、非 JSON、別的網站、未同意、信箱錯誤、報告錯誤、太大", async () => {
    const { handler, sent } = setup();
    assert.equal((await call(handler, { method: "GET" })).status, 405);
    assert.equal((await call(handler, { headers: { "content-type": "text/plain" }, body: good() })).status, 415);
    assert.equal((await call(handler, { headers: { origin: "https://evil.example" }, body: good() })).status, 403);
    assert.equal((await call(handler, { headers: { origin: "https://lab.example" }, body: good() })).status, 200);
    assert.equal((await call(handler, { body: { ...good(), consent: "yes" } })).json.error, "consent");
    assert.equal((await call(handler, { body: { ...good(), email: "a@b" } })).json.error, "email");
    assert.equal((await call(handler, { body: { ...good(), report: { ...good().report, nw: "x" } } })).json.error, "bad_report");
    assert.equal((await call(handler, { body: "{" })).json.error, "bad_json");
    assert.equal((await call(handler, { body: { ...good(), pad: "x".repeat(30000) } })).status, 413);
    assert.equal(sent.length, 1);
  });
  test("防機器人欄位有值：回成功但不寄", async () => {
    const { handler, sent } = setup();
    const r = await call(handler, { body: { ...good(), website: "http://spam" } });
    assert.equal(r.status, 200); assert.equal(sent.length, 0);
  });
  test("同一個 IP 10 分鐘內第 4 封回 429，過了 10 分鐘恢復", async () => {
    let t = 1e12; const { handler, sent } = setup({ now: () => t });
    for (let i = 0; i < 3; i++) assert.equal((await call(handler, { body: good() })).status, 200);
    assert.equal((await call(handler, { body: good() })).json.error, "rate");
    assert.equal((await call(handler, { body: good(), headers: { "x-forwarded-for": "5.6.7.8" } })).status, 200);
    t += 10 * 60 * 1000 + 1;
    assert.equal((await call(handler, { body: good() })).status, 200);
    assert.equal(sent.length, 5);
  });
  test("未設定寄件帳號回 503；寄送失敗回 502，log 不含信箱", async () => {
    const h1 = createHandler({ env: {}, getTransport: () => ({ sendMail: async () => {} }) });
    assert.equal((await call(h1, { body: good() })).json.error, "not_configured");
    const { handler } = setup({ fail: true });
    const logs = []; const orig = console.error; console.error = (...a) => logs.push(a.join(" "));
    try { assert.equal((await call(handler, { body: good() })).json.error, "send_failed"); } finally { console.error = orig; }
    assert.ok(logs.length === 1 && !logs[0].includes("player@example.com"));
  });
});

describe("Brevo SMTP 設定", () => {
  test("預設 smtp-relay.brevo.com:587（STARTTLS），可用環境變數改主機與埠", () => {
    const a = smtpTransport({ SMTP_USER: "u", SMTP_PASS: "p" }).options;
    assert.equal(a.host, "smtp-relay.brevo.com"); assert.equal(a.port, 587); assert.equal(a.secure, false); assert.equal(a.auth.user, "u");
    const b = smtpTransport({ SMTP_USER: "u", SMTP_PASS: "p", SMTP_HOST: "smtp.example.com", SMTP_PORT: "465" }).options;
    assert.equal(b.host, "smtp.example.com"); assert.equal(b.port, 465); assert.equal(b.secure, true);
  });
  test("缺 SMTP_USER、SMTP_PASS 或 MAIL_FROM 不合格時回 503", async () => {
    for (const env of [{ ...ENV, SMTP_USER: "" }, { ...ENV, SMTP_PASS: undefined }, { ...ENV, MAIL_FROM: "not-an-email" }]) {
      const h = createHandler({ env, getTransport: () => ({ sendMail: async () => {} }) });
      assert.equal((await call(h, { body: good() })).json.error, "not_configured");
    }
  });
});
