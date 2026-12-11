// 目標類型 kind（審查 L-4）：程式用 kind 辨認目標，改名稱不影響連動；舊存檔載入時依名稱推斷一次
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import app, { computeWith } from "./load-app.js";

describe("目標 kind", () => {
  test("預設範例的三個目標都有 kind：house、edu、retire", () => {
    assert.equal(app.DEFAULTS.goals.map((g) => g.kind).join(","), "house,edu,retire");   // 沙盒陣列跨 realm，改比字串
  });

  test("舊存檔（沒有 kind）依名稱推斷", () => {
    const out = app.normalize({ goals: [
      { name: "購屋頭期款", cost: 1, years: 1, assigned: 0 }, { name: "我的買房計畫", cost: 1, years: 1, assigned: 0 },
      { name: "學齡前育兒準備金（0–5 歲）", cost: 1, years: 1, assigned: 0 }, { name: "子女教育金", cost: 1, years: 1, assigned: 0 },
      { name: "結婚基金", cost: 1, years: 1, assigned: 0 }, { name: "退休準備（勞保勞退以外）", cost: 1, years: 1, assigned: 0 },
      { name: "購車", cost: 1, years: 1, assigned: 0 }, { name: "出國進修", cost: 1, years: 1, assigned: 0 },
      { name: "環島旅行", cost: 1, years: 1, assigned: 0 }
    ] });
    assert.deepEqual(out.goals.map((g) => g.kind), ["house", "house", "child", "edu", "wedding", "retire", "car", "study", "custom"]);
  });

  test("存檔中已有合法 kind 時保留，不依名稱改寫；不合法的 kind 改依名稱推斷", () => {
    const out = app.normalize({ goals: [{ name: "環島旅行", kind: "house" }, { name: "購屋", kind: "亂寫" }, { name: "x", kind: 3 }] });
    assert.deepEqual(out.goals.map((g) => g.kind), ["house", "house", "custom"]);
  });

  test("任意存檔正規化後，每個目標的 kind 都在清單內", () => {
    fc.assert(fc.property(fc.array(fc.record({ name: fc.anything(), kind: fc.anything() }, { requiredKeys: [] }), { maxLength: 5 }), (goals) => {
      app.normalize({ goals }).goals.forEach((g) => assert.ok(app.GOAL_KINDS.includes(g.kind)));
    }));
  });

  test("購屋目標改名後，買房試算仍連動到同一個目標（不再靠名稱比對）", () => {
    const s = app.clone(app.DEFAULTS);
    s.goals[0].name = "我想要的第一個家";
    const H = computeWith(s).house;
    assert.equal(H.goalIndex, 0);
    assert.equal(H.assigned, 300000);
  });

  test("名稱像購屋但 kind 不是 house 的目標，不會被當成購屋目標", () => {
    const s = app.clone(app.DEFAULTS);
    s.goals[0].kind = "custom";
    assert.equal(computeWith(s).house.goalIndex, -1);
  });
});
