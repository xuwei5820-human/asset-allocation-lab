// 屬性測試：CP3／CP4 新增的計算節點（6.2 時間軸、6.3 目標分配、6.4 資產累積、6.5 買房負擔）
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import app, { computeWith } from "./load-app.js";
import { stateArb, close } from "./arbitraries.js";

fc.configureGlobal({ numRuns: 300 });
// 測試會改動輸入；先深拷貝，避免 fast-check 重用同一個產生出來的物件
const cloneArb = stateArb.map((s) => JSON.parse(JSON.stringify(s)));
const fin = (v) => typeof v === "number" && Number.isFinite(v);

describe("6.2 年齡時間軸", () => {
  test("到期年齡 = 目前年齡 + 年數；金額 = G_T", () => {
    fc.assert(fc.property(cloneArb, (s) => {
      const R = computeWith(s);
      R.timeline.forEach((t, i) => {
        assert.equal(t.dueAge, s.age + s.goals[i].years);
        assert.equal(t.GT, R.goals[i].GT);
      });
    }));
  });
});

describe("6.3 每月可存的錢怎麼分", () => {
  test("預備金＋各目標＋未分配 = max(0, FCF)，每項 ≥ 0", () => {
    fc.assert(fc.property(cloneArb, (s) => {
      const R = computeWith(s), F = R.funding;
      const sum = F.efMonthly + F.items.reduce((a, it) => a + it.give, 0) + F.unallocated;
      assert.ok(close(sum, Math.max(0, R.FCF), 1e-9, 1e-6));
      assert.ok(F.efMonthly >= 0 && F.unallocated >= -1e-9);
      F.items.forEach((it) => assert.ok(it.give >= 0));
    }));
  });

  test("每個目標分到的錢不超過自己的 c；達成率在 0–1，c = 0 時為 null", () => {
    fc.assert(fc.property(cloneArb, (s) => {
      computeWith(s).funding.items.forEach((it) => {
        assert.ok(it.give <= it.need + 1e-9);
        if (it.need > 0) assert.ok(it.rate >= 0 && it.rate <= 1 + 1e-12); else assert.equal(it.rate, null);
      });
    }));
  });

  test("優先順序：前面的目標沒存滿，後面的目標拿 0、未分配為 0", () => {
    fc.assert(fc.property(cloneArb, (s) => {
      const F = computeWith(s).funding;
      const k = F.items.findIndex((it) => it.give < it.need - 1e-6);
      if (k < 0) return;
      F.items.slice(k + 1).forEach((it) => assert.ok(it.give <= 1e-6));
      assert.ok(F.unallocated <= 1e-6);
    }));
  });

  test("預備金每月 = min(可存, 缺口 ÷ 12)；FCF ≤ 0 時整條為 0 並標示沒有可存的錢", () => {
    fc.assert(fc.property(cloneArb, (s) => {
      const R = computeWith(s), F = R.funding;
      assert.ok(close(F.efMonthly, Math.min(Math.max(0, R.FCF), R.efGap / 12)));
      assert.equal(F.noCash, R.FCF <= 0);
      if (F.noCash) assert.equal(F.efMonthly + F.unallocated, 0);
    }));
  });
});

describe("6.4 資產累積預測", () => {
  test("餘額永遠 ≥ 0、有限；實質 ≤ 名目（通膨 ≥ 0）", () => {
    fc.assert(fc.property(cloneArb, (s) => {
      const P = computeWith(s).proj;
      P.points.forEach((p) => {
        assert.ok(fin(p.nominal) && p.nominal >= 0);
        assert.ok(p.real <= p.nominal + 1e-6);
      });
    }));
  });

  test("沒有目標、報酬 0% 時：期末 = 起始 + 每月投入 × 月數 − 預備金補足額（10 年；決策 D-B）", () => {
    fc.assert(fc.property(cloneArb, (s) => {
      s.goals = []; s.annualReturn = 0;
      const P = computeWith(s).proj;
      assert.equal(P.years, 10);
      // 先撥去補預備金的金額不進投資；補的總額不超過缺口（最後一個月只補剩餘的部分）
      assert.ok(close(P.final, P.start + P.contribution * 120 - P.efDeducted, 1e-9, 1e-4));
      assert.ok(P.efDeducted <= computeWith(s).efGap + 0.01);
    }));
  });

  test("每個目標到期時扣 G_T：付後 = max(0, 付前 − G_T)，不足額 = max(0, G_T − 付前)", () => {
    fc.assert(fc.property(cloneArb, (s) => {
      const R = computeWith(s);
      R.proj.events.forEach((e) => {
        assert.ok(close(e.after, Math.max(0, e.before - e.GT), 1e-9, 1e-4));
        assert.ok(close(e.shortfall, Math.max(0, e.GT - e.before), 1e-9, 1e-4));
      });
      assert.equal(R.proj.events.length, s.goals.length);
    }));
  });

  test("高情境 ≥ 基準 ≥ 低情境（逐點比較）", () => {
    fc.assert(fc.property(cloneArb, (s) => {
      const R = computeWith(s);
      R.proj.points.forEach((p, k) => {
        assert.ok(R.projHi.points[k].nominal >= p.nominal - 1e-6);
        assert.ok(R.projLo.points[k].nominal <= p.nominal + 1e-6);
      });
    }));
  });

  test("每月投入預設跟隨 max(0, FCF)；手動設定時用設定值", () => {
    fc.assert(fc.property(cloneArb, (s) => {
      const R = computeWith(s);
      assert.equal(R.proj.contribution, s.projContribution == null ? Math.max(0, R.FCF) : s.projContribution);
    }));
  });

  test("每月投入增加，期末餘額不會變少", () => {
    fc.assert(fc.property(cloneArb, fc.integer({ min: 1, max: 50000 }), (s, d) => {
      s.projContribution = s.projContribution ?? 0;
      const a = computeWith(s).proj.final;
      s.projContribution += d;
      assert.ok(computeWith(s).proj.final >= a - 1e-6);
    }));
  });
});

describe("6.5 買房負擔試算", () => {
  const amortize = (L, i, n, pay) => { let b = L; for (let k = 0; k < n; k++) b = b * (1 + i) - pay; return b; };

  test("依月付攤還 n 期後貸款餘額 ≈ 0", () => {
    fc.assert(fc.property(cloneArb, (s) => {
      const H = computeWith(s).house;
      fc.pre(H.loan > 0);
      assert.ok(Math.abs(amortize(H.loan, H.i, H.n, H.payment)) <= Math.max(1e-3, H.loan * 1e-9));
    }));
  });

  test("頭期款 + 貸款 = 總價；利率 0 時月付 = 貸款 ÷ 期數；頭期 100% 時月付 0", () => {
    fc.assert(fc.property(cloneArb, (s) => {
      let H = computeWith(s).house;
      assert.ok(close(H.down + H.loan, H.price));
      s.housing = { ...s.housing, rate: 0 }; H = computeWith(s).house;
      if (H.loan > 0) assert.ok(close(H.payment, H.loan / H.n));
      s.housing = { ...s.housing, rate: 1e-300 }; H = computeWith(s).house;
      assert.ok(Number.isFinite(H.payment), "利率極小時月付必須有限");
      s.housing = { ...s.housing, downPct: 100 }; H = computeWith(s).house;
      assert.equal(H.payment, 0);
    }));
  });

  test("負擔率 = 月付 ÷ 月收入；收入 0 時為 null", () => {
    fc.assert(fc.property(cloneArb, fc.boolean(), (s, zero) => {
      if (zero) { s.income = 0; s.otherIncome = 0; }
      const R = computeWith(s);
      if (R.Y === 0) assert.equal(R.house.ratio, null);
      else assert.ok(close(R.house.ratio, R.house.payment / R.Y));
    }));
  });

  test("單調性：利率或總價提高，月付不會變少", () => {
    fc.assert(fc.property(cloneArb, fc.double({ min: 0, max: 3, noNaN: true }), fc.integer({ min: 0, max: 5_000_000 }), (s, dr, dp) => {
      const a = computeWith(s).house.payment;
      s.housing = { ...s.housing, rate: s.housing.rate + dr }; const b = computeWith(s).house.payment;
      s.housing = { ...s.housing, price: s.housing.price + dp }; const c = computeWith(s).house.payment;
      assert.ok(b >= a - 1e-6 && c >= b - 1e-6);
    }));
  });

  test("頭期款進度在 0–1；存到頭期款的月數為 null 或 0–600 的整數", () => {
    fc.assert(fc.property(cloneArb, (s) => {
      const H = computeWith(s).house;
      assert.ok(H.progress >= 0 && H.progress <= 1);
      assert.ok(H.monthsToDown === null || (Number.isInteger(H.monthsToDown) && H.monthsToDown >= 0 && H.monthsToDown <= 600));
      if (H.assigned >= H.down) assert.equal(H.monthsToDown, 0);
    }));
  });

  test("購屋目標用 kind 辨識（2026-12-11 起，取代名稱比對）：沒有 kind＝house 的目標時 goalIndex = −1、每月分到 0", () => {
    fc.assert(fc.property(cloneArb, (s) => {
      s.goals = s.goals.map((g) => ({ ...g, kind: g.kind === "house" ? "custom" : g.kind }));
      const H = computeWith(s).house;
      assert.equal(H.goalIndex, -1);
      assert.equal(H.monthly, 0);
    }));
  });
});
