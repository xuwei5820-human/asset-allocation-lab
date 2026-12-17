/* 達賢圖書館・夜景原型 v0.2（2026-12-16，D-2026-12-16-01）
   v0.1 灰模使用者評「太粗糙」：改成夜晚、提高細緻度。畫面全部程式繪製，照片只當參考（出處將附於遊戲結尾）：
   - 政大達賢圖書館官方「建築紀錄」「樓層配置」頁、官方 360 環景導覽（walkinto.in）
   - 政大圖書館「我看達賢圖書館」攝影比賽得獎作品（lib.video.nccu.edu.tw/p/DHphotocontest）
   - TVBS 食尚玩家〈台版星空圖書館〉遊記照片、使用者提供的中庭照片
   照片看到的重點（事實）→ 這版的做法：
   - 夜晚中庭：書牆被樓板下緣暖色燈條照亮、書架底部一條地燈；閱讀桌是實木塊＋白色隔板＋檯燈；欄杆底部有藍色小燈 → 自發光材質＋光暈後製
   - 霧面玻璃欄杆、鋼構樓梯（密排扁鋼欄杆、灰色磨石踏面）、深藍灰地毯走道、採光罩下方深色金屬遮陽百葉
   - 外觀：上半部兩層摺板式預鑄清水模板（板面木紋直條、斜向排成鋸齒）夾細長窗，1–2 樓玻璃帷幕；
     側面白色樓板線條＋鏽紅色垂直格柵；角落大雨庇與柱；紅磚大階梯；草坡上彎曲坡道；後方滯洪池與綠屋頂湖濱悅讀小屋
   尺寸（單位公尺）仍是目測推估的暫定值，不是建築圖面數字。 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { FXAAShader } from "three/addons/shaders/FXAAShader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const FH = 4.2, Y2 = 5, R = 2.6, X0 = 29.5, ZN = -27, ZS = 14, ZB = 8, T = .45;
const yL = (k) => Y2 + (k - 2) * FH, YR = yL(9);
// 入口（使用者 2026-12-16 照片與說明）：草坡步道通到正面右段、2 樓玻璃帷幕結束處的低矮通道；通道右側是挑空柱廊。位置為照片目測
const PX1 = 11, PX2 = 20, PX = (PX1 + PX2) / 2, PZ = 8, XE = X0 + 13;   // 通道 x PX1–PX2、底牆 z=PZ；XE＝下層斜板往右延伸到的位置
const eN = (k) => -7 - R * (k - 3), hW = (k) => 9 + R * (k - 3);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const narrow = () => innerWidth <= 720, LITE = narrow();
const UP = new THREE.Vector3(0, 1, 0), o = new THREE.Object3D();
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (a) => a[(rnd() * a.length) | 0];

/* ---------- 渲染器、後製（光暈） ---------- */
const cv = document.getElementById("gl");
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, LITE ? 1.25 : 1.75));
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const sc = new THREE.Scene();
sc.fog = new THREE.FogExp2("#0B1222", .0065);
const cam = new THREE.PerspectiveCamera(narrow() ? 68 : 58, innerWidth / innerHeight, .2, 1100);   // 近平面 .2：深度精度夠，遠景不閃
const pmrem = new THREE.PMREMGenerator(renderer);
sc.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture; sc.environmentIntensity = .12;   // 只給玻璃與金屬一點反光
const composer = new EffectComposer(renderer);   // 反鋸齒用 FXAA：MSAA×4 在 Intel 內顯掉約 30% 幀率（2026-12-16 實測 38→26 fps）
composer.addPass(new RenderPass(sc, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), LITE ? .45 : .55, .5, .8); composer.addPass(bloom);
composer.addPass(new OutputPass());
const fxaa = new ShaderPass(FXAAShader); composer.addPass(fxaa);
const setFxaa = () => fxaa.material.uniforms.resolution.value.set(1 / (innerWidth * renderer.getPixelRatio()), 1 / (innerHeight * renderer.getPixelRatio())); setFxaa();

/* ---------- 夜空、月光、星星 ---------- */
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color("#04070F") }, mid: { value: new THREE.Color("#0E1A33") }, bot: { value: new THREE.Color("#22314F") } },
  vertexShader: "varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: "uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying float h; void main(){ float t = clamp(h, 0.0, 1.0); vec3 c = mix(bot, mid, smoothstep(0.0, 0.18, t)); c = mix(c, top, smoothstep(0.18, 0.75, t)); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}" });
const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), skyMat); sc.add(sky);
{ const g = new THREE.BufferGeometry(), a = []; for (let j = 0; j < 1400; j++) { const th = rnd() * Math.PI * 2, ph = .08 + Math.acos(1 - rnd() * .95) * .9, r = 950; a.push(Math.cos(th) * Math.sin(ph) * r, Math.cos(ph) * r, Math.sin(th) * Math.sin(ph) * r); }
  g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3)); sky.add(new THREE.Points(g, new THREE.PointsMaterial({ color: "#DDE6FF", size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: .75 }))); }
{ const moon = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 16), new THREE.MeshBasicMaterial({ color: "#F4F1E4", fog: false })); moon.position.set(-420, 520, -600); sky.add(moon); }
sc.add(new THREE.HemisphereLight("#2A3B66", "#0B0A08", .55));
const moonLight = new THREE.DirectionalLight("#9FB4FF", .35); moonLight.position.set(-40, 90, -60); sc.add(moonLight);

/* ---------- 材質（canvas 程式產生） ---------- */
const ANISO = renderer.capabilities.getMaxAnisotropy();
function canvasTex(w, h, draw, rep = true, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const noise = (g, w, h, n, a, dark = .5) => { for (let j = 0; j < n; j++) { g.fillStyle = `rgba(${rnd() < dark ? "0,0,0" : "255,255,255"},${a * rnd()})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.5, 1 + rnd() * 2.5); } };
// 清水模：模板接縫＋繫結孔（1.8 × 0.9 m）
const concreteTex = canvasTex(512, 256, (g, w, h) => { g.fillStyle = "#A9A59D"; g.fillRect(0, 0, w, h); noise(g, w, h, 7000, .07);
  for (let j = 0; j < 14; j++) { g.fillStyle = `rgba(80,75,68,${.03 + rnd() * .05})`; g.fillRect(rnd() * w, 0, 20 + rnd() * 80, h); }
  g.strokeStyle = "rgba(50,46,40,.35)"; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  g.fillStyle = "rgba(55,50,45,.55)"; [[.17, .25], [.5, .25], [.83, .25], [.17, .75], [.5, .75], [.83, .75]].forEach(([x, y]) => { g.beginPath(); g.arc(x * w, y * h, 5, 0, 7); g.fill(); }); });
// 預鑄外牆板：木紋模板直條（照片：板面有細直條紋）
const boardTex = canvasTex(256, 512, (g, w, h) => { g.fillStyle = "#B4AEA2"; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 3 + rnd() * 5) { g.fillStyle = `rgba(${rnd() < .5 ? "40,36,30" : "255,250,240"},${.05 + rnd() * .1})`; g.fillRect(x, 0, 1 + rnd() * 2, h); } noise(g, w, h, 3000, .06); });
const tileTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#6E757B"; g.fillRect(0, 0, w, h); noise(g, w, h, 2500, .1); g.strokeStyle = "rgba(25,28,32,.5)"; g.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * w / 8, 0); g.lineTo(i * w / 8, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 8); g.lineTo(w, i * h / 8); g.stroke(); } });
const carpetTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = "#24365F"; g.fillRect(0, 0, w, h); noise(g, w, h, 16000, .12);
  g.fillStyle = "rgba(196,158,84,.75)";   // 2 樓地毯的金色抽象圖案（照片：藍底金色色塊）
  for (let j = 0; j < 7; j++) { g.save(); g.translate(rnd() * w, rnd() * h); g.rotate(rnd() * 3); g.fillRect(-60, -8, 90 + rnd() * 80, 12 + rnd() * 18); g.restore(); } });
const aisleTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#2B3140"; g.fillRect(0, 0, w, h); noise(g, w, h, 9000, .09);
  g.strokeStyle = "rgba(0,0,0,.25)"; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); } });
const terrazzoTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#9EA2A4"; g.fillRect(0, 0, w, h); for (let j = 0; j < 2600; j++) { g.fillStyle = pick(["#5E6266", "#D8DADB", "#7F8487", "#B9BCBE"]); g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); } });
const grassTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = "#243A22"; g.fillRect(0, 0, w, h); for (let j = 0; j < 30000; j++) { g.fillStyle = `rgba(${rnd() < .5 ? "70,110,55" : "15,30,14"},${.25 * rnd()})`; g.fillRect(rnd() * w, rnd() * h, 1, 2 + rnd() * 3); } });
const brickTex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = "#6E3426"; g.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) for (let c = -1; c < 5; c++) { g.fillStyle = pick(["#8A4330", "#7A3A2A", "#94503A", "#6B3324"]); g.fillRect(c * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28); } });
// 夜間窗戶：室內暖光，亮暗不一
function windowTex(seedRooms = 1) { return canvasTex(512, 256, (g, w, h) => {   // 大片玻璃（約 1.4 m 一格）＋白色窗框；室內暖光有亮有暗，看得到天花燈與書架剪影
  g.fillStyle = "#0C1016"; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 80) { const lit = rnd() < .7 * seedRooms, base = lit ? pick(["#5A4630", "#6A5236", "#4E3E2C"]) : "#10151C";
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, lit ? "#C9A574" : "#141A22"); gr.addColorStop(.25, base); gr.addColorStop(1, lit ? "#2A2118" : "#0C1016"); g.fillStyle = gr; g.fillRect(x, 0, 80, h);
    if (lit) { g.fillStyle = "rgba(255,226,170,.9)"; for (let k = 0; k < 2; k++) g.fillRect(x + 12 + k * 34, 10, 20, 4);   // 天花燈
      g.fillStyle = "rgba(30,22,14,.6)"; g.fillRect(x + 6, h * .5, 68, h * .5); g.fillStyle = "rgba(200,160,110,.25)"; for (let y = h * .55; y < h; y += 18) g.fillRect(x + 8, y, 64, 2); } }
  g.fillStyle = "#C8CCCA"; for (let x = 0; x < w; x += 80) g.fillRect(x, 0, 3, h); g.fillRect(0, 0, w, 3); g.fillRect(0, h * .32, w, 3); }, true); }
const winTexA = windowTex(1), winTexB = windowTex(.75);

const std = (o2) => new THREE.MeshStandardMaterial(o2);
const M = {
  concrete: std({ map: concreteTex, roughness: .92 }),
  board: std({ map: boardTex, roughness: .9, emissive: "#8A7660", emissiveIntensity: .3 }),   // 夜間被打燈的清水模
  ceiling: std({ color: "#3A3D42", roughness: 1 }),
  tile: std({ map: tileTex, roughness: .8 }),
  carpet: std({ map: carpetTex, roughness: 1 }),
  aisle: std({ map: aisleTex, roughness: 1 }),
  terrazzo: std({ map: terrazzoTex, roughness: .6 }),
  wood: std({ color: "#C99A62", roughness: .55, emissive: "#6B4A22", emissiveIntensity: .28 }),
  deskWood: std({ color: "#D9A866", roughness: .5, emissive: "#C98A3A", emissiveIntensity: .5 }),
  shelfWood: std({ color: "#D6B184", roughness: .65, emissive: "#8A5E2C", emissiveIntensity: .42 }),
  shelfBack: std({ color: "#5A4632", roughness: .9, emissive: "#2A1C0E", emissiveIntensity: .5 }),
  chair: std({ color: "#8E8A3C", roughness: .7, emissive: "#3A3810", emissiveIntensity: .3 }),
  panel: std({ color: "#F4F2EC", roughness: .4, emissive: "#FFF1D8", emissiveIntensity: .55 }),
  lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color("#FFF2D2").multiplyScalar(3.2) }),
  strip: new THREE.MeshBasicMaterial({ color: new THREE.Color("#FFC983").multiplyScalar(1.7) }),
  stripDim: new THREE.MeshBasicMaterial({ color: new THREE.Color("#FFB866").multiplyScalar(1.4) }),
  blueDot: new THREE.MeshBasicMaterial({ color: new THREE.Color("#5FA8FF").multiplyScalar(2.4) }),
  steel: std({ color: "#8C959B", roughness: .35, metalness: .8 }),
  darkSteel: std({ color: "#2E3438", roughness: .5, metalness: .6 }),
  frosted: new THREE.MeshPhysicalMaterial({ color: "#B9D3CF", roughness: .55, metalness: 0, transparent: true, opacity: .42, depthWrite: true, side: THREE.DoubleSide, emissive: "#22322F", emissiveIntensity: .4 }),
  glass: new THREE.MeshPhysicalMaterial({ color: "#9FB8C2", roughness: .05, metalness: .2, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide }),
  skyGlass: std({ color: "#0D1424", roughness: .1, metalness: .3, transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide }),
  winA: std({ color: "#202830", roughness: .15, metalness: .4, emissiveMap: winTexA, emissive: "#FFFFFF", emissiveIntensity: 1.05 }),
  winB: std({ color: "#202830", roughness: .15, metalness: .4, emissiveMap: winTexB, emissive: "#FFFFFF", emissiveIntensity: .9 }),
  white: std({ color: "#C9CBC8", roughness: .6 }),
  rust: std({ color: "#7A3B22", roughness: .6, metalness: .3, emissive: "#2A0E04", emissiveIntensity: .4 }),
  grass: std({ map: grassTex, roughness: 1 }),
  path: std({ color: "#7F8488", roughness: .85 }),
  brick: std({ map: brickTex, roughness: .9 }),
  water: std({ color: "#08111C", roughness: .04, metalness: .9 }),
  greenRoof: std({ color: "#2E4A28", roughness: 1 }),
  tv: new THREE.MeshBasicMaterial({ color: new THREE.Color("#8FC4F0").multiplyScalar(1.3) }),
};
M.tile.map.repeat.set(1, 1);

// 方塊（最小／最大座標），UV 依尺寸換算避免拉伸
function boxMM(x1, y1, z1, x2, y2, z2, mat, s = 1.8, parent = sc) {
  const w = Math.abs(x2 - x1), h = Math.abs(y2 - y1), d = Math.abs(z2 - z1);
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / s, uv.getY(i) * dims[f][1] / (s / 2)); }
  const m = new THREE.Mesh(g, mat); m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); parent.add(m); return m;
}
// 大量重複的小方塊：收集起來最後一次做成 InstancedMesh
const BATCH = new Map();
function inst(mat, x, y, z, sx, sy, sz, ry = 0, color = null, rx = 0, rz = 0) {
  if (!BATCH.has(mat)) BATCH.set(mat, []); BATCH.get(mat).push([x, y, z, sx, sy, sz, ry, color, rx, rz]);
}
function flushBatches(parent) {
  const geo = new THREE.BoxGeometry(1, 1, 1), c = new THREE.Color();
  BATCH.forEach((list, mat) => { const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, y, z, sx, sy, sz, ry, col, rx, rz], j) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix(); im.setMatrixAt(j, o.matrix); if (col) im.setColorAt(j, c.set(col)); });
    parent.add(im); }); BATCH.clear();
}
const building = new THREE.Group(), southFacade = new THREE.Group(), roof = new THREE.Group(); sc.add(building, southFacade, roof);

/* ---------- 地形：路邊人行道（y=0）筆直緩升到 2 樓（y=5）的大草坡（使用者 2026-12-16 實地照片） ---------- */
const ZSTREET = 74;   // 草坡底＝路邊人行道
const hT = (x, z) => { const sx = 1 - THREE.MathUtils.smoothstep(Math.abs(x), 48, 64);
  const front = z >= ZS;
  const sz = front ? (z <= 19 ? 1 : 1 - THREE.MathUtils.smoothstep(z, 19, ZSTREET - 1)) : THREE.MathUtils.smoothstep(z, 4, ZS); return 5 * sx * sz; };
{ const g = new THREE.PlaneGeometry(700, 700, 220, 220).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv;
  for (let v = 0; v < p.count; v++) { const x = p.getX(v), z = p.getZ(v), far = Math.hypot(x, z + 20);
    p.setY(v, hT(x, z) - .02 + THREE.MathUtils.smoothstep(far, 150, 320) * (8 + Math.sin(x * .03) * 6 + Math.cos(z * .025) * 5)); uv.setXY(v, x / 6, z / 6); }
  g.computeVertexNormals(); sc.add(new THREE.Mesh(g, M.grass)); }
const poolMat = new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,210,150,.5)"); gr.addColorStop(1, "rgba(255,210,150,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }, false), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
function pool(x, y, z, r) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24).rotateX(-Math.PI / 2), poolMat); m.position.set(x, y + .1, z); m.rotation.x = -Math.atan((hT(x, z + .5) - hT(x, z - .5)) * (y > .5 ? 1 : 0)); sc.add(m); }   // 貼著坡面
// 草坡中央的石板步道：一塊塊石板、縫裡長草（照片），寬約 7 m，從人行道直直通到建築
{ for (let z = ZS + 2.4; z < ZSTREET + .5; z += .95) { let x = PX - 3.6 + rnd() * .3;
    while (x < PX + 3.4) { const w = .55 + rnd() * .75; if (x + w > PX + 3.7) break; const cz = z + (rnd() - .5) * .12, y = hT(x + w / 2, cz), dy = hT(x + w / 2, cz + .5) - hT(x + w / 2, cz - .5);
      inst(M.path, x + w / 2, y + .02, cz, w - .1, .08, .82, (rnd() - .5) * .04, pick(["#8C9094", "#7E8286", "#969A9D", "#73777B"]), -Math.atan(dy)); x += w; } }
  // 步道兩旁矮柱燈（照片：黑色矮燈柱）
  for (let z = 22; z < ZSTREET; z += 7) [PX - 4.6, PX + 4.6].forEach((x) => { const y = hT(x, z); inst(M.darkSteel, x, y + .45, z, .16, .9, .16); inst(M.lamp, x, y + .86, z, .17, .06, .17); pool(x, y, z, 2.2); }); }
// 人行道、路緣、馬路；校區石碑（照片：「國立政治大學 指南校區」紅色石碑）
boxMM(-90, -.05, ZSTREET - .5, 90, .05, ZSTREET + 8, M.tile, 1);
boxMM(-90, -.05, ZSTREET + 8, 90, .15, ZSTREET + 8.3, M.white, 1);
{ const road = boxMM(-200, -.1, ZSTREET + 8.3, 200, .0, ZSTREET + 22, std({ color: "#15171A", roughness: .9 }), 4);
  for (let x = -196; x < 200; x += 6) inst(M.lamp, x, .01, ZSTREET + 15.2, 2.6, .01, .12); }
{ const t = canvasTex(512, 256, (g, w, h) => { g.fillStyle = "#5A2E2A"; g.fillRect(0, 0, w, h); noise(g, w, h, 4000, .15); g.fillStyle = "#C9A55A"; g.font = "700 64px 'Noto Serif TC', serif"; g.textAlign = "center"; g.fillText("國立政治大學", w / 2, 100); g.font = "700 72px 'Noto Serif TC', serif"; g.fillText("指南校區", w / 2, 200); }, false);
  const stone = boxMM(PX - 13, 0, ZSTREET - 1.2, PX - 6, 2.4, ZSTREET - .5, std({ color: "#5A2E2A", roughness: .5 }), 1);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 2.3), std({ map: t, roughness: .5, emissive: "#3A2A18", emissiveIntensity: .4 })); face.position.set(PX - 9.5, 1.2, ZSTREET - .45); sc.add(face); pool(PX - 9.5, 0, ZSTREET + .6, 3); }
for (let x = -60; x <= 60; x += 20) { inst(M.darkSteel, x, 4, ZSTREET + 7.6, .14, 8, .14); const b = new THREE.Mesh(new THREE.SphereGeometry(.28, 12, 8), M.lamp); b.position.set(x, 8.1, ZSTREET + 7.6); sc.add(b); pool(x, 0, ZSTREET + 6, 6); }
// 建築前：草地直接接到玻璃帷幕，沿牆有木座椅（使用者近照）；只有門廊前一小塊鋪面
boxMM(PX1 - .5, 4.9, ZS, XE + .4, 5.03, ZS + 2.2, M.tile, 1);
for (let x = -X0 + 4; x < XE - 2; x += 6.5) if (x < PX1 - 2) { inst(M.deskWood, x, 5.42, ZS + 2.9, 2.2, .08, .5); inst(M.concrete, x - .9, 5.2, ZS + 2.9, .25, .4, .45); inst(M.concrete, x + .9, 5.2, ZS + 2.9, .25, .4, .45); }

/* ---------- 建築外殼 ---------- */
M.woodPanel = std({ color: "#8A6440", roughness: .7, emissive: "#6A4220", emissiveIntensity: .55 });
// 北側（面向滯洪池）：白色樓板線條＋夜間亮窗；5 樓以上鏽紅垂直格柵（TVBS 遊記照片）
function sideFacade(axis, at, from, to, out) {
  for (let k = 2; k <= 9; k++) { const y = yL(k);
    if (axis === "x") boxMM(at + (out > 0 ? -.2 : -0.9 + .2), y - .45, from - .9, at + (out > 0 ? .9 : .2), y, to + .9, M.white, 2, building);
    else boxMM(from - .9, y - .45, at + (out > 0 ? -.2 : -.7), to + .9, y, at + (out > 0 ? .7 : .2), M.white, 2, building);
    if (k === 9) break;
    const mat = (k + (axis === "x" ? 0 : 1)) % 2 ? M.winA : M.winB, y1 = y, y2 = yL(k + 1) - .45;
    const g = axis === "x" ? boxMM(at - .05, y1, from, at + .05, y2, to, mat, 1, building) : boxMM(from, y1, at - .05, to, y2, at + .05, mat, 1, building);
    g.material = mat.clone(); g.material.emissiveMap = mat.emissiveMap.clone(); g.material.emissiveMap.repeat.set(Math.abs(to - from) / 16, 1); g.material.emissiveMap.offset.x = rnd(); g.material.emissiveMap.needsUpdate = true;
    for (let s = from + .5; s < to; s += 1.1) { if (axis === "x") inst(M.darkSteel, at + out * .06, (y1 + y2) / 2, s, .06, y2 - y1, .06); else inst(M.darkSteel, s, (y1 + y2) / 2, at + out * .06, .06, y2 - y1, .06); }
    if (k >= 5) for (let s = from + .3; s < to; s += .55) { if (axis === "x") inst(M.rust, at + out * .55, (y1 + y2) / 2, s, .08, y2 - y1, .32); else inst(M.rust, s, (y1 + y2) / 2, at + out * .55, .32, y2 - y1, .08); } }
  if (axis === "x") boxMM(at - .3, 0, from, at + .3, Y2, to, M.concrete, 1.8, building); else boxMM(from, 0, at - .3, to, Y2, at + .3, M.concrete, 1.8, building);
}
sideFacade("z", ZN, -X0, X0, -1);
// 東、西兩端：實心清水模牆（照片：建築兩端是大片實牆），只開幾道細長窗
[[-X0 - .5, -X0], [X0, X0 + .5]].forEach(([a, b]) => { if (a < 0) boxMM(a, 0, ZN, b, YR + 1.1, ZS + .2, M.board, 2.4, building);
  else { boxMM(a, 0, ZN, b, YR + 1.1, PZ - .4, M.board, 2.4, building); boxMM(a, yL(3) - T, PZ - .4, b, YR + 1.1, ZS + .2, M.board, 2.4, building); boxMM(a, 0, PZ - .4, b, Y2 - .3, ZS + .2, M.board, 2.4, building); }   // 東端 2 樓是柱廊，牆打開
  for (let z = ZN + 6; z < ZS - 4; z += 9) { const g = boxMM(a < 0 ? a - .02 : b - .01, yL(3), z, a < 0 ? a + .01 : b + .02, yL(8), z + .5, M.winB, 1, building); g.material = M.winB.clone(); g.material.emissiveIntensity = .7; } });
flushBatches(building);   // 南立面另外成一組（剖面模式要能整組隱藏）

// 南立面（面向草坡）。依據：使用者實地照片 2 張（2026-12-16）、輕旅行遊記〈政大達賢圖書館〉（規小孫，2020-08）草坡正面照：
//  由下往上＝2 樓白框玻璃帷幕（右段是內凹的入口門廊）→ 3–4 樓下層斜板 → 5 樓水平玻璃帶 → 6–8 樓上層斜板直到屋頂（頂上細欄杆）。
//  左端約 12 m 是兩層都實心的清水模牆；下層斜板往右多延伸約 13 m，延伸段上方是平台。斜板約 4.2 m 一格（照片目測，暫定）。
//  斜板是厚實預鑄清水模（平滑暖灰、中段水平接縫、水痕），板間白色鋁框窗夾木色窗板、頂端百葉；夜間從下往上打燈。
const OUT = 1.4, MOD = 4.2, WEND = 12, EEND = 3.5;
const panelTex = canvasTex(256, 1024, (g, w, h) => {
  g.fillStyle = "#BFB8AC"; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 2 + rnd() * 4) { g.fillStyle = `rgba(${rnd() < .5 ? "60,54,46" : "255,250,240"},${.025 + rnd() * .05})`; g.fillRect(x, 0, 1 + rnd() * 2, h); }   // 模板細紋
  noise(g, w, h, 6000, .05);
  g.fillStyle = "rgba(60,55,48,.55)"; g.fillRect(0, h * .5 - 2, w, 4); g.fillStyle = "rgba(255,255,255,.15)"; g.fillRect(0, h * .5 + 2, w, 2);   // 中段接縫
  for (let j = 0; j < 9; j++) { const x = rnd() * w, y0 = rnd() < .5 ? h * .5 : 0, len = 60 + rnd() * 220, gr = g.createLinearGradient(0, y0, 0, y0 + len);
    gr.addColorStop(0, "rgba(70,64,55,.16)"); gr.addColorStop(1, "rgba(70,64,55,0)"); g.fillStyle = gr; g.fillRect(x, y0, 4 + rnd() * 14, len); }   // 水痕
  const eg = g.createLinearGradient(0, 0, w, 0); eg.addColorStop(0, "rgba(40,36,30,.25)"); eg.addColorStop(.08, "rgba(40,36,30,0)"); eg.addColorStop(.92, "rgba(40,36,30,0)"); eg.addColorStop(1, "rgba(40,36,30,.25)"); g.fillStyle = eg; g.fillRect(0, 0, w, h); }, false);
const panelGlow = canvasTex(64, 256, (g, w, h) => {   // 夜間上打燈：底部亮、往上漸暗；靠內側邊緣較亮
  const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, "#C9A77C"); gr.addColorStop(.35, "#6E5A44"); gr.addColorStop(1, "#1E1A16"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const sg = g.createLinearGradient(0, 0, w, 0); sg.addColorStop(0, "rgba(255,220,170,.35)"); sg.addColorStop(.3, "rgba(255,220,170,0)"); g.fillStyle = sg; g.fillRect(0, 0, w, h); }, false);
M.panel2 = std({ map: panelTex, emissiveMap: panelGlow, emissive: "#FFFFFF", emissiveIntensity: .55, roughness: .85 });
M.frame = std({ color: "#E4E6E3", roughness: .4, metalness: .2 });
M.louver = std({ color: "#9EA4A6", roughness: .4, metalness: .6 });
M.darkGlass = std({ color: "#1A222C", roughness: .08, metalness: .6, emissiveMap: winTexB, emissive: "#FFFFFF", emissiveIntensity: .35 });
const capMat = std({ map: panelTex, roughness: .85, emissive: "#3A3128", emissiveIntensity: .35 });
const innerGlassMat = std({ color: "#0B1016", roughness: .12, metalness: .55, emissive: "#1A1C20", emissiveIntensity: .25 });
function innerGlass(x1, x2, y1, y2, z) { const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, y2 - y1), innerGlassMat); m.rotation.y = Math.PI; m.position.set((x1 + x2) / 2, (y1 + y2) / 2, z); southFacade.add(m); }   // 從室內看：夜裡的深色玻璃（避免看到外側亮窗貼圖的背面）
function bandMat(tex, rep, intensity, x1, x2) { const m = M.darkGlass.clone(); m.emissiveMap = tex.clone(); m.emissiveMap.repeat.set((x2 - x1) / rep, 1); m.emissiveMap.offset.x = rnd(); m.emissiveMap.needsUpdate = true; m.emissiveIntensity = intensity; return m; }
// 白框玻璃帶（2 樓帷幕、5 樓玻璃帶）：直框、下段與上段氣窗橫框；可選百葉
function glassBand(x1, x2, y1, y2, z0, tex, rep, intensity, step = 1.3, louvers = false) {
  const g = boxMM(x1, y1, z0 - .06, x2, y2, z0 + .02, M.darkGlass, 1, southFacade); g.material = bandMat(tex, rep, intensity, x1, x2); innerGlass(x1, x2, y1, y2, z0 - .09);
  for (let x = x1; x <= x2 + .01; x += step) inst(M.frame, x, (y1 + y2) / 2, z0 + .06, .07, y2 - y1, .1);
  [y1 + .05, y1 + .55, y2 - 1.2, y2 - .05].forEach((y) => inst(M.frame, (x1 + x2) / 2, y, z0 + .06, x2 - x1, .07, .1));
  if (louvers) for (let x = x1 + step; x < x2 - step; x += step * 3) if (rnd() < .6) for (let s = 0; s < 6; s++) inst(M.louver, x + step / 2, y2 - .25 - s * .16, z0 + .12, step - .1, .04, .1, 0, null, .5);
}
// 一層斜板：每格一塊厚預鑄板、板間白框窗＋木色窗板＋頂端百葉、板底小燈。
// 上緣／懸挑底只做在兩端實牆之間，實牆整塊包住兩端（避免兩個方塊的面重疊而閃爍）
function tier(x1, x2, y1, y2, z0, endW = WEND, endE = EEND) {
  const H = y2 - y1, zf = z0 + OUT, xa = x1 + endW, xb = x2 - endE;
  const back = boxMM(xa, y1, z0 - .06, xb, y2, z0 + .02, M.darkGlass, 1, southFacade); back.material = bandMat(winTexB, 9, .32, xa, xb); innerGlass(xa, xb, y1, y2, z0 - .09);
  const list = [];
  for (let x = xa + MOD / 2; x < xb - .2; x += MOD) {
    const ax = x - MOD / 2 + .15, az = z0 + .1, bx = x + MOD * .28, bz = zf, len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax);
    list.push([(ax + bx) / 2, (y1 + y2) / 2, (az + bz) / 2, len, H - .02, .3, ry]);
    const wx1 = bx - .1, wx2 = Math.min(xb - .05, x + MOD / 2 + .15);                                 // 從板外緣看進去的那段窗
    [wx1, (wx1 + wx2) / 2, wx2].forEach((wx) => inst(M.frame, wx, (y1 + y2) / 2, z0 + .07, .08, H, .09));
    for (let y = y1 + 1.05; y < y2 - .3; y += 1.05) inst(M.frame, (wx1 + wx2) / 2, y, z0 + .07, wx2 - wx1, .07, .09);
    for (let y = y1 + .52; y < y2 - .5; y += 1.05) for (const cx of [(wx1 * 3 + wx2) / 4, (wx1 + wx2 * 3) / 4]) if (rnd() < .38) inst(M.woodPanel, cx, y, z0 + .05, (wx2 - wx1) / 2 - .12, .9, .03);
    if (rnd() < .5) for (let s = 0; s < 4; s++) inst(M.louver, (wx1 + wx2) / 2, y2 - .25 - s * .17, z0 + .1, wx2 - wx1 - .1, .04, .08, 0, null, .5);   // 頂端百葉
    inst(M.lamp, ax + .35, y1 + .03, az + .3, .16, .03, .16); }                                     // 板底上打燈具
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.panel2, list.length);
  list.forEach(([x, y, z, sx, sy, sz, ry], j) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); im.setMatrixAt(j, o.matrix); }); southFacade.add(im);
  boxMM(xa, y2, z0 - .3, xb, y2 + .45, zf + .12, capMat, 3.4, southFacade);                   // 上緣
  boxMM(xa, y1 - .55, z0 - .3, xb, y1, zf + .12, capMat, 3.4, southFacade);                   // 懸挑底
  for (let x = xa + 1; x < xb; x += 3) inst(M.lamp, x, y1 - .565, zf - .4, .22, .02, .22);     // 懸挑底嵌燈
  boxMM(x1 - .45, y1 - .55, z0 - .3, xa, y2 + .45, zf + .15, capMat, 3.4, southFacade);       // 兩端實牆
  boxMM(xb, y1 - .55, z0 - .3, x2 + .45, y2 + .45, zf + .15, capMat, 3.4, southFacade);
  if (endW > 4) { const sx = x1 + endW * .62; boxMM(sx - .35, y1 + .3, zf + .16, sx + .35, y2 - .3, zf + .2, M.darkGlass, 1, southFacade);   // 左端實牆的細長窗
    for (let y = y1 + .3; y < y2; y += 1.05) inst(M.frame, sx, y, zf + .22, .74, .06, .05); inst(M.woodPanel, sx, (y1 + y2) / 2, zf + .21, .55, 1.6, .02); }
}
function roofRail(x1, x2, y, z) { inst(M.steel, (x1 + x2) / 2, y + 1.05, z, x2 - x1, .05, .05); for (let x = x1; x <= x2; x += 1.2) inst(M.steel, x, y + .52, z, .04, 1.05, .04); }
// 2 樓：白框玻璃帷幕（下段小窗、中段大片、上段氣窗＋部分百葉），方柱在懸挑下；右段留出入口門廊
glassBand(-X0, PX1, Y2, yL(3) - .6, ZS, winTexA, 14, .6, 1.3, true);   // 右段（通道與柱廊）沒有玻璃
for (let x = -X0 + 4.2; x < XE - 1; x += 8.4) if (x < PX1 - 1.5 || x > PX2 + 1.5) inst(capMat, x, (Y2 + yL(3) - .55) / 2, ZS + .4, .65, yL(3) - .55 - Y2, .65);
[PX1, PX2].forEach((x) => inst(capMat, x, (Y2 + yL(3) - .55) / 2, ZS + .45, .8, yL(3) - .55 - Y2, .8));   // 通道兩側方柱
// 下層斜板（3–4 樓），往右延伸到 XE；延伸段背後是實體、頂上是平台＋欄杆
boxMM(X0 + .5, 0, ZN + 8, XE, Y2 - .3, ZS - .35, M.concrete, 1.8, southFacade); boxMM(X0 + .5, Y2, ZN + 8, XE, yL(3) - T, PZ - .4, M.concrete, 1.8, southFacade); boxMM(X0 + .5, yL(3) - T, ZN + 8, XE, yL(5) - .55, ZS - .35, M.concrete, 1.8, southFacade);   // 2 樓是開放柱廊
boxMM(X0 + .5, yL(5) - .55, ZN + 8, XE + .45, yL(5) - .15, ZS - .35, capMat, 3.4, southFacade);
tier(-X0, XE, yL(3), yL(5) - .5, ZS);
roofRail(X0 + .5, XE, yL(5) - .05, ZS + OUT - .1); roofRail(X0 + .5, XE, yL(5) - .05, ZN + 8.3);
inst(M.steel, XE + .3, yL(5) + 1, (ZN + 8.3 + ZS + OUT) / 2, .05, .05, ZS + OUT - ZN - 8.4); for (let z = ZN + 8.3; z <= ZS + OUT; z += 1.2) inst(M.steel, XE + .3, yL(5) + .47, z, .04, 1.05, .04);   // 平台東側欄杆
// 5 樓水平玻璃帶（內縮），兩端實牆（正面略退，與上下兩層的實牆錯開）
glassBand(-X0 + WEND, X0 - EEND, yL(5), yL(6) - .6, ZS - .3, winTexA, 12, .6, .9);
boxMM(-X0 - .45, yL(5) - .05, ZS - .3, -X0 + WEND, yL(6) - .55, ZS + OUT + .08, capMat, 3.4, southFacade);
boxMM(X0 - EEND, yL(5) - .05, ZS - .3, X0 + .45, yL(6) - .55, ZS + OUT + .08, capMat, 3.4, southFacade);
// 上層斜板（6–8 樓）直到屋頂，頂上細欄杆
tier(-X0, X0, yL(6), YR + .2, ZS);
roofRail(-X0, X0, YR + .65, ZS + OUT);
// 入口（2026-12-16 使用者提供草坡正面照片＋說明）：步道走到正面右段、2 樓玻璃帷幕結束處的低矮通道（上方一排高窗）；
// 走進建築物遮蔽處後左轉＝玻璃自動門；進門後右轉＝刷卡閘門；過閘門才進到館內。通道右邊是下層斜板延伸段底下的挑空柱廊（高柱、開放）。
// 「達賢圖書館」金屬字牆（輕旅行遊記照片：高大清水模牆、有陽光斜射）推估在柱廊底牆。
{ const yt = yL(3) - T, yc = Y2 + 3.2;
  // 通道：低天花、上方高窗、底牆
  boxMM(PX1, yc, PZ, PX2, yc + .25, ZS - .1, capMat, 3.4, southFacade);                              // 通道天花
  glassBand(PX1, PX2, yc + .25, yL(3) - .6, ZS, winTexA, 10, .55, 1.3);                               // 通道上方高窗
  for (let x = PX1 + 1.2; x < PX2 - .6; x += 2.2) for (let z = PZ + 1.2; z < ZS - .6; z += 2.2) inst(M.lamp, x, yc - .012, z, .22, .02, .22);
  boxMM(PX1, Y2, PZ - .4, XE, yt, PZ, capMat, 3.4, southFacade);                                      // 通道＋柱廊底牆
  // 柱廊：開放、高柱（前排在懸挑下、後排在深處），地面灰色石材，右緣欄杆＋矮樹籬（照片右側）
  boxMM(X0 + .5, Y2 - .3, PZ, XE + .4, Y2 + .01, ZS + .6, M.tile, 1, southFacade);
  for (let x = PX2 + 6.5; x < XE; x += 6.5) inst(capMat, x, (Y2 + yt) / 2, PZ + 2.6, .75, yt - Y2, .75);
  for (let x = PX2 + 1.2; x < XE; x += 2.4) for (let z = PZ + 1.2; z < ZS - .4; z += 2.4) inst(M.lamp, x, yt - .012, z, .24, .02, .24);
  inst(M.steel, XE + .2, Y2 + 1.05, (PZ + ZS + 2) / 2, .05, .05, ZS + 2 - PZ); for (let z = PZ; z <= ZS + 2; z += 1.2) inst(M.steel, XE + .2, Y2 + .52, z, .04, 1.05, .04);
  inst(std({ color: "#1E2E1C", roughness: 1, emissive: "#0C140B", emissiveIntensity: .4 }), XE + 1.1, Y2 + .4, (PZ + ZS + 4) / 2, 1.2, .8, ZS + 4 - PZ);
  // 字牆
  const t = canvasTex(1024, 360, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = "#8A5A3C"; g.shadowColor = "rgba(0,0,0,.45)"; g.shadowOffsetX = 5; g.shadowOffsetY = 7; g.shadowBlur = 6;
    g.font = "700 170px 'DFKai-SB', 'BiauKai', 'KaiTi', 'Noto Serif TC', serif"; g.textAlign = "center"; g.fillText("達賢圖書館", w / 2, 190);
    g.font = "italic 600 64px 'Brush Script MT', 'Segoe Script', Georgia, serif"; g.fillText("Dah Hsian Seetoo Library", w / 2, 300); }, false);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.25), std({ map: t, transparent: true, roughness: .45, metalness: .6, emissive: "#3A2414", emissiveIntensity: .5 }));
  sign.position.set(PX2 + 5.5, Y2 + 2.4, PZ + .05); southFacade.add(sign);
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(9, yt - Y2), new THREE.MeshBasicMaterial({ map: canvasTex(64, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "rgba(255,205,140,.28)"); gr.addColorStop(.5, "rgba(255,205,140,.08)"); gr.addColorStop(1, "rgba(255,205,140,.02)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, false), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  wash.position.set(PX2 + 5.5, (Y2 + yt) / 2, PZ + .08); southFacade.add(wash);
  // 通道左側：玻璃牆＋自動門（門開著的那段留空，主角從這裡進去）
  const DZ1 = 10.5, DZ2 = 12.5, glassX = (z1, z2) => { const g = boxMM(PX1 - .05, Y2, z1, PX1 + .05, yc, z2, M.glass, 1, southFacade);
    for (let z = z1; z <= z2 + .01; z += Math.max(.6, (z2 - z1) / Math.max(1, Math.round((z2 - z1) / 1.4)))) inst(M.frame, PX1, (Y2 + yc) / 2, z, .12, yc - Y2, .08); };
  glassX(PZ, DZ1); glassX(DZ2, ZS - .1);
  inst(M.frame, PX1, yc - .15, (PZ + ZS) / 2, .14, .3, ZS - PZ);                                       // 門楣
  inst(M.darkSteel, PX1, yc - .45, (DZ1 + DZ2) / 2, .2, .3, DZ2 - DZ1 + .2); inst(M.lamp, PX1 + .12, yc - .45, (DZ1 + DZ2) / 2, .02, .05, 1.2);   // 自動門感應器與門頭燈
  [DZ1 - .5, DZ2 + .5].forEach((z) => { boxMM(PX1 - .14, Y2, z - .5, PX1 - .1, yc - .62, z + .5, M.glass, 1, southFacade); inst(M.frame, PX1 - .12, (Y2 + yc - .62) / 2, z + (z < DZ1 ? -.5 : .5), .05, yc - .62 - Y2, .06); });   // 拉開的兩片門扇
}
flushBatches(southFacade);

/* ---------- 樓板與天花 ---------- */
boxMM(-X0, 0, ZN, X0, .2, ZS, M.ceiling, 4, building);
boxMM(-X0, Y2 - T, ZN, X0, Y2, ZS, M.tile, 1, building);
boxMM(-9, Y2, eN(3), 9, Y2 + .02, ZB + 6, M.carpet, 9, building);
for (let k = 3; k <= 8; k++) { const y = yL(k), W = hW(k), e = eN(k);
  [[-X0, ZN, X0, e], [-X0, ZB, X0, ZS], [-X0, e, -W, ZB], [W, e, X0, ZB]].forEach(([x1, z1, x2, z2]) => {
    boxMM(x1, y - T, z1, x2, y - .02, z2, M.ceiling, 4, building); boxMM(x1, y - .02, z1, x2, y, z2, M.aisle, 2.4, building); });
  // 樓板邊緣：淺色飾帶＋底下一條暖色燈條（照亮下一層的書牆頂）
  [[-W, e, W, e], [-W, e, -W, ZB], [W, e, W, ZB], [-W, ZB, W, ZB]].forEach(([x1, z1, x2, z2]) => {
    const along = x1 === x2 ? "z" : "x", L = along === "x" ? x2 - x1 : z2 - z1, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    if (along === "x") { inst(M.white, cx, y - T / 2, cz, L, T, .08); } else { inst(M.white, cx, y - T / 2, cz, .08, T, L); } }); }
// 屋頂與採光罩：鋼桁架＋深色金屬百葉（照片：採光罩下方是斜向桁架與遮陽板）
const SK = { x: hW(9), z: eN(9) };
[[-X0 - .4, ZN - .4, X0 + .4, SK.z], [-X0 - .4, ZB, X0 + .4, ZS + .4], [-X0 - .4, SK.z, -SK.x, ZB], [SK.x, SK.z, X0 + .4, ZB]].forEach(([x1, z1, x2, z2]) => boxMM(x1, YR, z1, x2, YR + .6, z2, M.concrete, 1.8, roof));
{ const span = ZB - SK.z, n = Math.round(SK.x * 2 / 3.3), depth = 1.7, zc = (ZB + SK.z) / 2, arch = (z) => Math.sin(clamp((z - SK.z) / span, 0, 1) * Math.PI) * 1.6;
  for (let j = 0; j <= n; j++) { const x = -SK.x + j * (SK.x * 2 / n);
    for (let q = 0; q < span; q += 1.6) { const z0 = SK.z + q, z1 = Math.min(ZB, z0 + 1.6), a0 = arch(z0), a1 = arch(z1), ang = Math.atan2(a1 - a0, z1 - z0);
      inst(M.darkSteel, x, YR + depth + (a0 + a1) / 2, (z0 + z1) / 2, .2, .24, 1.62, 0, null, -ang);
      inst(M.darkSteel, x, YR + .15 + (a0 + a1) / 2 * .6, (z0 + z1) / 2, .14, .16, 1.62, 0, null, -ang);
      inst(M.darkSteel, x, YR + .9 + (a0 + a1) / 2 * .8, z0 + .8, .07, depth * 1.2, .07, 0, null, (q / 1.6) % 2 ? .75 : -.75); } }
  for (let z = SK.z + .6; z < ZB; z += 1.2) { const a = arch(z); inst(M.darkSteel, 0, YR + depth + a + .25, z, SK.x * 2, .04, .5, 0, null, -.35); }   // 遮陽百葉
  const g = new THREE.PlaneGeometry(SK.x * 2, span, 1, 24).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let v = 0; v < p.count; v++) p.setY(v, arch(p.getZ(v) + zc) ); g.computeVertexNormals();
  const gm = new THREE.Mesh(g, M.skyGlass); gm.position.set(0, YR + depth + .45, zc); roof.add(gm); }

/* ---------- 書牆：木框格子＋一本一本的書（照片：淺木書架、書背多色、整套期刊同色） ---------- */
const SERIES = ["#1F3E7A", "#8E1E22", "#E9E4D6", "#2E5D3A", "#14213D", "#B9893F", "#5A2E4F", "#D7CDB5", "#284B63", "#7A1F1F", "#3B3B3B", "#C1B59A"];
const MIX = ["#7A4A3A", "#2F4B6E", "#C8B48A", "#5E7B5A", "#8C2F2F", "#E8E0CF", "#3A3A3A", "#B57A3C", "#6C8EA8", "#D9CBB0", "#4A5D78", "#9A6B4F", "#F0EBE0", "#A33A2C", "#1D5C63"];
const bookTex = canvasTex(256, 768, (g, w, h) => { g.fillStyle = "#D6B184"; g.fillRect(0, 0, w, h); const rows = 8, rh = h / rows;
  for (let r = 0; r < rows; r++) { const y0 = r * rh + 6; g.fillStyle = "#3E2E1E"; g.fillRect(6, y0, w - 12, rh - 12); let x = 8;
    while (x < w - 10) { const bw = 5 + rnd() * 9, bh = (rh - 16) * (.6 + rnd() * .35); g.fillStyle = pick(MIX); g.fillRect(x, y0 + rh - 12 - bh, bw, bh); x += bw + .5; } } });
let BOOKS = 0;
function shelfWall(ax, az, bx, bz, y1, y2, nx, nz, books = true) {   // A→B 沿牆，(nx,nz) 是朝中庭的法線
  const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, ry = Math.abs(ux) > .5 ? 0 : Math.PI / 2, H = y2 - y1;
  const rows = Math.max(6, Math.round((H - .35) / .4)), rh = (H - .35) / rows, D = .34, P = (s, d) => [ax + ux * s + nx * d, az + uz * s + nz * d];
  { const [cx, cz] = P(L / 2, -D - .02); const long = Math.abs(ux) > .5; inst(M.shelfBack, cx, (y1 + y2) / 2, cz, long ? L : .04, H, long ? .04 : L); }
  { const [cx, cz] = P(L / 2, -D / 2); const long = Math.abs(ux) > .5; inst(M.shelfWood, cx, y1 + .08, cz, long ? L : D, .16, long ? D : L);   // 踢腳
    for (let r = 0; r <= rows; r++) { const y = y1 + .16 + r * rh; inst(M.shelfWood, cx, y, cz, long ? L : D, .025, long ? D : L); } }
  for (let s = 0; s <= L + .01; s += .9) { const [cx, cz] = P(Math.min(s, L), -D / 2); inst(M.shelfWood, cx, (y1 + y2) / 2, cz, Math.abs(ux) > .5 ? .03 : D, H, Math.abs(ux) > .5 ? D : .03); }
  // 書底地燈（照片：書架底部沿走道一條光）
  { const [cx, cz] = P(L / 2, .04); inst(M.stripDim, cx, y1 + .03, cz, Math.abs(ux) > .5 ? L : .03, .03, Math.abs(ux) > .5 ? .03 : L); }
  if (!books || LITE) { const [cx, cz] = P(L / 2, -D + .02); const m = new THREE.Mesh(new THREE.PlaneGeometry(L, H - .2), std({ map: bookTex.clone(), roughness: .8, emissive: "#6B4A2A", emissiveIntensity: .35 }));
    m.material.map.repeat.set(L / 1.2, 1); m.material.map.needsUpdate = true; m.position.set(cx, (y1 + y2) / 2 + .05, cz); m.rotation.y = Math.atan2(nx, nz); building.add(m); return; }
  const list = [];
  for (let r = 0; r < rows; r++) { const yb = y1 + .16 + r * rh + .013; let s = .03, series = null, left = 0;
    while (s < L - .03) {
      if (left <= 0) { series = rnd() < .45 ? pick(SERIES) : null; left = 6 + rnd() * 30; }
      if (rnd() < .025) { s += .1 + rnd() * .25; continue; }   // 空位
      const t = series ? .028 + rnd() * .008 : .018 + rnd() * .03;
      if (Math.floor(s / .9) !== Math.floor((s + t) / .9)) { s = Math.ceil(s / .9) * .9 + .02; continue; }   // 不跨過直隔板
      const hh = (rh - .04) * (series ? .86 : .55 + rnd() * .38), d = .2 + rnd() * .08;
      const [cx, cz] = P(s + t / 2, -D + d / 2 + .02); const lean = rnd() < .03 ? (rnd() - .5) * .25 : 0;
      list.push([cx, yb + hh / 2, cz, t, hh, d, lean, series || pick(MIX)]); s += t + .002; left--; } }
  // 每面牆一組 InstancedMesh（看不到的牆整組略過）；每本書只畫前、後、上三面
  const im = new THREE.InstancedMesh(BOOK_GEO, M.book, list.length), c = new THREE.Color();
  list.forEach(([x, y, z, sx, sy, sz, lean, col], j) => { o.position.set(x, y, z); o.rotation.set(0, ry, lean); o.scale.set(sx, sy, sz); o.updateMatrix(); im.setMatrixAt(j, o.matrix); im.setColorAt(j, c.set(col)); });
  im.computeBoundingSphere(); building.add(im); BOOKS += list.length;
}
var BOOK_GEO;
M.book = new THREE.MeshLambertMaterial({ color: "#FFFFFF", emissive: "#6A4E30", emissiveIntensity: .45 });
BOOK_GEO = (() => { const g = new THREE.BoxGeometry(1, 1, 1), ix = g.index.array, keep = [];
  [2, 4, 5].forEach((f) => { for (let i = 0; i < 6; i++) keep.push(ix[f * 6 + i]); }); g.setIndex(keep); return g; })();
for (let k = 3; k <= 8; k++) { const y1 = yL(k), y2 = k === 8 ? YR : yL(k + 1) - T, e = eN(k + 1), W = hW(k + 1);
  shelfWall(-W, e, W, e, y1, y2, 0, 1); shelfWall(-W, ZB, -W, e, y1, y2, 1, 0); shelfWall(W, e, W, ZB, y1, y2, -1, 0);
  // 書牆頂暖色燈條（照片：上一層樓板下緣一條光照亮書牆）
  [[-W, -5.6], [5.6, W]].forEach(([a, b]) => inst(M.strip, (a + b) / 2, y2 - .06, e + .14, b - a, .05, .05));   /* 樓梯那段不放 */ inst(M.strip, -W + .14, y2 - .06, (e + ZB) / 2, .05, .05, ZB - e); inst(M.strip, W - .14, y2 - .06, (e + ZB) / 2, .05, .05, ZB - e); }
// 南側走廊（3–8 樓）：內側也是書架
for (let k = 3; k <= 8; k++) shelfWall(hW(k), ZS - (k === 5 ? 1 : .6), -hW(k), ZS - (k === 5 ? 1 : .6), yL(k), (k === 8 ? YR : yL(k + 1) - T), 0, -1, false);

/* ---------- 2 樓：展示牆、電視牆、特藏中心、鋼琴、櫃台 ---------- */
boxMM(-9, Y2, eN(3) - .5, 9, yL(3) - T, eN(3), M.concrete, 1.8, building);
{ const tv = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.5), M.tv); tv.position.set(0, Y2 + 1.9, eN(3) + .05); building.add(tv);
  [-6.2, 6.2].forEach((x) => { boxMM(x - 1.5, Y2 + .3, eN(3), x + 1.5, Y2 + 3.4, eN(3) + .12, M.wood, 1.8, building);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { inst(M.lamp, x - 1 + c, Y2 + .9 + r, eN(3) + .13, .9, .02, .02); inst(M.wood, x - 1 + c, Y2 + .62 + r, eN(3) + .2, .35 + rnd() * .2, .4 + rnd() * .3, .2, 0, pick(["#6B4A32", "#C9B48E", "#3E5466"])); } }); }
[-9, 9].forEach((x) => { boxMM(x - .04, Y2, eN(3), x + .04, yL(3) - T, ZB, M.glass, 1, building);
  for (let z = eN(3); z <= ZB; z += 2.5) inst(M.darkSteel, x, (Y2 + yL(3) - T) / 2, z, .08, yL(3) - T - Y2, .08);
  const room = boxMM(x < 0 ? x - 6 : x + .2, Y2 + .02, eN(3), x < 0 ? x - .2 : x + 6, yL(3) - T - .02, ZB, std({ color: "#2A2620", emissive: "#4A3820", emissiveIntensity: .6 }), 1, building); room.material.side = THREE.BackSide; });
{ const t = canvasTex(128, 512, (g, w, h) => { g.fillStyle = "#EDE6D6"; g.font = "700 76px 'Noto Serif TC', serif"; g.textAlign = "center"; "特藏中心".split("").forEach((c, i) => g.fillText(c, w / 2, 100 + i * 110)); }, false);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(.5, 2), new THREE.MeshBasicMaterial({ map: t, transparent: true })); s.position.set(8.9, Y2 + 2.2, 2); s.rotation.y = -Math.PI / 2; building.add(s); }
boxMM(-7.5, Y2, -1, -5.8, Y2 + 1, .5, std({ color: "#0B0B0C", roughness: .2, metalness: .3 }), 1, building);   // 鋼琴（照片：大廳有平台鋼琴）
boxMM(2.4, Y2, 8.3, 3.5, Y2 + 1.05, 10.6, std({ color: "#D9D6CF", roughness: .6, emissive: "#5A5248", emissiveIntensity: .35 }), 1, building); boxMM(2.3, Y2 + 1.05, 8.2, 3.6, Y2 + 1.12, 10.7, M.deskWood, 1, building);   // 借還書櫃台（過閘門後左手邊；位置推估）
// 入口大廳（自動門內）：右轉是一排刷卡閘門，閘門外有玻璃隔間；過閘門才進館
{ const GZ = 10.8, HX = 5;
  boxMM(HX, Y2, GZ, PX1, Y2 + .035, ZS, M.tile, 1, building);                                           // 大廳石材地坪（蓋在地毯上）
  boxMM(HX - .04, Y2, GZ, HX + .04, yL(3) - T, ZS - .1, M.glass, 1, building);                         // 西側玻璃隔間
  for (let z = GZ; z < ZS; z += 1.5) inst(M.steel, HX, (Y2 + yL(3) - T) / 2, z, .06, yL(3) - T - Y2, .06);
  const gates = [5.3, 6.3, 7.3, 8.9, 9.9, 10.75];                                                        // 閘機（8.1 那道是較寬的無障礙通道）
  gates.forEach((x) => { inst(M.darkSteel, x, Y2 + .5, GZ, .22, 1, 1.2); inst(M.steel, x, Y2 + 1.02, GZ, .24, .04, 1.22); inst(M.blueDot, x, Y2 + .85, GZ + .62, .1, .1, .02); });
  [[5.3, 6.3], [6.3, 7.3], [8.9, 9.9], [9.9, 10.75]].forEach(([a, b]) => inst(M.glass, (a + b) / 2, Y2 + .8, GZ, b - a - .26, .6, .02));   // 閘門玻璃擋板（關著）
  [7.3, 8.9].forEach((x) => inst(M.glass, x + (x < 8 ? .3 : -.3), Y2 + .8, GZ - .3, .02, .6, .55));      // 無障礙通道的擋板（開著）
  inst(M.white, 4.2, Y2 + 1.1, 12.8, .5, 2.2, .06); }                                                    // 指示牌


/* ---------- 欄杆：霧面玻璃＋鋼柱＋扶手，底部藍色小燈；樓梯落地處留缺口 ---------- */
function rail(x1, z1, x2, z2, y) {
  const L = Math.hypot(x2 - x1, z2 - z1), ry = Math.atan2(x2 - x1, z2 - z1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
  const m = new THREE.Mesh(new THREE.BoxGeometry(.02, .95, L), M.frosted); m.position.set(cx, y + .6, cz); m.rotation.y = ry; building.add(m);
  inst(M.steel, cx, y + 1.14, cz, .06, .06, L, ry);
  for (let s = 0; s <= L; s += 1.5) { const f = s / L; inst(M.steel, x1 + (x2 - x1) * f, y + .57, z1 + (z2 - z1) * f, .05, 1.14, .05, ry); }
  for (let s = 3; s < L; s += 6) { const f = s / L; inst(M.blueDot, x1 + (x2 - x1) * f, y + .1, z1 + (z2 - z1) * f, .09, .09, .09, ry); }
}
for (let k = 3; k <= 8; k++) { const y = yL(k), W = hW(k), e = eN(k);
  rail(-W, e, 4.1, e, y); rail(5.9, e, W, e, y); rail(-W, e, -W, ZB, y); rail(W, e, W, ZB, y); rail(-W, ZB, W, ZB, y); }

/* ---------- 樓梯：鋼構直跑梯，磨石踏面、密排扁鋼欄杆（照片） ---------- */
const flightZ = (k) => eN(k + 1) + .8;
for (let k = 2; k <= 7; k++) { const y0 = yL(k), z = flightZ(k), N = 24, run = 10 / N, rise = FH / N, L = Math.hypot(10, FH), a = Math.atan2(FH, 10);
  for (let i = 0; i < N; i++) { const x = -5 + (i + .5) * run, y = y0 + (i + 1) * rise;
    inst(M.terrazzo, x, y - .03, z, run + .02, .06, 1.3); inst(M.darkSteel, x - run / 2 + .01, y - rise / 2, z, .02, rise, 1.3); }
  [-.7, .7].forEach((dz) => { const s = new THREE.Mesh(new THREE.BoxGeometry(L, .36, .05), M.steel); s.position.set(0, y0 + FH / 2 - .1, z + dz); s.rotation.z = a; building.add(s);
    for (let b = .15; b < 10; b += .12) inst(M.steel, -5 + b, y0 + b * FH / 10 + .6, z + dz * 1.02, .012, 1.05, .05);
    inst(M.steel, 0, y0 + FH / 2 + 1.13, z + dz * 1.02, L, .05, .07, 0, null, 0, a); });
  boxMM(4.2, yL(k + 1) - .2, eN(k + 1), 5.8, yL(k + 1), z + .7, M.terrazzo, 1, building); }

/* ---------- 閱讀桌：實木塊＋白色隔板（朝中庭）＋檯燈；橄欖色木椅 ---------- */
let DESKS = 0;
function desk(x, y, z, r) {
  const q = new THREE.Quaternion().setFromAxisAngle(UP, r), v = new THREE.Vector3();
  const put = (mat, dx, dy, dz, sx, sy, sz, col = null) => { v.set(dx, dy, dz).applyQuaternion(q); inst(mat, x + v.x, y + v.y, z + v.z, sx, sy, sz, r, col); };
  put(M.deskWood, 0, .37, 0, 1.6, .74, .85);                 // 實木塊桌
  put(M.panel, 0, 1.03, .4, 1.6, .58, .03);                  // 白色隔板
  put(M.lamp, 0, 1.33, .36, 1.3, .025, .05);                 // 隔板頂的檯燈光條
  [-.42, .42].forEach((dx) => { put(M.chair, dx, .23, -.68, .44, .46, .44); put(M.chair, dx, .66, -.88, .44, .42, .04); });
  DESKS++;
}
for (let k = 3; k <= 8; k++) { const y = yL(k), W = hW(k), e = eN(k);
  for (let x = -W + 1.3; x <= W - 1.3; x += 2.4) if (Math.abs(x) > 7.2) desk(x, y, e - .55, 0);
  for (let z = e - .4; z <= ZB - 1.6; z += 2.4) { desk(-W - .55, y, z, Math.PI / 2); desk(W + .55, y, z, -Math.PI / 2); } }

/* ---------- 燈光：每層中庭一盞暖光（不投影）、主角身旁一盞小燈 ---------- */
// 效能（2026-12-16 實測 Intel 內顯）：9 盞點光源讓 33→50 fps，所以只留主角身旁一盞＋字牆一盞，其餘亮度靠自發光材質與室內環境光
const heroLight = new THREE.PointLight("#FFD9A8", 10, 12, 1.6); sc.add(heroLight);
{ const l = new THREE.PointLight("#FFD6A0", 10, 16, 1.6); l.position.set(PX2 + 3, Y2 + 3.2, 11); sc.add(l); }   // 入口通道與柱廊
const interior = new THREE.AmbientLight("#FFCF96", .0); sc.add(interior);   // 室內暖色環境光：進館後才調亮

/* ---------- 周邊：滯洪池＋湖濱悅讀小屋、樹、山、遠處住宅（夜間亮窗） ---------- */
{ const pond = new THREE.Mesh(new THREE.PlaneGeometry(70, 30).rotateX(-Math.PI / 2), M.water); pond.position.set(-6, .06, -48); sc.add(pond);
  const hut = new THREE.Group(); hut.position.set(20, 0, -44); sc.add(hut);
  boxMM(-8, 0, -5, 8, .4, 5, M.concrete, 1.8, hut); boxMM(-8.3, 3.6, -5.3, 8.3, 4, 5.3, M.white, 2, hut); boxMM(-8.5, 7.4, -5.5, 8.5, 7.9, 5.5, M.white, 2, hut); boxMM(-8.2, 7.9, -5.2, 8.2, 8.1, 5.2, M.greenRoof, 2, hut);
  [[.4, 3.6], [4, 7.4]].forEach(([a, b]) => { const g = boxMM(-7.8, a, -4.8, 7.8, b, 4.8, M.winA, 1, hut); g.material = M.winA.clone(); g.material.emissiveIntensity = 1.4; }); }
{ const n = LITE ? 160 : 320, crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std({ color: "#1A2A1A", roughness: 1, flatShading: true, emissive: "#0A120A", emissiveIntensity: .4 }), n);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.18, .25, 1, 6).translate(0, .5, 0), std({ color: "#1E1712" }), n); let c = 0;
  for (let j = 0; j < 5000 && c < n; j++) { const x = (rnd() - .5) * 260, z = (rnd() - .5) * 260 - 10;
    if (Math.abs(x) < 46 && z > ZN - 8 && z < 27) continue; if (Math.abs(x + 6) < 38 && z < -30 && z > -66) continue;
    if (Math.abs(x) < 50 && z > 10 && z < ZSTREET + 24) continue; if (x > X0 && x < X0 + 22 && z > ZN && z < ZS) continue;   // 草坡與馬路保持開闊（照片）
    const y = hT(x, z), big = x < -50 ? 1.6 : 1, s = (2.2 + rnd() * 2.4) * big, h = (2.5 + rnd() * 2.2) * big;   // 西側山坡樹林較高大（照片左側）
    o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.set(1, h, 1); o.updateMatrix(); trunk.setMatrixAt(c, o.matrix);
    o.position.set(x, y + h + s * .6, z); o.scale.set(s, s * .85, s); o.updateMatrix(); crown.setMatrixAt(c, o.matrix); c++; }
  crown.count = trunk.count = c; sc.add(crown, trunk); }
for (let j = 0; j < 9; j++) { const a = -1.2 + j * .3, r = 420 + rnd() * 80, h = 90 + rnd() * 90;
  const m = new THREE.Mesh(new THREE.ConeGeometry(130 + rnd() * 70, h, 7), std({ color: "#0C1410", roughness: 1, flatShading: true })); m.position.set(Math.sin(a) * r, h / 2 - 10, -Math.cos(a) * r); sc.add(m); }
{ const cityTex = canvasTex(128, 256, (g, w, h) => { g.fillStyle = "#0A0D12"; g.fillRect(0, 0, w, h); for (let y = 6; y < h; y += 12) for (let x = 6; x < w; x += 16) { if (rnd() < .45) { g.fillStyle = pick(["#F6D39A", "#EFE7D2", "#BFD6F0", "#F2B872"]); g.fillRect(x, y, 9, 6); } } });
  for (let j = 0; j < 22; j++) { const x = -220 + j * 22 + rnd() * 10, z = 170 + rnd() * 90, h = 30 + rnd() * 50, w = 14 + rnd() * 10;
    const mat = std({ color: "#15191F", roughness: .9, emissiveMap: cityTex.clone(), emissive: "#FFFFFF", emissiveIntensity: .9 }); mat.emissiveMap.repeat.set(w / 10, h / 20); mat.emissiveMap.offset.set(rnd(), rnd()); mat.emissiveMap.needsUpdate = true;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 12), mat); b.position.set(x, h / 2, z); sc.add(b); } }
flushBatches(building);

/* ---------- 路線：坡道 → 正門 → 大廳 → 中庭 → 每段樓梯爬一層 → 8 樓 ---------- */
const STOPS = ["出發", "整理行囊", "每月開銷", "雨天基金", "結婚", "第一個孩子", "買房或租屋", "市場風暴", "退休", "人生結算"];
const WHERE = ["大草坡坡道起點", "2 樓入口通道・自動門前", "2 樓大廳・借還書櫃台", "2 樓中庭・挑空展示區", "3 樓", "4 樓", "5 樓", "6 樓", "7 樓", "8 樓頂層・俯瞰中庭"];
const P = [], stopAt = [];
const pt = (x, y, z, stop) => { P.push(new THREE.Vector3(x, y, z)); if (stop) stopAt.push(P.length - 1); };
for (let z = ZSTREET + 3, j = 0; z >= 20; z -= 2.5, j++) pt(PX, hT(PX, z) + (z > ZSTREET - .5 ? 0 : .02), z, j === 0);
pt(PX, Y2, ZS + 1.2); pt(PX, Y2, 12.6); pt(13.4, Y2, 12, true);                   // 走進通道（建築遮蔽處），左轉面向自動門
pt(PX1, Y2, 12); pt(9.4, Y2, 12.35); pt(8.1, Y2, 12.35); pt(8.1, Y2, 10.8); pt(8.1, Y2, 9.6);   // 進門 → 右轉過刷卡閘門（閘機前後各凸出 60 cm，所以在大廳裡走 z 12.35）
pt(5, Y2, 9.45, true);                                                          // 借還書櫃台前
pt(4.4, Y2, 7.4); pt(1.6, Y2, 4.2); pt(0, Y2, 1, true);
for (let k = 2; k <= 7; k++) { const y = yL(k), e = eN(k), z = flightZ(k);
  // 走到樓梯起點西側再轉上樓梯、到頂先往東跨下樓梯再往北（不擦過扶手、不穿過欄杆）
  pt(-3.6, y, e - .5); pt(-5.9, y, e - .55); pt(-5.9, y, z); pt(-5, y, z); pt(5, yL(k + 1), z); pt(5.55, yL(k + 1), z); pt(5.55, yL(k + 1), eN(k + 1) - .35); pt(3.6, yL(k + 1), eN(k + 1) - .55);
  pt(0, yL(k + 1), eN(k + 1) - .55, true); }
const D = [0]; for (let j = 1; j < P.length; j++) D.push(D[j - 1] + P[j].distanceTo(P[j - 1]));
const SD = stopAt.map((j) => D[j]), TOTAL = D[D.length - 1];
const posToD = (pos) => { pos = clamp(pos, 0, STOPS.length - 1); const i = Math.min(Math.floor(pos), STOPS.length - 2); return SD[i] + (SD[i + 1] - SD[i]) * (pos - i); };
const dToPos = (d) => { let i = 0; while (i < SD.length - 2 && d > SD[i + 1]) i++; return i + (d - SD[i]) / (SD[i + 1] - SD[i]); };
function at(d) { d = clamp(d, 0, TOTAL); let j = 1; while (j < D.length - 1 && D[j] < d) j++;
  const a = P[j - 1], b = P[j], f = (d - D[j - 1]) / Math.max(1e-6, D[j] - D[j - 1]); return { p: a.clone().lerp(b, f), t: b.clone().sub(a).normalize() }; }
const routeLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(P.map((v) => v.clone().setY(v.y + .1))), new THREE.LineBasicMaterial({ color: "#5BE3B0", transparent: true, opacity: .55 })); routeLine.visible = false; sc.add(routeLine);

/* ---------- 標籤、站點光圈、NPC ---------- */
const FONT = '"Noto Sans TC", "Microsoft JhengHei", sans-serif';
function label(text, h = .42, bg = "rgba(7,11,13,.82)", fg = "#E8F0EE") {
  const t = canvasTex(640, 96, (g, w, hh) => { g.font = "500 44px " + FONT; const tw = Math.min(w - 8, g.measureText(text).width + 60);
    g.fillStyle = bg; g.beginPath(); g.roundRect((w - tw) / 2, 4, tw, hh - 8, 40); g.fill(); g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, hh / 2 + 2); }, false);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); s.center.set(.5, 0); s.scale.set(h * 640 / 96, h, 1); return s;
}
const stopLabels = [], rings = [];
const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#5BE3B0").multiplyScalar(1.6), transparent: true, opacity: .7, depthWrite: false });
stopAt.forEach((j, i) => { const p = P[j];
  const ring = new THREE.Mesh(new THREE.RingGeometry(.72, .82, 48).rotateX(-Math.PI / 2), ringMat); ring.position.copy(p).setY(p.y + .1); sc.add(ring); rings.push(ring);
  const l = label(i + " " + STOPS[i], .42, "rgba(10,40,32,.85)", "#B9F7DF"); l.position.copy(p).setY(p.y + 2.5); sc.add(l); stopLabels.push(l); });
const loader = new THREE.TextureLoader();
function makeSprite(url, h) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: loader.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; fit(s); }), transparent: true, alphaTest: .04, color: "#D9D2C6" })); s.center.set(.5, 0); s.userData.h = h; fit(s); return s; }
function fit(s) { const img = s.material.map && s.material.map.image; const r = img && img.width ? img.width / img.height : .55; s.scale.set(s.userData.h * r, s.userData.h, 1); }
// NPC（2026-12-16 使用者：太多了，拿掉幾個沒有音效的；一樓的站位要合理）
// 拿掉 5 個沒有原音的路人：看報紙的阿公、8+9、外送小哥、算命仙、理專。留下 6 位有原音的真人角色＋謝孟恭、菜籃族阿姨、跳舞的阿嬤。
// 站位改成每個人指定地點，不再沿路線推算（推算法會把人放到樓梯後面）：
//   戶外＝步道旁草地；2 樓＝入口大廳閘門旁、中庭鋼琴旁；3 樓以上＝主角沿欄杆走的那段走道兩端（靠欄杆、經過時就在旁邊，按 K 對話得到）。
const NPCS = [
  ["謝孟恭", "xie-menggong", { out: 40, side: -1 }],
  ["超負荷", "chaofuhe", { at: [6.2, Y2, 12.9] }],          // 自動門內的入口大廳，在閘門旁等人
  ["菜籃族阿姨", "auntie", { at: [-4, Y2, -2.2] }],         // 2 樓中庭，鋼琴旁
  ["國動", "guodong", { lv: 3, side: -1 }],
  ["游庭澔", "you-tinghao", { lv: 5, side: -1 }], ["統神", "tongshen", { lv: 5, side: 1 }],
  ["Trump", "trump", { lv: 6, side: -1 }],
  ["羅傑", "roger", { lv: 7, side: -1 }], ["跳舞的阿嬤", "granny", { lv: 7, side: 1 }]];
const NPC_POS = [];
NPCS.forEach(([name, img, w]) => { const p = new THREE.Vector3();
  if (w.at) p.set(...w.at);
  else if (w.out) { const x = PX + w.side * 5.6; p.set(x, hT(x, w.out), w.out); }                          // 步道外側草地、矮柱燈旁
  else p.set(w.side < 0 ? -6.8 : 6.3, yL(w.lv), eN(w.lv) - .6);   // 靠中庭欄杆：-6.8＝走道盡頭、下一段樓梯旁（不在樓梯下或後面）；6.3＝上樓梯一到的地方
  p.y += .06; const s = makeSprite("../img/characters/npc/" + img + ".webp", 1.7); s.position.copy(p); sc.add(s);
  const l = label(name, .28); l.position.copy(p).setY(p.y + 1.95); sc.add(l); NPC_POS.push({ name, p: p.clone() }); });

/* ---------- 可走範圍（2026-12-16 使用者：路線放寬、能走過去和角色說話，但不能穿過桌椅或建築） ---------- */
// 做法：每層樓一張 25 cm 格子的占用圖（牆、玻璃、欄杆、桌椅、櫃台、閘機、柱子、角色），主角沿路線前後走，A／D 可往左右偏離路線；
// 偏離後的位置碰到占用格就停住，換到新位置時中間經過的格子也要是空的（不會一步跨過牆）。
const GX0 = -60, GZ0 = -32, GC = .125, GW = 960, GH = 960, NLV = 8;   // 12.5 cm 一格；x −60–60、z −32–88；0–6＝2–8 樓，7＝戶外（以地形高度為準）
const occ = Array.from({ length: NLV }, () => new Uint8Array(GW * GH));
const gi = (x, z) => { const i = Math.floor((x - GX0) / GC), j = Math.floor((z - GZ0) / GC); return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i; };
const lvOf = (x, y, z) => (z > ZS + .05 || y < Y2 - .3 ? 7 : clamp(Math.round((y - Y2) / FH), 0, 6));
const STEP = .3, HEAD = 1.8;   // 30 cm 以下跨得過去（樓梯第一階、門檻、鋪面），1.8 m 以上碰不到（吊牌、天花）
function markBox(b) {
  const i0 = Math.max(0, Math.floor((b.min.x - GX0) / GC)), i1 = Math.min(GW - 1, Math.floor((b.max.x - GX0) / GC));
  const j0 = Math.max(0, Math.floor((b.min.z - GZ0) / GC)), j1 = Math.min(GH - 1, Math.floor((b.max.z - GZ0) / GC));
  if (i1 < i0 || j1 < j0) return;
  for (let L = 0; L < 7; L++) { const fy = Y2 + L * FH; if (b.max.y <= fy + STEP || b.min.y >= fy + HEAD) continue;
    for (let j = j0; j <= j1; j++) occ[L].fill(1, j * GW + i0, j * GW + i1 + 1); }
  if (b.max.z > ZS - .5 && b.min.y < 14) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {   // 戶外：依該格地形高度判斷
    const x = GX0 + (i + .5) * GC, z = GZ0 + (j + .5) * GC, g = z > ZS ? hT(x, z) : Y2;
    if (b.max.y > g + STEP && b.min.y < g + HEAD) occ[7][j * GW + i] = 1; }
}
{ const SKIP = new Set([M.book, M.lamp, M.strip, M.blueDot, M.path, M.tile, M.carpet, M.aisle, M.ceiling, poolMat, ringMat, innerGlassMat]);
  const b = new THREE.Box3(), mtx = new THREE.Matrix4(); let t0 = performance.now();
  [building, southFacade, roof].forEach((grp) => grp.traverse((m) => {
    if (!m.isMesh || SKIP.has(m.material) || m.material.blending === THREE.AdditiveBlending) return;
    if (m.isInstancedMesh) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      for (let k = 0; k < m.count; k++) { m.getMatrixAt(k, mtx); b.copy(m.geometry.boundingBox).applyMatrix4(mtx); markBox(b); } }
    else { b.setFromObject(m); markBox(b); } }));
  sc.children.forEach((m) => { if (m.isMesh && m.geometry.type === "BoxGeometry" && !SKIP.has(m.material)) { b.setFromObject(m); markBox(b); } });   // 戶外直接放在場景裡的方塊（校區石碑等）
  NPC_POS.forEach(({ p }) => { b.set(new THREE.Vector3(p.x - .3, p.y + .4, p.z - .3), new THREE.Vector3(p.x + .3, p.y + 1.5, p.z + .3)); markBox(b); });
  window.__walkBuildMs = Math.round(performance.now() - t0); }
const R_ = .22;   // 主角半徑（檢查中心與前後左右 22 cm）
function freeAt(L, x, z) { for (const [dx, dz] of [[0, 0], [R_, 0], [-R_, 0], [0, R_], [0, -R_]]) { const k = gi(x + dx, z + dz); if (k < 0 || occ[L][k]) return false; } return true; }
function freeLine(L, a, b) { const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .1)); for (let s = 1; s <= n; s++) if (!freeAt(L, a.x + (b.x - a.x) * s / n, a.z + (b.z - a.z) * s / n)) return false; return true; }
/* ---------- 自由走動（2026-12-17 使用者：沿路線＋左右偏離會「被強制拉回」很不自然 → 改成每層樓自由走） ---------- */
// 3–8 樓中庭挑空：欄杆圍起來之外，再把挑空區整塊標成不能走（只留樓梯到頂的平台），避免從欄杆縫走出去
for (let k = 3; k <= 8; k++) { const L = k - 2, W = hW(k), e = eN(k), lz = flightZ(k - 1) + .7;
  for (let j = Math.floor((e - GZ0) / GC); j <= Math.floor((ZB - GZ0) / GC); j++) for (let i = Math.floor((-W - GX0) / GC); i <= Math.floor((W - GX0) / GC); i++) {
    const x = GX0 + (i + .5) * GC, z = GZ0 + (j + .5) * GC; if (x > 4.2 && x < 5.8 && z < lz) continue; occ[L][j * GW + i] = 1; } }
const STAIR_HW = .42;   // 樓梯踏面 1.3 m、兩側欄杆在 ±.7：主角中心最多離中線 42 cm
const stairY = (k, x) => yL(k) + clamp((x + 5) / 10, 0, 1) * FH;   // 第 k 段樓梯：x −5 → 5 由 yL(k) 爬到 yL(k+1)
const inFlight = (k, x, z) => k >= 2 && k <= 7 && x > -5 && x < 5 && Math.abs(z - flightZ(k)) < .6;
const OUT_X = 46, OUT_Z1 = ZSTREET + 4, GATE_X0 = PX1 - .5, GATE_X1 = XE + .4;   // 戶外可走範圍；戶外↔館內只能經過入口通道與柱廊這段
function outY(x, z) { if (z <= ZS + 2.2 && x > GATE_X0 && x < GATE_X1) return 5.03; return hT(x, z) + (Math.abs(x - PX) < 3.6 && z > ZS + 2.4 ? .06 : 0); }
const hp = new THREE.Vector3(); let hL = 7, stairK = 0;   // 主角位置、所在樓層（0–6＝2–8 樓，7＝戶外）、正在走第幾段樓梯（0＝不在樓梯上）
function tryMove(nx, nz) {
  if (stairK) { const k = stairK; nz = clamp(nz, flightZ(k) - STAIR_HW, flightZ(k) + STAIR_HW);
    if (nx <= -5 || nx >= 5) { const L = nx <= -5 ? k - 2 : k - 1; if (!freeAt(L, nx, nz)) return false; stairK = 0; hL = L; hp.set(nx, Y2 + L * FH, nz); return true; }
    hp.set(nx, stairY(k, nx), nz); return true; }
  if (hL < 7) for (const [k, ok] of [[hL + 2, nx < -3.6], [hL + 1, nx > 3.6]])   // 從下方樓梯口或上方平台踏進樓梯
    if (ok && inFlight(k, nx, nz)) { stairK = k; hp.set(nx, stairY(k, nx), clamp(nz, flightZ(k) - STAIR_HW, flightZ(k) + STAIR_HW)); return true; }
  let L = hL, gate = nx > GATE_X0 && nx < GATE_X1;
  if (hL === 7 && nz <= ZS + .05) { if (!gate) return false; L = 0; } else if (hL === 0 && nz > ZS + .05) { if (!gate) return false; L = 7; }
  if (L === 7 && (Math.abs(nx) > OUT_X || nz > OUT_Z1)) return false;
  if (!freeAt(L, nx, nz) || (L === hL && !freeLine(L, hp, { x: nx, z: nz }))) return false;
  hL = L; hp.set(nx, L === 7 ? outY(nx, nz) : Y2 + L * FH, nz); return true;
}
function walk(dx, dz) {   // 每步最多 15 cm；撞到東西就沿著牆滑（只走得動的那個方向）
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .15)); let moved = 0;
  for (let s = 0; s < n; s++) { const x0 = hp.x, z0 = hp.z, ax = dx / n, az = dz / n;
    if (!tryMove(x0 + ax, z0 + az) && !tryMove(x0 + ax, z0) && !tryMove(x0, z0 + az)) break; moved += Math.hypot(hp.x - x0, hp.z - z0); }
  return moved;
}
// 檢查路線本身有沒有穿過東西（測試用：__daxian.routeCheck()）
function routeCheck() { const bad = []; for (let d = 0; d <= TOTAL; d += .25) { const a = at(d); if (Math.abs(a.t.y) > .2) continue; const L = lvOf(a.p.x, a.p.y, a.p.z); if (!freeAt(L, a.p.x, a.p.z)) bad.push([+d.toFixed(2), L, +a.p.x.toFixed(2), +a.p.y.toFixed(2), +a.p.z.toFixed(2)]); } return bad; }

/* ---------- 相機碰撞（2026-12-16：跟拍相機會穿牆、穿樓板、鑽進特藏室造成破圖） ---------- */
let camBlockers = null; const camRay = new THREE.Raycaster(), head = new THREE.Vector3(), camDir = new THREE.Vector3();
function camClamp(from, to) {
  if (!camBlockers) { camBlockers = []; [building, southFacade, roof].forEach((g) => g.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && m.material !== M.frosted && m.material.blending !== THREE.AdditiveBlending) camBlockers.push(m); })); }
  camDir.copy(to).sub(from); const L = camDir.length(); if (L < 1e-3) return; camDir.divideScalar(L);
  camRay.set(from, camDir); camRay.far = L + .3;
  const hit = camRay.intersectObjects(camBlockers, false)[0];
  if (hit) to.copy(from).addScaledVector(camDir, Math.max(.5, hit.distance - .35));
}

/* ---------- 主角與操作 ---------- */
const hero = makeSprite("../img/characters/william/01-back.webp", 1.75); sc.add(hero);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(.42, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: .45, depthWrite: false })); sc.add(shadow);
let yaw = 0, pitch = 0, overview = false, cut = false, wheelV = 0, reached = 0, first = true;   // yaw：相機與前進方向（0＝朝北 −z）
// 跳站：站到該站位置，面向下一段路（4–9 站在中庭欄杆邊，面向挑空）
function jump(i) { const j = stopAt[i], s = P[j], n = P[Math.min(j + 1, P.length - 1)];
  hp.copy(s); stairK = 0; hL = lvOf(s.x, s.y, s.z); reached = i; first = true; pitch = 0;
  yaw = i >= 4 ? Math.PI : Math.atan2(-(n.x - s.x), -(n.z - s.z)); }
// 地上的指引箭頭：指向下一站的路線方向
const arrow = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[0, .55], [.38, .05], [.14, .05], [.14, -.4], [-.14, -.4], [-.14, .05], [-.38, .05]].map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: new THREE.Color("#5BE3B0").multiplyScalar(1.4), transparent: true, opacity: .6, depthWrite: false, side: THREE.DoubleSide })); sc.add(arrow);
const beacon = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, 5, 32, 1, true).translate(0, 2.5, 0),
  new THREE.MeshBasicMaterial({ color: "#5BE3B0", transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); sc.add(beacon);   // 下一站的光柱
const near = new THREE.Vector3(), segA = new THREE.Vector3();
function guideDir(out) {   // 在「目前站 → 下一站」這段路線上找最近點，往前 2.5 m 當目標
  const a = stopAt[reached], b = stopAt[Math.min(reached + 1, stopAt.length - 1)]; let best = 1e9, bd = 0;
  for (let j = a; j < b; j++) { segA.copy(P[j + 1]).sub(P[j]); const L2 = segA.lengthSq() || 1e-6;
    const f = clamp(((hp.x - P[j].x) * segA.x + (hp.y - P[j].y) * segA.y + (hp.z - P[j].z) * segA.z) / L2, 0, 1);
    near.copy(P[j]).addScaledVector(segA, f); const dd = Math.hypot(near.x - hp.x, (near.y - hp.y) * 3, near.z - hp.z); if (dd < best) { best = dd; bd = D[j] + f * Math.sqrt(L2); } }
  return out.copy(at(Math.min(bd + 2.5, D[b])).p).sub(hp).setY(0);
}
const talkEl = Object.assign(document.createElement("div"), { hidden: true }); talkEl.style.cssText = "position:fixed;left:50%;bottom:58px;transform:translateX(-50%);padding:8px 16px;border-radius:10px;background:rgba(8,20,18,.88);border:1px solid #2E6B5A;color:#CFF5E6;font:14px/1.4 system-ui,'Microsoft JhengHei',sans-serif;pointer-events:none"; document.body.appendChild(talkEl);
let talkWho = -1, talkOn = false;
const KEYS = new Set(), TAP = new Set(); addEventListener("keydown", (e) => { KEYS.add(e.code); TAP.add(e.code); if (/^Digit\d$/.test(e.code) && !overview) jump(+e.code.slice(5));
  if (e.code === "KeyO") setView(!overview); if (e.code === "KeyC") setCut(!cut); if (e.code === "KeyK" && talkWho >= 0) talkOn = !talkOn; });
addEventListener("keyup", (e) => KEYS.delete(e.code)); addEventListener("blur", () => KEYS.clear());
addEventListener("wheel", (e) => { if (!overview) wheelV = clamp(wheelV - e.deltaY * .03, -9, 9); }, { passive: true });
let drag = null; cv.addEventListener("pointerdown", (e) => { if (!overview) drag = { x: e.clientX, y: e.clientY }; });
addEventListener("pointermove", (e) => { if (!drag) return; yaw -= (e.clientX - drag.x) * .006; pitch = clamp(pitch + (e.clientY - drag.y) * .004, -.6, .9); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", () => { drag = null; });
const stopsEl = document.getElementById("stops"), nowEl = document.getElementById("now");
STOPS.forEach((s, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = i + " " + s; b.onclick = () => { if (overview) setView(false); jump(i); }; stopsEl.appendChild(b); });
const controls = new OrbitControls(cam, cv); controls.enabled = false; controls.enableDamping = true;
function setView(on) { overview = on; controls.enabled = on; routeLine.visible = on; document.getElementById("bView").setAttribute("aria-pressed", on);
  if (on) { cam.position.set(80, 60, 110); controls.target.set(0, 12, 4); controls.update(); stopLabels.forEach((l) => { l.visible = true; }); } setCut(on); }
function setCut(on) { cut = on; southFacade.visible = roof.visible = !on; document.getElementById("bCut").setAttribute("aria-pressed", on); }
document.getElementById("bView").onclick = () => setView(!overview);
document.getElementById("bCut").onclick = () => setCut(!cut);

/* ---------- 每格更新 ---------- */
const camPos = new THREE.Vector3(), look = new THREE.Vector3(), fw = new THREE.Vector3(), rt = new THREE.Vector3(), gd = new THREE.Vector3(); let last = performance.now(), walkPh = 0, lastLabel = "";
function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; const tt = now / 1000;
  const held = (c) => KEYS.has(c) || TAP.has(c);   // 點一下（按下放開在同一格之內）也算走一格
  if (held("ArrowLeft")) yaw += dt * 1.8;
  if (held("ArrowRight")) yaw -= dt * 1.8;
  fw.set(-Math.sin(yaw), 0, -Math.cos(yaw)); rt.set(-fw.z, 0, fw.x);   // 前方、右手邊
  // 自由走動：W／S 前後、A／D 左右平移（以相機朝向為準），Shift 加速；滾輪是一小段前進後退
  let f = (held("KeyW") || held("ArrowUp") ? 1 : 0) - (held("KeyS") || held("ArrowDown") ? 1 : 0), s = (held("KeyD") ? 1 : 0) - (held("KeyA") ? 1 : 0);
  if (f && s) { f *= Math.SQRT1_2; s *= Math.SQRT1_2; }
  const v = held("ShiftLeft") || held("ShiftRight") ? 9 : 4.2;
  const mx = (fw.x * f + rt.x * s) * v * dt + fw.x * wheelV * dt, mz = (fw.z * f + rt.z * s) * v * dt + fw.z * wheelV * dt;
  wheelV *= Math.max(0, 1 - dt * 5); if (Math.abs(wheelV) < .05) wheelV = 0;
  TAP.clear();
  const moved = overview || (!mx && !mz) ? 0 : walk(mx, mz), moving = moved / Math.max(dt, 1e-3) > .3;
  const p = hp;
  for (let i = stopAt.length - 1; i > reached; i--) { const q = P[stopAt[i]]; if (Math.hypot(q.x - p.x, q.z - p.z) < 2.2 && Math.abs(q.y - p.y) < .6 && !stairK) { reached = i; break; } }   // 走到哪一站就算到站
  let cur = -1; stopAt.forEach((j, i) => { const q = P[j]; if (Math.hypot(q.x - p.x, q.z - p.z) < 2.2 && Math.abs(q.y - p.y) < .6 && !stairK) cur = i; });
  walkPh += moved * 1.6;
  const lift = stairK ? .12 : .06;   // 樓梯斜面比踏面低半階
  hero.position.copy(p); hero.position.y += lift + (moving ? Math.abs(Math.sin(walkPh * Math.PI)) * .06 : 0); shadow.position.copy(p).setY(p.y + lift);
  heroLight.position.copy(p).add(new THREE.Vector3(0, 2.6, 0));
  interior.intensity += ((p.z < ZS && p.y > Y2 - .3 ? .55 : 0) - interior.intensity) * Math.min(1, dt * 2);
  if (moving && !drag) pitch *= Math.max(0, 1 - dt * 2);
  // 指引：地上箭頭指向下一站的路線方向；下一站有光柱
  const nxt = Math.min(reached + 1, stopAt.length - 1), done = reached === stopAt.length - 1 && cur === reached;
  guideDir(gd); arrow.visible = !overview && !done && !stairK && cur !== nxt && gd.lengthSq() > .04;
  if (arrow.visible) { gd.normalize(); arrow.position.copy(p).addScaledVector(gd, 1.2).setY(p.y + lift + .03); arrow.rotation.y = Math.atan2(-gd.x, -gd.z); arrow.material.opacity = .45 + .2 * Math.sin(tt * 4); }
  beacon.visible = !done; beacon.position.copy(P[stopAt[nxt]]);
  if (!overview) {
    camPos.copy(p).addScaledVector(fw, -4.4).addScaledVector(UP, 2.0 + pitch * 2.5);
    look.copy(p).addScaledVector(fw, 3).addScaledVector(UP, 1.3 + pitch * 4);
    camClamp(head.copy(p).addScaledVector(UP, 1.4), camPos);
    if (first) { cam.position.copy(camPos); first = false; } else cam.position.lerp(camPos, Math.min(1, dt * 8));
    cam.lookAt(look);
    stopLabels.forEach((l, k) => { const q = P[stopAt[k]]; l.visible = k === nxt && cur !== k && Math.abs(q.y - p.y) < 3 && Math.hypot(q.x - p.x, q.z - p.z) < 30; });   // 只標下一站；到站時由資訊列顯示
  } else controls.update();
  rings.forEach((r, k) => { r.material.opacity = .45 + .25 * Math.sin(tt * 3 + k); });
  { let best = -1, bd = 2.3; NPC_POS.forEach((n, k) => { const dd = Math.hypot(n.p.x - p.x, n.p.z - p.z); if (dd < bd && Math.abs(n.p.y - p.y) < 1.2) { bd = dd; best = k; } });
    if (best !== talkWho) { talkWho = best; talkOn = false; }
    talkEl.hidden = overview || talkWho < 0; if (talkWho >= 0) talkEl.textContent = talkOn ? NPC_POS[talkWho].name + "：（原型只示範距離；整合進正式遊戲時沿用原本的台詞與原音）" : "按 K 和 " + NPC_POS[talkWho].name + " 說話"; }
  sky.position.copy(cam.position);
  const fl = p.y < Y2 - .3 ? "戶外・草坡坡道" : p.y < Y2 + .3 ? (p.z > ZS ? "戶外・入口前" : p.x > PX1 ? "2 樓入口通道" : p.z > 10.8 && p.x > 5 ? "2 樓入口大廳" : "2 樓") : Math.round((p.y - Y2) / FH + 2) + " 樓";
  const txt = cur >= 0 ? cur + " " + STOPS[cur] + "<small>" + WHERE[cur] + "</small>" : "往第 " + nxt + " 站<small>" + (stairK ? "樓梯・" + (stairK) + "→" + (stairK + 1) + " 樓" : fl) + "</small>";
  if (txt !== lastLabel) { nowEl.innerHTML = txt; lastLabel = txt; stopsEl.querySelectorAll("button").forEach((b, k) => b.setAttribute("aria-current", String(k === cur))); }
  if (window.__noBloom) renderer.render(sc, cam); else composer.render();
  requestAnimationFrame(tick);
}
addEventListener("resize", () => { renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight); setFxaa(); cam.aspect = innerWidth / innerHeight; cam.fov = narrow() ? 68 : 58; cam.updateProjectionMatrix(); });
jump(0);
requestAnimationFrame(tick);
window.__daxian = { P, SD, TOTAL, BOOKS: () => BOOKS, DESKS: () => DESKS, go: jump, state: () => ({ hL, stairK, reached, yaw }), setYaw: (y) => { yaw = y; }, walk, routeCheck, walkMs: () => window.__walkBuildMs, probe: (L, x, z) => freeAt(L, x, z), occN: (L) => occ[L].reduce((a, v) => a + v, 0), hero: () => hp.toArray(), setView, setCut, cam, info: renderer.info, sc, renderer, M };   // 測試用
