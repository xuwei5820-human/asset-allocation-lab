/* ---------- 3D 粒子展示（漏斗版；原型見 web/prototypes/hero-3d.html） ----------
   只在可以動畫、支援 WebGL、沒開省流量時才載入 Three.js；任何一步失敗都維持 2D 版。
   展示區離開畫面時停止繪製，填表時不耗電。數字來自主程式的 window.AAL_INTRO（預設範例）。 */
const D = window.AAL_INTRO, intro = document.getElementById("intro"), cv = document.getElementById("gl3d");
const saveData = !!(navigator.connection && navigator.connection.saveData);
const hasGL = (() => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; } })();
if (D && intro && cv && !D.reduce && !saveData && hasGL) start3D().catch(() => { intro.classList.remove("is-3d"); });

async function start3D() {
  const THREE = await import("three");
  const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
    import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
    import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")]);

  const narrow = () => innerWidth < 760, N = narrow() ? 7000 : 16000;
  const HEX = { stock: 0x6E9CD0, bond: 0x7DBA88, gold: 0xE0BC4E, reit: 0xD98B68, cash: 0xA0B3B6, accent: 0x5BE3B0, warn: 0xE68B63, ink: 0xE8F0EE };
  const COL = Object.fromEntries(Object.entries(HEX).map(([k, v]) => [k, new THREE.Color(v)]));
  const ASSET5 = ["stock", "bond", "gold", "reit", "cash"];
  const rng = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = (r) => (r() + r() + r() - 1.5) / 1.5;
  const split = (ws) => { const s = ws.reduce((a, b) => a + b, 0) || 1; let acc = 0; return ws.map((w) => { const a = Math.round(acc / s * N); acc += w; return [a, Math.round(acc / s * N)]; }); };
  let seedN = 11;
  function makeShape(fill) {
    const p = new Float32Array(N * 3), c = new Float32Array(N * 3), f = new Float32Array(N), r = rng(seedN++ * 97);
    fill((i, x, y, z, col, flag = 0) => { p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; f[i] = flag; }, r);
    return { p, c, f };
  }
  const maxAmt = Math.max(1, ...D.goals.map((g) => g.amt)), maxYears = Math.max(10, ...D.goals.map((g) => g.years));

  // 六幕形狀：漏斗漩渦 → 人生目標時間軸 → 漏斗現金流 → 資產負債 → 配置圓環 → 星空
  const SHAPES = [
    makeShape((put, r) => {   // 開場：上寬下窄的彩色漩渦，底部滴出細流
      const drip = Math.floor(N * .1);
      for (let i = 0; i < N - drip; i++) {
        const h = Math.pow(r(), .8), y = -2.2 + h * 4.6, R = .22 + 2.9 * Math.pow(h, 1.9), a = r() * Math.PI * 2, t = R * (1 + gauss(r) * .04);
        put(i, Math.cos(a) * t, y, Math.sin(a) * t, h > .85 ? COL.accent : COL[ASSET5[Math.min(4, Math.floor((1 - h) * 5))]]);
      }
      for (let i = N - drip; i < N; i++) { const y = -2.2 - r() * 1.3, a = r() * Math.PI * 2, t = .12 * r(); put(i, Math.cos(a) * t, y, Math.sin(a) * t, COL.accent); }
    }),
    makeShape((put, r) => {   // 人生目標：流動的時間光帶＋目標光球（大小依到期金額）
      const cols = [COL.gold, COL.bond, COL.stock, COL.reit], gx = (y) => -3.8 + y / maxYears * 7.6;
      const radii = D.goals.map((g) => .28 + .5 * Math.cbrt(g.amt / maxAmt));
      const parts = split([45, ...radii.map((x) => x * x * x * 60), 3]);
      parts.forEach(([a, b], gi) => { for (let i = a; i < b; i++) {
        const u = r() * Math.PI * 2, v = Math.acos(2 * r() - 1);
        if (gi === 0) { put(i, -3.8 + r() * 7.6, gauss(r) * .05, gauss(r) * .05, COL.accent, 1); continue; }
        if (gi === parts.length - 1) { const R = .14; put(i, -3.8 + R * Math.sin(v) * Math.cos(u), R * Math.cos(v), R * Math.sin(v) * Math.sin(u), COL.ink); continue; }
        const g = gi - 1, R = radii[g] * (r() < .7 ? 1 : r());
        put(i, gx(D.goals[g].years) + R * Math.sin(v) * Math.cos(u), R * Math.cos(v), R * Math.sin(v) * Math.sin(u), cols[g % 4]);
      } });
    }),
    makeShape((put, r) => {   // 現金流：收入流進漏斗，生活費與貸款從兩側甩出，可存的錢流進底部水池
      const Y = Math.max(1, D.income), parts = split([30, D.living / Y * 70, D.debt / Y * 70, Math.max(0, D.fcf) / Y * 70]);
      for (let i = parts[0][0]; i < parts[0][1]; i++) { const h = Math.pow(r(), .7), y = -1.2 + h * 3.6, R = .2 + 2.4 * Math.pow(h, 1.8), a = r() * Math.PI * 2; put(i, Math.cos(a) * R, y, Math.sin(a) * R, COL.ink); }
      const spray = ([a, b], col, side) => { for (let i = a; i < b; i++) {
        const h = .35 + r() * .5, y0 = -1.2 + h * 3.6, R0 = .2 + 2.4 * Math.pow(h, 1.8), d = r() * 1.8, ang = (side ? 0 : Math.PI) + gauss(r) * .9;
        put(i, Math.cos(ang) * (R0 + d), y0 - d * d * .55, Math.sin(ang) * (R0 + d) * .6, col); } };
      spray(parts[1], COL.cash, 0); spray(parts[2], COL.warn, 1);
      for (let i = parts[3][0]; i < parts[3][1]; i++) {
        if (r() < .3) { const y = -1.2 - r() * 1.1, a = r() * Math.PI * 2, t = .1 * r(); put(i, Math.cos(a) * t, y, Math.sin(a) * t, COL.accent); continue; }
        const a = r() * Math.PI * 2, t = Math.sqrt(r()) * 1.7; put(i, Math.cos(a) * t, -2.4 + gauss(r) * .05, Math.sin(a) * t, COL.accent);
      }
    }),
    makeShape((put, r) => {   // 資產負債：資產方塊往上疊、負債往下、淨資產柱
      const total = D.assets.reduce((s, a) => s + a.v, 0), k = 3 / Math.max(1, total, D.liab), boxes = []; let y = 0;
      D.assets.forEach((a) => { boxes.push({ x: -2.5, y0: y, y1: y + a.v * k, col: COL[a.c] || COL.cash }); y += a.v * k; });
      boxes.push({ x: 0, y0: -D.liab * k, y1: 0, col: COL.warn }); boxes.push({ x: 2.5, y0: 0, y1: Math.max(0, D.nw) * k, col: COL.accent });
      const parts = split([...boxes.map((b) => (b.y1 - b.y0) * 4 + 2), 6]), w = .7, off = -1.1;
      boxes.forEach((b, bi) => { for (let i = parts[bi][0]; i < parts[bi][1]; i++) {
        const face = Math.floor(r() * 6), u = r() * 2 - 1, yy = b.y0 + r() * (b.y1 - b.y0); let x = b.x, z = 0, py = yy;
        if (face < 4) { const s = face % 2 ? 1 : -1; if (face < 2) { x += s * w; z = u * w; } else { z = s * w; x += u * w; } }
        else { py = face === 4 ? b.y1 : b.y0; x += u * w; z = (r() * 2 - 1) * w; }
        put(i, x, py + off, z, b.col);
      } });
      const g = parts[parts.length - 1]; for (let i = g[0]; i < g[1]; i++) put(i, (r() * 2 - 1) * 4, off, (r() * 2 - 1) * 1.2, COL.cash);
    }),
    makeShape((put, r) => {   // 配置：依範例組合比例分段的圓環
      const parts = split(D.alloc.map((a) => a[1])); let a0 = -Math.PI / 2;
      D.alloc.forEach(([key, w], k) => {
        const span = w / 100 * Math.PI * 2, gap = .03;
        for (let i = parts[k][0]; i < parts[k][1]; i++) { const a = a0 + gap + r() * (span - 2 * gap), R = 2.35 + gauss(r) * .28; put(i, Math.cos(a) * R, -Math.sin(a) * R, gauss(r) * .22, COL[key]); }
        a0 += span;
      });
    }),
    makeShape((put, r) => { for (let i = 0; i < N; i++) { const u = r() * Math.PI * 2, v = Math.acos(2 * r() - 1), R = 5 + r() * 9; put(i, R * Math.sin(v) * Math.cos(u), R * Math.cos(v) * .7, R * Math.sin(v) * Math.sin(u) - 4, r() < .2 ? COL[ASSET5[Math.floor(r() * 5)]] : COL.ink); } })
  ];
  const MODES = [2, 4, 2, 0, 0, 6];   // 0 靜止、2 漩渦、4 沿時間軸流動、6 緩慢漂移

  const PR = Math.min(window.devicePixelRatio || 1, narrow() ? 1.5 : 2);
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(PR);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, .1, 100), group = new THREE.Group(); scene.add(group);
  const geo = new THREE.BufferGeometry(), attr = (n) => new THREE.BufferAttribute(new Float32Array(N * n), n);
  ["aPosA", "aPosB", "aColA", "aColB"].forEach((k) => geo.setAttribute(k, attr(3)));
  ["aFlagA", "aFlagB"].forEach((k) => geo.setAttribute(k, attr(1)));
  const rnd = new Float32Array(N); { const r = rng(42); for (let i = 0; i < N; i++) rnd[i] = r(); }
  geo.setAttribute("aRand", new THREE.BufferAttribute(rnd, 1));
  geo.setAttribute("position", attr(3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uMix: { value: 0 }, uTime: { value: 0 }, uSize: { value: narrow() ? 34 : 30 }, uPR: { value: PR }, uModeA: { value: 0 }, uModeB: { value: 0 } },
    vertexShader: `
      attribute vec3 aPosA; attribute vec3 aPosB; attribute vec3 aColA; attribute vec3 aColB;
      attribute float aFlagA; attribute float aFlagB; attribute float aRand;
      uniform float uMix; uniform float uTime; uniform float uSize; uniform float uPR; uniform int uModeA; uniform int uModeB;
      varying vec3 vCol;
      vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
      vec3 applyMode(vec3 p, int m, float flag) {
        if (m == 2) return rotY(p, uTime * (.45 + .32 * (2.6 - p.y)));
        if (m == 4) { if (flag > .5) p.x = mod(p.x + 3.8 + uTime * .5, 7.6) - 3.8; return p; }
        if (m == 6) return rotY(p, uTime * .035);
        return p;
      }
      void main() {
        float e = uMix * uMix * (3. - 2. * uMix);
        vec3 p = mix(applyMode(aPosA, uModeA, aFlagA), applyMode(aPosB, uModeB, aFlagB), e);
        p += normalize(p + vec3(.001)) * sin(e * 3.14159) * (.5 + aRand * 1.1);   // 過場往外鼓再聚合
        p += vec3(sin(uTime * .7 + aRand * 40.), cos(uTime * .6 + aRand * 30.), sin(uTime * .5 + aRand * 20.)) * .022;
        vCol = mix(aColA, aColB, e);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uPR * (.78 + .22 * sin(uTime * 2. + aRand * 60.)) * (.55 + aRand * .9) / -mv.z;
      }`,
    fragmentShader: `
      varying vec3 vCol;
      void main() { float d = length(gl_PointCoord - .5); if (d > .5) discard; float a = smoothstep(.5, 0., d); a *= a; gl_FragColor = vec4(vCol * a * 1.25, a); }`
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; group.add(pts);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .75, .5, 0); composer.addPass(bloom);
  composer.addPass(new OutputPass());

  /* ---------- 華爾街氛圍：背景漂浮的各國指數看板＋頂端跑馬燈（2026-12-13 使用者：首頁太空）----------
     數字是隨機漫步的示意值，不是即時或歷史行情；畫面標「示意行情」。顏色用台灣習慣：紅漲、綠跌。 */
  const MARKETS = [
    ["台股加權", "TAIEX", 22000], ["S&P 500", "SPX", 5800], ["那斯達克", "NASDAQ", 19000], ["道瓊工業", "DJIA", 42000],
    ["日經 225", "N225", 38000], ["恆生指數", "HSI", 20000], ["上證綜合", "SSE", 3300], ["韓國綜合", "KOSPI", 2600],
    ["英國富時", "FTSE 100", 8200], ["德國 DAX", "DAX", 19500], ["費城半導體", "SOX", 5000], ["歐洲 STOXX", "SX5E", 4900]
  ].map(([name, code, base], i) => { const r = rng(300 + i), hist = []; let v = base; for (let k = 0; k < 60; k++) { v *= 1 + gauss(r) * .004; hist.push(v); } return { name, code, open: hist[0], hist, r }; });
  const UP = "#FF5C61", DOWN = "#3BD68F", FONT = '"Noto Sans TC","Microsoft JhengHei",system-ui,sans-serif';
  const fmtN = (v) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function tickMarket(m) { const last = m.hist[m.hist.length - 1]; m.hist.push(last * (1 + gauss(m.r) * .0025 + (m.open - last) / m.open * .02)); if (m.hist.length > 60) m.hist.shift(); }
  const chg = (m) => { const v = m.hist[m.hist.length - 1]; return { v, d: v - m.open, p: (v - m.open) / m.open * 100 }; };
  function drawBoard(g, w, h, m) {
    const { v, d, p } = chg(m), col = d >= 0 ? UP : DOWN;
    g.clearRect(0, 0, w, h);
    g.fillStyle = "rgba(6,12,16,.86)"; g.strokeStyle = "rgba(91,227,176,.35)"; g.lineWidth = 3;
    g.beginPath(); g.roundRect(3, 3, w - 6, h - 6, 18); g.fill(); g.stroke();
    g.fillStyle = "#CFE0DC"; g.font = "600 34px " + FONT; g.textBaseline = "top"; g.fillText(m.name, 24, 20);
    g.fillStyle = "#6F878B"; g.font = "500 22px " + FONT; g.textAlign = "right"; g.fillText(m.code + "・示意", w - 24, 27); g.textAlign = "left";
    g.fillStyle = "#F2F7F5"; g.font = "700 52px " + FONT; g.fillText(fmtN(v), 24, 66);
    g.fillStyle = col; g.font = "600 28px " + FONT; g.fillText((d >= 0 ? "▲ " : "▼ ") + fmtN(Math.abs(d)) + "  " + (d >= 0 ? "+" : "") + p.toFixed(2) + "%", 24, 128);
    const lo = Math.min(...m.hist), hi = Math.max(...m.hist), x0 = 24, x1 = w - 24, y0 = 176, y1 = h - 22;
    const X = (i) => x0 + (x1 - x0) * i / (m.hist.length - 1), Y = (val) => y1 - (y1 - y0) * (val - lo) / (hi - lo || 1);
    g.beginPath(); m.hist.forEach((val, i) => (i ? g.lineTo(X(i), Y(val)) : g.moveTo(X(i), Y(val))));
    g.strokeStyle = col; g.lineWidth = 4; g.lineJoin = "round"; g.stroke();
    g.lineTo(x1, y1); g.lineTo(x0, y1); g.closePath(); const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, col + "55"); gr.addColorStop(1, col + "00"); g.fillStyle = gr; g.fill();
    g.setLineDash([6, 8]); g.strokeStyle = "rgba(200,220,215,.25)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, Y(m.open)); g.lineTo(x1, Y(m.open)); g.stroke(); g.setLineDash([]);
  }
  const market = new THREE.Group(); scene.add(market);
  const BW = 512, BH = 300, boards = MARKETS.map((m, i) => {
    const c = document.createElement("canvas"); c.width = BW; c.height = BH; const g = c.getContext("2d"); drawBoard(g, BW, BH, m);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2 * BH / BW), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: .55, depthWrite: false, color: 0xB8C4C2 }));
    const r = rng(500 + i), lane = i % 3;
    const b = { m, g, tex, mesh, x: -20 + (i / MARKETS.length) * 40 + r() * 2, y: [-4.6, .2, 4.8][lane] + (r() - .5) * 1.6, z: -9 - r() * 9, sp: (.18 + r() * .22) * (lane === 1 ? -1 : 1), ph: r() * 6, next: r() * 1.2 };
    mesh.renderOrder = -1; market.add(mesh); return b;
  });
  // 頂端跑馬燈（DOM，字最清楚）：放在 sticky 的 .intro-gl 裡，跟 3D 背景一起固定在畫面上
  const tape = document.createElement("div"); tape.className = "intro-ticker";
  tape.innerHTML = '<span class="intro-ticker-tag">示意行情・非即時資料</span><div class="intro-ticker-track"></div>';
  cv.parentElement.appendChild(tape);
  const track = tape.querySelector(".intro-ticker-track");
  function drawTape() {
    const html = MARKETS.map((m) => { const { v, d, p } = chg(m); return '<span class="tk"><b>' + m.name + "</b> " + fmtN(v) + ' <i class="' + (d >= 0 ? "up" : "dn") + '">' + (d >= 0 ? "▲" : "▼") + " " + (d >= 0 ? "+" : "") + p.toFixed(2) + "%</i></span>"; }).join("");
    track.innerHTML = html + html;   // 兩份接起來，捲到一半時無縫回到開頭
  }
  drawTape(); let tapeT = 0;
  function updateMarket(dt, t, stage) {
    const fade = stage < 1 ? 1 - stage * .55 : .45;   // 首屏最明顯，往下看其他幕時淡一點，不搶圖表
    boards.forEach((b) => {
      b.x += b.sp * dt; if (b.x > 22) b.x -= 44; if (b.x < -22) b.x += 44;
      b.mesh.position.set(b.x, b.y + Math.sin(t * .4 + b.ph) * .25, b.z);
      b.mesh.rotation.y = -b.x * .018; b.mesh.material.opacity = .55 * fade;
      b.next -= dt; if (b.next <= 0) { b.next = .7 + b.m.r() * 1.1; tickMarket(b.m); drawBoard(b.g, BW, BH, b.m); b.tex.needsUpdate = true; }
    });
    tapeT += dt; if (tapeT > 1.2) { tapeT = 0; drawTape(); }
  }

  let pairK = -1;
  function setPair(k) {
    const A = SHAPES[k], B = SHAPES[k + 1], a = geo.attributes;
    a.aPosA.array.set(A.p); a.aPosB.array.set(B.p); a.aColA.array.set(A.c); a.aColB.array.set(B.c); a.aFlagA.array.set(A.f); a.aFlagB.array.set(B.f);
    ["aPosA", "aPosB", "aColA", "aColB", "aFlagA", "aFlagB"].forEach((n) => { a[n].needsUpdate = true; });
    mat.uniforms.uModeA.value = MODES[k]; mat.uniforms.uModeB.value = MODES[k + 1]; pairK = k;
  }

  // 捲動 → 幕進度：每一幕黏住期間的後半段變形成下一幕；動畫平滑追上，不攔截頁面捲動
  const scenes = ["sc0", "sc1", "sc2", "sc3", "sc4", "sc5"].map((id) => document.getElementById(id));
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  function targetStage() {
    const vh = innerHeight; let i = 0;
    scenes.forEach((s, k) => { if (s.getBoundingClientRect().top <= vh * .5) i = k; });
    if (i >= scenes.length - 1) return scenes.length - 1;
    const r = scenes[i].getBoundingClientRect(), span = r.height - vh, p = span <= 0 ? (r.top <= 0 ? 1 : 0) : clamp01(-r.top / span);
    const m = clamp01((p - .45) / .55);
    return i + m * m * (3 - 2 * m);
  }
  function layout() {
    const w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight, aspect = w / h;
    renderer.setSize(w, h, false); composer.setSize(w, h); bloom.setSize(w, h); camera.aspect = aspect;
    if (aspect < .9) { camera.position.z = 15.5; group.position.set(0, 1.9, 0); group.scale.setScalar(1); }        // 直式手機：圖在上、文字卡在下
    else if (innerWidth < 900) { camera.position.z = 11; group.position.set(0, 1.3, 0); group.scale.setScalar(.85); }
    else { const s = Math.min(1, .55 + aspect * .25); camera.position.z = 10; group.position.set(2.6 * s, 0, 0); group.scale.setScalar(s); }   // 桌機：圖在右、文字卡在左
    camera.updateProjectionMatrix();
  }
  addEventListener("resize", layout); layout();

  let mouseX = 0, mouseY = 0, camX = 0, camY = 0, stage = targetStage(), t = 0, last = performance.now(), running = false, shown = false, rafId = 0;
  addEventListener("pointermove", (e) => { mouseX = e.clientX / innerWidth * 2 - 1; mouseY = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  function frame(now) {
    if (!running) return;
    const dt = Math.min(.1, (now - last) / 1000); last = now; t += dt;
    stage += (targetStage() - stage) * (1 - Math.exp(-dt * 4.5));
    if (!isFinite(stage)) stage = targetStage();   // 防呆：旅程層關閉後恢復繪製時，避免幕進度變成無效值
    const k = Math.max(0, Math.min(SHAPES.length - 2, Math.floor(stage)));
    if (k !== pairK) setPair(k);
    mat.uniforms.uMix.value = clamp01(stage - k); mat.uniforms.uTime.value = t;
    camX += (mouseX * .7 - camX) * (1 - Math.exp(-dt * 3)); camY += (-mouseY * .45 - camY) * (1 - Math.exp(-dt * 3));
    updateMarket(dt, t, stage);
    camera.position.x = camX; camera.position.y = camY; camera.lookAt(group.position.x * .4, group.position.y * .4, 0);
    composer.render();
    if (!shown) { shown = true; intro.classList.add("is-3d"); }   // 第一格畫好才換掉 2D
    rafId = requestAnimationFrame(frame);
  }
  // 展示區在畫面上、且人生旅程全螢幕層沒有開著（html.j3d-open）時才繪製，避免兩個 3D 場景同時跑
  let inView = false;
  const journeyOpen = () => document.documentElement.classList.contains("j3d-open");
  const sync = () => {
    const want = inView && !journeyOpen();
    // 停止時一併取消排好的下一格，避免短時間內停了又開時疊出兩條繪製迴圈
    if (want && !running) { running = true; last = performance.now(); cancelAnimationFrame(rafId); rafId = requestAnimationFrame(frame); }
    else if (!want) { running = false; cancelAnimationFrame(rafId); }
  };
  new IntersectionObserver(([en]) => { inView = en.isIntersecting; sync(); }).observe(intro);
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); running = false; cancelAnimationFrame(rafId); intro.classList.remove("is-3d"); });
}
