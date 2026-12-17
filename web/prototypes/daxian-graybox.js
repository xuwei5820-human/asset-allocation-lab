/* 達賢圖書館場景灰模原型 v0.1（2026-12-16，D-2026-12-16-01）
   目的：確認「草坡 → 2 樓正門 → 2 樓大廳與中庭 → 沿樓梯一層一層爬到 8 樓」的路線、比例與空間感。
   參考（只看不貼）：政大達賢圖書館官方「建築紀錄」「樓層配置」頁、官方 360 環景導覽（walkinto.in）、使用者提供的中庭照片。
   以下尺寸都是目測推估的暫定值（單位：公尺），不是建築圖面數字：
   - 2 樓樓板 y=5（1 樓為停車與接駁、地面 y=0）；樓高 4.2；屋頂 y≈34.4。
   - 中庭（挑空）在 3 樓是 18 × 15 公尺；北、西、東三面每往上一層退 2.6 公尺（官方紀錄的「層退式書架」），南面走廊垂直疊。
   - 各層退出來的那一條是靠欄杆的閱讀桌＋走道，後面整面書牆；樓梯是同方向往上疊的直跑梯（照片中央那一串）。 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const FH = 4.2, Y2 = 5, R = 2.6, X0 = 29.5, ZN = -27, ZS = 14, ZB = 8, T = .45;
const yL = (k) => Y2 + (k - 2) * FH;            // k=2..8 樓板面；k=9 為屋頂
const YR = yL(9);
const eN = (k) => -7 - R * (k - 3);             // 各層北側欄杆位置（k=2 為虛擬值，給樓梯公式用）
const hW = (k) => 9 + R * (k - 3);              // 各層東西兩側欄杆位置（半寬）
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const narrow = () => innerWidth <= 720;

/* ---------- 渲染器與場景 ---------- */
const cv = document.getElementById("gl");
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const sc = new THREE.Scene();
sc.fog = new THREE.Fog("#D8E6EC", 90, 420);
const cam = new THREE.PerspectiveCamera(narrow() ? 68 : 58, innerWidth / innerHeight, .1, 900);
const UP = new THREE.Vector3(0, 1, 0), o = new THREE.Object3D();
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// 天空：上下漸層天球
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color("#5E93C8") }, bot: { value: new THREE.Color("#DCEAF0") } },
  vertexShader: "varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: "uniform vec3 top; uniform vec3 bot; varying float h; void main(){ gl_FragColor = vec4(mix(bot, top, pow(clamp(h, 0.0, 1.0), 0.5)), 1.0);\n#include <colorspace_fragment>\n}" });
const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16), skyMat); sc.add(sky);

// 光：天光＋太陽（從南方高處照進採光罩，室內靠陰影分出樓板下的暗處）
sc.add(new THREE.HemisphereLight("#E4EEF2", "#6B6458", 1.15));
sc.add(new THREE.AmbientLight("#FFF4E6", .35));
const sun = new THREE.DirectionalLight("#FFF3DE", 2.4); sun.position.set(30, 90, 55); sun.target.position.set(0, 10, -5);
sun.castShadow = true; sun.shadow.mapSize.set(narrow() ? 1024 : 4096, narrow() ? 1024 : 4096);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 220 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
sc.add(sun, sun.target);

/* ---------- 材質（canvas 程式產生，不用照片） ---------- */
function canvasTex(w, h, draw, rep = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const noise = (g, w, h, n, a) => { for (let j = 0; j < n; j++) { g.fillStyle = `rgba(${rnd() < .5 ? "0,0,0" : "255,255,255"},${a * rnd()})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); } };
// 清水模：模板接縫＋繫結孔（一張貼圖代表 1.8 × 0.9 公尺）
const concreteTex = canvasTex(512, 256, (g, w, h) => { g.fillStyle = "#B9B6AF"; g.fillRect(0, 0, w, h); noise(g, w, h, 5000, .06);
  g.strokeStyle = "rgba(60,55,50,.25)"; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  g.fillStyle = "rgba(70,65,60,.45)"; [[.17, .25], [.5, .25], [.83, .25], [.17, .75], [.5, .75], [.83, .75]].forEach(([x, y]) => { g.beginPath(); g.arc(x * w, y * h, 5, 0, 7); g.fill(); }); });
const tileTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#8E959A"; g.fillRect(0, 0, w, h); noise(g, w, h, 1500, .08); g.strokeStyle = "rgba(40,45,50,.35)"; g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); } });
const carpetTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#2E4676"; g.fillRect(0, 0, w, h); noise(g, w, h, 6000, .1); });
const floorTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#CDBFA8"; g.fillRect(0, 0, w, h); noise(g, w, h, 2500, .05); });
// 書牆：木框 7 層，書背顏色隨機（一張貼圖代表 1.2 公尺寬、整層高）
const BOOK = ["#7A4A3A", "#2F4B6E", "#C8B48A", "#5E7B5A", "#8C2F2F", "#E8E0CF", "#3A3A3A", "#B57A3C", "#6C8EA8", "#D9CBB0", "#4A5D78", "#9A6B4F", "#F0EBE0"];
function shelfTex() { return canvasTex(256, 768, (g, w, h) => {
  g.fillStyle = "#D2AE80"; g.fillRect(0, 0, w, h); const rows = 7, rh = h / rows, fr = 10;
  for (let r = 0; r < rows; r++) { const y0 = r * rh + fr; g.fillStyle = "#6E5A45"; g.fillRect(fr, y0, w - fr * 2, rh - fr * 1.6);
    let x = fr + 2; while (x < w - fr - 4) { const bw = 6 + rnd() * 12, bh = (rh - fr * 2) * (.66 + rnd() * .3);
      if (rnd() < .06) { x += bw * 1.5; continue; } g.fillStyle = BOOK[(rnd() * BOOK.length) | 0]; g.fillRect(x, y0 + rh - fr * 1.6 - bh, Math.min(bw, w - fr - x), bh);
      g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(x, y0 + rh - fr * 1.6 - bh, 1.5, bh); x += bw + .6; } }
  g.fillStyle = "#C49E70"; g.fillRect(0, 0, fr, h); g.fillRect(w - fr, 0, fr, h); }); }
const shelfMap = shelfTex();

const M = {
  concrete: new THREE.MeshStandardMaterial({ map: concreteTex, roughness: .92 }),
  slabEdge: new THREE.MeshStandardMaterial({ color: "#C9C6BF", roughness: .9 }),
  ceiling: new THREE.MeshStandardMaterial({ color: "#D9D6CF", roughness: 1 }),
  tile: new THREE.MeshStandardMaterial({ map: tileTex, roughness: .85 }),
  carpet: new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 1 }),
  floor: new THREE.MeshStandardMaterial({ map: floorTex, roughness: .8 }),
  wood: new THREE.MeshStandardMaterial({ color: "#D4AA72", roughness: .6 }),
  chair: new THREE.MeshStandardMaterial({ color: "#8A5A32", roughness: .7 }),
  white: new THREE.MeshStandardMaterial({ color: "#F4F3EF", roughness: .5 }),
  steel: new THREE.MeshStandardMaterial({ color: "#9AA3A8", roughness: .35, metalness: .7 }),
  truss: new THREE.MeshStandardMaterial({ color: "#E9EDEF", roughness: .5, metalness: .3 }),
  glass: new THREE.MeshStandardMaterial({ color: "#D6E8EC", roughness: .05, metalness: .1, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide }),
  skyGlass: new THREE.MeshStandardMaterial({ color: "#E8F4FA", roughness: .05, transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide }),
  facadeGlass: new THREE.MeshStandardMaterial({ color: "#3E5560", roughness: .15, metalness: .5 }),
  grass: new THREE.MeshStandardMaterial({ color: "#6E9A4E", roughness: 1 }),
  stone: new THREE.MeshStandardMaterial({ color: "#A9A79F", roughness: .9 }),
  dark: new THREE.MeshStandardMaterial({ color: "#2B3236", roughness: .8 }),
};

// 方塊（給最小／最大座標），UV 依實際尺寸換算，讓材質不被拉伸
function boxMM(x1, y1, z1, x2, y2, z2, mat, s = 1.8, cast = true) {
  const w = Math.abs(x2 - x1), h = Math.abs(y2 - y1), d = Math.abs(z2 - z1);
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / s, uv.getY(i) * dims[f][1] / (s / 2)); }
  const m = new THREE.Mesh(g, mat); m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); m.castShadow = cast; m.receiveShadow = true; return m;
}
const building = new THREE.Group(), southFacade = new THREE.Group(), roof = new THREE.Group(); sc.add(building, southFacade, roof);
const add = (g, ...ms) => { ms.forEach((m) => g.add(m)); return ms[0]; };

/* ---------- 地形：南側大草坡從地面 y=0 升到 2 樓正門平台 y=5 ---------- */
const hT = (x, z) => { const sx = 1 - THREE.MathUtils.smoothstep(Math.abs(x), 31, 44);
  const sz = z >= ZS ? (z <= 22 ? 1 : 1 - THREE.MathUtils.smoothstep(z, 22, 62)) : THREE.MathUtils.smoothstep(z, 4, ZS); return 5 * sx * sz; };
{ const g = new THREE.PlaneGeometry(520, 520, 160, 160).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let v = 0; v < p.count; v++) { const x = p.getX(v), z = p.getZ(v); const far = Math.hypot(x, z + 20);
    p.setY(v, hT(x, z) - .02 + THREE.MathUtils.smoothstep(far, 120, 260) * (6 + Math.sin(x * .03) * 5 + Math.cos(z * .025) * 4)); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, M.grass); m.receiveShadow = true; sc.add(m); }
// 正門平台（磁磚）與草坡上的石板步道
add(sc, boxMM(-30, 4.8, ZS, 30, 5.02, 22.5, M.tile, 1));
for (let z = 23.5; z < 64; z += 1.3) { const x = Math.sin(z * .09) * 1.2; const y = hT(x, z); const s = boxMM(x - 1.1 - rnd() * .3, y - .05, z - .45, x + 1.1 + rnd() * .3, y + .06, z + .45, M.stone, 1, false); s.rotation.y = (rnd() - .5) * .1; sc.add(s); }
// 平台兩側矮牆與欄杆（官方 360 環景：平台邊有不鏽鋼欄杆）
[-30, 30].forEach((x) => { add(sc, boxMM(x - .15, 0, ZS, x + .15, 5.6, 22.5, M.concrete)); add(sc, boxMM(x - .03, 5.6, ZS, x + .03, 6.6, 22.5, M.steel)); });

/* ---------- 建築外殼 ---------- */
// 東、西、北外牆：清水模＋每層一條水平窗帶
[[-X0 - .4, -X0], [X0, X0 + .4]].forEach(([a, b]) => { add(building, boxMM(a, 0, ZN, b, YR + 1.2, ZS, M.concrete));
  for (let k = 2; k <= 8; k++) add(building, boxMM(a < 0 ? a - .02 : b - .01, yL(k) + 1, ZN + 2, a < 0 ? a + .01 : b + .02, yL(k) + 3.2, ZS - 2, M.facadeGlass, 1.8, false)); });
add(building, boxMM(-X0 - .4, 0, ZN - .4, X0 + .4, YR + 1.2, ZN, M.concrete));
for (let k = 2; k <= 8; k++) add(building, boxMM(-X0 + 2, yL(k) + 1, ZN - .42, X0 - 2, yL(k) + 3.2, ZN - .39, M.facadeGlass, 1.8, false));
// 南立面：正門兩側清水模、入口玻璃門、「達賢圖書館」字牆、上方玻璃帷幕＋垂直隔柵（官方紀錄：外牆隔柵）
add(southFacade, boxMM(-X0, Y2, ZS, -3, 13, ZS + .4, M.concrete));
add(southFacade, boxMM(3, Y2, ZS, X0, 13, ZS + .4, M.concrete));
add(southFacade, boxMM(-3, 9.2, ZS, 3, 13, ZS + .4, M.concrete));
add(southFacade, boxMM(-3, Y2, ZS + .15, 3, 9.2, ZS + .2, M.glass, 1.8, false));
add(southFacade, boxMM(-X0, 13, ZS + .05, X0, YR + 1.2, ZS + .1, M.facadeGlass, 1.8, false));
add(southFacade, boxMM(-X0 - .4, YR, ZS, X0 + .4, YR + 1.2, ZS + .8, M.concrete));
{ const n = Math.floor(X0 * 2 / .9), fins = new THREE.InstancedMesh(new THREE.BoxGeometry(.12, YR + 1.2 - 13, .7), M.concrete, n); fins.castShadow = true;
  for (let j = 0; j < n; j++) { o.position.set(-X0 + .45 + j * .9, (13 + YR + 1.2) / 2, ZS + .55); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); fins.setMatrixAt(j, o.matrix); }
  southFacade.add(fins); }
{ const t = canvasTex(1024, 384, (g, w, h) => { g.fillStyle = "#C3C2BD"; g.fillRect(0, 0, w, h); noise(g, w, h, 4000, .05);
    g.fillStyle = "#6E4B3A"; g.font = "700 150px 'Noto Serif TC', 'PMingLiU', serif"; g.textAlign = "center"; g.fillText("達賢圖書館", w / 2, 200);
    g.font = "italic 600 58px Georgia, serif"; g.fillText("Dah Hsian Seetoo Library", w / 2, 300); }, false);
  const wall = boxMM(-14, Y2, ZS + .4, -4, 12, ZS + .55, M.concrete); southFacade.add(wall);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.4), new THREE.MeshStandardMaterial({ map: t, roughness: .8 })); sign.position.set(-9, 9.2, ZS + .56); southFacade.add(sign); }

/* ---------- 樓板：2 樓滿鋪；3–8 樓挖掉逐層變大的中庭 ---------- */
add(building, boxMM(-X0, 0, ZN, X0, .2, ZS, M.dark, 4));                                   // 1 樓停車層地面
add(building, boxMM(-X0, Y2 - T, ZN, X0, Y2, ZS, M.floor, 2));                             // 2 樓樓板
add(building, boxMM(-9, Y2, eN(3), 9, Y2 + .02, ZB, M.carpet, 2, false));                  // 2 樓中庭藍色地毯
{ const t = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = "rgba(0,0,0,0)"; g.clearRect(0, 0, w, h); g.fillStyle = "rgba(214,174,92,.85)"; g.font = "700 210px 'Noto Serif TC', serif"; g.textAlign = "center"; g.fillText("達賢", w / 2, 300); }, false);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 1 })); m.position.set(0, Y2 + .03, 1.5); m.receiveShadow = true; building.add(m); }
for (let k = 3; k <= 8; k++) { const y = yL(k), W = hW(k), e = eN(k);
  add(building, boxMM(-X0, y - T, ZN, X0, y, e, M.floor, 2));      // 北
  add(building, boxMM(-X0, y - T, ZB, X0, y, ZS, M.floor, 2));     // 南走廊
  add(building, boxMM(-X0, y - T, e, -W, y, ZB, M.floor, 2));      // 西
  add(building, boxMM(W, y - T, e, X0, y, ZB, M.floor, 2)); }      // 東
// 屋頂：中庭上方是鋼桁架＋玻璃採光罩（官方紀錄：屋頂採光罩），範圍蓋到 8 樓退台
const SK = { x: hW(9), z: eN(9) };
add(roof, boxMM(-X0 - .4, YR, ZN - .4, X0 + .4, YR + .6, SK.z, M.concrete));
add(roof, boxMM(-X0 - .4, YR, ZB, X0 + .4, YR + .6, ZS + .4, M.concrete));
add(roof, boxMM(-X0 - .4, YR, SK.z, -SK.x, YR + .6, ZB, M.concrete));
add(roof, boxMM(SK.x, YR, SK.z, X0 + .4, YR + .6, ZB, M.concrete));
{ const span = ZB - SK.z, n = Math.round(SK.x * 2 / 3.2), depth = 1.6, parts = [];
  for (let j = 0; j <= n; j++) { const x = -SK.x + j * (SK.x * 2 / n), zc = (ZB + SK.z) / 2;
    parts.push([x, YR + depth, zc, .18, .22, span], [x, YR + .1, zc, .14, .16, span]);   // 上下弦
    for (let q = 0; q < span / 1.6; q++) { const z0 = SK.z + q * 1.6; parts.push([x, YR + depth / 2 + .05, z0 + .8, .08, depth * 1.15, .08, (q % 2 ? 1 : -1) * .78]); } }
  for (let z = SK.z; z <= ZB + .01; z += 2.4) parts.push([0, YR + depth + .15, z, SK.x * 2, .1, .1]);   // 檁條
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.truss, parts.length); im.castShadow = true;
  parts.forEach(([x, y, z, w, h, d, rx = 0], j) => { o.position.set(x, y, z); o.rotation.set(rx, 0, 0); o.scale.set(w, h, d); o.updateMatrix(); im.setMatrixAt(j, o.matrix); });
  roof.add(im);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(SK.x * 2, span).rotateX(-Math.PI / 2), M.skyGlass); g.position.set(0, YR + depth + .3, (ZB + SK.z) / 2); roof.add(g); }

/* ---------- 書牆（每層退台後方整面）、2 樓展示牆 ---------- */
function shelfWall(x1, z1, x2, z2, y1, y2, face) {   // face：書背朝向（+z、+x 或 -x）
  const len = Math.hypot(x2 - x1, z2 - z1), mat = new THREE.MeshStandardMaterial({ map: shelfMap.clone(), roughness: .75 });
  mat.map.repeat.set(len / 1.2, 1); mat.map.needsUpdate = true;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(len, y2 - y1), mat); p.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
  p.rotation.y = face === "+z" ? 0 : face === "+x" ? Math.PI / 2 : -Math.PI / 2; p.receiveShadow = true; building.add(p);
  // 書架本體（讓書牆有厚度、擋光）
  const back = face === "+z" ? boxMM(x1, y1, z1 - .45, x2, y2, z1 - .01, M.wood) : face === "+x" ? boxMM(x1 - .45, y1, z1, x1 - .01, y2, z2, M.wood) : boxMM(x1 + .01, y1, z1, x1 + .45, y2, z2, M.wood);
  building.add(back);
}
for (let k = 3; k <= 8; k++) { const y1 = yL(k), y2 = k === 8 ? YR : yL(k + 1) - T, e = eN(k + 1), W = hW(k + 1);
  shelfWall(-W, e, W, e, y1, y2, "+z"); shelfWall(-W, e, -W, ZB, y1, y2, "+x"); shelfWall(W, e, W, ZB, y1, y2, "-x"); }
// 2 樓北牆：特藏展示牆＋觸控電視牆（官方 360 環景「挑空展示區」）
add(building, boxMM(-9, Y2, eN(3) - .5, 9, yL(3) - T, eN(3), M.concrete));
{ const tv = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.5), new THREE.MeshBasicMaterial({ color: "#9FC9E8" })); tv.position.set(0, Y2 + 1.9, eN(3) + .02); building.add(tv);
  [-5, 5].forEach((x) => { add(building, boxMM(x - 1.6, Y2 + .3, eN(3), x + 1.6, Y2 + 3.4, eN(3) + .12, M.wood));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.8), new THREE.MeshBasicMaterial({ color: "#F5E3C2" })); glow.position.set(x, Y2 + 1.85, eN(3) + .13); building.add(glow); }); }
// 2 樓東西兩側：玻璃隔間（特藏中心、閱覽區）
[-9, 9].forEach((x) => { add(building, boxMM(x - .04, Y2, eN(3), x + .04, yL(3) - T, ZB, M.glass, 1.8, false));
  for (let z = eN(3); z <= ZB; z += 3) add(building, boxMM(x - .06, Y2, z - .04, x + .06, yL(3) - T, z + .04, M.steel)); });
// 2 樓大廳：借還書櫃台
add(building, boxMM(6.8, Y2, 9.8, 10.5, Y2 + 1.05, 11, M.white));
add(building, boxMM(6.7, Y2 + 1.05, 9.7, 10.6, Y2 + 1.12, 11.1, M.wood));

/* ---------- 欄杆（玻璃＋不鏽鋼扶手），樓梯落地處留缺口 ---------- */
function rail(x1, z1, x2, z2, y) {
  const g = new THREE.Group(), len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(x2 - x1, z2 - z1);
  const pane = new THREE.Mesh(new THREE.BoxGeometry(.025, 1.05, len), M.glass); pane.position.set(0, .6, 0); g.add(pane);
  const top = new THREE.Mesh(new THREE.BoxGeometry(.06, .06, len), M.steel); top.position.y = 1.15; top.castShadow = true; g.add(top);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(.3, .12, len), M.slabEdge); edge.position.y = .06; g.add(edge);
  g.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); g.rotation.y = ang; building.add(g);
}
for (let k = 3; k <= 8; k++) { const y = yL(k), W = hW(k), e = eN(k);
  rail(-W, e, 4.1, e, y); rail(5.9, e, W, e, y); rail(-W, e, -W, ZB, y); rail(W, e, W, ZB, y); rail(-W, ZB, W, ZB, y); }

/* ---------- 樓梯：同方向往上疊的直跑梯，每段從本層退台爬到上一層 ---------- */
const flightZ = (k) => eN(k + 1) + .8;
{ const steps = [], N = 24, run = 10 / N, rise = FH / N;
  for (let k = 2; k <= 7; k++) { const y0 = yL(k), z = flightZ(k);
    for (let i = 0; i < N; i++) steps.push([-5 + (i + .5) * run, y0 + (i + 1) * rise - .03, z]);
    const L = Math.hypot(10, FH), a = Math.atan2(FH, 10);
    [-.72, .72].forEach((dz) => { const s = new THREE.Mesh(new THREE.BoxGeometry(L, .32, .06), M.steel); s.position.set(0, y0 + FH / 2 - .05, z + dz); s.rotation.z = a; s.castShadow = true; building.add(s);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(L, .95, .02), M.glass); gl.position.set(0, y0 + FH / 2 + .55, z + dz); gl.rotation.z = a; building.add(gl);
      const hr = new THREE.Mesh(new THREE.BoxGeometry(L, .05, .05), M.steel); hr.position.set(0, y0 + FH / 2 + 1.05, z + dz); hr.rotation.z = a; building.add(hr); });
    add(building, boxMM(4.2, yL(k + 1) - .2, eN(k + 1), 5.8, yL(k + 1), z + .75, M.slabEdge)); }   // 上端平台
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(run + .02, .06, 1.4), M.white, steps.length); im.castShadow = im.receiveShadow = true;
  steps.forEach(([x, y, z], j) => { o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); im.setMatrixAt(j, o.matrix); }); building.add(im); }

/* ---------- 閱讀桌（靠欄杆一排，白色隔板朝中庭）＋椅子 ---------- */
{ const desks = [];
  for (let k = 3; k <= 8; k++) { const y = yL(k), W = hW(k), e = eN(k);
    for (let x = -W + 1.2; x <= W - 1.2; x += 2.3) if (Math.abs(x) > 7.2) desks.push([x, y, e - .55, 0]);
    for (let z = e - .4; z <= ZB - 1.5; z += 2.3) { desks.push([-W - .55, y, z, Math.PI / 2]); desks.push([W + .55, y, z, -Math.PI / 2]); } }
  const top = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, .06, .8), M.wood, desks.length);
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1.42, .7, .7), M.wood, desks.length);
  const panel = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, .55, .03), M.white, desks.length);
  const seat = new THREE.InstancedMesh(new THREE.BoxGeometry(.48, .5, .48), M.chair, desks.length * 2);
  const q = new THREE.Quaternion(), v = new THREE.Vector3();
  desks.forEach(([x, y, z, r], j) => { q.setFromAxisAngle(UP, r);
    const put = (im, idx, dx, dy, dz) => { v.set(dx, dy, dz).applyQuaternion(q); o.position.set(x + v.x, y + v.y, z + v.z); o.quaternion.copy(q); o.scale.setScalar(1); o.updateMatrix(); im.setMatrixAt(idx, o.matrix); };
    put(top, j, 0, .76, 0); put(body, j, 0, .37, 0); put(panel, j, 0, 1.06, .38); put(seat, j * 2, -.38, .25, -.65); put(seat, j * 2 + 1, .38, .25, -.65); });
  [top, body, panel, seat].forEach((m) => { m.castShadow = m.receiveShadow = true; building.add(m); }); }

/* ---------- 周邊：樹、指南山、遠處住宅大樓、後方景觀滯洪池與湖濱悅讀小屋 ---------- */
{ const n = 170, crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: "#4F7F45", roughness: 1, flatShading: true }), n);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.18, .25, 1, 6).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: "#5A4632" }), n);
  const cols = ["#4F7F45", "#5E8F4E", "#3F6E3E", "#6C9A55"].map((c) => new THREE.Color(c)); let c = 0;
  for (let j = 0; j < 4000 && c < n; j++) { const x = (rnd() - .5) * 220, z = (rnd() - .5) * 220 - 10;
    if (Math.abs(x) < 36 && z > ZN - 6 && z < 26) continue; if (Math.abs(x) < 6 && z > 20 && z < 70) continue;
    const y = hT(x, z), s = 2.2 + rnd() * 2.2, h = 2.5 + rnd() * 2;
    o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.set(1, h, 1); o.updateMatrix(); trunk.setMatrixAt(c, o.matrix);
    o.position.set(x, y + h + s * .6, z); o.scale.set(s, s * .85, s); o.updateMatrix(); crown.setMatrixAt(c, o.matrix); crown.setColorAt(c, cols[c % 4]); c++; }
  crown.count = trunk.count = c; crown.castShadow = true; sc.add(crown, trunk); }
for (let j = 0; j < 7; j++) { const a = -.9 + j * .32, r = 330 + rnd() * 60, h = 70 + rnd() * 80;
  const m = new THREE.Mesh(new THREE.ConeGeometry(110 + rnd() * 60, h, 7), new THREE.MeshStandardMaterial({ color: "#5D7F5A", roughness: 1, flatShading: true }));
  m.position.set(Math.sin(a) * r, h / 2 - 8, -Math.cos(a) * r); sc.add(m); }
{ const winTex = canvasTex(128, 256, (g, w, h) => { g.fillStyle = "#C9BBA6"; g.fillRect(0, 0, w, h); g.fillStyle = "#5B6770"; for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 22) g.fillRect(x, y, 12, 8); });
  for (let j = 0; j < 14; j++) { const x = -150 + j * 24 + rnd() * 10, z = 150 + rnd() * 70, h = 30 + rnd() * 45, w = 14 + rnd() * 8;
    const mat = new THREE.MeshStandardMaterial({ map: winTex.clone(), roughness: .9 }); mat.map.repeat.set(w / 10, h / 20); mat.map.needsUpdate = true;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 12), mat); b.position.set(x, h / 2, z); sc.add(b); } }
{ const pond = new THREE.Mesh(new THREE.PlaneGeometry(60, 26).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#5C8C9A", roughness: .15, metalness: .2 })); pond.position.set(-4, .05, -46); sc.add(pond);
  add(sc, boxMM(16, 0, -44, 28, 7, -36, M.concrete)); add(sc, boxMM(15.9, 1.2, -36.05, 28.1, 5.8, -35.9, M.facadeGlass, 1.8, false)); }

/* ---------- 路線：草坡 → 正門 → 2 樓大廳 → 中庭 → 每段樓梯爬一層 → 8 樓 ---------- */
const STOPS = ["出發", "整理行囊", "每月開銷", "雨天基金", "結婚", "第一個孩子", "買房或租屋", "市場風暴", "退休", "人生結算"];
const WHERE = ["大草坡步道起點", "2 樓正門・字牆", "2 樓大廳・借還書櫃台", "2 樓中庭・挑空展示區", "3 樓", "4 樓", "5 樓", "6 樓", "7 樓", "8 樓頂層・俯瞰中庭"];
const P = [], stopAt = [];
const pt = (x, y, z, stop) => { P.push(new THREE.Vector3(x, y, z)); if (stop) stopAt.push(P.length - 1); };
[64, 54, 44, 34, 26].forEach((z, j) => { const x = Math.sin(z * .09) * 1.2; pt(x, hT(x, z), z, j === 0); });
pt(-1.5, Y2, 20.5); pt(-7, Y2, 17.4, true); pt(-1.2, Y2, 16.2); pt(0, Y2, 14.2); pt(.8, Y2, 12.4);
pt(5.2, Y2, 11.4, true); pt(3.5, Y2, 6); pt(0, Y2, 1, true);
for (let k = 2; k <= 7; k++) { const y = yL(k), e = eN(k), z = flightZ(k);
  pt(-3.6, y, e - .5); pt(-6.2, y, e - 1.1); pt(-5.6, y, z); pt(-5, y, z); pt(5, yL(k + 1), z); pt(5.4, yL(k + 1), eN(k + 1) - .3); pt(3.6, yL(k + 1), eN(k + 1) - .55);
  pt(0, yL(k + 1), eN(k + 1) - .55, true); }
// 累積距離；道路位置 pos：第 i 站＝i，站與站之間依距離線性
const D = [0]; for (let j = 1; j < P.length; j++) D.push(D[j - 1] + P[j].distanceTo(P[j - 1]));
const SD = stopAt.map((j) => D[j]), TOTAL = D[D.length - 1];
const posToD = (pos) => { pos = clamp(pos, 0, STOPS.length - 1); const i = Math.min(Math.floor(pos), STOPS.length - 2); return SD[i] + (SD[i + 1] - SD[i]) * (pos - i); };
const dToPos = (d) => { let i = 0; while (i < SD.length - 2 && d > SD[i + 1]) i++; return i + (d - SD[i]) / (SD[i + 1] - SD[i]); };
function at(d) { d = clamp(d, 0, TOTAL); let j = 1; while (j < D.length - 1 && D[j] < d) j++;
  const a = P[j - 1], b = P[j], f = (d - D[j - 1]) / Math.max(1e-6, D[j] - D[j - 1]); return { p: a.clone().lerp(b, f), t: b.clone().sub(a).normalize(), seg: j }; }
// 路線線條（俯瞰時看整條路）
{ const g = new THREE.BufferGeometry().setFromPoints(P.map((v) => v.clone().setY(v.y + .08))); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: "#5BE3B0" })); sc.add(l); }

/* ---------- 標籤、站點光圈、NPC 位置 ---------- */
const FONT = '"Noto Sans TC", "Microsoft JhengHei", sans-serif';
function label(text, h = .42, bg = "rgba(7,11,13,.82)", fg = "#E8F0EE") {
  const t = canvasTex(640, 96, (g, w, hh) => { g.font = "500 44px " + FONT; const tw = Math.min(w - 8, g.measureText(text).width + 60);
    g.fillStyle = bg; g.beginPath(); g.roundRect((w - tw) / 2, 4, tw, hh - 8, 40); g.fill(); g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, hh / 2 + 2); }, false);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.center.set(.5, 0); s.scale.set(h * 640 / 96, h, 1); return s;
}
const stopLabels = [];
stopAt.forEach((j, i) => { const p = P[j];
  const ring = new THREE.Mesh(new THREE.RingGeometry(.75, .95, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#5BE3B0", transparent: true, opacity: .8 })); ring.position.copy(p).setY(p.y + .06); sc.add(ring);
  const l = label(i + " " + STOPS[i], .5, "rgba(10,40,32,.88)", "#B9F7DF"); l.position.copy(p).setY(p.y + 2.6); sc.add(l); stopLabels.push(l); });
const loader = new THREE.TextureLoader(), sprites = [];
function makeSprite(url, h) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: loader.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; fit(s); }), transparent: true, alphaTest: .04 })); s.center.set(.5, 0); s.userData.h = h; fit(s); sprites.push(s); return s; }
function fit(s) { const img = s.material.map && s.material.map.image; const r = img && img.width ? img.width / img.height : .55; s.scale.set(s.userData.h * r, s.userData.h, 1); }
// 位置與正式遊戲 NPCS 的 pos 相同（站間比例）；落在樓梯上時移到最近的平地
const NPCS = [["謝孟恭", "xie-menggong", .72], ["游庭澔", "you-tinghao", 5.72], ["Trump", "trump", 6.72], ["統神", "tongshen", 6.25], ["國動", "guodong", 3.75], ["超負荷", "chaofuhe", 1.75],
  ["羅傑", "roger", 7.85], ["看報紙的阿公", "grandpa", 1.3], ["8+9", "bro", 2.25], ["菜籃族阿姨", "auntie", 3.25], ["外送小哥", "courier", 4.3], ["算命仙", "fortune", 5.25], ["理專", "banker", 7.4], ["跳舞的阿嬤", "granny", 8.35]];
NPCS.forEach(([name, img, pos]) => { let d = posToD(pos), a = at(d);
  for (let k = 1; Math.abs(a.t.y) > .05 && k < 80; k++) { const b = at(d + k * .25), c = at(d - k * .25); if (Math.abs(b.t.y) < .05) { a = b; break; } if (Math.abs(c.t.y) < .05) { a = c; break; } }
  const side = new THREE.Vector3().crossVectors(a.t, UP).setY(0).normalize(), p = a.p.clone().addScaledVector(side, 1.1);
  const lv = Math.round((a.p.y - Y2) / FH) + 2;   // 3 樓以上：站在樓梯頭尾旁的空地（樓梯和閱讀桌之間），不站在欄杆外
  if (a.p.y > Y2 + 1) p.set(a.p.x < 0 ? -6.6 : 6.6, a.p.y, eN(lv) - 1.7);
  const s = makeSprite("../img/characters/npc/" + img + ".webp", 1.7); s.position.copy(p); sc.add(s);
  const l = label(name, .3); l.position.copy(p).setY(p.y + 1.95); sc.add(l); });

/* ---------- 主角與操作 ---------- */
const hero = makeSprite("../img/characters/william/01-back.webp", 1.75); sc.add(hero);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(.4, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: .25, depthWrite: false })); sc.add(shadow);
let dist = 0, target = 0, yaw = 0, pitch = 0, overview = false, cut = false;
const KEYS = new Set(); addEventListener("keydown", (e) => { if (e.target.tagName === "BUTTON" && e.code === "Space") return;
  KEYS.add(e.code); if (/^Digit\d$/.test(e.code)) target = SD[+e.code.slice(5)];
  if (e.code === "KeyO") setView(!overview); if (e.code === "KeyC") setCut(!cut); });
addEventListener("keyup", (e) => KEYS.delete(e.code)); addEventListener("blur", () => KEYS.clear());
addEventListener("wheel", (e) => { if (!overview) target = clamp(target + e.deltaY * .012, 0, TOTAL); }, { passive: true });
let drag = null; cv.addEventListener("pointerdown", (e) => { if (!overview) drag = { x: e.clientX, y: e.clientY }; });
addEventListener("pointermove", (e) => { if (!drag) return; yaw -= (e.clientX - drag.x) * .006; pitch = clamp(pitch + (e.clientY - drag.y) * .004, -.6, .9); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", () => { drag = null; });
const stopsEl = document.getElementById("stops"), nowEl = document.getElementById("now");
STOPS.forEach((s, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = i + " " + s; b.onclick = () => { target = SD[i]; if (overview) setView(false); }; stopsEl.appendChild(b); });
const controls = new OrbitControls(cam, cv); controls.enabled = false; controls.target.set(0, 14, -6); controls.enableDamping = true;
function setView(on) { overview = on; controls.enabled = on; document.getElementById("bView").setAttribute("aria-pressed", on);
  if (on) { cam.position.set(70, 75, 95); controls.target.set(0, 14, -6); controls.update(); stopLabels.forEach((l) => { l.visible = true; }); } setCut(on); }
function setCut(on) { cut = on; southFacade.visible = roof.visible = !on; document.getElementById("bCut").setAttribute("aria-pressed", on); }
document.getElementById("bView").onclick = () => setView(!overview);
document.getElementById("bCut").onclick = () => setCut(!cut);

/* ---------- 每格更新 ---------- */
const camPos = new THREE.Vector3(), look = new THREE.Vector3(), dir = new THREE.Vector3(0, 0, -1); let last = performance.now(), first = true, walkPh = 0, lastLabel = "";
function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const sp = (KEYS.has("ShiftLeft") || KEYS.has("ShiftRight") ? 14 : 4.5) * dt;
  if (KEYS.has("KeyW") || KEYS.has("ArrowUp")) target = Math.min(TOTAL, target + sp);
  if (KEYS.has("KeyS") || KEYS.has("ArrowDown")) target = Math.max(0, target - sp);
  if (KEYS.has("KeyA") || KEYS.has("ArrowLeft")) yaw += dt * 1.6;
  if (KEYS.has("KeyD") || KEYS.has("ArrowRight")) yaw -= dt * 1.6;
  const prev = dist; dist += (target - dist) * Math.min(1, dt * 5); if (Math.abs(target - dist) < 1e-3) dist = target;
  const moving = Math.abs(dist - prev) / Math.max(dt, 1e-3) > .3;
  const { p, t } = at(dist);
  walkPh += Math.abs(dist - prev) * 1.6;
  hero.position.copy(p); hero.position.y += moving ? Math.abs(Math.sin(walkPh * Math.PI)) * .06 : 0; shadow.position.copy(p).setY(p.y + .03);
  // 跟拍：鏡頭在背後偏高；方向平滑跟隨（樓梯折返時慢慢轉）；拖曳環顧，走路時慢慢轉回背後
  const h = new THREE.Vector3(t.x, 0, t.z); if (h.lengthSq() > 1e-4) dir.lerp(h.normalize(), Math.min(1, dt * 3)).normalize();
  if (moving && !drag && !KEYS.has("KeyA") && !KEYS.has("KeyD")) { yaw *= Math.max(0, 1 - dt * 2); pitch *= Math.max(0, 1 - dt * 2); }
  if (!overview) {
    const d2 = dir.clone().applyAxisAngle(UP, yaw);
    camPos.copy(p).addScaledVector(d2, -4.6).addScaledVector(UP, 2.1 + pitch * 2.5);
    look.copy(p).addScaledVector(d2, 3).addScaledVector(UP, 1.3 + pitch * 4);
    // 到站：鏡頭往書牆側退一點、拉高，視線轉向中庭（3 樓以上往下看、2 樓中庭往上看採光罩）
    const ps = dToPos(dist), si = Math.round(ps), w0 = clamp(1 - Math.abs(ps - si) / .14, 0, 1), w = w0 * w0 * (3 - 2 * w0);
    if (si >= 3 && w > 0 && !drag) { const lv = Math.round((p.y - Y2) / FH) + 2;
      const c = new THREE.Vector3(0, si === 3 ? Y2 + 9 : p.y - 1.2, si === 3 ? -4 : (eN(lv) + ZB) / 2);
      camPos.addScaledVector(UP, (si === 3 ? -.4 : .9) * w); if (si > 3) camPos.z -= .9 * w;
      look.lerp(c, w * (si === 3 ? .55 : .5)); }
    stopLabels.forEach((l, k) => { l.visible = Math.abs(ps - k) < 1.05 && Math.abs(P[stopAt[k]].y - p.y) < 3; });
    if (first) { cam.position.copy(camPos); first = false; } else cam.position.lerp(camPos, Math.min(1, dt * 6));
    cam.lookAt(look);
  } else controls.update();
  sky.position.copy(cam.position);
  // 資訊列：目前站與樓層
  const pos = dToPos(dist), i = Math.round(pos), fl = p.y < 2 ? "戶外・草坡" : p.y < Y2 + .3 ? (p.z > ZS ? "戶外・正門平台" : "2 樓") : Math.round((p.y - Y2) / FH + 2) + " 樓";
  const txt = (Math.abs(pos - i) < .08 ? i + " " + STOPS[i] + "<small>" + WHERE[i] + "</small>" : "往第 " + Math.ceil(pos) + " 站<small>" + fl + "</small>");
  if (txt !== lastLabel) { nowEl.innerHTML = txt; lastLabel = txt; stopsEl.querySelectorAll("button").forEach((b, k) => b.setAttribute("aria-current", String(Math.abs(pos - k) < .08 && k === i))); }
  renderer.render(sc, cam);
  requestAnimationFrame(tick);
}
addEventListener("resize", () => { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = narrow() ? 68 : 58; cam.updateProjectionMatrix(); });
requestAnimationFrame(tick);
window.__daxian = { P, SD, TOTAL, go: (i) => { target = SD[i]; dist = SD[i]; }, setView, setCut };   // 測試用
