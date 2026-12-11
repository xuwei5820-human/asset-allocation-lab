// 固定案例：專案流程計畫書_v0.2.md 第 6 節的驗算數字（預設範例），誤差 ≤ 1 元
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import app, { computeWith } from "./load-app.js";

const R = computeWith(app.clone(app.DEFAULTS));
const near = (a, b, tol = 1) => assert.ok(Math.abs(a - b) <= tol, `實際 ${a}，預期 ${b}`);

describe("預設範例驗算（計畫書 v0.2）", () => {
  test("FCF = 20,500", () => near(R.FCF, 20500));

  test("6.2 30 歲：購屋 38 歲需 2,811,983；教育 50 歲需 1,485,947；退休 60 歲需 9,056,808", () => {
    assert.deepEqual(R.timeline.map((t) => t.dueAge), [38, 50, 60]);
    near(R.timeline[0].GT, 2811983);
    near(R.timeline[1].GT, 1485947);
    near(R.timeline[2].GT, 9056808);
  });

  test("6.3 預備金缺口 41,000 → 每月 3,417；剩 17,083 全給購屋（應存 21,330，達成率 80%）；教育、退休 0%", () => {
    near(R.efGap, 41000);
    near(R.funding.efMonthly, 3417);
    near(R.funding.items[0].need, 21330);
    near(R.funding.items[0].give, 17083);
    assert.equal(Math.round(R.funding.items[0].rate * 100), 80);
    assert.equal(R.funding.items[1].rate, 0);
    assert.equal(R.funding.items[2].rate, 0);
    near(R.funding.unallocated, 0);
  });

  // 決策 D-B（2026-12-07）：起始＝金融資產 − 已備妥預備金；前 12 個月每月先撥 3,417 補預備金。
  // 下列數字另以不使用 index.html 程式碼的獨立腳本手算，結果相同。舊口徑（起始 559,000）已作廢。
  test("6.4 起始 600,000、每月 20,500（前 12 個月扣 3,417 補預備金）：第 8 年 3,074,168→262,185；第 20 年付後 2,697,454；第 30 年 7,000,157，差 2,056,650", () => {
    const P = R.proj;
    near(P.start, 600000);
    near(P.contribution, 20500);
    near(P.efMonthly, 3417);
    assert.equal(P.efFillMonths, 12);
    const [e8, e20, e30] = P.events;
    near(e8.before, 3074168); near(e8.after, 262185);
    near(e20.after, 2697454);
    near(e30.before, 7000157);
    near(e30.shortfall, 2056650);
  });

  test("N8 可投資 300,000＝750,000 − 已指派 300,000 − 已備妥預備金 150,000（決策 D-B）", () => near(R.investable, 300000));

  test("推薦等級：能力 3、意願 2、W3 可接受 15% → 預設衝擊下只有穩健偏保守（−13.25%）以內 → rec＝1（決策 D-A）", () => {
    assert.equal(R.capL, 3); assert.equal(R.willL, 2); assert.equal(R.w3L, 1); assert.equal(R.rec, 1);
  });

  test("6.5 1,200 萬、20%、2.31%（央行 115/10）、30 年：頭期款 240 萬，貸款 960 萬，月付 36,990，負擔率 60%", () => {
    const H = R.house;
    near(H.down, 2400000);
    near(H.loan, 9600000);
    near(H.payment, 36990);   // 利率由教學假設 2.0% 改為央行 115/10 實績 2.31%（2026-12-11）
    assert.equal(Math.round(H.ratio * 100), 60);
  });
});
