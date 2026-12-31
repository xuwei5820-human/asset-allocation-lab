// 自訂 SEO 檢查表（滿分 100；配分於 2026-12-31 第一輪改檔前定案，三輪共用，不是 Google 的分數）
// 本機先開 tests/serve-api.js（http://localhost:5179）；沒附 Lighthouse JSON 時不計速度，滿分 75。
// 對抗方審查後修過判定漏洞（連線失敗、robots 擋全站、首頁 noindex），配分未改。
// 用法：node tests/seo/score.mjs <網址根目錄> [Lighthouse 手機版 JSON]
import { readFileSync } from "node:fs";
const BASE = process.argv[2].replace(/\/$/, ""), SITE = "https://asset-allocation-lab-sigma.vercel.app", KW = "資產配置小遊戲";
const get = async (p) => { try { const r = await fetch(BASE + p); return { ok: r.ok, status: r.status, x: r.headers.get("x-robots-tag") || "", t: await r.text() }; } catch { return { ok: false, status: 0, x: "", t: "" }; } };
const local = (u) => { try { return new URL(u, SITE + "/").href.replace(SITE, ""); } catch { return "/__bad"; } };
const home = await get("/");
if (!home.ok) { console.error("首頁讀不到，不計分"); process.exit(1); }
const html = home.t.replace(/<!--[\s\S]*?-->/g, "");
const tags = (n) => [...html.matchAll(new RegExp(`<${n}\\b[^>]*>`, "gi"))].map((m) => Object.fromEntries([...m[0].matchAll(/([\w:-]+)="([^"]*)"/g)].map((a) => [a[1].toLowerCase(), a[2]])));
const meta = (k) => tags("meta").find((m) => m.name === k || m.property === k)?.content || "";
if (/noindex/i.test(meta("robots") + home.x)) { console.error("首頁被設成 noindex，判定失敗"); process.exit(1); }
const link = (r) => tags("link").find((l) => (l.rel || "").split(" ").includes(r))?.href || "";
const text = (s) => s.replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi, "").replace(/<[^>]+>/g, "").replace(/\s+/g, "");
const block = (id) => html.match(new RegExp(`<section[^>]*id="${id}"[\\s\\S]*?</section>`))?.[0] || "";
const title = html.match(/<title>([^<]*)/)?.[1] || "", desc = meta("description");
const h1 = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => text(m[1]));
const [robots, map] = await Promise.all([get("/robots.txt"), get("/sitemap.xml")]);
const blocks = (p) => robots.t.split(/\r?\n/).some((l) => { const d = l.match(/^\s*disallow:\s*(\S+)/i)?.[1]; return d && p.startsWith(d.replace(/\*.*$/, "")); });
const ogImg = meta("og:image"), icon = link("icon");
const imgOk = ogImg && (await get(local(ogImg))).ok, iconOk = icon && (await get(local(icon))).ok;
let ld = []; try { ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => { const j = JSON.parse(m[1]); return j["@graph"] || [j]; }); } catch { ld = []; }
const app = ld.find((x) => [x["@type"]].flat().some((t) => /WebApplication|VideoGame/.test(t)));
const protos = await Promise.all(["daxian-graybox", "daxian-v02", "hero-3d", "journey-3d"].map((p) => get(`/prototypes/${p}.html`)));
const rows = [
  ["基礎", "標題含關鍵字且 15–35 字", 8, title.includes(KW) && title.length >= 15 && title.length <= 35],
  ["基礎", "描述含關鍵字且 50–120 字", 7, desc.includes(KW) && desc.length >= 50 && desc.length <= 120],
  ["基礎", "只有一個 H1", 5, h1.length === 1],
  ["基礎", "第一個 H1 含關鍵字", 4, !!h1[0]?.includes(KW)],
  ["基礎", "標準網址正確", 5, link("canonical") === SITE + "/"],
  ["基礎", "robots.txt 可讀並指向網站地圖", 4, robots.ok && !blocks("/") && robots.t.includes(SITE + "/sitemap.xml")],
  ["基礎", "網站地圖列出首頁", 4, map.ok && map.t.includes(`<loc>${SITE}/</loc>`)],
  ["基礎", "分享標題、描述、網址與圖片齊全", 5, !!(meta("og:title") && meta("og:description") && meta("og:url") && imgOk)],
  ["基礎", "網站圖示可讀", 3, !!iconOk],
  ["基礎", "結構化資料可解析並標明網頁應用程式", 5, !!(app?.name && app?.url)],
  ["內容", "首頁第一段含關鍵字", 5, text(html.match(/<p class="intro-lead">([\s\S]*?)<\/p>/)?.[1] || "").includes(KW)],
  ["內容", "靜態介紹（#about）至少 300 字", 8, text(block("about")).length >= 300],
  ["內容", "常見問題（#faq）至少 4 題", 8, (block("faq").match(/<(summary|h3)\b/g) || []).length >= 4],
  ["內容", "原型測試頁不收錄", 4, !blocks("/prototypes/") && protos.every((p) => p.status === 404 || p.status === 410 || p.ok && /<meta name="robots" content="noindex/.test(p.t))],
];
if (process.argv[3]) {
  const r = JSON.parse(readFileSync(process.argv[3])), a = r.audits, lcp = a["largest-contentful-paint"].numericValue, cls = a["cumulative-layout-shift"].numericValue;
  rows.push(["速度", "手機效能分數 × 0.15", 15, r.categories.performance.score], ["速度", "LCP ≤ 2.5 秒（≤ 4 秒得 40%）", 5, lcp <= 2500 ? 1 : lcp <= 4000 ? .4 : 0], ["速度", "CLS ≤ 0.1", 5, cls <= .1]);
}
let sum = 0, max = 0; const g = {};
for (const [c, n, p, v] of rows) { const s = Math.round(p * Number(v) * 10) / 10; sum += s; max += p; (g[c] ||= [0, 0])[0] += s; g[c][1] += p; console.log(`${s === p ? "✔" : "✘"} ${c} ${n} ${s}/${p}`); }
console.log(Object.entries(g).map(([k, [a, b]]) => `${k} ${Math.round(a * 10) / 10}/${b}`).join("｜"), `｜合計 ${Math.round(sum * 10) / 10}/${max}`);
