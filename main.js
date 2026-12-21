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

// parts visitors can click in the inside view (see FOCUS below)
const pickables = [];
function tagged(key, ...objs) {
  for (const o of objs) {
    o.traverse((m) => { if (m.isMesh) { m.userData.focus = key; pickables.push(m); } });
    machine.add(o);
  }
}


const W = 0.62, FRONT = 0.72, BACK = -0.72, TOP = 3.6, BASE = 0.14, SKIN = 0.025;
const BAY = { x0: -0.24, x1: 0.24, y0: 1.62, y1: 2.12, z: 0.42 };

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

// 21.5" touchscreen — interactive: visitors tap a drink, options, then "Scan to pay"
// sel holds the customer's choices; screenState is menu | qr | paid | making | ready
const sel = { flavour: 1, hot: 0, strong: 0, large: 1 };
let screenState = 'menu';
const summary = () => `${FLAVOURS[sel.flavour].name} · ${sel.hot ? 'Hot' : 'Cold'} · ${sel.strong ? 'Strong' : 'Regular'} · ${sel.large ? 'Large' : 'Regular size'}`;

// hit areas on the 1024×576 screen canvas
const HIT = {
  tile: (i) => [40 + (i % 3) * 205, 140 + Math.floor(i / 3) * 190, 190, 172],
  opt: (row, j) => [708 + j * 134, 184 + row * 98, 124, 48],
  pay: [708, 462, 248, 56],
  confirm: [600, 380, 360, 60],
  back: [600, 460, 360, 52],
};
const inRect = (x, y, [rx, ry, rw, rh]) => x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;

function drawQR(ctx, ox, oy, size) {
  // decorative QR-style pattern for the demo (not a real payment code)
  const n = 25, s = size / n; let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  ctx.fillStyle = '#0b0d10';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (rnd() > 0.5) ctx.fillRect(ox + x * s, oy + y * s, s + 0.5, s + 0.5);
  for (const [fx, fy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(ox + (fx - 1) * s, oy + (fy - 1) * s, 9 * s, 9 * s);
    ctx.fillStyle = '#0b0d10'; ctx.fillRect(ox + fx * s, oy + fy * s, 7 * s, 7 * s);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(ox + (fx + 1) * s, oy + (fy + 1) * s, 5 * s, 5 * s);
    ctx.fillStyle = '#0b0d10'; ctx.fillRect(ox + (fx + 2) * s, oy + (fy + 2) * s, 3 * s, 3 * s);
  }
}

function button(ctx, [x, y, w, h], label, primary) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = primary ? '#c6ff3d' : 'rgba(255,255,255,.08)'; ctx.fill();
  ctx.fillStyle = primary ? '#11140a' : '#f1efe9'; ctx.font = '700 22px "Inter", sans-serif';
  ctx.textAlign = 'center'; ctx.fillText(label, x + w / 2, y + h / 2 + 8); ctx.textAlign = 'left';
}

const screenTex = canvasTexture(1024, 576, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#14181d'); g.addColorStop(1, '#090b0d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const f = FLAVOURS[sel.flavour];
  if (screenState === 'menu') {
    ctx.fillStyle = '#c6ff3d'; ctx.font = '600 22px "Space Grotesk", sans-serif';
    ctx.fillText('FRESH PROTEIN SHAKES', 40, 52);
    ctx.fillStyle = '#f1efe9'; ctx.font = '700 44px "Space Grotesk", sans-serif';
    ctx.fillText('Pick your drink', 40, 104);
    FLAVOURS.forEach((fl, i) => {
      const [x, y, tw, th] = HIT.tile(i);
      roundRect(ctx, x, y, tw, th, 20);
      ctx.fillStyle = i === sel.flavour ? 'rgba(198,255,61,.14)' : 'rgba(255,255,255,.05)'; ctx.fill();
      if (i === sel.flavour) { ctx.strokeStyle = '#c6ff3d'; ctx.lineWidth = 4; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(x + 95, y + 64, 40, 0, Math.PI * 2); ctx.fillStyle = hex(fl.shake); ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f1efe9'; ctx.font = '600 24px "Inter", sans-serif'; ctx.fillText(fl.name, x + 95, y + 136);
      ctx.fillStyle = '#a3a6ad'; ctx.font = '400 17px "Inter", sans-serif'; ctx.fillText('Hot · Cold', x + 95, y + 160);
      ctx.textAlign = 'left';
    });
    roundRect(ctx, 680, 40, 304, 496, 24); ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.fill();
    ctx.fillStyle = '#f1efe9'; ctx.font = '700 30px "Space Grotesk", sans-serif'; ctx.fillText(f.name, 708, 92);
    ctx.fillStyle = '#a3a6ad'; ctx.font = '400 19px "Inter", sans-serif'; ctx.fillText('Customise your drink', 708, 124);
    [['Temperature', 'Cold', 'Hot', sel.hot], ['Strength', 'Regular', 'Strong', sel.strong], ['Quantity', 'Regular', 'Large', sel.large]]
      .forEach(([label, a, b, s], row) => {
        ctx.fillStyle = '#a3a6ad'; ctx.font = '500 17px "Inter", sans-serif'; ctx.fillText(label, 708, 170 + row * 98);
        [a, b].forEach((txt, j) => {
          const [x, y, bw, bh] = HIT.opt(row, j);
          roundRect(ctx, x, y, bw, bh, 24);
          ctx.fillStyle = j === s ? '#c6ff3d' : 'rgba(255,255,255,.07)'; ctx.fill();
          ctx.fillStyle = j === s ? '#11140a' : '#f1efe9'; ctx.font = '600 19px "Inter", sans-serif';
          ctx.textAlign = 'center'; ctx.fillText(txt, x + bw / 2, y + 31); ctx.textAlign = 'left';
        });
      });
    button(ctx, HIT.pay, 'Scan to pay', true);
  } else if (screenState === 'qr') {
    // Paytm / UPI QR shown on the screen itself
    ctx.fillStyle = '#ffffff'; roundRect(ctx, 60, 48, 440, 480, 28); ctx.fill();
    ctx.fillStyle = '#0b2a5b'; ctx.font = '700 28px "Inter", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Scan with Paytm', 280, 96);
    ctx.fillStyle = '#54606e'; ctx.font = '500 20px "Inter", sans-serif';
    ctx.fillText('or any UPI app', 280, 124);
    drawQR(ctx, 130, 150, 300);
    ctx.fillStyle = '#54606e'; ctx.font = '500 18px "Inter", sans-serif';
    ctx.fillText('Demo QR · not a real payment code', 280, 496);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c6ff3d'; ctx.font = '600 22px "Space Grotesk", sans-serif'; ctx.fillText('YOUR ORDER', 600, 96);
    ctx.fillStyle = '#f1efe9'; ctx.font = '700 40px "Space Grotesk", sans-serif'; ctx.fillText(f.name, 600, 148);
    ctx.fillStyle = '#a3a6ad'; ctx.font = '400 22px "Inter", sans-serif';
    [sel.hot ? 'Hot' : 'Cold', sel.strong ? 'Strong' : 'Regular strength', sel.large ? 'Large' : 'Regular size']
      .forEach((txt, i) => ctx.fillText('• ' + txt, 600, 200 + i * 36));
    ctx.fillText('Scan the code to pay.', 600, 340);
    button(ctx, HIT.confirm, 'Tap to simulate payment', true);
    button(ctx, HIT.back, '← Change order', false);
  } else {
    const paid = screenState === 'paid', ready = screenState === 'ready';
    ctx.textAlign = 'center';
    ctx.beginPath(); ctx.arc(w / 2, 220, 74, 0, Math.PI * 2);
    ctx.fillStyle = paid || ready ? 'rgba(198,255,61,.15)' : 'rgba(255,255,255,.06)'; ctx.fill();
    ctx.strokeStyle = '#c6ff3d'; ctx.lineWidth = 8; ctx.beginPath();
    if (paid || ready) { ctx.moveTo(w / 2 - 34, 222); ctx.lineTo(w / 2 - 8, 248); ctx.lineTo(w / 2 + 38, 196); }
    else ctx.arc(w / 2, 220, 50, -1.2, 2.4);
    ctx.stroke();
    ctx.fillStyle = '#f1efe9'; ctx.font = '700 46px "Space Grotesk", sans-serif';
    ctx.fillText(paid ? 'Payment received' : ready ? 'Your shake is ready' : 'Preparing your shake', w / 2, 360);
    ctx.fillStyle = '#a3a6ad'; ctx.font = '400 24px "Inter", sans-serif';
    ctx.fillText(ready ? 'Please collect from the dispense area' : summary(), w / 2, 404);
    ctx.textAlign = 'left';
  }
});
const bezel = boxFrom([-0.51, 2.68, FRONT], [0.51, 3.28, FRONT + 0.004], fadeable(new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.3 }), 1, false));
bezel.renderOrder = 1;
front.add(bezel);
const screenMesh = decal(screenTex, 0.96, 0.54, 0, 2.98, FRONT + 0.006);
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

// ------------------------------------------------------------------ dispense area (right of centre, cup tube directly above it)
const CX = (BAY.x0 + BAY.x1) / 2;
[
  boxFrom([BAY.x0, BAY.y0, BAY.z], [BAY.x1, BAY.y1, BAY.z + 0.01], mat.inner),
  // ceiling with a slot where the cup drops through
  boxFrom([BAY.x0, BAY.y1 - 0.01, BAY.z], [CX - 0.09, BAY.y1, FRONT - 0.02], mat.inner),
  boxFrom([CX + 0.09, BAY.y1 - 0.01, BAY.z], [BAY.x1, BAY.y1, FRONT - 0.02], mat.inner),
  boxFrom([CX - 0.09, BAY.y1 - 0.01, BAY.z], [CX + 0.09, BAY.y1, 0.47], mat.inner),
  boxFrom([CX - 0.09, BAY.y1 - 0.01, 0.65], [CX + 0.09, BAY.y1, FRONT - 0.02], mat.inner),
  boxFrom([BAY.x0, BAY.y0, BAY.z], [BAY.x0 + 0.01, BAY.y1, FRONT - 0.02], mat.inner),
  boxFrom([BAY.x1 - 0.01, BAY.y0, BAY.z], [BAY.x1, BAY.y1, FRONT - 0.02], mat.inner),
  boxFrom([BAY.x0, BAY.y0, BAY.z], [BAY.x1, BAY.y0 + 0.02, FRONT - 0.02], mat.steel),
  boxFrom([BAY.x0 + 0.02, BAY.y1 - 0.02, FRONT - 0.06], [BAY.x1 - 0.02, BAY.y1 - 0.01, FRONT - 0.04], mat.accent),
  // black dispense housing behind and below the bay (as in the photos)
  boxFrom([BAY.x0 - 0.02, 1.45, 0.2], [BAY.x1 + 0.02, BAY.y1 + 0.02, BAY.z], mat.body),
  boxFrom([BAY.x0 - 0.02, 1.45, BAY.z], [BAY.x1 + 0.02, BAY.y0, FRONT - 0.03], mat.body),
].forEach((m) => tagged('cupdrop', m));
const bayLight = new THREE.PointLight(ACCENT, 0.3, 0.9, 1.5);
bayLight.position.set(CX, 2.05, 0.62);
machine.add(bayLight);

// automatic glass door — slides up behind the panel
const doorGroup = new THREE.Group();
const door = new THREE.Mesh(new THREE.PlaneGeometry(BAY.x1 - BAY.x0, BAY.y1 - BAY.y0), mat.glass);
door.position.set(CX, (BAY.y0 + BAY.y1) / 2, FRONT - 0.03);
door.renderOrder = 5;
doorGroup.add(door, boxFrom([BAY.x0, BAY.y0 + 0.02, FRONT - 0.035], [BAY.x1, BAY.y0 + 0.035, FRONT - 0.025], mat.steel));
machine.add(doorGroup);

// ------------------------------------------------------------------ internals (left: canisters + mixing cups; right: cup tube)
const funnelMat = new THREE.MeshStandardMaterial({
  color: 0x8d939b, roughness: 0.45, metalness: 0.1, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide,
});
const greyMat = new THREE.MeshStandardMaterial({ color: 0x8d939b, roughness: 0.5, metalness: 0.1 });
const canMatW = new THREE.MeshStandardMaterial({
  color: 0xeef2f6, roughness: 0.35, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide,
});

// mounting panel and canister shelf
const SHELF_Y = 2.86;
machine.add(boxFrom([-W + SKIN, 1.45, -0.05], [W - SKIN, SHELF_Y, -0.03], mat.inner));
machine.add(boxFrom([-W + SKIN, SHELF_Y - 0.05, -0.62], [W - SKIN, SHELF_Y, 0.02], mat.body));

// two rocker switches at the bottom left of the panel: machine power and the Android screen
const SW = { y: 1.62, z: -0.03 };
const switches = [['POWER', -0.55], ['SCREEN', -0.45]].map(([name, x]) => {
  const plate = boxFrom([x - 0.04, SW.y - 0.07, SW.z], [x + 0.04, SW.y + 0.05, SW.z + 0.012], mat.rubber);
  const rockerMat = new THREE.MeshStandardMaterial({ color: 0xc22a2a, emissive: 0xff3b2f, emissiveIntensity: 0, roughness: 0.4 });
  const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.05, 0.018), rockerMat);
  rocker.position.set(x, SW.y + 0.005, SW.z + 0.02);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.022), new THREE.MeshBasicMaterial({
    map: canvasTexture(200, 60, (ctx, w) => {
      ctx.clearRect(0, 0, w, 60);
      ctx.fillStyle = '#ffffff'; ctx.font = '700 34px "Inter", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(name, w / 2, 42);
    }), transparent: true, toneMapped: false,
  }));
  label.position.set(x, SW.y - 0.045, SW.z + 0.0135);
  tagged('switches', plate, rocker);
  machine.add(label);
  return { rocker, rockerMat };
});
function setSwitches(on) {
  switches.forEach(({ rocker, rockerMat }, i) => {
    const v = on[i] ? 1 : 0;
    rocker.rotation.x = v ? -0.35 : 0.35;
    rockerMat.emissiveIntensity = v ? 1.6 : 0;
  });
}
setSwitches([1, 1]);

// six tall, flat premix canisters on the shelf
const CAN = { y0: SHELF_Y, y1: 3.48, z: -0.3, w: 0.085, d: 0.36 };
const canX = (i) => -0.5 + i * 0.2;
const FUN = { z: 0.06, top: 2.78, mid: 2.71, bot: 2.64, r: 0.05 }; // mixing cup under each canister
const canisters = FLAVOURS.map((f, i) => {
  const x = canX(i);
  const powder = new THREE.Mesh(new THREE.BoxGeometry(CAN.w - 0.016, 1, CAN.d - 0.02), new THREE.MeshStandardMaterial({ color: f.powder, roughness: 1 }));
  powder.position.set(x, 0, CAN.z);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.03), new THREE.MeshBasicMaterial({
    map: canvasTexture(256, 72, (ctx, w) => {
      ctx.clearRect(0, 0, w, 72);
      ctx.fillStyle = '#ffffff'; ctx.font = '700 30px "Inter", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(f.name.toUpperCase(), w / 2, 48);
    }), transparent: true, toneMapped: false,
  }));
  label.position.set(x, CAN.y1 + 0.04, CAN.z + CAN.d / 2);
  // outlet spout from the canister's front down into its mixing cup
  const spoutArm = boxFrom([x - 0.014, SHELF_Y + 0.005, CAN.z + CAN.d / 2], [x + 0.014, SHELF_Y + 0.04, FUN.z + 0.01], canMatW);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.011, 0.08, 12), canMatW);
  spout.position.set(x, SHELF_Y - 0.01, FUN.z);
  // grey mixing cup: cylinder on top, cone below, elbow outlet
  const fTop = new THREE.Mesh(new THREE.CylinderGeometry(FUN.r, FUN.r, FUN.top - FUN.mid, 28, 1, true), funnelMat);
  fTop.position.set(x, (FUN.top + FUN.mid) / 2, FUN.z);
  const fCone = new THREE.Mesh(new THREE.CylinderGeometry(FUN.r, 0.016, FUN.mid - FUN.bot, 28, 1, true), funnelMat);
  fCone.position.set(x, (FUN.mid + FUN.bot) / 2, FUN.z);
  const fRim = new THREE.Mesh(new THREE.TorusGeometry(FUN.r, 0.005, 6, 28), greyMat);
  fRim.rotation.x = Math.PI / 2;
  fRim.position.set(x, FUN.top, FUN.z);
  const bracket = boxFrom([x - 0.02, FUN.mid - 0.02, -0.03], [x + 0.02, FUN.mid + 0.02, FUN.z - FUN.r + 0.004], greyMat);
  tagged('canisters', boxFrom([x - CAN.w / 2, CAN.y0, CAN.z - CAN.d / 2], [x + CAN.w / 2, CAN.y1, CAN.z + CAN.d / 2], canMatW), powder, spoutArm, spout);
  tagged('mix', fTop, fCone, fRim, bracket);
  machine.add(label);
  return { powder, fill: 0.9 - ((i * 37) % 5) * 0.1 };
});
function setFill(c, f) {
  const h = (CAN.y1 - CAN.y0 - 0.02) * f;
  c.powder.scale.y = Math.max(h, 0.001);
  c.powder.position.y = CAN.y0 + 0.01 + h / 2;
}

// liquid inside the active mixing cup: calm surface or a spinning cyclone vortex
const BOWL = { x: canX(sel.flavour), z: FUN.z, y0: FUN.mid, y1: FUN.top - 0.006, r: FUN.r };
const bowlH = BOWL.y1 - BOWL.y0;
const swirlTex = canvasTexture(256, 256, (ctx, w, h) => {
  ctx.fillStyle = hex(FLAVOURS[sel.flavour].shake); ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 7;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    for (let a = 0; a < 9; a += 0.1) {
      const r = a * 13, ang = a + (k * Math.PI) / 2;
      ctx.lineTo(w / 2 + Math.cos(ang) * r, h / 2 + Math.sin(ang) * r);
    }
    ctx.stroke();
  }
});
swirlTex.wrapS = swirlTex.wrapT = THREE.RepeatWrapping;
const bowlLiquidSide = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
const bowlLiquidTop = new THREE.MeshStandardMaterial({ map: swirlTex, roughness: 0.25 });
const vortexMat = new THREE.MeshStandardMaterial({ map: swirlTex, roughness: 0.25, side: THREE.DoubleSide });
const R = BOWL.r - 0.004;
const calm = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1, 32), [bowlLiquidSide, bowlLiquidTop, bowlLiquidSide]);
calm.position.y = 0.5;
const vortex = new THREE.Mesh(new THREE.LatheGeometry([
  new THREE.Vector2(0.001, 0), new THREE.Vector2(R, 0), new THREE.Vector2(R, 1),
  new THREE.Vector2(R * 0.8, 0.9), new THREE.Vector2(R * 0.55, 0.7), new THREE.Vector2(R * 0.3, 0.45),
  new THREE.Vector2(R * 0.12, 0.25), new THREE.Vector2(0.001, 0.15),
], 32), vortexMat);
const bowlLiquid = new THREE.Group();
bowlLiquid.add(calm, vortex);
bowlLiquid.position.set(BOWL.x, BOWL.y0, BOWL.z);
machine.add(bowlLiquid);
function moveMixCup(i) {
  BOWL.x = canX(i);
  bowlLiquid.position.x = BOWL.x;
  rinseLight.position.x = BOWL.x;
}

// powder path: spout → mixing cup
const powderCurves = FLAVOURS.map((_, i) => new THREE.LineCurve3(
  new THREE.Vector3(canX(i), SHELF_Y - 0.05, FUN.z), new THREE.Vector3(canX(i), FUN.mid + 0.01, FUN.z),
));

// clear drink tubes: each mixing cup → one connector block → nozzle above the cup
const MAN = new THREE.Vector3(0, 2.02, FUN.z);
machine.add(boxFrom([MAN.x - 0.045, MAN.y - 0.04, FUN.z - 0.04], [MAN.x + 0.045, MAN.y + 0.03, FUN.z + 0.03], mat.rubber));
const NOZ = { x: CX - 0.04, y: BAY.y1 - 0.02, z: 0.56 };
const tubeMat = new THREE.MeshStandardMaterial({ color: 0xf2f6f8, roughness: 0.2, transparent: true, opacity: 0.5 });
const toNozzle = [
  new THREE.Vector3(MAN.x, MAN.y - 0.05, FUN.z + 0.02), new THREE.Vector3(MAN.x + 0.12, 2.0, 0.18),
  new THREE.Vector3(CX + 0.2, 2.2, 0.4), new THREE.Vector3(CX + 0.1, 2.18, NOZ.z), new THREE.Vector3(NOZ.x, BAY.y1 + 0.02, NOZ.z),
];
machine.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(toNozzle), 48, 0.012, 8), tubeMat));
const drinkCurves = FLAVOURS.map((_, i) => {
  const x = canX(i);
  const top = [
    new THREE.Vector3(x, FUN.bot - 0.01, FUN.z), new THREE.Vector3(x, FUN.bot - 0.07, FUN.z + 0.03),
    new THREE.Vector3(x + (MAN.x - x) * 0.5, 2.3, FUN.z + 0.03), new THREE.Vector3(MAN.x + (x - MAN.x) * 0.08, MAN.y + 0.04, FUN.z),
  ];
  machine.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(top), 32, 0.009, 8), tubeMat));
  return new THREE.CatmullRomCurve3([...top, ...toNozzle]);
});
const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.014, 0.05, 16), mat.steel);
nozzle.position.set(NOZ.x, NOZ.y, NOZ.z);
machine.add(nozzle);

// water: two 25 L clear jars at the bottom (≈50 L) → pipe up the left wall → rail feeding every mixing cup
const jarMat = new THREE.MeshStandardMaterial({ color: 0xdbeefa, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
const jarWater = new THREE.MeshStandardMaterial({ color: 0x9fd2f2, roughness: 0.1, transparent: true, opacity: 0.45, depthWrite: false });
const capMat = new THREE.MeshStandardMaterial({ color: 0x1f6fd0, roughness: 0.4 });
const canLabelTex = canvasTexture(200, 80, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff'; ctx.font = '700 44px "Space Grotesk", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('25 L', w / 2, 56);
});
const WATER_CANS = [-0.42, -0.12];
for (const x of WATER_CANS) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0), new THREE.Vector2(0.13, 0), new THREE.Vector2(0.135, 0.04), new THREE.Vector2(0.135, 0.4),
    new THREE.Vector2(0.11, 0.48), new THREE.Vector2(0.04, 0.53), new THREE.Vector2(0.035, 0.57),
  ], 32), jarMat);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.125, 0.36, 32), jarWater);
  water.position.y = 0.19;
  for (const y of [0.12, 0.22, 0.32]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.136, 0.006, 6, 32), jarMat);
    rib.rotation.x = Math.PI / 2; rib.position.y = y; g.add(rib);
  }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.04, 16), capMat);
  cap.position.y = 0.58;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.048), new THREE.MeshBasicMaterial({ map: canLabelTex, transparent: true, toneMapped: false }));
  label.position.set(0, 0.26, 0.14);
  g.add(body, water, cap, label);
  g.position.set(x, BASE + 0.02, 0.2);
  tagged('water', g);
}
// blue waste bucket with lid
const bucketMat = new THREE.MeshStandardMaterial({ color: 0x1e7fd8, roughness: 0.45 });
const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.34, 28), bucketMat);
bucket.position.set(0.3, BASE + 0.19, 0.2);
const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.02, 28), bucketMat);
lid.position.set(0.3, BASE + 0.37, 0.2);
const bucketLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.05), new THREE.MeshBasicMaterial({
  map: canvasTexture(240, 70, (ctx, w) => {
    ctx.clearRect(0, 0, w, 70);
    ctx.fillStyle = '#ffffff'; ctx.font = '700 34px "Inter", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('WASTE', w / 2, 48);
  }), transparent: true, toneMapped: false,
}));
bucketLabel.position.set(0.3, BASE + 0.2, 0.33);
tagged('waste', bucket, lid);
machine.add(bucketLabel);

const pipeMat = new THREE.MeshStandardMaterial({ color: 0x8cc8f5, roughness: 0.25, transparent: true, opacity: 0.75 });
const supply = [
  new THREE.Vector3(WATER_CANS[1], BASE + 0.62, 0.2), new THREE.Vector3(-0.3, BASE + 0.74, 0.28),
  new THREE.Vector3(-0.55, 1.0, 0.3), new THREE.Vector3(-0.57, 1.9, 0.2), new THREE.Vector3(-0.57, 2.6, 0.13),
  new THREE.Vector3(-0.57, FUN.top + 0.05, 0.12),
];
machine.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(supply), 64, 0.012, 8), pipeMat));
machine.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
  new THREE.Vector3(WATER_CANS[0], BASE + 0.62, 0.2), new THREE.Vector3(-0.36, BASE + 0.72, 0.26), new THREE.Vector3(-0.3, BASE + 0.74, 0.28),
]), 16, 0.012, 8), pipeMat));
const RAIL_Y = FUN.top + 0.05, RAIL_Z = 0.12;
machine.add(boxFrom([-0.575, RAIL_Y - 0.008, RAIL_Z - 0.008], [canX(5) + 0.05, RAIL_Y + 0.008, RAIL_Z + 0.008], mat.steel));
// water enters each mixing cup at an angle (tangentially) — that is what spins the cyclone
const inletAt = (x) => new THREE.Vector3(x + FUN.r * 0.75, FUN.top - 0.012, FUN.z + FUN.r * 0.5);
FLAVOURS.forEach((_, i) => {
  const x = canX(i);
  machine.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(x + 0.04, RAIL_Y, RAIL_Z), new THREE.Vector3(x + 0.05, FUN.top + 0.02, FUN.z + 0.06), inletAt(x),
  ]), 12, 0.006, 6), mat.steel));
});
const waterCurves = FLAVOURS.map((_, i) => new THREE.CatmullRomCurve3([
  ...supply, new THREE.Vector3(canX(i) + 0.04, RAIL_Y, RAIL_Z), new THREE.Vector3(canX(i) + 0.05, FUN.top + 0.02, FUN.z + 0.06), inletAt(canX(i)),
]));
const drainCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(CX + 0.15, BAY.y0, 0.5), new THREE.Vector3(0.38, 1.3, 0.3), new THREE.Vector3(0.3, BASE + 0.4, 0.2),
]);
machine.add(new THREE.Mesh(new THREE.TubeGeometry(drainCurve, 24, 0.01, 8), mat.tube));

// tall clear cup tube on the round cup dispenser, directly above the dispense area
const TOWER = { x: CX, z: 0.56, y0: BAY.y1 + 0.12, y1: 2.66, r: 0.085 };
const tower = new THREE.Mesh(new THREE.CylinderGeometry(TOWER.r, TOWER.r, TOWER.y1 - TOWER.y0, 32, 1, true), mat.plastic);
tower.position.set(TOWER.x, (TOWER.y0 + TOWER.y1) / 2, TOWER.z);
const CUP_H = 0.24;
const cupGeo = new THREE.LatheGeometry([
  new THREE.Vector2(0, 0), new THREE.Vector2(0.055, 0), new THREE.Vector2(0.075, CUP_H), new THREE.Vector2(0.079, CUP_H),
], 32);
for (let i = 0; i < 4; i++) {
  const c = new THREE.Mesh(cupGeo, mat.cupStack);
  c.position.set(TOWER.x, TOWER.y0 + 0.01 + i * 0.05, TOWER.z);
  machine.add(c);
}
const dispenser = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.11, 36, 1, true), greyMat);
dispenser.position.set(TOWER.x, BAY.y1 + 0.065, TOWER.z);
const dispenserTop = new THREE.Mesh(new THREE.RingGeometry(TOWER.r, 0.14, 36), greyMat);
dispenserTop.rotation.x = -Math.PI / 2;
dispenserTop.position.set(TOWER.x, BAY.y1 + 0.12, TOWER.z);
const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 32, 1, true), greyMat);
collar.position.set(TOWER.x, TOWER.y0 + 0.04, TOWER.z);
const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.141, 0.008, 8, 36), mat.accent);
collarRing.rotation.x = Math.PI / 2;
collarRing.position.set(TOWER.x, BAY.y1 + 0.12, TOWER.z);
// steel guide rods beside the tube
const rodA = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 8), mat.steel);
rodA.position.set(TOWER.x + 0.17, BAY.y1 + 0.27, TOWER.z - 0.12);
tagged('cupdrop', tower, dispenser, dispenserTop, collar, collarRing, rodA);

// the demo cup
const cup = new THREE.Group();
const cupShell = new THREE.Mesh(cupGeo, mat.cup);
cupShell.renderOrder = 3;
const cupLiquidMat = new THREE.MeshStandardMaterial({ color: FLAVOURS[sel.flavour].shake, roughness: 0.3 });
const cupLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.073, 0.054, 1, 32), cupLiquidMat);
cup.add(cupShell, cupLiquid);
machine.add(cup);
const pourStream = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 1, 10), cupLiquidMat);
pourStream.position.set(NOZ.x, 0, NOZ.z);
machine.add(pourStream);

// particles: premix powder, water flow, drink flow, swirl, hot rinse, drain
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
const powderP = particles(FLAVOURS[sel.flavour].powder, null, 0.006);
const waterP = particles(0x9fdcff, COLD, 0.007);
const rinseP = particles(0xffd2b8, HOT, 0.005);
const swirlP = particles(0xffffff, null, 0.004);
const drainP = particles(0xbfe4ff, COLD, 0.007);
const drinkP = particles(FLAVOURS[sel.flavour].shake, null, 0.008);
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
const rinseLight = new THREE.PointLight(HOT, 0, 0.8, 1.5);
rinseLight.position.set(BOWL.x, BOWL.y1 + 0.08, BOWL.z + 0.1);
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
const shakeCol = new THREE.Color(FLAVOURS[sel.flavour].shake);
const CUP_FLOOR = BAY.y0 + 0.02;
const CUP_START_Y = BAY.y1 + 0.02;

function setScreen(state) {
  if (state !== screenState) { screenState = state; screenTex.redraw(); }
}
function applyFlavour(i) {
  sel.flavour = i;
  shakeCol.set(FLAVOURS[i].shake);
  cupLiquidMat.color.set(FLAVOURS[i].shake);
  powderP.material.color.set(FLAVOURS[i].powder);
  drinkP.material.color.set(FLAVOURS[i].shake);
  swirlTex.redraw();
  moveMixCup(i);
}

function applyCycle(t, time, driveScreen, glow) {
  // 1 select · 2 scan to pay (QR on the screen)
  screenGlowMat.userData.base = glow && t < 2 ? 0.3 + 0.2 * Math.sin(time * 6) : 0;
  if (driveScreen) setScreen(t < 2 ? 'menu' : t < 2.9 ? 'qr' : t < 3.8 ? 'paid' : t < 10 ? 'making' : 'ready');

  // 3 cup drops straight down from the stack above into the dispense area
  const drop = ramp(t, 3.6, 4.3);
  cup.visible = t >= 3.6;
  cup.position.set(TOWER.x, CUP_START_Y + (CUP_FLOOR - CUP_START_Y) * drop * drop, TOWER.z);
  cup.rotation.z = drop < 1 ? Math.sin(drop * Math.PI) * 0.06 : 0;

  // 4 premix dosing + water
  canisters.forEach((c, i) => setFill(c, i === sel.flavour ? c.fill - 0.12 * ease(ramp(t, 5, 6.5)) : c.fill));
  powderP.visible = t >= 5 && t < 6.6;
  if (powderP.visible) flowAlong(powderP, powderCurves[sel.flavour], time, 1.6, 0.012);
  waterP.visible = t >= 5.8 && t < 7.4;
  if (waterP.visible) {
    waterP.material.color.set(sel.hot ? 0xffc2a0 : 0x9fdcff);
    waterP.material.emissive.set(sel.hot ? HOT : COLD);
    flowAlong(waterP, waterCurves[sel.flavour], time, 0.35, 0.004);
  }

  const level = clamp01(0.25 * ramp(t, 5.2, 6.6) + 0.65 * ease(ramp(t, 5.9, 7.4)) - 0.9 * ease(ramp(t, 8.2, 9.9)));
  bowlLiquid.visible = level > 0.02;
  bowlLiquid.scale.set(1, Math.max(level * bowlH, 0.001), 1);
  const mix = t < 5.9 ? 1 : t < 7.5 ? 0.3 : 0.3 + 0.7 * ease(ramp(t, 7.5, 8.2));
  bowlLiquidSide.color.copy(waterCol).lerp(shakeCol, mix);
  bowlLiquidTop.color.setScalar(0.6 + 0.4 * mix);

  // 5 cyclone mixing + pour
  // cyclone: the water enters at an angle and spins into a vortex
  const spinning = t >= 6.2 && t < 9.9;
  vortex.visible = spinning;
  calm.visible = !spinning;
  vortexMat.color.copy(bowlLiquidSide.color).lerp(new THREE.Color(0xffffff), mix);
  bowlLiquid.rotation.y = spinning ? time * 16 : time * 0.4;
  swirlP.visible = spinning && level > 0.2;
  if (swirlP.visible) {
    swirlP.material.color.copy(bowlLiquidSide.color).offsetHSL(0, 0, 0.15);
    for (let i = 0; i < N; i++) {
      const [a, b, c] = seeds[i];
      const yy = c * level * 0.95;
      const ang = a * Math.PI * 2 + time * (10 + 6 * (1 - b));
      const r = (BOWL.r - 0.015) * (0.35 + 0.65 * b) * (0.6 + 0.4 * yy / Math.max(level, 0.01));
      dummy.position.set(BOWL.x + Math.cos(ang) * r, BOWL.y0 + yy * bowlH, BOWL.z + Math.sin(ang) * r);
      dummy.updateMatrix();
      swirlP.setMatrixAt(i, dummy.matrix);
    }
    swirlP.instanceMatrix.needsUpdate = true;
  }
  const fill = 0.85 * ease(ramp(t, 8.2, 9.9));
  cupLiquid.visible = fill > 0.01 && cup.visible;
  cupLiquid.scale.y = Math.max(fill * CUP_H, 0.001);
  cupLiquid.position.y = (fill * CUP_H) / 2 + 0.004;
  drinkP.visible = t >= 7.9 && t < 9.8;
  if (drinkP.visible) flowAlong(drinkP, drinkCurves[sel.flavour], time, 0.55, 0.004);
  pourStream.visible = t >= 8.2 && t < 9.9;
  if (pourStream.visible) {
    const top = BAY.y1 - 0.05, bottom = CUP_FLOOR + fill * CUP_H;
    pourStream.scale.y = top - bottom;
    pourStream.position.y = (top + bottom) / 2;
  }

  // 6 glass door opens + hot-water self-clean
  const open = ease(ramp(t, 10, 10.6)) * (1 - ease(ramp(t, 12.4, 12.9)));
  doorGroup.position.y = open * (BAY.y1 - BAY.y0 - 0.03);
  bayLight.intensity = t >= 4.3 ? 1.4 + open : 0.3;
  drainP.visible = t >= 10.6 && t < 12.9;
  if (drainP.visible) flowAlong(drainP, drainCurve, time, 0.8, 0.004);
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
  screen:  { pos: [0.9, 3.05, 3.4], look: [0, 2.9, 0.7], shift: 0.2, xray: 0 },
  cup:     { pos: [1.3, 2.7, 3.4], look: [0, 2.35, 0.5], shift: 0.2, xray: 1 },
  dose:    { pos: [0.9, 3.3, 3.0], look: [0, 2.85, -0.05], shift: 0.2, xray: 1 },
  mix:     () => ({ pos: [BOWL.x + 0.35, 3.0, 1.05], look: [BOWL.x, 2.68, 0.05], shift: 0.2, xray: 1 }),
  collect: { pos: [1.0, 2.1, 3.0], look: [0, 1.92, 0.55], shift: 0.2, xray: 0.8 },
  inside:  { pos: [-3.7, 2.6, 7.2], look: [0, 1.8, 0], shift: 0, xray: 1 },
  water:   { pos: [0.9, 1.15, 3.0], look: [-0.25, 0.5, 0.2], shift: 0.2, xray: 1 },
  waste:   { pos: [1.4, 1.0, 2.7], look: [0.28, 0.5, 0.2], shift: 0.2, xray: 1 },
  nozzle:  { pos: [0.7, 2.35, 1.9], look: [-0.04, 2.02, 0.5], shift: 0.2, xray: 1 },
  switches: { pos: [-0.15, 1.85, 1.3], look: [-0.5, 1.6, -0.02], shift: 0.2, xray: 1 },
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

const viewOf = (name) => { const v = VIEWS[name] ?? VIEWS.hero; return typeof v === 'function' ? v() : v; };
// visitor camera controls: zoom (+/−, pinch, ctrl+wheel) and tilt (drag up/down)
let userZoom = 1, userLift = 0;
const WIDE = new Set(['hero', 'wide', 'inside', 'side']);
const TAN = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
const dir = new THREE.Vector3();
function targetFor(name) {
  const v = viewOf(name);
  tmpPos.set(...v.pos);
  tmpLook.set(...v.look);
  const mobile = isMobile();
  let shift = mobile ? 0 : v.shift;
  dir.copy(tmpPos).sub(tmpLook);
  let dist = dir.length();
  dir.normalize();
  if (WIDE.has(name)) {
    // always fit the whole machine (about 3.6 tall, 1.3 wide) in the space it has on screen
    // free band on screen: below the menu bar, above the controls (phones: above the hero text)
    const h = window.innerHeight;
    const top = 78 / h;
    const bottom = mobile && name === 'hero' ? 0.62 : 1 - 92 / h;
    const availH = bottom - top;
    const centre = (top + bottom) / 2;
    const aspect = window.innerWidth / h;
    const availW = shift !== 0 ? 0.55 : 0.86;
    dist = Math.max(2.0 / (TAN * availH), 0.95 / (TAN * aspect * availW)) * 1.08;
    tmpLook.y = 1.8 - (0.5 - centre) * 2 * dist * TAN; // centre the machine in that band
  } else if (mobile) {
    // phones: keep the close-up in the top part of the screen, the text card sits below it
    const h = window.innerHeight;
    const top = 70 / h, bottom = 0.6;
    const centre = (top + bottom) / 2;
    dist *= 1.35;
    tmpLook.y -= (0.5 - centre) * 2 * dist * TAN;
  }
  dist *= userZoom;
  tmpPos.copy(tmpLook).addScaledVector(dir, dist);
  tmpPos.y += userLift;
  return shift;
}
function resetCamera() { userZoom = 1; userLift = 0; }
function zoomBy(f) { userZoom = THREE.MathUtils.clamp(userZoom * f, 0.35, 1.8); }
document.getElementById('zoom-in')?.addEventListener('click', () => zoomBy(1 / 1.25));
document.getElementById('zoom-out')?.addEventListener('click', () => zoomBy(1.25));
document.getElementById('zoom-fit')?.addEventListener('click', () => { resetCamera(); yaw = 0; yawVel = 0; if (focus) setFocus(null); });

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
const exploring = () => (manualXray || focus) && currentView === 'hero' && orderStart === null;
function setManualXray(on) {
  manualXray = on;
  if (!on && typeof setFocus === 'function' && focus) setFocus(null);
  if (!xrayBtn) return;
  xrayBtn.setAttribute('aria-pressed', String(on));
  xrayBtn.textContent = on ? 'Close the machine' : 'See inside the machine';
}
xrayBtn?.addEventListener('click', () => { orderView = false; if (mode === 'user' && orderStart === null) mode = 'auto'; resetCamera(); setManualXray(!manualXray); });
document.getElementById('order-btn')?.addEventListener('click', () => {
  setManualXray(false);
  resetCamera();
  if (orderStart === null) { mode = 'user'; screenState = 'menu'; screenTex.redraw(); }
  orderView = true;
});

const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    const el = e.target;
    currentView = el.dataset.view;
    activeStep = el.dataset.step ? Number(el.dataset.step) : null;
    document.body.classList.toggle('content-mode', el.dataset.content === '1');
    if (orderStart === null && mode === 'user') { mode = 'auto'; }
    if (focus) setFocus(null);
    document.querySelectorAll('.step').forEach((s) => s.classList.toggle('active', s === el));
    stepStart = clock.elapsedTime;
    if (currentView !== 'hero') setManualXray(false);
    resetCamera();
    orderView = false;
  }
}, { rootMargin: isMobile() ? '-70% 0px -28% 0px' : '-45% 0px -45% 0px' }); // phones: the active card is the one in the lower part
document.querySelectorAll('[data-view]').forEach((el) => io.observe(el));

// ------------------------------------------------------------------ touch the machine's screen to order
// mode 'auto' plays the demo; 'user' waits for the visitor's taps; an order plays the drink they chose
let mode = 'auto';
let orderView = false; // hero "Order a drink": camera on the touchscreen
let orderStart = null;
const ORDER_FROM = 2.9; // cycle time when payment is confirmed
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function screenPoint(e) {
  if (xray > 0.3) return null;
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObject(screenMesh, false)[0];
  return hit?.uv ? [hit.uv.x * 1024, (1 - hit.uv.y) * 576] : null;
}

function tapScreen(x, y) {
  if (orderStart !== null) return;
  if (mode === 'auto') { mode = 'user'; setScreen('menu'); screenTex.redraw(); }
  if (screenState === 'menu') {
    FLAVOURS.forEach((_, i) => { if (inRect(x, y, HIT.tile(i))) applyFlavour(i); });
    ['hot', 'strong', 'large'].forEach((k, row) => [0, 1].forEach((j) => { if (inRect(x, y, HIT.opt(row, j))) sel[k] = j; }));
    if (inRect(x, y, HIT.pay)) screenState = 'qr';
  } else if (screenState === 'qr') {
    if (inRect(x, y, HIT.back)) screenState = 'menu';
    else if (inRect(x, y, HIT.confirm)) { orderStart = clock.elapsedTime; screenState = 'paid'; }
  } else {
    screenState = 'menu';
  }
  screenTex.redraw();
}

// ------------------------------------------------------------------ explore inside: click a part to see it working
const FOCUS = {
  canisters: { view: 'dose', seg: [5, 6.8], at: () => [-0.3, 3.25, -0.1], title: 'Premix canisters',
    text: 'Six tall canisters on the top shelf hold the premix powder (1–1.5 kg each). For every drink, the right canister releases an exact dose through its spout into the mixing cup below.' },
  mix: { view: 'mix', seg: [5.6, 9.6], at: () => [BOWL.x, FUN.top + 0.01, FUN.z + FUN.r], title: 'Cyclone mixing cup', left: true,
    text: 'Each canister has its own grey mixing cup. The powder drops in, hot or cold water enters at an angle and spins into a cyclone vortex, and the mixed drink flows down the clear tube to the nozzle.' },
  cupdrop: { view: 'cup', seg: [3.4, 4.9], at: () => [TOWER.x, 2.5, TOWER.z + TOWER.r], title: 'Automatic cup drop',
    text: 'A tall clear tube holds the cups (100–120) directly above the dispense area. The round cup dispenser at its base releases one cup at a time, which drops straight down onto the tray.' },
  nozzle: { view: 'nozzle', seg: [7.8, 9.95], at: () => [NOZ.x, NOZ.y + 0.06, NOZ.z + 0.1], title: 'Nozzle',
    text: 'Separate from the mixing cups: the mixed drink travels from the cyclone mixer through the clear tubes and connector to the nozzle, which pours it straight into the cup below.' },
  switches: { view: 'switches', seg: [0, 0.1], at: () => [-0.5, SW.y + 0.07, SW.z + 0.03], title: 'Power & screen switches', short: 'Switches', left: true,
    text: 'Two switches at the bottom left inside the machine: one powers the whole machine, the other turns the Android touchscreen on and off. Service staff use them during refills and maintenance.' },
  dispense: { view: 'collect', seg: [3.5, 12.5], at: () => [CX, 1.78, 0.68], title: 'Dispense area',
    text: 'The drink arrives through the clear tubes and pours from the nozzle into the cup. When it is ready, the lit glass door opens automatically for the customer to collect.' },
  water: { view: 'water', seg: [5.6, 7.4], at: () => [-0.27, 0.66, 0.34], title: 'Water cans · 2 × 25 L', left: true,
    text: 'Two 25-litre water cans (about 50 litres) at the bottom supply the machine, so no water line is needed. The water is pumped up to the mixing cups and chilled or heated for each drink.' },
  waste: { view: 'waste', seg: [10.3, 12.9], at: () => [0.3, 0.56, 0.34], title: 'Waste-water bucket',
    text: 'Rinse water from the self-clean cycle and drips from the tray drain into the lidded bucket at the bottom, which is emptied during routine service.' },
};
let focus = null, focusStart = 0;
const exploreEl = document.getElementById('explore');
const hotspotsEl = document.getElementById('hotspots');
const cardTitle = document.getElementById('ex-title');
const cardText = document.getElementById('ex-text');
const cardClose = document.getElementById('ex-close');
const cardHint = document.getElementById('ex-hint');
const hotspotBtns = {};
if (hotspotsEl) {
  for (const [key, f] of Object.entries(FOCUS)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hotspot';
    b.innerHTML = '<span class="dot"></span><span class="lbl"></span>';
    b.querySelector('.lbl').textContent = f.short ?? f.title;
    if (f.left) b.classList.add('left');
    b.addEventListener('click', () => setFocus(key));
    hotspotsEl.appendChild(b);
    hotspotBtns[key] = b;
  }
}
function setFocus(key) {
  focus = key;
  userZoom = 1; userLift = 0;
  if (typeof setSwitches === 'function') setSwitches([1, 1]);
  focusStart = clock.elapsedTime;
  for (const [k, b] of Object.entries(hotspotBtns)) b.classList.toggle('on', k === key);
  if (!cardTitle) return;
  if (key) {
    cardTitle.textContent = FOCUS[key].title;
    cardText.textContent = FOCUS[key].text;
    cardHint.hidden = false;
    cardClose.hidden = true;
  } else {
    cardTitle.textContent = 'Explore inside';
    cardText.textContent = 'Tap any highlighted point, or the part itself, to see it working.';
    cardHint.hidden = true;
    cardClose.hidden = false;
    cardClose.textContent = 'Close the machine';
  }
}
cardClose?.addEventListener('click', () => setManualXray(false));
setFocus(null);
const hp = new THREE.Vector3();
function updateHotspots(show) {
  if (!exploreEl) return;
  exploreEl.hidden = !show;
  document.body.classList.toggle('exploring', show);
  if (!show) return;
  const r = canvas.getBoundingClientRect();
  for (const [key, f] of Object.entries(FOCUS)) {
    const b = hotspotBtns[key];
    hp.set(...f.at());
    machine.localToWorld(hp);
    hp.project(camera);
    const off = hp.z > 1 || Math.abs(hp.x) > 1.05 || Math.abs(hp.y) > 1.05;
    b.style.display = off ? 'none' : '';
    const tx = `translate(${r.left + (hp.x + 1) / 2 * r.width}px, ${r.top + (1 - hp.y) / 2 * r.height}px)`;
    b.style.transform = f.left ? `${tx} translateX(calc(-100% + 11px))` : tx;
  }
}
function pickPart(e) {
  if (xray < 0.6) return null;
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  return raycaster.intersectObjects(pickables, false)[0]?.object.userData.focus ?? null;
}

// ------------------------------------------------------------------ drag to rotate (a short tap = touch the screen)
let yaw = 0, yawVel = 0, dragging = false, lastX = 0, lastY = 0, downX = 0, downY = 0;
const pointers = new Map();
let pinchDist = 0;
canvas.addEventListener('pointerdown', (e) => {
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinchDist = Math.hypot(a[0] - b[0], a[1] - b[1]);
    dragging = false;
    return;
  }
  dragging = true; lastX = downX = e.clientX; lastY = downY = e.clientY; canvas.classList.add('dragging');
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinchDist > 0 && d > 0) zoomBy(pinchDist / d);
    pinchDist = d;
    return;
  }
  if (!dragging) {
    canvas.style.cursor = screenPoint(e) || (exploring() && pickPart(e)) ? 'pointer' : '';
    return;
  }
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  lastX = e.clientX; lastY = e.clientY;
  yawVel = dx * 0.006;
  yaw += yawVel;
  // mouse: drag up/down tilts the view (on touch, vertical swipes still scroll the page)
  if (e.pointerType === 'mouse') userLift = THREE.MathUtils.clamp(userLift + dy * 0.012, -2.5, 4);
});
const endDrag = (e) => {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinchDist = 0;
  dragging = false; canvas.classList.remove('dragging');
};
canvas.addEventListener('pointerup', (e) => {
  const wasPinch = pointers.size > 1;
  endDrag(e);
  if (wasPinch || Math.hypot(e.clientX - downX, e.clientY - downY) >= 8) return;
  const p = screenPoint(e);
  if (p) { yawVel = 0; tapScreen(...p); return; }
  if (exploring()) {
    const key = pickPart(e);
    if (key) { yawVel = 0; setFocus(key === focus ? null : key); return; }
  }
  // tapped outside: back to the wide view of the whole machine
  if (focus) setFocus(null);
  if (orderView && orderStart === null) { orderView = false; mode = 'auto'; }
  resetCamera();
});
canvas.addEventListener('pointercancel', endDrag);
// ctrl + wheel (and trackpad pinch) zooms; a plain wheel still scrolls the page
canvas.addEventListener('wheel', (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  zoomBy(Math.exp(e.deltaY * 0.01));
}, { passive: false });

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

  let t, view = currentView;
  if (orderStart !== null) {
    // the visitor's own order: follow it step by step
    t = ORDER_FROM + (time - orderStart);
    if (t >= CYCLE) { orderStart = null; mode = 'user'; screenState = 'menu'; screenTex.redraw(); t = 0; }
    else view = t < 3.6 ? 'screen' : t < 5 ? 'cup' : t < 7.5 ? 'dose' : t < 10 ? 'mix' : 'collect';
    applyCycle(t, time, orderStart !== null, false);
  } else if (focus === 'switches') {
    const ph = (time - focusStart) % 4;
    setSwitches([ph > 0.8 ? 1 : 0, ph > 1.8 ? 1 : 0]);
    view = 'switches';
    applyCycle(0, time, false, false);
  } else if (focus) {
    setSwitches([1, 1]);
    const [a, b] = FOCUS[focus].seg;
    t = Math.min(a + ((time - focusStart) % (b - a + 0.8)), b - 0.001);
    view = FOCUS[focus].view;
    applyCycle(t, time, false, false);
  } else if (mode === 'user') {
    if (orderView && currentView === 'hero') view = 'screen';
    applyCycle(0, time, false, false);
  } else {
    if (activeStep && SEGMENTS[activeStep]) {
      const [a, b] = SEGMENTS[activeStep];
      t = Math.min(a + ((time - stepStart) % (b - a + 0.8)), b - 0.001);
    } else {
      t = reduceMotion ? 9.95 : time % CYCLE;
    }
    applyCycle(t, reduceMotion ? 0 : time, true, true);
  }

  const shift = targetFor(view);
  const k = 1 - Math.pow(0.04, dt);
  camPos.lerp(tmpPos, k);
  camLook.lerp(tmpLook, k);
  camShift += (shift - camShift) * k;
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  const w = window.innerWidth, h = window.innerHeight;
  camera.setViewOffset(w, h, -camShift * w, 0, w, h);

  const xrayTarget = focus ? 1 : view === 'hero' && manualXray ? 1 : viewOf(view).xray;
  xray += (xrayTarget - xray) * k;
  applyXray(xray);

  if (!dragging) {
    yaw += yawVel; yawVel *= 0.92;
    const idle = view === 'hero' && mode === 'auto' && orderStart === null && !reduceMotion;
    const home = idle ? Math.sin(time * 0.35) * 0.25 : 0;
    yaw += (home - yaw) * (activeStep || orderStart !== null ? 0.06 : 0.015);
  }
  machine.rotation.y = yaw;
  dust.rotation.y = time * 0.02;
  ring.material.opacity = 0.25 + 0.1 * Math.sin(time * 2);

  renderer.render(scene, camera);
  updateHotspots(exploring() && xray > 0.75);
  if (firstFrame) {
    firstFrame = false;
    document.getElementById('loader')?.classList.add('hidden');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// test hook, only with ?debug in the URL: maps a point on the screen canvas to page coordinates
if (new URLSearchParams(location.search).has('debug')) {
  window.__bx = {
    screenToClient(px, py) {
      const v = new THREE.Vector3((px / 1024 - 0.5) * 0.96, (0.5 - py / 576) * 0.54, 0);
      screenMesh.localToWorld(v);
      v.project(camera);
      const r = canvas.getBoundingClientRect();
      return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height];
    },
    state: () => ({ screenState, mode, ordering: orderStart !== null, sel: { ...sel } }),
  };
}
