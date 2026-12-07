import app, { computeWith } from "../load-app.js";
const D = () => app.clone(app.DEFAULTS);
const show = (label, f) => { try { const r = f(); console.log(label, "=>", JSON.stringify(r)); } catch (e) { console.log(label, "=> THROWS", e.message); } };
const g0 = (s) => { const R = computeWith(s); const G = R.goals[0]; return { c: G && G.c, GT: G && G.GT, totalC: R.totalC, investable: R.investable, Lavail: R.Lavail, efGap: R.efGap, rec: R.rec }; };
show("neg income -50000", () => { const s = D(); s.income = -50000; const R = computeWith(s); return { Y: R.Y, SR: R.SR, dti: R.dti, c4: R.c4 }; });
show("annualReturn -100", () => { const s = D(); s.annualReturn = -100; return g0(s); });
show("annualReturn -150", () => { const s = D(); s.annualReturn = -150; return g0(s); });
show("annualReturn 1000", () => { const s = D(); s.annualReturn = 1000; return g0(s); });
show("years -5", () => { const s = D(); s.goals[0].years = -5; return g0(s); });
show("years 0.04 (n=0, T>0)", () => { const s = D(); s.goals[0].years = 0.04; const R = computeWith(s); return { n: R.goals[0].n, GT: R.goals[0].GT, c: R.goals[0].c }; });
show("cost negative", () => { const s = D(); s.goals[0].cost = -1e6; return g0(s); });
show("assigned negative -> boosts Lavail", () => { const s = D(); s.goals[0].assigned = -1e6; return g0(s); });
show("assigned 5M > financial 750k", () => { const s = D(); s.goals[0].assigned = 5e6; const R = computeWith(s); return { assigned: R.assigned, financial: R.financial, Lavail: R.Lavail, investable: R.investable, efGap: R.efGap, c_home: R.goals[0].c }; });
show("negative asset a_stock -1e6", () => { const s = D(); s.a_stock = -1e6; const R = computeWith(s); return { financial: R.financial, investable: R.investable }; });
show("efMonths 0 / negative efBuffer", () => { const s = D(); s.efMonths = 0; s.efBuffer = -1e6; const R = computeWith(s); return { EFt: R.EFt, efRatio: R.efRatio, c3: R.c3 }; });
// corrupted localStorage simulations (shallow Object.assign)
const load = (stored) => Object.assign(app.clone(app.DEFAULTS), stored);
show("stored answers missing c5", () => { const R = computeWith(load({ answers: { c1: 2 } })); return { cap: R.cap, will: R.will, rec: R.rec }; });
show("stored shocks partial", () => { const R = computeWith(load({ shocks: { stock: -30 } })); return R.lossOf(app.MODELS[0].w); });
show("stored goals = {} (not array)", () => computeWith(load({ goals: {} })).totalC);
show("stored income = '58000' string", () => { const R = computeWith(load({ income: "58000" })); return { Y: R.Y, FCF: R.FCF }; });
show("stored w3 = 9 -> ACCEPT_LOSS idx", () => app.ACCEPT_LOSS[9]);
show("stored pick = 7 -> MODELS[7]", () => { const R = computeWith(load({ pick: 7 })); return { level: R.level, model: app.MODELS[R.level] }; });
show("answers c1 = 99", () => { const R = computeWith(load({ answers: { ...app.DEFAULTS.answers, c1: 99 } })); return { cap: R.cap, capL: R.capL }; });
// default-case financial checks
const R = computeWith(D());
console.log("DEFAULT", JSON.stringify({ FCF: R.FCF, totalC: Math.round(R.totalC), goalsC: R.goals.map(g=>Math.round(g.c)), EFt: R.EFt, Lavail: R.Lavail, efGap: R.efGap, financial: R.financial, investable: R.investable, rec: R.rec, cap: R.cap, will: R.will, dti: R.dti }));
