// 屬性測試：對應 web/index.html 中 13 處邊界情況處理
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import app, { computeWith } from "./load-app.js";
import { stateArb, goalArb, close } from "./arbitraries.js";

fc.configureGlobal({ numRuns: 500 });
const isFiniteNum = (v) => typeof v === "number" && Number.isFinite(v);
const isLevel = (v) => Number.isInteger(v) && v >= 0 && v <= 4;

describe("1. 儲蓄率 SR：收入為 0 不可除以 0", () => {
  test("Y=0 → SR 為 null；Y>0 → SR 有限且 SR×Y ≈ FCF", () => {
    fc.assert(fc.property(stateArb, fc.boolean(), (s, zero) => {
      if (zero) { s.income = 0; s.otherIncome = 0; }
      const R = computeWith(s);
      if (R.Y === 0) assert.equal(R.SR, null);
      else { assert.ok(isFiniteNum(R.SR)); assert.ok(close(R.SR * R.Y, R.FCF, 1e-9, 1e-6)); }
    }));
  });
});

describe("2. 目標期限為 0（n=0）", () => {
  test("years=0 → GT=cost，c=max(0, GT−已分配)", () => {
    fc.assert(fc.property(stateArb, goalArb, (s, g) => {
      g.years = 0; s.goals = [g];
      const G = computeWith(s).goals[0];
      assert.equal(G.n, 0);
      assert.ok(close(G.GT, g.cost));
      assert.ok(close(G.c, Math.max(0, G.GT - g.assigned)));
    }));
  });
});

describe("3. 年報酬為 0（rm=0）與年金公式正確性", () => {
  test("報酬 0% → c×n ≈ max(0, GT−已分配)", () => {
    fc.assert(fc.property(stateArb, goalArb, (s, g) => {
      fc.pre(g.years > 0);
      s.annualReturn = 0; s.goals = [g];
      const G = computeWith(s).goals[0];
      assert.ok(close(G.c * G.n, Math.max(0, G.GT - g.assigned), 1e-9, 1e-4));
    }));
  });

  test("報酬極接近 0 時結果與 0% 連續（不跳動）", () => {
    fc.assert(fc.property(stateArb, goalArb, (s, g) => {
      fc.pre(g.years > 0);
      s.goals = [g];
      s.annualReturn = 0; const c0 = computeWith(s).goals[0].c;
      s.annualReturn = 1e-6; const c1 = computeWith(s).goals[0].c;
      assert.ok(close(c0, c1, 1e-4, 1), `c0=${c0} c1=${c1}`);
    }));
  });

  test("逐月模擬：已分配資金複利＋每月存 c，n 個月後 ≈ GT（有缺口時）", () => {
    fc.assert(fc.property(stateArb, goalArb, (s, g) => {
      fc.pre(g.years > 0);
      s.goals = [g];
      const R = computeWith(s), G = R.goals[0];
      fc.pre(G.c > 0);
      let B = g.assigned;
      for (let k = 0; k < G.n; k++) B = B * (1 + R.rm) + G.c;
      assert.ok(close(B, G.GT, 1e-7, 1e-2), `B=${B} GT=${G.GT}`);
    }));
  });
});

describe("4. 每月應存 c 不可為負", () => {
  test("c 有限且 ≥ 0；totalC = Σc", () => {
    fc.assert(fc.property(stateArb, (s) => {
      const R = computeWith(s);
      R.goals.forEach((G) => assert.ok(isFiniteNum(G.c) && G.c >= 0));
      assert.ok(close(R.totalC, R.goals.reduce((a, G) => a + G.c, 0)));
    }));
  });

  test("已分配 ≥ 未來目標金額 → c = 0", () => {
    fc.assert(fc.property(stateArb, goalArb, (s, g) => {
      s.goals = [g];
      const GT = computeWith(s).goals[0].GT;
      g.assigned = Math.ceil(GT) + 1; s.goals = [g];
      assert.equal(computeWith(s).goals[0].c, 0);
    }));
  });

  test("單調性：成本↑ 不會讓 c↓；已分配↑ 不會讓 c↑", () => {
    fc.assert(fc.property(stateArb, goalArb, fc.integer({ min: 0, max: 5_000_000 }), (s, g, d) => {
      s.goals = [g]; const c = computeWith(s).goals[0].c;
      s.goals = [{ ...g, cost: g.cost + d }]; const cMore = computeWith(s).goals[0].c;
      s.goals = [{ ...g, assigned: g.assigned + d }]; const cLess = computeWith(s).goals[0].c;
      assert.ok(cMore >= c - 1e-6 && cLess <= c + 1e-6);
    }));
  });
});

describe("5. 可動用現金 Lavail 等不可為負", () => {
  test("Lavail、efGap、investable 皆 ≥ 0 且有限", () => {
    fc.assert(fc.property(stateArb, (s) => {
      const R = computeWith(s);
      for (const k of ["Lavail", "efGap", "investable"]) assert.ok(isFiniteNum(R[k]) && R[k] >= 0, k);
    }));
  });
});

describe("6. 預備金可撐月數 coverMonths", () => {
  test("必要生活費為 0 → null；否則有限且 ≥ 0", () => {
    fc.assert(fc.property(stateArb, fc.boolean(), (s, zero) => {
      if (zero) { s.food = 0; s.fixed = 0; s.medical = 0; s.debtPay = 0; }
      const R = computeWith(s);
      if (R.essentialEF === 0) assert.equal(R.coverMonths, null);
      else assert.ok(isFiniteNum(R.coverMonths) && R.coverMonths >= 0);
    }));
  });
});

describe("7. 預備金達成率 efRatio 與 c3", () => {
  test("efRatio 有限且 ≥ 0；c3 ∈ {0..4}；EFt=0 時 efRatio=1", () => {
    fc.assert(fc.property(stateArb, fc.boolean(), (s, zero) => {
      if (zero) { s.food = 0; s.fixed = 0; s.medical = 0; s.debtPay = 0; s.efBuffer = 0; }
      const R = computeWith(s);
      assert.ok(isFiniteNum(R.efRatio) && R.efRatio >= 0);
      assert.ok(isLevel(R.c3));
      if (R.EFt === 0) assert.equal(R.efRatio, 1);
    }));
  });
});

describe("8. 債務負擔比 dti 與 c4", () => {
  test("c4 ∈ {0..4}；Y=0 → dti=1、c4=0", () => {
    fc.assert(fc.property(stateArb, fc.boolean(), (s, zero) => {
      if (zero) { s.income = 0; s.otherIncome = 0; }
      const R = computeWith(s);
      assert.ok(isLevel(R.c4));
      if (R.Y === 0) { assert.equal(R.dti, 1); assert.equal(R.c4, 0); }
    }));
  });
});

describe("9. 建議等級取能力與意願較低者", () => {
  test("rec = min(capL, willL, W3 上限)；分數在 0–100；未自選時 level=rec（審查 C-1、決策 D-A）", () => {
    fc.assert(fc.property(stateArb, (s) => {
      const R = computeWith(s);
      assert.ok(R.cap >= 0 && R.cap <= 100 && R.will >= 0 && R.will <= 100);
      assert.ok(isLevel(R.capL) && isLevel(R.willL) && isLevel(R.rec));
      assert.equal(R.rec, Math.min(R.capL, R.willL, Math.max(0, R.w3L)));
      assert.equal(R.w3NoFit, R.w3L < 0);
      assert.equal(R.level, s.pick == null ? R.rec : s.pick);
    }));
  });

  test("問卷答案提高不會讓分數下降", () => {
    const keys = ["c1", "c2", "c5", "w1", "w2", "w3", "w4"];
    fc.assert(fc.property(stateArb, fc.constantFrom(...keys), (s, k) => {
      fc.pre(s.answers[k] < 4);
      const R0 = computeWith(s);
      s.answers = { ...s.answers, [k]: s.answers[k] + 1 };
      const R1 = computeWith(s);
      assert.ok(R1.cap >= R0.cap && R1.will >= R0.will && R1.rec >= R0.rec);
    }));
  });
});

describe("10. num() 解析輸入", () => {
  test("任意字串都回傳有限數字", () => {
    fc.assert(fc.property(fc.oneof(fc.string(), fc.string({ unit: "grapheme" })), (str) => {
      assert.ok(Number.isFinite(app.num(str)));
    }));
  });
  test("有限數字轉字串再解析，值不變", () => {
    fc.assert(fc.property(fc.double({ noNaN: true, noDefaultInfinity: true }), (x) => {
      assert.ok(app.num(String(x)) === x);
    }));
  });
  test("非有限值（NaN、Infinity、null、undefined）回傳 0", () => {
    for (const v of [NaN, Infinity, -Infinity, null, undefined, "", "abc"]) assert.equal(app.num(v), 0);
  });
});

describe("11. esc() 跳脫 HTML（防 XSS）", () => {
  const unesc = (t) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  test("輸出不含 < > \"，且可還原成原字串", () => {
    fc.assert(fc.property(fc.string({ unit: "grapheme" }), (str) => {
      const out = app.esc(str);
      assert.ok(!/[<>"]/.test(out));
      assert.equal(unesc(out), str);
    }));
  });
  test("每個 & 都是實體開頭", () => {
    fc.assert(fc.property(fc.string(), (str) => {
      assert.ok(!/&(?!(amp|lt|gt|quot);)/.test(app.esc(str)));
    }));
  });
});

describe("12. 顯示格式 fmt／fmtW／pct", () => {
  const bad = [null, undefined, NaN, Infinity, -Infinity];
  test("null／NaN／Infinity 一律顯示「—」", () => {
    for (const v of bad) { assert.equal(app.fmt(v), "—"); assert.equal(app.fmtW(v), "—"); assert.equal(app.pct(v), "—"); }
  });
  test("有限數字不顯示 NaN；fmt 以 NT$ 開頭；fmtW 負數帶 −", () => {
    fc.assert(fc.property(fc.double({ min: -1e12, max: 1e12, noNaN: true }), (x) => {
      const a = app.fmt(x), b = app.fmtW(x), c = app.pct(x);
      for (const t of [a, b, c]) assert.ok(!t.includes("NaN") && !t.includes("Infinity"));
      assert.ok(a.startsWith("NT$"));
      if (x <= -0.5) assert.ok(b.startsWith("−"));
    }));
  });
});

describe("13. 會計恆等式與範例組合", () => {
  test("E = 必要三項 + 彈性；FCF = Y − E − 還款；NW = 總資產 − 總負債", () => {
    fc.assert(fc.property(stateArb, (s) => {
      const R = computeWith(s);
      assert.equal(R.E, R.essential3 + s.flexible);
      assert.equal(R.FCF, R.Y - R.E - s.debtPay);
      assert.equal(R.NW, R.assetsTotal - R.liabTotal);
      assert.ok(R.financial <= R.assetsTotal);
    }));
  });
  test("每個範例組合權重加總 = 100%，且由保守到積極股票比重遞增", () => {
    app.MODELS.forEach((m) => assert.equal(app.ASSETS.reduce((a, k) => a + m.w[k.key], 0), 100, m.name));
    for (let i = 1; i < app.MODELS.length; i++) assert.ok(app.MODELS[i].w.stock > app.MODELS[i - 1].w.stock);
  });
  test("壓力測試損益落在最差與最好衝擊之間", () => {
    fc.assert(fc.property(stateArb, (s) => {
      const R = computeWith(s);
      const v = Object.values(s.shocks).map((x) => x / 100);
      app.MODELS.forEach((m) => {
        const L = R.lossOf(m.w);
        assert.ok(L >= Math.min(...v) - 1e-12 && L <= Math.max(...v) + 1e-12);
      });
    }));
  });
});
