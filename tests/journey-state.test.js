// 人生旅程模式的資料層（計畫書 v0.4 §8.2–8.6）：統計預設年齡、gender、S.journey 與目標 src 的驗證
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import app, { computeWith } from "./load-app.js";

const J = (x) => JSON.stringify(x);

describe("統計預設年齡（§8.3）", () => {
  test("男 33／33／62、女 31／31／61、不想透露 32／32／61；不合法性別視為不想透露", () => {
    const d = (g) => { const x = app.lifeDefaults(g); return [x.marry, x.child, x.retire].join(","); };
    assert.equal(d("m"), "33,33,62"); assert.equal(d("f"), "31,31,61"); assert.equal(d("x"), "32,32,61"); assert.equal(d("??"), "32,32,61");
  });
  test("通膨預設＝近五年 CPI 平均 2.25%", () => { assert.equal(app.LIFE_STATS.cpi5, 2.25); assert.equal(app.DEFAULTS.inflation, 2.25); });
});

describe("gender 與 journey 驗證", () => {
  test("預設：gender＝x，journey 全為初始值", () => {
    const s = app.normalize({});
    assert.equal(s.gender, "x");
    assert.equal(J(s.journey), J(app.JOURNEY_DEFAULTS));
  });
  test("合法的 journey 原樣保留", () => {
    const j = { marry: "done", marryAge: null, child: "done", childAge: null, childNow: 5, house: "buy", houseAge: 38, retireAge: 62,
      seed: 123456, eventCount: 3, events: [{ id: "E1", age: 35, choice: "useEF", ok: false, applied: false }], prev: null, step: 7, answered: ["income", "w1"] };
    assert.equal(J(app.normalizeJourney(j)), J(j));
  });
  test("marryAge 只有在「打算結婚」時才保留，並夾在 18–70 的整數（B5）", () => {
    assert.equal(app.normalizeJourney({ marry: "yes", marryAge: 33 }).marryAge, 33);
    assert.equal(app.normalizeJourney({ marry: "yes", marryAge: 33.6 }).marryAge, 34);
    assert.equal(app.normalizeJourney({ marry: "yes", marryAge: 99 }).marryAge, 70);
    assert.equal(app.normalizeJourney({ marry: "yes", marryAge: "abc" }).marryAge, null);
    for (const m of ["no", "done", null, "hack"]) assert.equal(app.normalizeJourney({ marry: m, marryAge: 33 }).marryAge, null);
  });
  test("舊存檔沒有 marryAge 時補成 null，其餘旅程欄位不變", () => {
    const j = app.normalizeJourney({ marry: "yes", childAge: 32, house: "buy", houseAge: 36, step: 7 });
    assert.equal(j.marryAge, null); assert.equal(j.childAge, 32); assert.equal(j.houseAge, 36); assert.equal(j.step, 7);
  });
  test("childNow 只有在「已經有孩子」時才保留（§8.4）", () => {
    assert.equal(app.normalizeJourney({ child: "yes", childNow: 5 }).childNow, null);
    assert.equal(app.normalizeJourney({ child: "done", childNow: 40 }).childNow, 30);
  });
  test("eventCount 只接受 1–3 的整數，其他值改回 2（§8.5）", () => {
    for (const v of [0, 4, 1.5, "2", null, NaN]) assert.equal(app.normalizeJourney({ eventCount: v }).eventCount, 2);
    for (const v of [1, 2, 3]) assert.equal(app.normalizeJourney({ eventCount: v }).eventCount, v);
  });
  test("step 可為 0–10 或 \"skipped\"（§8.6）", () => {
    assert.equal(app.normalizeJourney({ step: "skipped" }).step, "skipped");
    assert.equal(app.normalizeJourney({ step: 99 }).step, 10);
    assert.equal(app.normalizeJourney({ step: "x" }).step, 0);
  });
  test("事件只保留 E1–E6，最多 3 個", () => {
    const e = app.normalizeJourney({ events: [{ id: "E9" }, { id: "E1" }, { id: "E2" }, { id: "E3" }, { id: "E4" }] }).events;
    assert.equal(e.map((x) => x.id).join(","), "E1,E2,E3");
  });
  test("上一局 prev 保留當時的旅程選擇，但其中的 prev 清空，不會一層層巢狀", () => {
    const p = app.normalizeJourney({ prev: { income: 70000, journey: { marry: "yes", prev: { income: 1, journey: { prev: { income: 2 } } } } } }).prev;
    assert.equal(p.income, 70000);
    assert.equal(p.journey.marry, "yes");
    assert.equal(p.journey.prev, null);
  });
  test("目標 src 只接受 marry／child／house／retire（§8.6）", () => {
    const g = app.normalize({ goals: [{ name: "a", src: "marry" }, { name: "b", src: "hack" }, { name: "c" }] }).goals;
    assert.equal(g[0].src, "marry"); assert.equal("src" in g[1], false); assert.equal("src" in g[2], false);
  });
  test("compute() 不讀 journey、gender：任意改動都不影響計算結果", () => {
    fc.assert(fc.property(fc.constantFrom("m", "f", "x"), fc.integer({ min: 0, max: 10 }), (gender, step) => {
      const a = app.clone(app.DEFAULTS), b = app.clone(app.DEFAULTS);
      b.gender = gender; b.journey.step = step; b.journey.marry = "yes";
      assert.equal(J(computeWith(a).funding), J(computeWith(b).funding));
      assert.equal(computeWith(a).rec, computeWith(b).rec);
    }));
  });
});
