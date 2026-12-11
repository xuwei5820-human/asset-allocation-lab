// 2026-12-11 新增資料：縣市每坪均價、利率方案、學齡前育兒三檔
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import app, { computeWith } from "./load-app.js";

describe("縣市與利率資料", () => {
  test("21 個縣市（連江縣無資料），名稱不重複，每坪均價與負擔率都在合理範圍", () => {
    assert.equal(app.COUNTY_DATA.length, 21);
    assert.equal(new Set(app.COUNTY_DATA.map((c) => c.name)).size, 21);
    app.COUNTY_DATA.forEach((c) => {
      assert.ok(c.unit > 10 && c.unit < 100, c.name + " 每坪均價");
      assert.ok(c.burden > 20 && c.burden < 70, c.name + " 負擔率");
    });
    assert.equal(app.countyOf("臺北市").unit, 86.4);
    assert.equal(app.countyOf("連江縣"), null);
  });
  test("預設利率＝一般房貸方案 2.31%（央行 115/10）", () => {
    assert.equal(app.DEFAULTS.housing.rate, 2.31);
    assert.equal(app.RATE_PLANS.find((p) => p.id === "bank").rate, 2.31);
    assert.equal(app.RATE_PLANS.find((p) => p.id === "youth").rate, 1.775);
  });
  test("存檔中不在清單的縣市一律改回空字串（自訂）；合法縣市保留", () => {
    fc.assert(fc.property(fc.oneof(fc.string(), fc.integer(), fc.constant(null)), (c) => {
      const out = app.normalize({ housing: { county: c } });
      assert.ok(out.housing.county === "" || app.countyOf(out.housing.county));
    }));
    assert.equal(app.normalize({ housing: { county: "新北市" } }).housing.county, "新北市");
  });
  test("新青安利率比一般利率低，同條件下月付較低", () => {
    const s = app.clone(app.DEFAULTS);
    const bank = computeWith(s).house.payment;
    s.housing.rate = 1.775;
    assert.ok(computeWith(s).house.payment < bank);
  });
});

describe("學齡前育兒三檔", () => {
  test("合計＝0–2 歲每月 × 36 ＋ 3–5 歲每月 × 36；一般檔 1,548,000", () => {
    app.CHILD_TIERS.forEach((t, i) => assert.equal(app.childCost(i).total, t.m02 * 36 + t.m35 * 36));
    assert.equal(app.childCost(1).total, 1548000);
  });
  test("三檔由省到寬鬆遞增", () => {
    assert.ok(app.childCost(0).total < app.childCost(1).total && app.childCost(1).total < app.childCost(2).total);
  });
  test("存檔中的育兒設定被夾回範圍且為整數", () => {
    fc.assert(fc.property(fc.anything(), fc.anything(), (tier, years) => {
      const c = app.normalize({ child: { tier, years } }).child;
      assert.ok(Number.isInteger(c.tier) && c.tier >= 0 && c.tier <= 2);
      assert.ok(Number.isInteger(c.years) && c.years >= 0 && c.years <= 20);
    }));
  });
});
