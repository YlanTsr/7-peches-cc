import * as THREE from 'three';

const TAU = Math.PI * 2;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const lerp = (a, b, k) => a + (b - a) * k;
export const ease = {
  inOut: k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  out: k => 1 - Math.pow(1 - k, 3),
  back: k => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); },
  lin: k => k,
};

const CHALK = '"Caveat", "Segoe Print", "Comic Sans MS", cursive';
const EMOJI = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const emojiCache = new Map();
function emojiTex(e, size = 128) {
  if (emojiCache.has(e)) return emojiCache.get(e);
  const t = canvasTex(size, size, (c) => {
    c.font = `${size * 0.78}px ${EMOJI}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(e, size / 2, size * 0.54);
  });
  emojiCache.set(e, t);
  return t;
}

function glowTex() {
  return canvasTex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}

export function createWorld(canvas, hooks = {}) {
  // ---------- Renderer ----------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#bfe3ff');
  const camera = new THREE.PerspectiveCamera(52, 1, 0.05, 140);

  // ---------- Tweens ----------
  const tweens = [];
  function tween(dur, fn, e = ease.inOut) {
    return new Promise((res) => tweens.push({ t: 0, dur, fn, e, res }));
  }
  const wait = (s) => tween(s, () => {}, ease.lin);

  // ---------- Helpers ----------
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o });
  function add(m, parent = scene, cast = true, receive = true) {
    m.castShadow = cast; m.receiveShadow = receive; parent.add(m); return m;
  }
  function box(w, h, d, m, x, y, z, parent = scene) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z); return add(b, parent);
  }
  function cyl(rt, rb, h, m, x, y, z, parent = scene, seg = 20) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
    c.position.set(x, y, z); return add(c, parent);
  }
  function sph(r, m, x, y, z, parent = scene, seg = 20) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), m);
    s.position.set(x, y, z); return add(s, parent);
  }
  function plane(w, h, m, parent, x, y, z = 0.012) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(x, y, z); return add(p, parent, false, true);
  }

  // ---------- Room ----------
  const X0 = -8, X1 = 8, Z0 = -6.5, Z1 = 6.5, RH = 4.2;
  const RW = X1 - X0, RD = Z1 - Z0;

  const floorTex = canvasTex(1024, 1024, (c, w, h) => {
    const rows = 8, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rand(0, 300);
      while (x < w) {
        const len = rand(260, 520);
        const tone = rand(-14, 14);
        c.fillStyle = `rgb(${196 + tone},${160 + tone},${118 + tone})`;
        c.fillRect(x, r * rh, len, rh);
        c.strokeStyle = 'rgba(90,60,30,0.10)';
        for (let i = 0; i < 6; i++) {
          c.beginPath();
          const yy = r * rh + rand(6, rh - 6);
          c.moveTo(x, yy); c.bezierCurveTo(x + len * 0.3, yy + rand(-5, 5), x + len * 0.7, yy + rand(-5, 5), x + len, yy);
          c.stroke();
        }
        c.fillStyle = 'rgba(70,45,20,0.45)';
        c.fillRect(x, r * rh, 2, rh);
        x += len;
      }
      c.fillStyle = 'rgba(70,45,20,0.5)';
      c.fillRect(0, r * rh, w, 2);
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(3, 2.4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), std('#ffffff', { map: floorTex, roughness: 0.55 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 0);
  add(floor, scene, false, true);

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), std('#f5f3ee'));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = RH;
  add(ceil, scene, false, false);
  for (const x of [-4.2, 0, 4.2]) for (const z of [-3.2, 0.4, 4]) {
    const l = box(1.3, 0.05, 0.62, new THREE.MeshBasicMaterial({ color: '#fffdf4' }), x, RH - 0.03, z);
    l.castShadow = false;
  }

  const wallM = std('#f3e7cf', { roughness: 0.95 });
  const dadoM = std('#7db6bd', { roughness: 0.9 });
  const trimM = std('#ffffff', { roughness: 0.6 });
  // front / back
  box(RW + 0.4, RH, 0.2, wallM, 0, RH / 2, Z0 - 0.1);
  box(RW + 0.4, RH, 0.2, wallM, 0, RH / 2, Z1 + 0.1);
  box(RW, 1.0, 0.24, dadoM, 0, 0.5, Z0 - 0.1);
  box(RW, 1.0, 0.24, dadoM, 0, 0.5, Z1 + 0.1);
  // right
  box(0.2, RH, RD, wallM, X1 + 0.1, RH / 2, 0);
  box(0.24, 1.0, RD, dadoM, X1 + 0.1, 0.5, 0);
  // left with windows
  const WIN = [-3.6, 0, 3.6], WW = 2.6, WY0 = 1.05, WY1 = 3.45;
  box(0.24, WY0, RD, dadoM, X0 - 0.1, WY0 / 2, 0);
  box(0.2, RH - WY1, RD, wallM, X0 - 0.1, (WY1 + RH) / 2, 0);
  const edges = [Z0, ...WIN.flatMap(z => [z - WW / 2, z + WW / 2]), Z1];
  for (let i = 0; i < edges.length; i += 2) {
    const a = edges[i], b = edges[i + 1];
    box(0.2, WY1 - WY0, b - a, wallM, X0 - 0.1, (WY0 + WY1) / 2, (a + b) / 2);
  }
  const glassM = new THREE.MeshBasicMaterial({ color: '#e6f6ff', transparent: true, opacity: 0.07, depthWrite: false });
  for (const z of WIN) {
    box(0.34, 0.06, WW + 0.2, trimM, X0 + 0.06, WY0, z);
    const f = (w, h, d, y, zz) => box(w, h, d, trimM, X0 - 0.02, y, zz);
    f(0.1, 0.07, WW, WY1, z);
    f(0.1, 2.4, 0.07, (WY0 + WY1) / 2, z - WW / 2);
    f(0.1, 2.4, 0.07, (WY0 + WY1) / 2, z + WW / 2);
    f(0.1, 2.4, 0.06, (WY0 + WY1) / 2, z);
    f(0.1, 0.05, WW, 2.85, z);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(WW, WY1 - WY0), glassM);
    g.rotation.y = Math.PI / 2;
    g.position.set(X0 - 0.03, (WY0 + WY1) / 2, z);
    scene.add(g);
  }
  // baseboards
  box(RW, 0.1, 0.04, std('#5b8f96'), 0, 0.05, Z1 - 0.02);

  // ---------- Outside : La Garde, le Coudon, la mer ----------
  const outsideTex = canvasTex(2048, 1024, (c, w, h) => {
    const hz = 560;
    let g = c.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, '#3f9be6'); g.addColorStop(1, '#d7f0ff');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // sun
    g = c.createRadialGradient(620, 170, 10, 620, 170, 260);
    g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(0.15, 'rgba(255,240,190,0.9)'); g.addColorStop(1, 'rgba(255,240,190,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // clouds
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [cx, cy, s] of [[1350, 150, 1], [1700, 260, 0.7], [250, 230, 0.8]]) {
      for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(cx + (i - 2.5) * 45 * s, cy + Math.sin(i) * 12 * s, 70 * s, 34 * s, 0, 0, TAU); c.fill(); }
    }
    // far hills
    c.fillStyle = '#a9c1d6';
    c.beginPath(); c.moveTo(0, hz);
    for (let x = 0; x <= w; x += 40) c.lineTo(x, hz - 90 - 40 * Math.sin(x / 210) - 20 * Math.sin(x / 67));
    c.lineTo(w, hz); c.fill();
    // Coudon
    c.fillStyle = '#8199b0';
    c.beginPath(); c.moveTo(120, hz);
    c.lineTo(380, 380); c.lineTo(520, 300); c.lineTo(640, 285); c.lineTo(760, 292); c.lineTo(900, 330); c.lineTo(1150, 440); c.lineTo(1300, hz);
    c.fill();
    c.fillStyle = 'rgba(235,240,245,0.55)';
    c.beginPath(); c.moveTo(520, 300); c.lineTo(640, 285); c.lineTo(700, 330); c.lineTo(600, 360); c.lineTo(540, 340); c.fill();
    c.fillStyle = '#d6dde4'; c.fillRect(632, 262, 26, 24); c.fillRect(642, 230, 6, 32); // fort + antenne
    // sea
    g = c.createLinearGradient(0, hz - 10, 0, hz + 40);
    g.addColorStop(0, '#2f8bd6'); g.addColorStop(1, '#58aee8');
    c.fillStyle = g; c.fillRect(1250, hz - 12, w - 1250, 50);
    c.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 40; i++) c.fillRect(rand(1260, w), rand(hz - 8, hz + 30), rand(8, 26), 2);
    // ground
    g = c.createLinearGradient(0, hz, 0, h);
    g.addColorStop(0, '#9bb071'); g.addColorStop(1, '#5d7a3e');
    c.fillStyle = g; c.fillRect(0, hz + 30, w, h);
    c.fillRect(0, hz, 1250, 40);
    // houses
    for (let i = 0; i < 70; i++) {
      const x = rand(0, w), y = rand(hz + 5, hz + 90), s = rand(0.6, 1.2) * (1 + (y - hz) / 120);
      const hw = 46 * s, hh = 30 * s;
      c.fillStyle = pick(['#f7efe1', '#f3dcb8', '#efe6d6', '#f4d1a6', '#fff7ea']);
      c.fillRect(x, y - hh, hw, hh);
      c.fillStyle = pick(['#c8643c', '#b8532f', '#d4784c']);
      c.beginPath(); c.moveTo(x - 4 * s, y - hh); c.lineTo(x + hw / 2, y - hh - 14 * s); c.lineTo(x + hw + 4 * s, y - hh); c.fill();
      c.fillStyle = 'rgba(60,80,110,0.55)';
      c.fillRect(x + 8 * s, y - hh + 8 * s, 8 * s, 8 * s); c.fillRect(x + hw - 16 * s, y - hh + 8 * s, 8 * s, 8 * s);
    }
    // pins parasols
    const pine = (x, y, s) => {
      c.strokeStyle = '#6b4a32'; c.lineWidth = 10 * s; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, h); c.bezierCurveTo(x + 30 * s, y + 200 * s, x - 40 * s, y + 80 * s, x + 10 * s, y + 20 * s); c.stroke();
      for (let i = 0; i < 9; i++) {
        c.fillStyle = i % 2 ? '#2f5a35' : '#3c6d40';
        c.beginPath();
        c.ellipse(x + 10 * s + (i - 4) * 34 * s, y + Math.abs(i - 4) * 6 * s + rand(-6, 6) * s, 80 * s, 34 * s, 0, 0, TAU);
        c.fill();
      }
    };
    pine(160, 610, 1.3); pine(1500, 640, 1.0); pine(1900, 590, 1.4); pine(820, 700, 0.8);
  });
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(52, 26), new THREE.MeshBasicMaterial({ map: outsideTex, toneMapped: false }));
  outside.rotation.y = Math.PI / 2;
  outside.position.set(-17, 4.6, 0);
  scene.add(outside);

  // gulls
  const gullTex = canvasTex(128, 64, (c) => {
    c.strokeStyle = '#3a4350'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(10, 40); c.quadraticCurveTo(36, 10, 64, 40); c.quadraticCurveTo(92, 10, 118, 40); c.stroke();
  });
  const gulls = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gullTex, transparent: true, depthWrite: false }));
    s.position.set(-15.5, rand(5, 8.5), rand(-20, 20));
    s.userData = { v: rand(1.2, 2.2) * (Math.random() < 0.5 ? 1 : -1), ph: rand(0, TAU), y0: s.position.y };
    scene.add(s); gulls.push(s);
  }

  // ---------- Lights ----------
  const hemi = new THREE.HemisphereLight('#ffffff', '#8c7a64', 1.35);
  scene.add(hemi);
  scene.add(new THREE.AmbientLight('#fff8ef', 0.35));
  const sun = new THREE.DirectionalLight('#ffeccc', 3.4);
  sun.position.set(-22, 13, 6);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 5; sc.far = 60;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const fill = new THREE.PointLight('#fff6e8', 14, 0, 1.6);
  fill.position.set(2, 3.8, 0);
  scene.add(fill);

  // sun beams + dust
  const sunDir = sun.target.position.clone().sub(sun.position).normalize();
  const beamM = new THREE.MeshBasicMaterial({ color: '#fff3cf', transparent: true, opacity: 0.055, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  for (const z of WIN) {
    const start = V3(X0, (WY0 + WY1) / 2, z);
    const L = 9;
    const b = new THREE.Mesh(new THREE.BoxGeometry(WW, WY1 - WY0, L), beamM);
    b.position.copy(start).addScaledVector(sunDir, L / 2);
    b.lookAt(start.clone().addScaledVector(sunDir, L));
    scene.add(b);
  }
  const dustN = 380;
  const dustGeo = new THREE.BufferGeometry();
  const dp = new Float32Array(dustN * 3);
  const dseed = new Float32Array(dustN);
  for (let i = 0; i < dustN; i++) {
    dp[i * 3] = rand(-7.8, -1); dp[i * 3 + 1] = rand(0.2, 3.6); dp[i * 3 + 2] = rand(-6, 6); dseed[i] = rand(0, TAU);
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#fff4d6', size: 0.03, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  // ---------- Wall groups ----------
  function wall(side) {
    const g = new THREE.Group();
    if (side === 'front') { g.position.set(0, 0, Z0); }
    if (side === 'back') { g.position.set(0, 0, Z1); g.rotation.y = Math.PI; }
    if (side === 'right') { g.position.set(X1, 0, 0); g.rotation.y = -Math.PI / 2; }
    scene.add(g); return g;
  }
  const front = wall('front'), back = wall('back'), right = wall('right');

  // ---------- Blackboard ----------
  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = 2048; boardCanvas.height = 768;
  const boardTex = new THREE.CanvasTexture(boardCanvas);
  boardTex.colorSpace = THREE.SRGBColorSpace;
  boardTex.anisotropy = 8;
  box(6.4, 2.55, 0.08, std('#6b7280', { roughness: 0.5 }), 0, 2.3, 0.04, front);
  const boardMesh = plane(6.1, 2.29, std('#ffffff', { map: boardTex, roughness: 0.95 }), front, 0, 2.3, 0.09);
  box(6.1, 0.05, 0.14, std('#9ca3af'), 0, 1.1, 0.12, front);
  for (const [x, col] of [[-1.5, '#ffffff'], [-1.3, '#fde68a'], [2.2, '#f9a8d4']]) {
    const ch = cyl(0.015, 0.015, 0.12, std(col), x, 1.14, 0.14, front, 8); ch.rotation.z = Math.PI / 2;
  }
  // date en français
  const dateStr = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const boardSmudges = Array.from({ length: 26 }, () => [rand(0, 2048), rand(0, 768), rand(60, 260), rand(0.02, 0.06)]);

  function chalk(c, text, x, y, size, color = 'rgba(255,255,255,0.92)', align = 'center') {
    c.font = `700 ${size}px ${CHALK}`;
    c.textAlign = align; c.textBaseline = 'middle';
    c.fillStyle = color;
    c.globalAlpha = 0.25; c.fillText(text, x + 2, y + 2);
    c.globalAlpha = 1; c.fillText(text, x, y);
  }
  function drawBoard({ solved = 0, final = false, winner = '' } = {}) {
    const c = boardCanvas.getContext('2d'), w = 2048, h = 768;
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#2f5747'); g.addColorStop(1, '#264638');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (const [x, y, r, a] of boardSmudges) {
      const rg = c.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, `rgba(255,255,255,${a})`); rg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    chalk(c, 'Collège Jacques-Yves Cousteau – La Garde', 70, 70, 52, 'rgba(255,255,255,0.85)', 'left');
    chalk(c, dateStr.charAt(0).toUpperCase() + dateStr.slice(1), w - 70, 70, 52, 'rgba(255,255,255,0.85)', 'right');
    if (!final) {
      chalk(c, 'Les compléments circonstanciels', w / 2, 270, 150);
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 6;
      c.beginPath(); c.moveTo(380, 360); c.quadraticCurveTo(w / 2, 375, w - 380, 352); c.stroke();
      chalk(c, 'Où ?', 560, 445, 96, '#86efac');
      chalk(c, 'Quand ?', w / 2, 445, 96, '#93c5fd');
      chalk(c, 'Comment ?', w - 540, 445, 96, '#fcd34d');
      chalk(c, 'Pourquoi ?', 760, 550, 96, '#c4b5fd');
      chalk(c, 'Dans quel but ?', w - 720, 550, 96, '#f9a8d4');
      chalk(c, `Péchés vaincus : ${solved} / 7`, w / 2, 680, 72, 'rgba(255,255,255,0.9)');
    } else {
      chalk(c, 'Classe libérée !', w / 2, 320, 210, '#fde68a');
      if (winner) chalk(c, `Bravo ${winner} !`, w / 2, 560, winner.length > 26 ? 80 : 120, '#ffffff');
    }
    boardTex.needsUpdate = true;
  }
  drawBoard();
  if (document.fonts) document.fonts.ready.then(() => drawBoard(lastBoard));
  let lastBoard = {};

  // ---------- Posters, clock, decor ----------
  function poster(parent, w, h, x, y, draw, frame = '#ffffff') {
    box(w + 0.08, h + 0.08, 0.03, std(frame), x, y, 0.02, parent);
    plane(w, h, std('#ffffff', { map: canvasTex(Math.round(512 * w / h), 512, draw), roughness: 0.7 }), parent, x, y, 0.04);
  }
  const typePoster = (word, sub, col) => (c, w, h) => {
    c.fillStyle = col; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.18)';
    for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(rand(0, w), rand(0, h), rand(20, 70), 0, TAU); c.fill(); }
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    let fs = 104;
    c.font = `800 ${fs}px "Baloo 2", "Segoe UI", sans-serif`;
    while (c.measureText(word).width > w * 0.9 && fs > 30) { fs -= 4; c.font = `800 ${fs}px "Baloo 2", "Segoe UI", sans-serif`; }
    c.fillText(word, w / 2, h * 0.42);
    c.font = `600 52px "Baloo 2", "Segoe UI", sans-serif`;
    c.fillText(sub, w / 2, h * 0.7);
  };
  [['Où ?', 'lieu', '#10b981'], ['Quand ?', 'temps', '#3b82f6'], ['Comment ?', 'manière', '#f59e0b'], ['Pourquoi ?', 'cause', '#8b5cf6'], ['Dans quel but ?', 'but', '#ec4899']]
    .forEach(([w, n, col], i) => poster(back, 0.95, 1.2, 2.3 - i * 1.1, 2.35, typePoster(w, n, col)));
  // cork board
  box(2.7, 1.5, 0.05, std('#c08a52', { roughness: 1 }), 5.0, 2.3, 0.03, back);
  box(2.82, 1.62, 0.03, std('#7c5634'), 5.0, 2.3, 0.01, back);
  for (let i = 0; i < 9; i++) {
    const p = plane(rand(0.35, 0.6), rand(0.4, 0.6), std(pick(['#fff', '#fef08a', '#bfdbfe', '#fbcfe8', '#bbf7d0'])), back, 5.0 + rand(-1.05, 1.05), 2.3 + rand(-0.45, 0.45), 0.06 + i * 0.002);
    p.rotation.z = rand(-0.15, 0.15);
    sph(0.02, std('#ef4444'), p.position.x, p.position.y + 0.2, 0.08 + i * 0.002, back, 8);
  }
  // clock
  const clock = new THREE.Group(); clock.position.set(-3.4, 3.25, 0.05); back.add(clock);
  const faceTex = canvasTex(256, 256, (c) => {
    c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 126, 0, TAU); c.fill();
    c.fillStyle = '#1f2937'; c.font = '700 30px "Segoe UI", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const a = i / 12 * TAU; c.fillText(String(i), 128 + Math.sin(a) * 98, 128 - Math.cos(a) * 98); }
  });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 10, 40), std('#1f2937', { roughness: 0.4 }));
  clock.add(rim);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.36, 40), std('#fff', { map: faceTex }));
  face.position.z = 0.005; clock.add(face);
  const hand = (len, wid, col) => {
    const p = new THREE.Group(); p.position.z = 0.02;
    const m = new THREE.Mesh(new THREE.BoxGeometry(wid, len, 0.01), std(col)); m.position.y = len / 2 - 0.03;
    p.add(m); clock.add(p); return p;
  };
  const hH = hand(0.18, 0.03, '#111827'), hM = hand(0.28, 0.022, '#111827'), hS = hand(0.3, 0.008, '#ef4444');
  // coat hooks + red bonnet (Cousteau)
  box(1.6, 0.08, 0.04, std('#8b5e3c'), -5.6, 1.95, 0.03, back);
  for (const x of [-6.2, -5.6, -5.0]) cyl(0.015, 0.015, 0.12, std('#9ca3af'), x, 1.95, 0.1, back, 8).rotation.x = Math.PI / 2;
  const bonnet = new THREE.Group(); bonnet.position.set(-5.6, 1.82, 0.16); bonnet.rotation.x = 0.25; back.add(bonnet);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 12, 0, TAU, 0, Math.PI / 2), std('#d92b2b', { roughness: 1 })), bonnet);
  const brim = add(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 10, 24), std('#c42222', { roughness: 1 })), bonnet);
  brim.rotation.x = Math.PI / 2;
  for (const [x, col] of [[-6.2, '#2563eb'], [-5.0, '#16a34a']]) {
    const bag = box(0.38, 0.48, 0.18, std(col), x, 1.6, 0.14, back);
    box(0.3, 0.18, 0.05, std(col, { roughness: 0.6 }), x, 1.48, 0.25, back);
  }
  // right wall : door, Calypso poster, extinguisher
  box(1.1, 2.25, 0.06, std('#a8734b', { roughness: 0.7 }), -4.6, 1.125, 0.05, right);
  box(1.24, 2.36, 0.03, std('#e5e7eb'), -4.6, 1.17, 0.02, right);
  sph(0.045, std('#d1d5db', { metalness: 0.8, roughness: 0.3 }), -4.15, 1.05, 0.12, right, 12);
  plane(0.4, 0.5, std('#dbeafe', { roughness: 0.2 }), right, -4.6, 1.75, 0.085);
  poster(right, 1.9, 1.25, 0.6, 2.4, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#7dd3fc'); g.addColorStop(0.55, '#e0f2fe'); g.addColorStop(0.56, '#0e7490'); g.addColorStop(1, '#083344');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(w * 0.22, h * 0.56); c.lineTo(w * 0.78, h * 0.56); c.lineTo(w * 0.7, h * 0.66); c.lineTo(w * 0.28, h * 0.66); c.fill();
    c.fillRect(w * 0.38, h * 0.42, w * 0.22, h * 0.14); c.fillRect(w * 0.47, h * 0.2, 6, h * 0.22);
    c.fillStyle = '#b91c1c'; c.fillRect(w * 0.22, h * 0.6, w * 0.56, 8);
    c.fillStyle = '#fbbf24';
    for (let i = 0; i < 7; i++) { const x = rand(40, w - 40), y = rand(h * 0.72, h - 30); c.beginPath(); c.ellipse(x, y, 18, 9, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x - 16, y); c.lineTo(x - 30, y - 10); c.lineTo(x - 30, y + 10); c.fill(); }
    c.fillStyle = '#0c4a6e'; c.font = '800 58px "Baloo 2", "Segoe UI", sans-serif'; c.textAlign = 'center'; c.fillText('CALYPSO', w / 2, 78);
  });
  const ext = cyl(0.11, 0.11, 0.55, std('#dc2626', { roughness: 0.35 }), -3.4, 0.5, 0.16, right, 16);
  cyl(0.04, 0.05, 0.1, std('#111827'), -3.4, 0.82, 0.16, right, 10);
  // plants
  function plant(x, z, s = 1) {
    cyl(0.22 * s, 0.17 * s, 0.4 * s, std('#c2410c'), x, 0.2 * s, z);
    for (let i = 0; i < 9; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.08 * s, 0.7 * s, 6), std(i % 2 ? '#15803d' : '#22c55e'));
      leaf.position.set(x, 0.65 * s, z);
      leaf.rotation.set(rand(-0.6, 0.6), rand(0, TAU), rand(-0.6, 0.6));
      add(leaf);
    }
  }
  plant(7.3, 6.0, 1.2); plant(-7.3, -6.0, 1.1); plant(-7.4, 5.9, 0.9);

  // ---------- Furniture ----------
  const woodM = std('#d3a571', { roughness: 0.55 });
  const metalM = std('#6b7280', { roughness: 0.4, metalness: 0.5 });
  const COLX = [-4.2, 0, 4.2], ROWZ = [-2.4, 0.4, 3.2];
  function desk(x, z) {
    box(2.2, 0.05, 0.8, woodM, x, 0.76, z);
    box(2.1, 0.03, 0.62, std('#9ca3af'), x, 0.6, z - 0.04);
    box(2.1, 0.16, 0.02, std('#9ca3af'), x, 0.67, z - 0.36);
    for (const dx of [-1.02, 1.02]) for (const dz of [-0.34, 0.34]) cyl(0.025, 0.025, 0.74, metalM, x + dx, 0.37, z + dz, scene, 8);
  }
  const chairCols = ['#f97316', '#2563eb', '#16a34a', '#e11d48', '#0891b2'];
  function chair(x, z, col = pick(chairCols)) {
    const m = std(col, { roughness: 0.45 });
    box(0.46, 0.05, 0.44, m, x, 0.46, z);
    box(0.46, 0.36, 0.04, m, x, 0.74, z + 0.22);
    for (const dx of [-0.2, 0.2]) for (const dz of [-0.19, 0.19]) cyl(0.015, 0.015, 0.45, metalM, x + dx, 0.225, z + dz, scene, 6);
    cyl(0.015, 0.015, 0.3, metalM, x - 0.2, 0.6, z + 0.21, scene, 6);
    cyl(0.015, 0.015, 0.3, metalM, x + 0.2, 0.6, z + 0.21, scene, 6);
  }
  const seat = (c, r, side) => V3(COLX[c] + side * 0.55, 0, ROWZ[r] + 0.62);
  for (const x of COLX) for (const z of ROWZ) desk(x, z);
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) for (const s of [-1, 1]) { const p = seat(c, r, s); chair(p.x, p.z); }
  // teacher desk
  box(2.0, 0.06, 0.9, std('#a0714c', { roughness: 0.5 }), 4.3, 0.8, -4.9);
  box(0.05, 0.78, 0.86, std('#8a5f3e'), 3.33, 0.39, -4.9);
  box(0.05, 0.78, 0.86, std('#8a5f3e'), 5.27, 0.39, -4.9);
  box(1.9, 0.6, 0.04, std('#8a5f3e'), 4.3, 0.5, -4.47);
  box(0.5, 0.02, 0.36, std('#374151'), 4.0, 0.84, -5.0);
  const lid = box(0.5, 0.33, 0.02, std('#1f2937'), 4.0, 1.0, -5.18); lid.rotation.x = -0.2;
  for (let i = 0; i < 6; i++) box(0.3, 0.012, 0.42, std('#ffffff'), 4.75, 0.84 + i * 0.012, -4.9).rotation.y = rand(-0.12, 0.12);
  cyl(0.05, 0.045, 0.11, std('#0ea5e9'), 4.9, 0.88, -5.15, scene, 14);
  box(0.4, 0.5, 0.34, std('#6b7280'), 6.4, 0.25, -5.6);

  // ---------- Kids ----------
  const SKIN = ['#f6d2b8', '#e9b48d', '#c98b62', '#8d5a3b', '#f1c7a5', '#dca27c'];
  const HAIR = ['#2b1d14', '#6b3e1f', '#d9a35b', '#111111', '#8a4b25', '#3b2b20'];
  const SHIRT = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#64748b', '#f97316'];
  const black = std('#1b1b1b', { roughness: 0.3 });
  const white = std('#ffffff', { roughness: 0.3 });

  function makeKid({ skin = pick(SKIN), hair = pick(HAIR), shirt = pick(SHIRT), long = Math.random() < 0.45, standing = false } = {}) {
    const g = new THREE.Group();
    const skinM = std(skin, { roughness: 0.65 });
    const shirtM = std(shirt, { roughness: 0.7 });
    const pantsM = std(pick(['#1e3a8a', '#374151', '#4b5563', '#1f2937']));
    const hipY = standing ? 0.82 : 0.5;
    // legs
    if (standing) {
      for (const s of [-1, 1]) {
        cyl(0.075, 0.07, 0.72, pantsM, s * 0.1, 0.42, 0, g, 10);
        box(0.14, 0.08, 0.24, std('#f3f4f6'), s * 0.1, 0.04, 0.05, g);
      }
    } else {
      for (const s of [-1, 1]) {
        const th = cyl(0.08, 0.08, 0.42, pantsM, s * 0.1, hipY, 0.18, g, 10); th.rotation.x = Math.PI / 2;
        cyl(0.07, 0.065, 0.46, pantsM, s * 0.1, 0.25, 0.38, g, 10);
        box(0.13, 0.08, 0.24, std('#f3f4f6'), s * 0.1, 0.04, 0.44, g);
      }
    }
    const upper = new THREE.Group(); upper.position.y = hipY; g.add(upper);
    const torso = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.3, 6, 14), shirtM), upper);
    torso.position.y = 0.33; torso.scale.set(1.05, 1, 0.82);
    const head = new THREE.Group(); head.position.y = 0.86; upper.add(head);
    cyl(0.07, 0.07, 0.12, skinM, 0, -0.2, 0, head, 10);
    const skull = sph(0.23, skinM, 0, 0, 0, head, 28);
    const hairM = std(hair, { roughness: 0.85 });
    const cap = add(new THREE.Mesh(new THREE.SphereGeometry(0.245, 28, 16, 0, TAU, 0, Math.PI * 0.55), hairM), head);
    cap.rotation.x = -0.42; cap.position.set(0, 0.015, -0.025);
    if (long) {
      const lh = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.22, 6, 14), hairM), head);
      lh.position.set(0, -0.12, -0.09); lh.scale.set(1.12, 1, 0.6);
    }
    const eyes = new THREE.Group(); head.add(eyes);
    for (const s of [-1, 1]) {
      sph(0.034, black, s * 0.08, 0.03, 0.205, eyes, 12);
      sph(0.011, white, s * 0.08 + 0.012, 0.045, 0.235, eyes, 8);
    }
    const shut = new THREE.Group(); shut.visible = false; head.add(shut);
    for (const s of [-1, 1]) box(0.08, 0.014, 0.02, black, s * 0.08, 0.02, 0.212, shut);
    const brows = new THREE.Group(); brows.visible = false; head.add(brows);
    for (const s of [-1, 1]) { const b = box(0.09, 0.02, 0.02, black, s * 0.08, 0.11, 0.2, brows); b.rotation.z = s * 0.45; }
    for (const s of [-1, 1]) {
      const ch = sph(0.04, new THREE.MeshStandardMaterial({ color: '#f9a8a8', transparent: true, opacity: 0.6 }), s * 0.13, -0.05, 0.17, head, 10);
      ch.scale.z = 0.4; ch.castShadow = false;
    }
    const mouth = add(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 16, Math.PI), std('#7f1d1d')), head);
    mouth.position.set(0, -0.075, 0.205); mouth.rotation.z = Math.PI;
    const arms = [];
    for (const s of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(s * 0.25, 0.56, 0); upper.add(piv);
      const a = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.32, 4, 10), shirtM), piv); a.position.y = -0.2;
      sph(0.07, skinM, 0, -0.42, 0, piv, 12);
      piv.rotation.x = standing ? 0 : -1.15; piv.rotation.z = s * (standing ? 0.12 : 0.18);
      arms.push(piv);
    }
    return { g, upper, head, skull, skinM, eyes, shut, brows, mouth, arms, skin };
  }

  function seatKid(pos, opts) {
    const k = makeKid(opts);
    k.g.position.set(pos.x, 0, pos.z);
    k.g.rotation.y = Math.PI;
    scene.add(k.g);
    return k;
  }
  // élèves "neutres"
  const extras = [];
  for (const [c, r, s] of [[0, 0, -1], [1, 0, -1], [2, 0, 1], [0, 1, -1], [0, 1, 1], [2, 1, -1], [1, 2, -1]]) {
    const k = seatKid(seat(c, r, s));
    k.ph = rand(0, TAU);
    extras.push(k);
  }
  // sacs sur sièges vides
  for (const [c, r, s] of [[1, 0, 1], [0, 2, 1], [2, 2, -1], [1, 1, 1]]) {
    const p = seat(c, r, s);
    const col = pick(SHIRT);
    const b = box(0.36, 0.42, 0.2, std(col), p.x + rand(-0.05, 0.05), 0.21, p.z + 0.38);
    b.rotation.y = rand(-0.3, 0.3);
  }

  // ---------- FX ----------
  const fx = [];
  const glow = glowTex();
  const squareTex = canvasTex(32, 32, (c) => { c.fillStyle = '#fff'; c.fillRect(4, 4, 24, 24); });
  function spawn(tex, pos, { vel = V3(), life = 1.4, s0 = 0.25, s1 = 0.45, spin = 0, color = '#ffffff', opacity = 1, additive = false, gravity = 0, fadeIn = 0.15 } = {}) {
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color, opacity, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    const s = new THREE.Sprite(m);
    s.position.copy(pos);
    s.scale.setScalar(s0);
    scene.add(s);
    fx.push({ s, vel: vel.clone(), life, age: 0, s0, s1, spin, opacity, gravity, fadeIn });
    return s;
  }
  function burst(pos, color, n = 70) {
    const cols = [color, '#ffffff', '#fde047', color];
    for (let i = 0; i < n; i++) {
      const v = V3(rand(-1, 1), rand(0.3, 1.4), rand(-1, 1)).normalize().multiplyScalar(rand(1.6, 4.2));
      spawn(squareTex, pos, { vel: v, life: rand(0.9, 1.7), s0: rand(0.05, 0.1), s1: 0.02, spin: rand(-8, 8), color: pick(cols), gravity: 5.5, fadeIn: 0.01 });
    }
    spawn(glow, pos, { life: 0.7, s0: 0.4, s1: 3.2, color, additive: true, fadeIn: 0.01 });
  }
  const T = {
    z: canvasTex(128, 128, (c) => {
      c.font = `900 110px "Baloo 2", "Segoe UI", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 12; c.strokeStyle = '#1e40af'; c.strokeText('Z', 64, 68); c.fillStyle = '#dbeafe'; c.fillText('Z', 64, 68);
    }),
    anger: emojiTex('💢'), sparkle: emojiTex('✨'), star: emojiTex('⭐'), steam: glow,
    bang: canvasTex(128, 128, (c) => {
      c.font = `900 120px "Baloo 2", "Segoe UI", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 12; c.strokeStyle = '#7c2d12'; c.strokeText('!', 64, 70); c.fillStyle = '#fde047'; c.fillText('!', 64, 70);
    }),
  };

  // heart geometry
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.6);
  heartShape.bezierCurveTo(-0.15, -0.4, -0.7, -0.1, -0.7, 0.25);
  heartShape.bezierCurveTo(-0.7, 0.6, -0.25, 0.75, 0, 0.45);
  heartShape.bezierCurveTo(0.25, 0.75, 0.7, 0.6, 0.7, 0.25);
  heartShape.bezierCurveTo(0.7, -0.1, 0.15, -0.4, 0, -0.6);
  const heartGeo = new THREE.ExtrudeGeometry(heartShape, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 3 });
  heartGeo.center();

  const gold = std('#f5c542', { metalness: 0.85, roughness: 0.28, emissive: '#5a3c00', emissiveIntensity: 0.35 });

  // ---------- Sins ----------
  const sins = {};
  const worldPos = (o) => { scene.updateMatrixWorld(true); return o.getWorldPosition(V3()); };

  function baseSin(id, color, pos, kid) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(pos.x, 0.015, pos.z);
    scene.add(ring);
    const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending }));
    aura.scale.setScalar(1.9);
    scene.add(aura);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 2.3, 12), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    hit.position.set(pos.x, 1.15, pos.z);
    hit.userData.sin = id;
    scene.add(hit);
    const s = { id, color, kid, ring, aura, hit, solved: false, hover: 0, timer: 0, focus: V3(), labelPos: V3(), camOffset: null, update() {}, solve: async () => {} };
    sins[id] = s;
    return s;
  }
  function refreshFocus(s) {
    const hp = worldPos(s.kid.head);
    s.focus.copy(hp);
    s.labelPos.copy(hp).add(V3(0, 0.75, 0));
    s.aura.position.copy(hp);
  }
  const hop = (k) => {
    const y0 = k.g.position.y;
    return tween(0.45, (e) => { k.g.position.y = y0 + Math.sin(e * Math.PI) * 0.25; }, ease.lin);
  };

  // --- Paresse
  {
    const p = seat(2, 2, 1);
    const kid = seatKid(p, { skin: '#f1c7a5', hair: '#6b3e1f', shirt: '#93c5fd', long: false });
    const s = baseSin('paresse', '#60a5fa', p, kid);
    kid.upper.rotation.x = 0.95; kid.eyes.visible = false; kid.shut.visible = true;
    kid.arms.forEach(a => { a.rotation.x = -2.0; a.rotation.z *= 2.2; });
    kid.mouth.scale.set(0.6, 0.6, 0.6);
    const pillow = box(0.55, 0.12, 0.38, std('#ffffff', { roughness: 0.95 }), p.x, 0.84, p.z - 0.72);
    s.update = (dt, t) => {
      if (!s.solved) {
        kid.upper.rotation.x = 0.95 + Math.sin(t * 1.4) * 0.03;
        s.timer -= dt;
        if (s.timer <= 0) {
          s.timer = 0.9;
          spawn(T.z, s.focus.clone().add(V3(0.15, 0.25, 0)), { vel: V3(rand(0.15, 0.3), 0.45, rand(-0.1, 0.1)), life: 2.4, s0: 0.12, s1: 0.38, spin: 0.6 });
        }
      }
    };
    s.react = (good) => { if (!good) spawn(T.z, s.focus.clone().add(V3(0, 0.3, 0)), { vel: V3(0, 0.6, 0), life: 1.5, s0: 0.3, s1: 0.7 }); };
    s.solve = async () => {
      spawn(T.bang, s.focus.clone().add(V3(0, 0.6, 0)), { vel: V3(0, 0.3, 0), life: 1.3, s0: 0.2, s1: 0.6, fadeIn: 0.05 });
      await tween(0.6, (e) => {
        kid.upper.rotation.x = lerp(0.95, 0, e);
        kid.arms.forEach(a => { a.rotation.x = lerp(-2.0, -1.15, e); });
        pillow.scale.setScalar(1 - e);
      }, ease.back);
      kid.eyes.visible = true; kid.shut.visible = false; kid.mouth.scale.set(1, 1, 1);
      pillow.visible = false;
    };
  }

  // --- Gourmandise
  {
    const p = seat(1, 1, -1);
    const kid = seatKid(p, { shirt: '#fb923c', long: true, hair: '#d9a35b', skin: '#f6d2b8' });
    const s = baseSin('gourmandise', '#f97316', p, kid);
    kid.head.scale.set(1.12, 0.98, 1);
    kid.mouth.geometry = new THREE.CircleGeometry(0.04, 16); kid.mouth.rotation.z = 0;
    const plate = new THREE.Group(); plate.position.set(p.x, 0.79, p.z - 0.78); scene.add(plate);
    cyl(0.28, 0.24, 0.02, std('#ffffff', { roughness: 0.3 }), 0, 0, 0, plate, 28);
    const donuts = [];
    const icing = ['#f472b6', '#a16207', '#fde68a', '#f472b6'];
    for (let i = 0; i < 4; i++) {
      const d = new THREE.Group(); d.position.set(0, 0.05 + i * 0.075, 0); d.rotation.x = Math.PI / 2; plate.add(d);
      add(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.05, 12, 24), std('#d4a056', { roughness: 0.7 })), d);
      const ic = add(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.052, 12, 24, TAU), std(icing[i], { roughness: 0.35 })), d);
      ic.position.z = -0.012; ic.scale.z = 0.75;
      donuts.push(d);
    }
    const croissant = add(new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.05, 10, 20, Math.PI * 1.2), std('#e0a14a', { roughness: 0.5 })), scene);
    croissant.position.set(p.x + 0.38, 0.82, p.z - 0.62); croissant.rotation.x = -Math.PI / 2;
    const cake = new THREE.Group(); cake.position.set(p.x - 0.4, 0.79, p.z - 0.62); scene.add(cake);
    const slice = add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 3, 1, false, 0, Math.PI / 3), std('#fde68a')), cake);
    slice.position.y = 0.07;
    const top = add(new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.03, 3, 1, false, 0, Math.PI / 3), std('#be185d')), cake);
    top.position.y = 0.15;
    sph(0.025, std('#dc2626'), 0.08, 0.19, 0.04, cake, 10);
    const apple = new THREE.Group(); apple.position.set(p.x, 0.88, p.z - 0.78); apple.scale.setScalar(0.001); scene.add(apple);
    sph(0.09, std('#dc2626', { roughness: 0.35 }), 0, 0, 0, apple, 18);
    const leaf = box(0.06, 0.01, 0.03, std('#16a34a'), 0.03, 0.1, 0, apple); leaf.rotation.z = 0.5;
    s.update = (dt, t) => {
      if (!s.solved) {
        donuts.forEach((d, i) => { d.position.x = Math.sin(t * 2 + i * 0.8) * 0.012; });
        plate.rotation.y = Math.sin(t * 0.7) * 0.25;
        kid.head.rotation.x = 0.12 + Math.sin(t * 6) * 0.05;
        s.timer -= dt;
        if (s.timer <= 0) { s.timer = 1.1; spawn(emojiTex('🍩'), s.focus.clone().add(V3(rand(-0.3, 0.3), 0.3, 0)), { vel: V3(0, 0.5, 0), life: 1.6, s0: 0.1, s1: 0.28 }); }
      }
    };
    s.solve = async () => {
      for (const d of [...donuts].reverse()) {
        tween(0.3, (e) => d.scale.setScalar(1 - e), ease.inOut);
        await wait(0.1);
      }
      tween(0.3, (e) => { croissant.scale.setScalar(1 - e); cake.scale.setScalar(1 - e); });
      await wait(0.25);
      kid.head.scale.set(1, 1, 1); kid.head.rotation.x = 0;
      kid.mouth.geometry = new THREE.TorusGeometry(0.05, 0.012, 6, 16, Math.PI); kid.mouth.rotation.z = Math.PI;
      await tween(0.5, (e) => apple.scale.setScalar(Math.max(0.001, e)), ease.back);
    };
  }

  // --- Colère
  {
    const p = seat(0, 0, 1);
    const kid = seatKid(p, { shirt: '#991b1b', hair: '#111111', skin: '#e9b48d', long: false });
    const s = baseSin('colere', '#ef4444', p, kid);
    kid.brows.visible = true; kid.mouth.rotation.z = 0; kid.mouth.position.y = -0.1;
    const base = new THREE.Color(kid.skin), red = new THREE.Color('#ff3b2f');
    const r1 = box(0.16, 0.01, 0.04, std('#facc15'), p.x - 0.1, 0.79, p.z - 0.75); r1.rotation.y = 0.5;
    const r2 = box(0.14, 0.01, 0.04, std('#facc15'), p.x + 0.12, 0.79, p.z - 0.7); r2.rotation.y = -0.3;
    const x0 = p.x;
    let calm = 0;
    s.update = (dt, t) => {
      const k = s.solved ? 0 : 1;
      kid.skinM.color.copy(base).lerp(red, k * (0.45 + Math.sin(t * 5) * 0.15));
      kid.g.position.x = x0 + k * Math.sin(t * 47) * 0.012;
      if (!s.solved) {
        s.timer -= dt;
        if (s.timer <= 0) {
          s.timer = 0.22;
          const side = Math.random() < 0.5 ? -1 : 1;
          spawn(glow, s.focus.clone().add(V3(side * 0.22, 0.05, 0)), { vel: V3(side * 0.3, 0.9, 0), life: 1.1, s0: 0.12, s1: 0.5, color: '#f1f5f9', opacity: 0.8 });
        }
        if (Math.random() < dt * 0.6) spawn(T.anger, s.focus.clone().add(V3(rand(-0.3, 0.3), 0.35, 0)), { life: 0.9, s0: 0.18, s1: 0.32, fadeIn: 0.05 });
      }
    };
    s.react = (good) => { if (!good) for (let i = 0; i < 6; i++) spawn(glow, s.focus.clone().add(V3(rand(-0.3, 0.3), 0.2, 0)), { vel: V3(rand(-0.5, 0.5), 1.3, 0), life: 1, s0: 0.2, s1: 0.7, color: '#ffffff' }); };
    s.solve = async () => {
      kid.brows.visible = false; kid.mouth.rotation.z = Math.PI; kid.mouth.position.y = -0.075;
      await tween(0.5, (e) => { r1.scale.setScalar(1 - e); r2.scale.setScalar(1 - e); });
    };
  }

  // --- Envie
  {
    const p = seat(2, 0, -1);
    const kid = seatKid(p, { shirt: '#166534', hair: '#3b2b20', long: true, skin: '#dca27c' });
    const s = baseSin('envie', '#22c55e', p, kid);
    s.viewShift = V3(0.5, 0, 0);
    const greenEye = std('#16a34a', { emissive: '#22c55e', emissiveIntensity: 0.8 });
    kid.eyes.children.forEach((e, i) => { if (i % 2 === 0) e.material = greenEye; });
    kid.head.rotation.y = 0.85;
    // trousse neuve et brillante du voisin
    const trousse = new THREE.Group(); const np = seat(2, 0, 1);
    trousse.position.set(np.x - 0.15, 0.845, np.z - 0.72); scene.add(trousse);
    const holo = std('#d946ef', { metalness: 0.55, roughness: 0.22, emissive: '#a21caf', emissiveIntensity: 0.3 });
    const pouch = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.26, 8, 16), holo), trousse);
    pouch.rotation.z = Math.PI / 2; pouch.scale.set(0.75, 1, 1);
    const zip = box(0.36, 0.012, 0.014, gold, 0, 0.056, 0, trousse);
    const pull = box(0.03, 0.012, 0.05, gold, 0.17, 0.058, 0.02, trousse);
    const pencilCols = ['#ef4444', '#3b82f6', '#22c55e', '#facc15'];
    pencilCols.forEach((col, i) => {
      const pc = new THREE.Group();
      pc.position.set(0.2, 0.02, -0.04 + i * 0.027);
      pc.rotation.z = -1.05 - i * 0.08; pc.rotation.x = (i - 1.5) * 0.12;
      trousse.add(pc);
      cyl(0.012, 0.012, 0.2, std(col, { roughness: 0.5 }), 0, 0.1, 0, pc, 8);
      const tip = add(new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.035, 8), std('#f5d0a9')), pc);
      tip.position.y = 0.217;
      sph(0.005, std(col), 0, 0.233, 0, pc, 6);
    });
    const trousseLight = new THREE.PointLight('#fde047', 2.5, 1.6, 2);
    trousseLight.position.set(np.x - 0.15, 1.2, np.z - 0.75); scene.add(trousseLight);
    s.update = (dt, t) => {
      trousse.rotation.y = Math.sin(t * 0.6) * 0.5; trousse.position.y = 0.845 + Math.abs(Math.sin(t * 1.2)) * (s.solved ? 0 : 0.03);
      if (!s.solved) {
        kid.head.rotation.y = 0.85 + Math.sin(t * 1.3) * 0.06;
        s.aura.scale.setScalar(2.3 + Math.sin(t * 3) * 0.2);
        s.timer -= dt;
        if (s.timer <= 0) { s.timer = 0.45; spawn(T.sparkle, trousse.position.clone().add(V3(rand(-0.2, 0.2), rand(0.05, 0.3), rand(-0.2, 0.2))), { life: 0.8, s0: 0.06, s1: 0.16 }); }
      }
    };
    s.solve = async () => {
      await tween(0.6, (e) => { kid.head.rotation.y = lerp(0.85, 0, e); trousseLight.intensity = 2.5 * (1 - e); }, ease.back);
      kid.eyes.children.forEach((e, i) => { if (i % 2 === 0) e.material = black; });
    };
  }

  // --- Orgueil
  {
    const p = V3(2.1, 0, 1.95);
    chair(p.x, p.z, '#7c3aed');
    const kid = makeKid({ standing: true, shirt: '#7c3aed', hair: '#111111', skin: '#c98b62', long: false });
    kid.g.position.set(p.x, 0.485, p.z); kid.g.rotation.y = Math.PI - 0.35;
    scene.add(kid.g);
    const s = baseSin('orgueil', '#a855f7', p, kid);
    kid.head.rotation.x = -0.28;
    const crown = new THREE.Group(); crown.position.set(0, 0.22, -0.02); crown.rotation.x = -0.15; kid.head.add(crown);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.08, 20, 1, true), gold), crown).material.side = THREE.DoubleSide;
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU;
      const sp = add(new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 6), gold), crown);
      sp.position.set(Math.sin(a) * 0.145, 0.08, Math.cos(a) * 0.145);
      sph(0.018, std(i % 2 ? '#ef4444' : '#3b82f6', { roughness: 0.2 }), Math.sin(a) * 0.15, 0.0, Math.cos(a) * 0.15, crown, 8);
    }
    const arm = kid.arms[1];
    arm.rotation.x = -2.1; arm.rotation.z = -0.35;
    const mirror = new THREE.Group(); mirror.position.set(0, -0.55, 0.02); arm.add(mirror);
    cyl(0.018, 0.018, 0.16, gold, 0, 0.0, 0, mirror, 8);
    const mframe = add(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 24), gold), mirror);
    mframe.position.y = -0.17; mframe.rotation.y = Math.PI / 2;
    const glass = add(new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), std('#dbeafe', { metalness: 1, roughness: 0.05, emissive: '#93c5fd', emissiveIntensity: 0.4 })), mirror);
    glass.position.y = -0.17; glass.rotation.y = Math.PI / 2;
    kid.arms[0].rotation.z = 0.5; kid.arms[0].rotation.x = 0.1;
    s.update = (dt, t) => {
      if (!s.solved) {
        kid.upper.rotation.y = Math.sin(t * 1.2) * 0.12;
        crown.rotation.y = Math.sin(t * 2) * 0.05;
        s.timer -= dt;
        if (s.timer <= 0) { s.timer = 0.35; spawn(T.sparkle, s.focus.clone().add(V3(rand(-0.5, 0.5), rand(-0.2, 0.5), rand(-0.3, 0.3))), { life: 0.9, s0: 0.08, s1: 0.22, spin: 2 }); }
      }
    };
    s.solve = async () => {
      const c0 = worldPos(crown);
      kid.head.remove(crown); scene.add(crown); crown.position.copy(c0);
      tween(1.0, (e) => { crown.position.y = c0.y + e * 1.5; crown.rotation.y = e * 8; crown.scale.setScalar(1 - e); }, ease.inOut);
      tween(0.5, (e) => { mirror.scale.setScalar(1 - e); });
      await tween(0.6, (e) => { kid.head.rotation.x = lerp(-0.28, 0, e); arm.rotation.x = lerp(-2.1, 0, e); arm.rotation.z = lerp(-0.35, -0.12, e); kid.arms[0].rotation.z = lerp(0.5, 0.12, e); kid.upper.rotation.y = 0; });
      const y0 = kid.g.position.y, z0 = kid.g.position.z;
      await tween(0.7, (e) => { kid.g.position.y = lerp(y0, 0, e) + Math.sin(e * Math.PI) * 0.45; kid.g.position.z = lerp(z0, z0 - 0.6, e); }, ease.lin);
      s.ring.position.z = z0 - 0.6;
    };
  }

  // --- Avarice
  {
    const p = seat(0, 2, -1);
    const kid = seatKid(p, { shirt: '#a16207', hair: '#2b1d14', skin: '#f6d2b8', long: false });
    const s = baseSin('avarice', '#eab308', p, kid);
    kid.arms.forEach((a, i) => { a.rotation.x = -1.35; a.rotation.z = (i ? -1 : 1) * -0.25; });
    const chest = new THREE.Group(); chest.position.set(p.x, 0.785, p.z - 0.72); scene.add(chest);
    const wood = std('#7c4a1e', { roughness: 0.7 });
    box(0.56, 0.26, 0.36, wood, 0, 0.13, 0, chest);
    for (const x of [-0.2, 0.2]) box(0.05, 0.27, 0.37, gold, x, 0.13, 0, chest);
    const lidPiv = new THREE.Group(); lidPiv.position.set(0, 0.26, 0.18); chest.add(lidPiv);
    const lidM = add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.56, 20, 1, false, 0, Math.PI), wood), lidPiv);
    lidM.rotation.z = Math.PI / 2; lidM.position.z = -0.18;
    const coins = new THREE.Group(); coins.position.y = 0.25; chest.add(coins);
    for (let i = 0; i < 26; i++) {
      const c = cyl(0.045, 0.045, 0.012, gold, rand(-0.22, 0.22), rand(0, 0.07), rand(-0.13, 0.13), coins, 16);
      c.rotation.set(rand(-0.6, 0.6), 0, rand(-0.6, 0.6));
    }
    const chestLight = new THREE.PointLight('#ffcf4a', 3, 2.2, 2); chestLight.position.set(p.x, 1.3, p.z - 0.6); scene.add(chestLight);
    lidPiv.rotation.x = 1.9;
    s.update = (dt, t) => {
      if (!s.solved) {
        kid.head.rotation.y = Math.sin(t * 1.7) * 0.45;
        lidPiv.rotation.x = 1.9 + Math.sin(t * 2.2) * 0.06;
        chestLight.intensity = 2.6 + Math.sin(t * 7) * 0.6;
        s.timer -= dt;
        if (s.timer <= 0) { s.timer = 0.3; spawn(T.sparkle, chest.position.clone().add(V3(rand(-0.25, 0.25), rand(0.3, 0.45), rand(-0.12, 0.12))), { life: 0.7, s0: 0.05, s1: 0.15 }); }
      }
    };
    s.coinFly = () => {
      const c = cyl(0.045, 0.045, 0.012, gold, 0, 0, 0, scene, 16);
      const a = chest.position.clone().add(V3(0, 1.4, 0));
      c.position.copy(a);
      tween(0.5, (e) => { c.position.y = a.y - e * 1.05; c.rotation.x = e * 10; }, ease.inOut).then(() => scene.remove(c));
    };
    s.solve = async () => {
      await tween(0.5, (e) => { lidPiv.rotation.x = lerp(1.9, 0, e); chestLight.intensity = 3 * (1 - e); kid.head.rotation.y = 0; }, ease.back);
      for (let i = 0; i < 3; i++) spawn(T.star, chest.position.clone().add(V3(0, 0.5, 0)), { vel: V3(rand(-0.5, 0.5), 1, 0), life: 1.1, s0: 0.12, s1: 0.25 });
    };
  }

  // --- Luxure
  {
    const p = seat(1, 2, 1);
    const kid = seatKid(p, { shirt: '#f472b6', hair: '#8a4b25', long: true, skin: '#e9b48d' });
    const s = baseSin('luxure', '#ec4899', p, kid);
    const heartM = std('#f43f5e', { roughness: 0.35, emissive: '#be123c', emissiveIntensity: 0.3 });
    kid.eyes.visible = false;
    const heartEyes = new THREE.Group(); kid.head.add(heartEyes);
    for (const sx of [-1, 1]) {
      const h = add(new THREE.Mesh(heartGeo, heartM), heartEyes);
      h.scale.setScalar(0.065); h.position.set(sx * 0.085, 0.03, 0.215);
    }
    kid.head.rotation.z = 0.18;
    kid.head.rotation.y = 0.5;
    const letter = new THREE.Group(); letter.position.set(p.x - 0.05, 0.795, p.z - 0.72); letter.rotation.y = 0.3; scene.add(letter);
    box(0.34, 0.012, 0.22, std('#fff7ed'), 0, 0, 0, letter);
    const flap = add(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.012, 3), std('#ffedd5')), letter);
    flap.rotation.y = Math.PI; flap.position.set(0, 0.008, -0.02); flap.scale.set(0.85, 1, 0.55);
    const seal = add(new THREE.Mesh(heartGeo, heartM), letter); seal.scale.setScalar(0.05); seal.rotation.x = -Math.PI / 2; seal.position.set(0, 0.02, 0.02);
    const floating = [];
    s.update = (dt, t) => {
      heartEyes.children.forEach((h, i) => h.scale.setScalar(0.065 * (1 + Math.sin(t * 8 + i) * 0.18)));
      if (!s.solved) {
        kid.head.rotation.z = 0.18 + Math.sin(t * 1.5) * 0.08;
        s.timer -= dt;
        if (s.timer <= 0) {
          s.timer = 0.55;
          const h = add(new THREE.Mesh(heartGeo, heartM), scene, false, false);
          h.scale.setScalar(0.001);
          h.position.copy(s.focus).add(V3(rand(-0.25, 0.25), 0.25, rand(-0.1, 0.1)));
          h.userData = { age: 0, vx: rand(-0.15, 0.15), sp: rand(1, 3) };
          floating.push(h);
        }
      }
      for (let i = floating.length - 1; i >= 0; i--) {
        const h = floating[i]; const u = h.userData; u.age += dt;
        h.position.y += dt * 0.45; h.position.x += Math.sin(u.age * u.sp) * dt * 0.2 + u.vx * dt;
        h.rotation.y += dt * 2;
        const k = u.age / 2.6;
        h.scale.setScalar(0.09 * Math.sin(Math.min(1, k) * Math.PI) + 0.001);
        if (k >= 1) { scene.remove(h); floating.splice(i, 1); }
      }
    };
    s.solve = async () => {
      await tween(0.4, (e) => heartEyes.children.forEach(h => h.scale.setScalar(0.065 * (1 + e * 1.5) * (1 - e) + 0.001)));
      for (let i = 0; i < 10; i++) spawn(emojiTex('💗'), s.focus.clone(), { vel: V3(rand(-1.2, 1.2), rand(0.6, 1.6), rand(-0.6, 0.6)), life: 1.1, s0: 0.1, s1: 0.2, gravity: 2 });
      heartEyes.visible = false; kid.eyes.visible = true;
      await tween(0.5, (e) => { kid.head.rotation.z = lerp(0.18, 0, e); kid.head.rotation.y = lerp(0.5, 0, e); });
    };
  }

  Object.values(sins).forEach(refreshFocus);

  // ---------- Camera ----------
  const VIEWS = {
    class: { pos: V3(6.4, 3.95, -6.25), target: V3(-1.0, 0.35, 1.9) },
    board: { pos: V3(0, 2.0, -1.2), target: V3(0, 1.55, -6.5) },
    final: { pos: V3(6.6, 3.7, 6.2), target: V3(-1.2, 1.6, -6.5) },
  };
  const cam = { pos: VIEWS.board.pos.clone(), target: VIEWS.board.target.clone() };
  let shift = 0;
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  let parallax = 1;
  let speed = 1;
  let party = false;

  function flyTo(pos, target, dur = 1.4) {
    const p0 = cam.pos.clone(), t0 = cam.target.clone();
    const lift = Math.min(1.2, p0.distanceTo(pos) * 0.08);
    return tween(dur, (e) => {
      cam.pos.lerpVectors(p0, pos, e); cam.pos.y += Math.sin(e * Math.PI) * lift;
      cam.target.lerpVectors(t0, target, e);
    });
  }
  function sinView(s) {
    refreshFocus(s);
    const dir = V3(-s.focus.x * 0.09 + 0.12, 0, -1).normalize();
    const pos = s.focus.clone().addScaledVector(dir, 2.35).add(V3(0, 0.7, 0));
    if (s.viewShift) pos.add(s.viewShift);
    return { pos, target: s.focus.clone().add(V3(0, -0.12, 0)).add(s.viewShift || V3()) };
  }

  // ---------- Resize ----------
  let W = 1, H = 1;
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = W / H < 1.5 ? 60 : 52;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- Picking ----------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hovered = null;
  let interactive = false;
  function pickAt(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(Object.values(sins).map(s => s.hit), false);
    return hits.length ? hits[0].object.userData.sin : null;
  }
  canvas.addEventListener('pointermove', (e) => {
    mouse.x = (e.clientX / W) * 2 - 1; mouse.y = (e.clientY / H) * 2 - 1;
    const id = interactive ? pickAt(e.clientX, e.clientY) : null;
    if (id !== hovered) { hovered = id; canvas.style.cursor = id ? 'pointer' : 'default'; hooks.onHover && hooks.onHover(id); }
  });
  canvas.addEventListener('click', (e) => {
    if (!interactive) return;
    const id = pickAt(e.clientX, e.clientY);
    if (id && hooks.onPick) hooks.onPick(id);
  });

  // ---------- Loop ----------
  const clockT = new THREE.Clock();
  const tmp = V3();
  function frame() {
    const rawDt = clockT.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const t = clockT.elapsedTime;

    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.t += Math.min(rawDt, 0.25) * speed;
      const k = Math.min(1, tw.t / tw.dur);
      tw.fn(tw.e(k));
      if (k >= 1) { tweens.splice(i, 1); tw.res(); }
    }

    for (const s of Object.values(sins)) {
      s.update(dt, t);
      const hv = hovered === s.id ? 1 : 0;
      s.hover += (hv - s.hover) * Math.min(1, dt * 10);
      const alive = s.solved ? 0 : 1;
      s.ring.material.opacity = alive * (0.45 + 0.3 * Math.sin(t * 3) + 0.4 * s.hover);
      s.ring.scale.setScalar(1 + 0.06 * Math.sin(t * 3) + 0.15 * s.hover);
      s.aura.material.opacity = alive * (0.26 + 0.25 * s.hover) + (s.flash || 0);
      if (s.flash) s.flash = Math.max(0, s.flash - dt * 1.5);
    }
    if (party) {
      const all = [...extras, ...Object.values(sins).map((s) => s.kid)];
      all.forEach((k, i) => { k.g.position.y = Math.abs(Math.sin(t * 5 + i * 1.3)) * 0.18; });
      if (Math.random() < dt * 6) { const k = pick(all); spawn(T.star, worldPos(k.head).add(V3(0, 0.4, 0)), { vel: V3(rand(-0.5, 0.5), 1.2, 0), life: 1.2, s0: 0.12, s1: 0.3, gravity: 1 }); }
    }
    extras.forEach((k) => { k.head.rotation.y = Math.sin(t * 0.5 + k.ph) * 0.3; k.head.rotation.x = Math.sin(t * 0.7 + k.ph) * 0.05; });

    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.age += dt;
      const k = f.age / f.life;
      if (k >= 1) { scene.remove(f.s); f.s.material.dispose(); fx.splice(i, 1); continue; }
      f.vel.y -= f.gravity * dt;
      f.s.position.addScaledVector(f.vel, dt);
      f.s.scale.setScalar(lerp(f.s0, f.s1, k));
      f.s.material.rotation += f.spin * dt;
      const fade = k < f.fadeIn ? k / f.fadeIn : 1 - (k - f.fadeIn) / (1 - f.fadeIn);
      f.s.material.opacity = f.opacity * fade;
    }

    const pa = dustGeo.attributes.position.array;
    for (let i = 0; i < dustN; i++) {
      pa[i * 3 + 1] += Math.sin(t * 0.3 + dseed[i]) * 0.0012;
      pa[i * 3] += Math.cos(t * 0.2 + dseed[i] * 2) * 0.0008;
    }
    dustGeo.attributes.position.needsUpdate = true;

    gulls.forEach((g) => {
      const u = g.userData;
      g.position.z += u.v * dt;
      if (g.position.z > 24) g.position.z = -24;
      if (g.position.z < -24) g.position.z = 24;
      g.position.y = u.y0 + Math.sin(t * 0.8 + u.ph) * 0.3;
      g.scale.set(0.9, 0.45 * (0.7 + 0.3 * Math.sin(t * 7 + u.ph)), 1);
    });

    const now = new Date();
    const sec = now.getSeconds() + now.getMilliseconds() / 1000;
    hS.rotation.z = -sec / 60 * TAU;
    hM.rotation.z = -(now.getMinutes() + sec / 60) / 60 * TAU;
    hH.rotation.z = -((now.getHours() % 12) + now.getMinutes() / 60) / 12 * TAU;

    mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 2.5);
    mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 2.5);
    camera.position.copy(cam.pos);
    camera.position.x += Math.sin(t * 0.25) * 0.04 * parallax;
    camera.position.y += Math.sin(t * 0.33) * 0.03 * parallax;
    tmp.copy(cam.target);
    tmp.x -= mouse.sx * 0.5 * parallax;
    tmp.y -= mouse.sy * 0.3 * parallax;
    camera.lookAt(tmp);
    camera.setViewOffset(W, H, shift, 0, W, H);

    renderer.render(scene, camera);
    if (hooks.onFrame) hooks.onFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- API ----------
  return {
    sins,
    get interactive() { return interactive; },
    set interactive(v) { interactive = v; if (!v) { hovered = null; canvas.style.cursor = 'default'; } },
    project(v) {
      tmp.copy(v).project(camera);
      return { x: (tmp.x * 0.5 + 0.5) * W, y: (-tmp.y * 0.5 + 0.5) * H, visible: tmp.z < 1 };
    },
    toClass(dur = 1.6) { parallax = 1; return flyTo(VIEWS.class.pos, VIEWS.class.target, dur); },
    toBoard(dur = 1.6) { parallax = 0.4; return flyTo(VIEWS.board.pos, VIEWS.board.target, dur); },
    toFinal(dur = 2.4) { parallax = 0.3; party = true; return flyTo(VIEWS.final.pos, VIEWS.final.target, dur); },
    setSpeed(v) { speed = v; },
    toSin(id, dur = 1.2) { parallax = 0.25; const v = sinView(sins[id]); return flyTo(v.pos, v.target, dur); },
    setShift(px, dur = 0.7) { const s0 = shift; return tween(dur, (e) => { shift = lerp(s0, px, e); }); },
    react(id, good) {
      const s = sins[id];
      if (good) { hop(s.kid); for (let i = 0; i < 5; i++) spawn(T.star, s.focus.clone().add(V3(0, 0.3, 0)), { vel: V3(rand(-0.8, 0.8), rand(0.8, 1.4), rand(-0.3, 0.3)), life: 0.9, s0: 0.1, s1: 0.2, gravity: 1.5 }); if (s.coinFly) s.coinFly(); }
      else { s.flash = 0.6; if (s.react) s.react(false); }
    },
    async solve(id) {
      const s = sins[id];
      await s.solve();
      s.solved = true;
      refreshFocus(s);
      burst(s.focus.clone(), s.color, 90);
    },
    drawBoard(o) { lastBoard = o; drawBoard(o); },
  };
}
