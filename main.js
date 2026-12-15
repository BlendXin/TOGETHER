// BlendX Automations — interactive 3D model of the EazyVend MAX protein shake vending machine.
// The machine is built entirely in code (no model file). Proportions follow the spec sheet:
// H 1800 × W 620 × D 725 mm  →  1 scene unit = 0.5 m.

import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const ACCENT = 0xc6ff3d;
const HOT = 0xff6a3d;
const COLD = 0x46b8ff;
const FLAVOURS = [
  { name: 'Vanilla', powder: 0xeadfbe, shake: 0xf1e6c8 },
  { name: 'Chocolate', powder: 0x6b3e26, shake: 0x8a5a3c },
  { name: 'Strawberry', powder: 0xe0718f, shake: 0xea9bb0 },
  { name: 'Café Mocha', powder: 0x8b6a4f, shake: 0xb08b68 },
  { name: 'Banana', powder: 0xf0dc7a, shake: 0xf3e7a5 },
  { name: 'Mango', powder: 0xf2a33a, shake: 0xf5bb63 },
];
const ACTIVE = 1; // demo drink: chocolate

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------------ renderer
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x10140a, 0.55));
const key = new THREE.DirectionalLight(0xffffff, 1.6);
key.position.set(4, 6, 5);
scene.add(key);
const rim = new THREE.DirectionalLight(ACCENT, 1.0);
rim.position.set(-5, 3, -4);
scene.add(rim);

// ------------------------------------------------------------------ helpers
const mat = {
  body: new THREE.MeshStandardMaterial({ color: 0x15181c, metalness: 0.55, roughness: 0.42 }),
  inner: new THREE.MeshStandardMaterial({ color: 0x0d0f12, metalness: 0.2, roughness: 0.85, side: THREE.DoubleSide }),
  steel: new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 1, roughness: 0.22 }),
  darkSteel: new THREE.MeshStandardMaterial({ color: 0x4a4f57, metalness: 0.8, roughness: 0.35 }),
  grey: new THREE.MeshStandardMaterial({ color: 0x8e949c, metalness: 0.3, roughness: 0.5 }),
  accent: new THREE.MeshStandardMaterial({ color: ACCENT, emissive: ACCENT, emissiveIntensity: 1.4 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.9 }),
  plastic: new THREE.MeshStandardMaterial({
    color: 0xf2f5f8, metalness: 0, roughness: 0.25, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide,
  }),
  tube: new THREE.MeshStandardMaterial({ color: 0xe8eef2, roughness: 0.3, transparent: true, opacity: 0.55 }),
  glass: new THREE.MeshStandardMaterial({
    color: 0xe8f6ff, metalness: 0.9, roughness: 0.03, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide,
  }),
  cup: new THREE.MeshStandardMaterial({
    color: 0xf7f9fb, roughness: 0.15, metalness: 0.05, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide,
  }),
  cupStack: new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.4 }),
  water: new THREE.MeshStandardMaterial({ color: 0x2a6fd6, roughness: 0.35, transparent: true, opacity: 0.85 }),
  bucket: new THREE.MeshStandardMaterial({ color: 0x1fb59a, roughness: 0.5 }),
};

function boxFrom([x0, y0, z0], [x1, y1, z1], material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), material);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return m;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.redraw = () => { draw(c.getContext('2d'), w, h); tex.needsUpdate = true; };
  tex.redraw();
  document.fonts?.ready.then(() => tex.redraw());
  return tex;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

// ------------------------------------------------------------------ machine shell
const machine = new THREE.Group();
scene.add(machine);

const W = 0.62, FRONT = 0.72, BACK = -0.72, TOP = 3.6, BASE = 0.14, SKIN = 0.025;
const BAY = { x0: -0.26, x1: 0.26, y0: 1.62, y1: 2.12, z: 0.42 };

// hollow cabinet so the internals can be revealed
machine.add(boxFrom([-W, BASE, BACK], [W, TOP, BACK + SKIN], mat.body));
machine.add(boxFrom([-W, BASE, BACK], [-W + SKIN, TOP, FRONT], mat.body));
machine.add(boxFrom([W - SKIN, BASE, BACK], [W, TOP, FRONT], mat.body));
machine.add(boxFrom([-W, TOP - SKIN, BACK], [W, TOP, FRONT], mat.body));
machine.add(boxFrom([-W, BASE, BACK], [W, BASE + SKIN, FRONT], mat.body));
machine.add(boxFrom([-W + SKIN, BASE + SKIN, BACK + SKIN], [W - SKIN, TOP - SKIN, BACK + SKIN + 0.005], mat.inner));
// lime edge trim + caster wheels
machine.add(boxFrom([-W - 0.002, BASE + 0.03, FRONT - 0.05], [-W + 0.004, TOP - 0.04, FRONT - 0.03], mat.accent));
machine.add(boxFrom([W - 0.004, BASE + 0.03, FRONT - 0.05], [W + 0.002, TOP - 0.04, FRONT - 0.03], mat.accent));
for (const [x, z] of [[-0.5, 0.58], [0.5, 0.58], [-0.5, -0.58], [0.5, -0.58]]) {
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 20), mat.rubber);
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(x, 0.06, z);
  machine.add(wheel, boxFrom([x - 0.04, 0.08, z - 0.03], [x + 0.04, BASE, z + 0.03], mat.darkSteel));
}
// shelf over the lower storage compartment
machine.add(boxFrom([-W + SKIN, 1.42, BACK + SKIN], [W - SKIN, 1.45, 0.66], mat.darkSteel));

const interiorLight = new THREE.PointLight(0xffffff, 0, 3, 1.4);
interiorLight.position.set(0, 3.4, 0.4);
machine.add(interiorLight);

// ------------------------------------------------------------------ front panel (fades for X-ray)
const front = new THREE.Group();
machine.add(front);
const frontMats = [];
const fadeable = (m, base = 1, overlay = true) => { m.transparent = true; m.userData.base = base; m.userData.overlay = overlay; frontMats.push(m); return m; };

const panelMat = fadeable(new THREE.MeshStandardMaterial({ color: 0x111316, metalness: 0.5, roughness: 0.35 }), 1, false);
const fz = [FRONT - 0.02, FRONT];
[
  [[-W, BASE], [BAY.x0, TOP]],
  [[BAY.x1, BASE], [W, TOP]],
  [[BAY.x0, BAY.y1], [BAY.x1, TOP]],
  [[BAY.x0, BASE], [BAY.x1, BAY.y0]],
].forEach(([[x0, y0], [x1, y1]]) => { const p = boxFrom([x0, y0, fz[0]], [x1, y1, fz[1]], panelMat); p.renderOrder = 1; front.add(p); });

function decal(tex, w, h, x, y, z = FRONT + 0.004) {
  const m = fadeable(new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
  m.depthWrite = false;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.renderOrder = 2;
  mesh.position.set(x, y, z);
  front.add(mesh);
  return mesh;
}

// 21.5" touchscreen
let screenState = 'menu';
const screenTex = canvasTexture(1024, 576, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#14181d'); g.addColorStop(1, '#090b0d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  if (screenState === 'menu') {
    ctx.fillStyle = '#c6ff3d'; ctx.font = '600 22px "Space Grotesk", sans-serif';
    ctx.fillText('FRESH PROTEIN SHAKES', 40, 52);
    ctx.fillStyle = '#f1efe9'; ctx.font = '700 44px "Space Grotesk", sans-serif';
    ctx.fillText('Pick your drink', 40, 104);
    FLAVOURS.forEach((f, i) => {
      const x = 40 + (i % 3) * 205, y = 140 + Math.floor(i / 3) * 190;
      roundRect(ctx, x, y, 190, 172, 20);
      ctx.fillStyle = i === ACTIVE ? 'rgba(198,255,61,.14)' : 'rgba(255,255,255,.05)'; ctx.fill();
      if (i === ACTIVE) { ctx.strokeStyle = '#c6ff3d'; ctx.lineWidth = 4; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(x + 95, y + 64, 40, 0, Math.PI * 2); ctx.fillStyle = hex(f.shake); ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f1efe9'; ctx.font = '600 24px "Inter", sans-serif'; ctx.fillText(f.name, x + 95, y + 136);
      ctx.fillStyle = '#a3a6ad'; ctx.font = '400 17px "Inter", sans-serif'; ctx.fillText('Hot · Cold', x + 95, y + 160);
      ctx.textAlign = 'left';
    });
    roundRect(ctx, 680, 40, 304, 496, 24); ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.fill();
    ctx.fillStyle = '#f1efe9'; ctx.font = '700 30px "Space Grotesk", sans-serif'; ctx.fillText('Chocolate', 708, 92);
    ctx.fillStyle = '#a3a6ad'; ctx.font = '400 19px "Inter", sans-serif'; ctx.fillText('Nutrition shown on screen', 708, 124);
    const opt = (label, a, b, y, sel) => {
      ctx.fillStyle = '#a3a6ad'; ctx.font = '500 17px "Inter", sans-serif'; ctx.fillText(label, 708, y);
      [a, b].forEach((txt, j) => {
        roundRect(ctx, 708 + j * 134, y + 14, 124, 48, 24);
        ctx.fillStyle = j === sel ? '#c6ff3d' : 'rgba(255,255,255,.07)'; ctx.fill();
        ctx.fillStyle = j === sel ? '#11140a' : '#f1efe9'; ctx.font = '600 19px "Inter", sans-serif';
        ctx.textAlign = 'center'; ctx.fillText(txt, 708 + j * 134 + 62, y + 45); ctx.textAlign = 'left';
      });
    };
    opt('Temperature', 'Cold', 'Hot', 170, 0);
    opt('Strength', 'Regular', 'Strong', 268, 0);
    opt('Quantity', 'Regular', 'Large', 366, 1);
    roundRect(ctx, 708, 462, 248, 56, 28); ctx.fillStyle = '#c6ff3d'; ctx.fill();
    ctx.fillStyle = '#11140a'; ctx.font = '700 22px "Inter", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Scan to pay', 832, 498); ctx.textAlign = 'left';
  } else {
    const paid = screenState === 'paid';
    ctx.textAlign = 'center';
    ctx.beginPath(); ctx.arc(w / 2, 220, 74, 0, Math.PI * 2);
    ctx.fillStyle = paid ? 'rgba(198,255,61,.15)' : 'rgba(255,255,255,.06)'; ctx.fill();
    ctx.strokeStyle = '#c6ff3d'; ctx.lineWidth = 8; ctx.beginPath();
    if (paid || screenState === 'ready') { ctx.moveTo(w / 2 - 34, 222); ctx.lineTo(w / 2 - 8, 248); ctx.lineTo(w / 2 + 38, 196); }
    else ctx.arc(w / 2, 220, 50, -1.2, 2.4);
    ctx.stroke();
    ctx.fillStyle = '#f1efe9'; ctx.font = '700 46px "Space Grotesk", sans-serif';
    ctx.fillText(paid ? 'Payment received' : screenState === 'ready' ? 'Your shake is ready' : 'Preparing your shake', w / 2, 360);
    ctx.fillStyle = '#a3a6ad'; ctx.font = '400 24px "Inter", sans-serif';
    ctx.fillText(screenState === 'ready' ? 'Please collect from the dispense area' : 'Chocolate · Cold · Large', w / 2, 404);
    ctx.textAlign = 'left';
  }
});
const bezel = boxFrom([-0.51, 2.68, FRONT], [0.51, 3.28, FRONT + 0.004], fadeable(new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.3 }), 1, false));
bezel.renderOrder = 1;
front.add(bezel);
decal(screenTex, 0.96, 0.54, 0, 2.98, FRONT + 0.006);
const screenGlowMat = fadeable(new THREE.MeshBasicMaterial({ color: ACCENT, toneMapped: false }), 0);
const screenGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.68), screenGlowMat);
screenGlow.position.set(0, 2.98, FRONT + 0.002);
screenGlow.renderOrder = 2;
screenGlowMat.depthWrite = false;
front.add(screenGlow);

// four-step strip: tap · select · scan to pay · collect
const stepsTex = canvasTexture(1024, 160, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ['tap', 'select', 'scan to pay', 'collect'].forEach((label, i) => {
    const x = 128 + i * 256;
    ctx.beginPath(); ctx.arc(x, 46, 26, 0, Math.PI * 2); ctx.fillStyle = '#c6ff3d'; ctx.fill();
    ctx.fillStyle = '#11140a'; ctx.font = '700 28px "Space Grotesk", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), x, 56);
    ctx.fillStyle = '#f1efe9'; ctx.font = '600 30px "Inter", sans-serif'; ctx.fillText(label, x, 120);
  });
});
decal(stepsTex, 0.96, 0.15, 0, 2.5);

// QR "scan to pay" pad, right of the dispense area (decorative pattern, not a real code)
const qrTex = canvasTexture(256, 360, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#f4f4f0'; roundRect(ctx, 0, 0, w, h, 24); ctx.fill();
  ctx.fillStyle = '#0b0d10'; ctx.font = '700 30px "Space Grotesk", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('SCAN TO PAY', w / 2, 46);
  const s = 10, ox = 28, oy = 70; let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) if (rnd() > 0.52) ctx.fillRect(ox + x * s, oy + y * s, s, s);
  for (const [fx, fy] of [[0, 0], [13, 0], [0, 13]]) {
    ctx.fillStyle = '#f4f4f0'; ctx.fillRect(ox + fx * s - 2, oy + fy * s - 2, 7 * s + 4, 7 * s + 4);
    ctx.fillStyle = '#0b0d10'; ctx.fillRect(ox + fx * s, oy + fy * s, 7 * s, 7 * s);
    ctx.fillStyle = '#f4f4f0'; ctx.fillRect(ox + fx * s + s, oy + fy * s + s, 5 * s, 5 * s);
    ctx.fillStyle = '#0b0d10'; ctx.fillRect(ox + fx * s + 2 * s, oy + fy * s + 2 * s, 3 * s, 3 * s);
  }
  ctx.font = '600 22px "Inter", sans-serif'; ctx.fillText('UPI · All QR apps', w / 2, 316);
});
decal(qrTex, 0.2, 0.28, 0.43, 1.88);
const qrGlowMat = fadeable(new THREE.MeshBasicMaterial({ color: ACCENT, toneMapped: false }), 0);
const qrGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.33), qrGlowMat);
qrGlow.position.set(0.43, 1.88, FRONT + 0.002);
qrGlow.renderOrder = 2;
qrGlowMat.depthWrite = false;
front.add(qrGlow);

// BlendX logo, partner line and feature badges
const logoTex = new THREE.TextureLoader().load('assets/blendx-logo-white.png');
logoTex.colorSpace = THREE.SRGBColorSpace;
logoTex.anisotropy = 8;
decal(logoTex, 0.8, 0.165, 0, 1.28);
const partnerTex = canvasTexture(1024, 80, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#a3a6ad'; ctx.font = '500 34px "Inter", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('Powered by EazyVend  ·  Authorized partner, South India', w / 2, 52);
});
decal(partnerTex, 0.9, 0.07, 0, 1.09);
const badgesTex = canvasTexture(1024, 200, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  [['AUTO CUP', 'DROP'], ['SELF', 'CLEANING'], ['CYCLONE', 'MIXING'], ['5°C – 90°C', 'HOT & COLD']].forEach(([a, b], i) => {
    const x = 128 + i * 256;
    ctx.strokeStyle = '#c6ff3d'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, 56, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#c6ff3d'; ctx.beginPath(); ctx.arc(x, 56, 10, 0, Math.PI * 2); ctx.fill();
    ctx.font = '600 26px "Inter", sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#f1efe9'; ctx.fillText(a, x, 134);
    ctx.fillStyle = '#a3a6ad'; ctx.fillText(b, x, 168);
  });
});
decal(badgesTex, 1.0, 0.2, 0, 0.62);

// ------------------------------------------------------------------ dispense area
[
  boxFrom([BAY.x0, BAY.y0, BAY.z], [BAY.x1, BAY.y1, BAY.z + 0.01], mat.inner),
  boxFrom([BAY.x0, BAY.y1 - 0.01, BAY.z], [BAY.x1, BAY.y1, FRONT - 0.02], mat.inner),
  boxFrom([BAY.x0, BAY.y0, BAY.z], [BAY.x0 + 0.01, BAY.y1, FRONT - 0.02], mat.inner),
  boxFrom([BAY.x1 - 0.01, BAY.y0, BAY.z], [BAY.x1, BAY.y1, FRONT - 0.02], mat.inner),
  boxFrom([BAY.x0, BAY.y0, BAY.z], [BAY.x1, BAY.y0 + 0.02, FRONT - 0.02], mat.steel),
  boxFrom([BAY.x0 + 0.02, BAY.y1 - 0.02, FRONT - 0.06], [BAY.x1 - 0.02, BAY.y1 - 0.01, FRONT - 0.04], mat.accent),
].forEach((m) => machine.add(m));
const bayLight = new THREE.PointLight(ACCENT, 0.3, 0.9, 1.5);
bayLight.position.set(0, 2.05, 0.62);
machine.add(bayLight);

// automatic glass door — slides up behind the panel
const doorGroup = new THREE.Group();
const door = new THREE.Mesh(new THREE.PlaneGeometry(BAY.x1 - BAY.x0, BAY.y1 - BAY.y0), mat.glass);
door.position.set(0, (BAY.y0 + BAY.y1) / 2, FRONT - 0.03);
door.renderOrder = 5;
doorGroup.add(door, boxFrom([BAY.x0, BAY.y0 + 0.02, FRONT - 0.035], [BAY.x1, BAY.y0 + 0.035, FRONT - 0.025], mat.steel));
machine.add(doorGroup);

// ------------------------------------------------------------------ internals
// six premix canisters (6-lane system)
const CAN = { y0: 2.76, y1: 3.34, z: 0.08, w: 0.13, d: 0.26 };
const canX = (i) => -0.46 + i * 0.152;
const canisters = FLAVOURS.map((f, i) => {
  const x = canX(i);
  const powder = new THREE.Mesh(new THREE.BoxGeometry(CAN.w - 0.02, 1, CAN.d - 0.02), new THREE.MeshStandardMaterial({ color: f.powder, roughness: 1 }));
  powder.position.set(x, 0, CAN.z);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 16), mat.darkSteel);
  motor.rotation.x = Math.PI / 2;
  motor.position.set(x, CAN.y0 - 0.05, CAN.z - 0.08);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.036), new THREE.MeshBasicMaterial({
    map: canvasTexture(256, 72, (ctx, w) => {
      ctx.clearRect(0, 0, w, 72);
      ctx.fillStyle = '#ffffff'; ctx.font = '700 30px "Inter", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(f.name.toUpperCase(), w / 2, 48);
    }), transparent: true, toneMapped: false,
  }));
  label.position.set(x, CAN.y1 + 0.07, CAN.z + CAN.d / 2);
  machine.add(
    boxFrom([x - CAN.w / 2, CAN.y0, CAN.z - CAN.d / 2], [x + CAN.w / 2, CAN.y1, CAN.z + CAN.d / 2], mat.plastic),
    powder,
    boxFrom([x - CAN.w / 2 - 0.005, CAN.y1, CAN.z - CAN.d / 2 - 0.005], [x + CAN.w / 2 + 0.005, CAN.y1 + 0.03, CAN.z + CAN.d / 2 + 0.005], mat.grey),
    boxFrom([x - 0.05, CAN.y0 - 0.1, CAN.z - 0.04], [x + 0.05, CAN.y0, CAN.z + 0.08], mat.grey),
    motor, label,
  );
  return { powder, fill: 0.9 - ((i * 37) % 5) * 0.1 };
});
function setFill(c, f) {
  const h = (CAN.y1 - CAN.y0 - 0.02) * f;
  c.powder.scale.y = Math.max(h, 0.001);
  c.powder.position.y = CAN.y0 + 0.01 + h / 2;
}

// cyclone mixing bowl, above the dispense area
const BOWL = { x: 0, z: 0.5, y0: 2.24, y1: 2.46, r: 0.12 };
const bowl = new THREE.Mesh(new THREE.LatheGeometry([
  new THREE.Vector2(0.025, BOWL.y0 - 0.06), new THREE.Vector2(0.03, BOWL.y0),
  new THREE.Vector2(BOWL.r * 0.75, BOWL.y0 + 0.1), new THREE.Vector2(BOWL.r, BOWL.y1),
], 40), mat.plastic);
bowl.position.set(BOWL.x, 0, BOWL.z);
const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(BOWL.r, 0.008, 8, 40), mat.steel);
bowlRim.rotation.x = Math.PI / 2;
bowlRim.position.set(BOWL.x, BOWL.y1, BOWL.z);
const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.016, 0.06, 16), mat.steel);
nozzle.position.set(BOWL.x, BAY.y1 - 0.02, BOWL.z + 0.06);
const whipper = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 24), mat.darkSteel);
whipper.rotation.x = Math.PI / 2;
whipper.position.set(BOWL.x, BOWL.y0 + 0.02, BOWL.z - 0.17);
machine.add(bowl, bowlRim, nozzle, whipper,
  boxFrom([BOWL.x - 0.012, BAY.y1, BOWL.z - 0.01], [BOWL.x + 0.012, BOWL.y0 - 0.05, BOWL.z + 0.07], mat.steel));

const swirlTex = canvasTexture(256, 256, (ctx, w, h) => {
  ctx.fillStyle = hex(FLAVOURS[ACTIVE].shake); ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 6;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    for (let a = 0; a < 9; a += 0.1) {
      const r = a * 13, ang = a + (k * Math.PI) / 2;
      ctx.lineTo(w / 2 + Math.cos(ang) * r, h / 2 + Math.sin(ang) * r);
    }
    ctx.stroke();
  }
});
const bowlLiquidSide = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
const bowlLiquidTop = new THREE.MeshStandardMaterial({ map: swirlTex, roughness: 0.25 });
const bowlLiquid = new THREE.Mesh(
  new THREE.CylinderGeometry(BOWL.r * 0.95, 0.028, BOWL.y1 - BOWL.y0, 40),
  [bowlLiquidSide, bowlLiquidTop, bowlLiquidSide],
);
bowlLiquid.geometry.translate(0, (BOWL.y1 - BOWL.y0) / 2, 0);
bowlLiquid.position.set(BOWL.x, BOWL.y0, BOWL.z);
machine.add(bowlLiquid);

// feed tubes: each canister doser → bowl
const feedCurves = FLAVOURS.map((_, i) => {
  const x = canX(i);
  const c = new THREE.CatmullRomCurve3([
    new THREE.Vector3(x, CAN.y0 - 0.1, CAN.z + 0.04),
    new THREE.Vector3(x, CAN.y0 - 0.18, CAN.z + 0.12),
    new THREE.Vector3(BOWL.x + (x - BOWL.x) * 0.35, BOWL.y1 + 0.1, BOWL.z - 0.08),
    new THREE.Vector3(BOWL.x + (x - BOWL.x) * 0.12, BOWL.y1 + 0.02, BOWL.z - 0.02),
  ]);
  machine.add(new THREE.Mesh(new THREE.TubeGeometry(c, 32, 0.012, 10), mat.tube));
  return c;
});

// hot & cold tanks, cooling unit, water storage and waste container
function tank(x, color, label) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.42, 32), mat.steel);
  body.position.y = 1.0;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.133, 0.133, 0.05, 32), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9 }));
  band.position.y = 1.08;
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.07), new THREE.MeshBasicMaterial({
    map: canvasTexture(256, 90, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = hex(color); ctx.font = '700 40px "Space Grotesk", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(label, w / 2, 58);
    }), transparent: true, toneMapped: false,
  }));
  tag.position.set(0, 0.9, 0.135);
  g.add(body, band, tag);
  g.position.set(x, 0, 0.1);
  machine.add(g);
}
tank(-0.33, HOT, 'HOT 5 L');
tank(0.0, COLD, 'COLD 5 L');
machine.add(boxFrom([0.2, 0.75, -0.2], [0.5, 1.25, 0.35], mat.darkSteel));
for (let i = 0; i < 6; i++) machine.add(boxFrom([0.22, 0.8 + i * 0.07, 0.351], [0.48, 0.82 + i * 0.07, 0.355], mat.grey));
for (const x of [-0.42, -0.14]) {
  const jerry = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.34), mat.water);
  jerry.position.set(x, BASE + 0.25, 0.1);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 12), mat.rubber);
  cap.position.set(x + 0.05, BASE + 0.48, 0.1);
  machine.add(jerry, cap);
}
const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.26, 24), mat.bucket);
bucket.position.set(0.32, BASE + 0.17, 0.2);
machine.add(bucket);

const hotCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.33, 1.21, 0.1), new THREE.Vector3(-0.33, 1.6, 0.15),
  new THREE.Vector3(-0.2, 2.3, 0.3), new THREE.Vector3(-0.07, BOWL.y1 + 0.03, BOWL.z - 0.03),
]);
const coldCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.0, 1.21, 0.1), new THREE.Vector3(0.1, 1.6, 0.2),
  new THREE.Vector3(0.15, 2.3, 0.35), new THREE.Vector3(0.07, BOWL.y1 + 0.03, BOWL.z - 0.03),
]);
machine.add(new THREE.Mesh(new THREE.TubeGeometry(hotCurve, 40, 0.012, 8), new THREE.MeshStandardMaterial({ color: 0xc7502c, roughness: 0.4 })));
machine.add(new THREE.Mesh(new THREE.TubeGeometry(coldCurve, 40, 0.012, 8), new THREE.MeshStandardMaterial({ color: 0x2c7fc7, roughness: 0.4 })));
const drainCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.18, BAY.y0, 0.5), new THREE.Vector3(0.3, 1.2, 0.4), new THREE.Vector3(0.32, BASE + 0.32, 0.2),
]);
machine.add(new THREE.Mesh(new THREE.TubeGeometry(drainCurve, 24, 0.01, 8), mat.tube));

// cup tower (100–120 cups) with drop mechanism
const TOWER = { x: 0.43, z: 0.38, y0: 2.2, y1: 3.3, r: 0.085 };
const tower = new THREE.Mesh(new THREE.CylinderGeometry(TOWER.r, TOWER.r, TOWER.y1 - TOWER.y0, 32, 1, true), mat.plastic);
tower.position.set(TOWER.x, (TOWER.y0 + TOWER.y1) / 2, TOWER.z);
machine.add(tower);
const CUP_H = 0.24;
const cupGeo = new THREE.LatheGeometry([
  new THREE.Vector2(0, 0), new THREE.Vector2(0.055, 0), new THREE.Vector2(0.075, CUP_H), new THREE.Vector2(0.079, CUP_H),
], 32);
for (let i = 0; i < 12; i++) {
  const c = new THREE.Mesh(cupGeo, mat.cupStack);
  c.position.set(TOWER.x, TOWER.y0 + 0.02 + i * 0.065, TOWER.z);
  machine.add(c);
}
machine.add(boxFrom([TOWER.x - 0.1, TOWER.y0 - 0.12, TOWER.z - 0.1], [TOWER.x + 0.1, TOWER.y0, TOWER.z + 0.1], mat.darkSteel));

// the demo cup
const cup = new THREE.Group();
const cupShell = new THREE.Mesh(cupGeo, mat.cup);
cupShell.renderOrder = 3;
const cupLiquidMat = new THREE.MeshStandardMaterial({ color: FLAVOURS[ACTIVE].shake, roughness: 0.3 });
const cupLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.073, 0.054, 1, 32), cupLiquidMat);
cup.add(cupShell, cupLiquid);
machine.add(cup);
const pourStream = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 1, 10), cupLiquidMat);
pourStream.position.set(BOWL.x, 0, BOWL.z + 0.06);
machine.add(pourStream);

// particles: premix powder, water flow, hot rinse
const N = 60;
const dummy = new THREE.Object3D();
const seeds = Array.from({ length: N }, () => [Math.random(), Math.random(), Math.random()]);
function particles(color, emissive, size) {
  const m = new THREE.InstancedMesh(
    new THREE.SphereGeometry(size, 6, 6),
    new THREE.MeshStandardMaterial({ color, emissive: emissive ?? 0, emissiveIntensity: emissive ? 0.9 : 0, roughness: 1 }),
    N,
  );
  machine.add(m);
  return m;
}
const powderP = particles(FLAVOURS[ACTIVE].powder, null, 0.009);
const waterP = particles(0x9fdcff, COLD, 0.008);
const rinseP = particles(0xffd2b8, HOT, 0.008);
function flowAlong(mesh, curve, time, speed, jitter = 0.006) {
  for (let i = 0; i < N; i++) {
    const [a, b, c] = seeds[i];
    const p = curve.getPoint((time * speed + a) % 1);
    dummy.position.set(p.x + (b - 0.5) * jitter, p.y, p.z + (c - 0.5) * jitter);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}
const rinseLight = new THREE.PointLight(HOT, 0, 1.2, 1.5);
rinseLight.position.set(BOWL.x, BOWL.y1 + 0.1, BOWL.z + 0.1);
machine.add(rinseLight);

// ------------------------------------------------------------------ floor + ambience
const shadowTex = canvasTexture(256, 256, (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(0.55, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
});
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = 0.002;
const ring = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.37, 96), new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.35, toneMapped: false }));
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.004;
machine.add(shadow, ring);

const dustPos = new Float32Array(240 * 3);
for (let i = 0; i < 240; i++) {
  dustPos[i * 3] = (Math.random() - 0.5) * 9;
  dustPos[i * 3 + 1] = Math.random() * 5;
  dustPos[i * 3 + 2] = (Math.random() - 0.5) * 7;
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: ACCENT, size: 0.018, transparent: true, opacity: 0.45 }));
scene.add(dust);

// ------------------------------------------------------------------ drink cycle (pure function of t)
const CYCLE = 13;
const SEGMENTS = { 1: [0, 2], 2: [2, 3.5], 3: [3.5, 5], 4: [5, 7.5], 5: [7.5, 10], 6: [10, 13] };
const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
const waterCol = new THREE.Color(0xbfe4ff);
const shakeCol = new THREE.Color(FLAVOURS[ACTIVE].shake);
const CUP_FLOOR = BAY.y0 + 0.02;
const CUP_START_Y = TOWER.y0 - 0.12 - CUP_H;

function setScreen(state) {
  if (state !== screenState) { screenState = state; screenTex.redraw(); }
}

function applyCycle(t, time) {
  // 1 select · 2 scan to pay
  screenGlowMat.userData.base = t < 2 ? 0.3 + 0.2 * Math.sin(time * 6) : 0;
  qrGlowMat.userData.base = t >= 2 && t < 3.2 ? 0.35 + 0.25 * Math.sin(time * 8) : 0;
  setScreen(t < 2.9 ? 'menu' : t < 3.8 ? 'paid' : t < 10 ? 'making' : 'ready');

  // 3 cup drops from the tower and is carried into the dispense area
  const drop = ease(ramp(t, 3.5, 4.1));
  const slide = ease(ramp(t, 4.1, 4.9));
  cup.visible = t >= 3.5;
  cup.position.set(
    TOWER.x + (BOWL.x - TOWER.x) * slide,
    CUP_START_Y + (CUP_FLOOR - CUP_START_Y) * drop,
    TOWER.z + (BOWL.z + 0.06 - TOWER.z) * slide,
  );

  // 4 premix dosing + water
  canisters.forEach((c, i) => setFill(c, i === ACTIVE ? c.fill - 0.12 * ease(ramp(t, 5, 6.5)) : c.fill));
  powderP.visible = t >= 5 && t < 6.6;
  if (powderP.visible) flowAlong(powderP, feedCurves[ACTIVE], time, 1.1);
  waterP.visible = t >= 5.8 && t < 7.4;
  if (waterP.visible) flowAlong(waterP, coldCurve, time, 0.9, 0.004);

  const level = clamp01(0.25 * ramp(t, 5.2, 6.6) + 0.65 * ease(ramp(t, 5.9, 7.4)) - 0.9 * ease(ramp(t, 8.2, 9.9)));
  bowlLiquid.visible = level > 0.02;
  bowlLiquid.scale.set(0.35 + 0.65 * level, Math.max(level, 0.001), 0.35 + 0.65 * level);
  const mix = t < 5.9 ? 1 : t < 7.5 ? 0.3 : 0.3 + 0.7 * ease(ramp(t, 7.5, 8.2));
  bowlLiquidSide.color.copy(waterCol).lerp(shakeCol, mix);
  bowlLiquidTop.color.setScalar(0.6 + 0.4 * mix);

  // 5 cyclone mixing + pour
  bowlLiquid.rotation.y = t >= 7.4 && t < 9.9 ? time * 14 : time * 0.4;
  const fill = 0.85 * ease(ramp(t, 8.2, 9.9));
  cupLiquid.visible = fill > 0.01 && cup.visible;
  cupLiquid.scale.y = Math.max(fill * CUP_H, 0.001);
  cupLiquid.position.y = (fill * CUP_H) / 2 + 0.004;
  pourStream.visible = t >= 8.2 && t < 9.9;
  if (pourStream.visible) {
    const top = BAY.y1 - 0.05, bottom = CUP_FLOOR + fill * CUP_H;
    pourStream.scale.y = top - bottom;
    pourStream.position.y = (top + bottom) / 2;
  }

  // 6 glass door opens + hot-water self-clean
  const open = ease(ramp(t, 10, 10.6)) * (1 - ease(ramp(t, 12.4, 12.9)));
  doorGroup.position.y = open * (BAY.y1 - BAY.y0 - 0.03);
  bayLight.intensity = t >= 4.9 ? 1.4 + open : 0.3;
  rinseP.visible = t >= 10.4;
  rinseLight.intensity = rinseP.visible ? 0.9 + 0.4 * Math.sin(time * 12) : 0;
  if (rinseP.visible) {
    for (let i = 0; i < N; i++) {
      const [a, b, c] = seeds[i];
      const ang = a * Math.PI * 2 + time * 5;
      const yy = (c + time * 0.9) % 1;
      const r = (0.03 + (BOWL.r - 0.04) * yy) * (0.6 + 0.4 * b);
      dummy.position.set(BOWL.x + Math.cos(ang) * r, BOWL.y0 + yy * (BOWL.y1 - BOWL.y0), BOWL.z + Math.sin(ang) * r);
      dummy.updateMatrix();
      rinseP.setMatrixAt(i, dummy.matrix);
    }
    rinseP.instanceMatrix.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ camera views
// xray: 0 = closed cabinet, 1 = front panel faded to reveal the internals
const VIEWS = {
  hero:    { pos: [3.4, 2.8, 8.2], look: [0, 1.85, 0], shift: 0.2, xray: 0 },
  screen:  { pos: [1.2, 3.05, 3.8], look: [0, 2.75, 0.7], shift: 0.2, xray: 0 },
  pay:     { pos: [1.4, 2.15, 3.1], look: [0.22, 1.95, 0.7], shift: 0.2, xray: 0 },
  cup:     { pos: [1.7, 2.4, 3.4], look: [0.22, 2.05, 0.4], shift: 0.2, xray: 1 },
  dose:    { pos: [1.0, 3.0, 3.8], look: [-0.1, 2.6, 0.2], shift: 0.2, xray: 1 },
  mix:     { pos: [0.9, 2.35, 2.9], look: [0, 2.1, 0.45], shift: 0.2, xray: 1 },
  collect: { pos: [1.0, 2.1, 3.0], look: [0, 1.95, 0.55], shift: 0.2, xray: 0.8 },
  inside:  { pos: [-3.7, 2.6, 7.2], look: [0, 1.8, 0], shift: 0, xray: 1 },
  wide:    { pos: [-3.7, 2.6, 7.2], look: [0, 1.8, 0], shift: 0, xray: 0 },
  side:    { pos: [-3.4, 2.8, 6.6], look: [0, 1.85, 0], shift: -0.22, xray: 0 },
};
let currentView = 'hero';
let activeStep = null;
let manualXray = false;
const camPos = new THREE.Vector3(...VIEWS.hero.pos);
const camLook = new THREE.Vector3(...VIEWS.hero.look);
let camShift = VIEWS.hero.shift;
let xray = 0;
const tmpPos = new THREE.Vector3();
const tmpLook = new THREE.Vector3();
const isMobile = () => window.innerWidth < 900;

function targetFor(name) {
  const v = VIEWS[name] ?? VIEWS.hero;
  tmpPos.set(...v.pos);
  tmpLook.set(...v.look);
  let shift = v.shift;
  if (isMobile()) {
    tmpPos.sub(tmpLook).multiplyScalar(1.45).add(tmpLook);
    tmpLook.y -= name === 'hero' ? 1.1 : 0.35;
    shift = 0;
  }
  return shift;
}

function applyXray(x) {
  const panel = 1 - 0.92 * x;
  const overlay = Math.max(0, 1 - 1.6 * x); // screen, labels and logo vanish faster than the panel
  for (const m of frontMats) {
    m.opacity = (m.userData.overlay ? overlay : panel) * m.userData.base;
    if (!m.userData.overlay) m.depthWrite = x < 0.05;
  }
  interiorLight.intensity = 2.4 * x;
}

// ------------------------------------------------------------------ scroll → view / step
const clock = {
  elapsedTime: 0, last: performance.now(),
  getDelta() { const n = performance.now(); const d = (n - this.last) / 1000; this.last = n; this.elapsedTime += d; return d; },
};
let stepStart = 0;

const xrayBtn = document.getElementById('xray-toggle');
function setManualXray(on) {
  manualXray = on;
  if (!xrayBtn) return;
  xrayBtn.setAttribute('aria-pressed', String(on));
  xrayBtn.textContent = on ? 'Close the machine' : 'See inside the machine';
}
xrayBtn?.addEventListener('click', () => setManualXray(!manualXray));

const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    const el = e.target;
    currentView = el.dataset.view;
    activeStep = el.dataset.step ? Number(el.dataset.step) : null;
    document.querySelectorAll('.step').forEach((s) => s.classList.toggle('active', s === el));
    stepStart = clock.elapsedTime;
    if (currentView !== 'hero') setManualXray(false);
  }
}, { rootMargin: '-45% 0px -45% 0px' });
document.querySelectorAll('[data-view]').forEach((el) => io.observe(el));

// ------------------------------------------------------------------ drag to rotate
let yaw = 0, yawVel = 0, dragging = false, lastX = 0;
canvas.addEventListener('pointerdown', (e) => {
  dragging = true; lastX = e.clientX; canvas.classList.add('dragging');
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX; lastX = e.clientX;
  yawVel = dx * 0.006;
  yaw += yawVel;
});
const endDrag = () => { dragging = false; canvas.classList.remove('dragging'); };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

// ------------------------------------------------------------------ resize + loop
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

let firstFrame = true;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;

  let t;
  if (activeStep && SEGMENTS[activeStep]) {
    const [a, b] = SEGMENTS[activeStep];
    t = Math.min(a + ((time - stepStart) % (b - a + 0.8)), b - 0.001);
  } else {
    t = reduceMotion ? 9.95 : time % CYCLE;
  }
  applyCycle(t, reduceMotion ? 0 : time);

  const shift = targetFor(currentView);
  const k = 1 - Math.pow(0.04, dt);
  camPos.lerp(tmpPos, k);
  camLook.lerp(tmpLook, k);
  camShift += (shift - camShift) * k;
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  const w = window.innerWidth, h = window.innerHeight;
  camera.setViewOffset(w, h, -camShift * w, 0, w, h);

  const xrayTarget = currentView === 'hero' && manualXray ? 1 : (VIEWS[currentView]?.xray ?? 0);
  xray += (xrayTarget - xray) * k;
  applyXray(xray);

  if (!dragging) {
    yaw += yawVel; yawVel *= 0.92;
    const home = currentView === 'hero' && !reduceMotion ? Math.sin(time * 0.35) * 0.25 : 0;
    yaw += (home - yaw) * (activeStep ? 0.06 : 0.015);
  }
  machine.rotation.y = yaw;
  dust.rotation.y = time * 0.02;
  ring.material.opacity = 0.25 + 0.1 * Math.sin(time * 2);

  renderer.render(scene, camera);
  if (firstFrame) {
    firstFrame = false;
    document.getElementById('loader')?.classList.add('hidden');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();
