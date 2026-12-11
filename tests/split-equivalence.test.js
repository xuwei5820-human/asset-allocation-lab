// CP2：compute() 拆成 N1–N10 後，所有輸出與拆分前（fixtures/index_before_cp2.html）完全相同
import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import app, { loadApp } from "./load-app.js";
import { stateArb } from "./arbitraries.js";

const before = loadApp("./fixtures/index_before_cp2.html");
const run = (A, s) => { A.setState(JSON.parse(JSON.stringify(s))); return A.compute(); };
// 2026-12-11 起目標成本成長率跟著通膨（§8.1），舊版仍讀 goalGrowth：比對時讓舊版的 goalGrowth＝inflation
const runBefore = (s) => run(before, Object.assign({}, s, { goalGrowth: s.inflation }));
const FIELDS = ["Y", "E", "essential3", "FCF", "SR", "rm", "totalC", "assigned", "assetsTotal", "liabTotal", "NW",
  "financial", "essentialEF", "Lavail", "EFt", "efGap", "coverMonths", "efRatio", "c3", "c4", "dti", "cap", "will",
  "capL", "willL"];
// rec／level（決策 D-A：加 W3 上限）與 investable（決策 D-B：扣已備妥預備金）為刻意變更，改驗新公式

test("拆分前後每個欄位完全相等（含目標明細、問卷分數、衝擊損益）", () => {
  fc.assert(fc.property(stateArb, (s) => {
    const A = runBefore(s), B = run(app, s);
    for (const k of FIELDS) assert.ok(Object.is(A[k], B[k]), `${k}: ${A[k]} vs ${B[k]}`);
    assert.equal(B.rec, Math.min(A.rec, Math.max(0, B.w3L)));                     // 新 rec 只會比舊的更保守或相同
    assert.ok(Object.is(B.investable, Math.max(0, A.financial - A.assigned - Math.min(A.Lavail, A.EFt))));
    assert.ok(B.investable >= A.investable);                                       // 不再從現有投資扣預備金缺口
    assert.deepEqual([...B.capItems], [...A.capItems]);
    assert.deepEqual([...B.willItems], [...A.willItems]);
    assert.equal(B.goals.length, A.goals.length);
    A.goals.forEach((g, i) => { for (const k of ["GT", "fvP", "gap", "c", "n"]) assert.ok(Object.is(g[k], B.goals[i][k]), k); });
    app.MODELS.forEach((m) => assert.ok(Object.is(A.lossOf(m.w), B.lossOf(m.w))));
  }), { numRuns: 1000 });
});

test("compute(s) 不讀寫全域狀態：傳入的 s 不被修改", () => {
  fc.assert(fc.property(stateArb, (s) => {
    const copy = JSON.stringify(s);
    app.compute(s);
    assert.equal(JSON.stringify(s), copy);
  }));
});
