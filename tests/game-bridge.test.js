// 3D 人生旅程主問題與正式資料的對應（D-2026-12-13-05，M1）
import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import app from "./load-app.js";

const fresh = () => app.normalize(app.clone(app.DEFAULTS));

test("必要開銷拆成伙食、固定、醫藥：三項加總恰好等於總額，且都不為負", () => {
  fc.assert(fc.property(fc.integer({ min: 0, max: 500000 }), (t) => {
    const o = app.splitEssential(t);
    assert.equal(o.food + o.fixed + o.medical, t);
    assert.ok(o.food >= 0 && o.fixed >= 0 && o.medical >= 0);
  }));
});

test("範例必要開銷 28,500 拆回範例的 10,000／16,000／2,500", () => {
  assert.equal(JSON.stringify(app.splitEssential(28500)), JSON.stringify({ food: 10000, fixed: 16000, medical: 2500 }));
});

test("寫入必要開銷後，compute 的必要生活費（預備金口徑）等於輸入的總額", () => {
  const s = fresh();
  assert.ok(app.gameApplyBasic(s, "essential", 40000));
  app.setState(s);
  const R = app.compute();
  assert.equal(R.essential3, 40000);
  assert.equal(app.gameValues(s).essential, 40000);
});

test("數字類主問題寫到對應欄位；彈性開銷只改 flexible", () => {
  const s = fresh();
  app.gameApplyBasic(s, "income", 62000);
  app.gameApplyBasic(s, "cash", 800000);
  app.gameApplyBasic(s, "flexible", 12000);
  app.gameApplyBasic(s, "efMonths", 9);
  app.gameApplyBasic(s, "w1", 4);
  assert.equal(s.income, 62000);
  assert.equal(s.a_cash, 800000);
  assert.equal(s.flexible, 12000);
  assert.equal(s.food + s.fixed + s.medical, 28500);
  assert.equal(s.efMonths, 9);
  assert.equal(s.answers.w1, 4);
  assert.equal(s.pick, null);
});

test("不合法的值不寫入（負數、超出範圍、非數字、未知欄位）", () => {
  const s = fresh(), before = JSON.stringify(s);
  for (const [k, v] of [["income", -1], ["cash", NaN], ["efMonths", 2], ["efMonths", 13], ["w1", 5], ["w1", 1.5], ["essential", "30000"], ["age", 30], ["marry", "yes"]])
    assert.equal(app.gameApplyBasic(s, k, v), false, k + "=" + v);
  assert.equal(JSON.stringify(s), before);
});

test("範例值：與 DEFAULTS 一致，退休年齡依性別取勞保平均請領年齡", () => {
  const d = app.gameDefaults("f");
  assert.equal(d.income, app.DEFAULTS.income);
  assert.equal(d.cash, app.DEFAULTS.a_cash);
  assert.equal(d.essential, 28500);
  assert.equal(d.w1, app.DEFAULTS.answers.w1);
  assert.equal(d.retireAge, app.lifeDefaults("f").retire);
});

test("答過的紀錄：固定順序、不重複、只收合法代號；存檔驗證同樣規則", () => {
  const s = fresh();
  app.gameMark(s, "w1"); app.gameMark(s, "income"); app.gameMark(s, "w1"); app.gameMark(s, "bogus");
  assert.equal(JSON.stringify(s.journey.answered), JSON.stringify(["income", "w1"]));
  const j = app.normalizeJourney({ answered: ["w1", "x", "income", "income", 3] });
  assert.equal(JSON.stringify(j.answered), JSON.stringify(["income", "w1"]));
  assert.equal(JSON.stringify(app.normalizeJourney({}).answered), JSON.stringify([]));
  assert.equal(JSON.stringify(app.normalizeJourney({ answered: "income" }).answered), JSON.stringify([]));
});

test("舊存檔（沒有 answered）載入後補成空陣列，其他欄位不變", () => {
  const old = app.clone(app.DEFAULTS); delete old.journey.answered; old.journey.marry = "yes";
  const s = app.normalize(old);
  assert.equal(JSON.stringify(s.journey.answered), JSON.stringify([]));
  assert.equal(s.journey.marry, "yes");
});
