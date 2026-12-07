import app, { computeWith } from "../load-app.js";
const s0 = app.clone(app.DEFAULTS);
const R0 = computeWith(app.clone(s0));
console.log("default losses", app.MODELS.map(m => +(R0.lossOf(m.w)*100).toFixed(2)), "rec", R0.rec, "accept", -app.ACCEPT_LOSS[s0.answers.w3]);
let total=0, viol=0, noFit=0; const byW3=[0,0,0,0,0];
const keys=["c1","c2","c5","w1","w2","w3","w4"];
for (let i=0;i<5**7;i++){ let x=i; const a={}; for(const k of keys){a[k]=x%5; x=Math.floor(x/5);} const s=app.clone(s0); s.answers=a; const R=computeWith(s); total++; if (R.lossOf(app.MODELS[R.rec].w)*100 < -app.ACCEPT_LOSS[a.w3]) { viol++; byW3[a.w3]++; if (R.w3NoFit) noFit++; } }
console.log({total, viol, violNotFlagged: viol-noFit, pct:(viol/total*100).toFixed(1), byW3});
