// The miniature Örnsköldsvik inside the globe: the colourful Utsikten tower, the wooden ski jump, the waterfront
// houses, the frozen bay with skaters, a campfire and a lot of snowy spruces.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const R = 3; // radius of the glass
export const G = -1.55; // height of the snow

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const std = (color: THREE.ColorRepresentation, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

const snowMat = std(0xf4f7ff, { roughness: 0.95 });

export function dotTexture(soft = 0.0): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35 + soft, 'rgba(255,255,255,0.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function facade(wall: string, cols: number, rows: number, seed: number, litChance = 0.4, win = '#26344d') {
  const cw = 28;
  const ch = 34;
  const w = cols * cw;
  const h = rows * ch;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const a = mk();
  const b = mk();
  const ca = a.getContext('2d')!;
  const cb = b.getContext('2d')!;
  ca.fillStyle = wall;
  ca.fillRect(0, 0, w, h);
  cb.fillStyle = '#000';
  cb.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const px = x * cw + 6;
      const py = y * ch + 7;
      const ww = cw - 12;
      const wh = ch - 16;
      const lit = r() < litChance;
      ca.fillStyle = lit ? '#ffd58a' : win;
      ca.fillRect(px, py, ww, wh);
      if (lit) {
        cb.fillStyle = '#ffb457';
        cb.fillRect(px, py, ww, wh);
      }
      ca.strokeStyle = 'rgba(255,255,255,0.3)';
      ca.lineWidth = 1.5;
      ca.strokeRect(px, py, ww, wh);
    }
  }
  const map = new THREE.CanvasTexture(a);
  const emissiveMap = new THREE.CanvasTexture(b);
  map.colorSpace = emissiveMap.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = emissiveMap.anisotropy = 4;
  return { map, emissiveMap };
}

function block(w: number, h: number, d: number, wall: string, cols: number, rows: number, seed: number, lit = 0.4) {
  const f = facade(wall, cols, rows, seed, lit);
  const side = std(0xffffff, { map: f.map, emissive: 0xffffff, emissiveMap: f.emissiveMap, emissiveIntensity: 0.85 });
  const top = snowMat;
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, top, top, side, side]);
}

const prismGeo = new THREE.CylinderGeometry(1, 1, 1, 3).rotateX(-Math.PI / 2);

function house(w: number, h: number, d: number, wall: string, cols: number, rows: number, seed: number) {
  const g = new THREE.Group();
  const body = block(w, h, d, wall, cols, rows, seed);
  body.position.y = h / 2;
  g.add(body);
  const rh = w * 0.45;
  const sy = rh / 1.5;
  const prism = new THREE.Mesh(prismGeo, std(wall));
  prism.scale.set(w / 1.732, sy, d);
  prism.position.y = h + 0.5 * sy;
  g.add(prism);
  const alpha = Math.atan2(rh, w / 2);
  const len = Math.hypot(w / 2, rh) + 0.05;
  for (const s of [-1, 1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(len, 0.045, d * 1.1), snowMat);
    slab.position.set((s * w) / 4, h + rh / 2 + 0.02, 0);
    slab.rotation.z = -s * alpha;
    g.add(slab);
  }
  return g;
}

function utsikten(): THREE.Group {
  const g = new THREE.Group();
  const r = rng(7);
  const base = block(1.2, 0.42, 1.05, '#8f9094', 6, 2, 3, 0.25);
  base.position.y = 0.21;
  g.add(base);
  const green = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.3, 0.88), std(0x2f8c42));
  green.position.y = 0.42 + 0.15;
  g.add(green);
  const bodyH = 1.2;
  const body = block(0.86, bodyH, 0.86, '#c4232b', 4, 7, 11, 0.45);
  body.position.y = 0.72 + bodyH / 2;
  g.add(body);
  const top = 0.72 + bodyH;
  // Orange patches on the façade, like the real thing.
  const orange = std(0xe8962a);
  for (const [x, z, w, h, y] of [
    [0.435, 0, 0.02, 0.38, 1.1],
    [-0.435, 0.1, 0.02, 0.3, 1.55],
    [0.1, 0.435, 0.4, 0.3, 1.35],
    [-0.15, -0.435, 0.5, 0.34, 1.0],
  ] as const) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(z === 0 || Math.abs(x) > 0.4 ? w : w, h, Math.abs(x) > 0.4 ? 0.5 : w), orange);
    p.geometry = new THREE.BoxGeometry(Math.abs(x) > 0.4 ? 0.02 : w, h, Math.abs(x) > 0.4 ? 0.5 : 0.02);
    p.position.set(x, y, z);
    g.add(p);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.61, 0.32, 4).rotateY(Math.PI / 4), std(0xb81f26));
  roof.position.y = top + 0.16;
  g.add(roof);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.38), orange);
  cap.position.set(0.28, top + 0.1, -0.2);
  g.add(cap);
  // Protruding glass balconies.
  const palette = [std(0xd22630), std(0xd22630), std(0xd22630), std(0xe8962a), std(0xf1f1ee), std(0xf2c230)];
  const glass = std(0x9fc4e8, { emissive: 0xffc27a, emissiveIntensity: 0.35, roughness: 0.2 });
  const faces: Array<[number, number, number, number]> = [
    [0, 1, 0.43, 0],
    [0, -1, -0.43, 0],
    [1, 0, 0, 0.43],
    [-1, 0, 0, -0.43],
  ];
  void faces;
  for (let face = 0; face < 4; face++) {
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 4; col++) {
        if (r() > 0.42) continue;
        const u = -0.32 + col * 0.213;
        const y = 0.9 + row * 0.18;
        const frame = palette[Math.floor(r() * palette.length)]!;
        const m = new THREE.Group();
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.13, 0.13), frame);
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.095, 0.135), glass);
        win.position.z = 0.012;
        m.add(box, win);
        const out = 0.43 + 0.05;
        if (face === 0) m.position.set(u, y, out);
        if (face === 1) {
          m.position.set(-u, y, -out);
          m.rotation.y = Math.PI;
        }
        if (face === 2) {
          m.position.set(out, y, -u);
          m.rotation.y = Math.PI / 2;
        }
        if (face === 3) {
          m.position.set(-out, y, u);
          m.rotation.y = -Math.PI / 2;
        }
        g.add(m);
      }
    }
  }
  g.scale.setScalar(1.12);
  return g;
}

function planks(color: string): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.18)' : 'rgba(255,220,160,0.08)';
    ctx.fillRect(i * (128 / 12), 0, 128 / 12 - 2, 128);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(i * (128 / 12) - 1, 0, 2, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return std(0xffffff, { map: t, roughness: 0.9 });
}

function flagTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 80;
  c.height = 50;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b5fb0';
  ctx.fillRect(0, 0, 80, 50);
  ctx.fillStyle = '#f5c518';
  ctx.fillRect(0, 21, 80, 9);
  ctx.fillRect(24, 0, 9, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function skiTower(): THREE.Group {
  const g = new THREE.Group();
  const wood = planks('#6c4a2f');
  const light = std(0xc39663);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.25, 0.05), wood);
    leg.position.set(sx * 0.2, 0.62, sz * 0.2);
    g.add(leg);
  }
  for (const y of [0.35, 0.75]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.46), light);
    f.position.y = y;
    g.add(f);
  }
  const upper = block(0.52, 0.72, 0.52, '#6c4a2f', 2, 2, 5, 0.3);
  upper.position.y = 1.25 + 0.36;
  g.add(upper);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.6), snowMat);
  cap.position.y = 1.99;
  g.add(cap);
  const cabin = block(0.32, 0.24, 0.32, '#e9e2d2', 2, 1, 9, 1);
  cabin.position.y = 2.14;
  g.add(cabin);
  const croof = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.38), snowMat);
  croof.position.y = 2.28;
  g.add(croof);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 6), std(0xdddddd));
  pole.position.set(0.14, 2.45, 0.14);
  g.add(pole);
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(0.14, 0.09),
    new THREE.MeshBasicMaterial({ map: flagTexture(), side: THREE.DoubleSide }),
  );
  flag.position.set(0.21, 2.56, 0.14);
  g.add(flag);
  // The in-run.
  const L = 1.35;
  const a = 0.52;
  const top = 1.5;
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(L, 0.045, 0.2), light);
  ramp.position.set(0.26 + (L / 2) * Math.cos(a), top - (L / 2) * Math.sin(a), 0);
  ramp.rotation.z = -a;
  g.add(ramp);
  const rs = new THREE.Mesh(new THREE.BoxGeometry(L, 0.02, 0.15), snowMat);
  rs.position.copy(ramp.position).add(new THREE.Vector3(0, 0.03, 0));
  rs.rotation.z = -a;
  g.add(rs);
  for (const t of [0.4, 0.7, 1]) {
    const x = 0.26 + L * t * Math.cos(a);
    const y = top - L * t * Math.sin(a) - 0.03;
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.04, y, 0.04), wood);
    p.position.set(x, y / 2, 0);
    g.add(p);
  }
  return g;
}

function colored(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const c = new THREE.Color(hex);
  const n = g.attributes.position!.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function spruceGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(colored(new THREE.CylinderGeometry(0.035, 0.05, 0.3, 6).translate(0, 0.15, 0), 0x4a3524));
  for (let i = 0; i < 4; i++) {
    const r = 0.44 - i * 0.095;
    const h = 0.5;
    const y = 0.22 + i * 0.29;
    parts.push(colored(new THREE.ConeGeometry(r, h, 8).translate(0, y + h / 2, 0), 0x1d4a35));
    const sh = h * 0.58;
    parts.push(colored(new THREE.ConeGeometry(r * 0.58 * 1.07, sh, 8).translate(0, y + h - sh / 2 + 0.005, 0), 0xf3f7ff));
  }
  return mergeGeometries(parts)!;
}

export interface Town {
  group: THREE.Group;
  update(t: number, dt: number): void;
}

export function buildTown(): Town {
  const group = new THREE.Group();
  const animated: Array<(t: number, dt: number) => void> = [];
  const place = (o: THREE.Object3D, x: number, z: number, y = 0, rot = 0) => {
    o.position.set(x, G + y, z);
    o.rotation.y = rot;
    group.add(o);
    return o;
  };

  // Ground and snowdrifts.
  const ground = new THREE.Mesh(new THREE.CylinderGeometry(2.62, 2.62, 0.1, 96), snowMat);
  ground.position.y = G - 0.05;
  group.add(ground);
  const hillGeo = new THREE.SphereGeometry(1, 32, 16);
  for (const [x, z, sx, sy, sz] of [
    [-0.7, -0.9, 1.15, 0.3, 1.05],
    [-1.7, -1.0, 0.9, 0.35, 0.8],
    [1.9, -1.2, 0.8, 0.25, 0.8],
    [-0.4, 1.9, 0.8, 0.14, 0.6],
    [2.0, 0.6, 0.55, 0.16, 0.7],
    [-2.0, 0.9, 0.5, 0.2, 0.6],
    [0.9, -2.0, 0.9, 0.2, 0.5],
  ] as const) {
    const h = new THREE.Mesh(hillGeo, snowMat);
    h.scale.set(sx, sy, sz);
    h.position.set(x, G, z);
    group.add(h);
  }

  // Landmarks.
  place(utsikten(), -0.75, -0.95, 0.08, 0.35);
  place(skiTower(), -1.75, 0.2, 0, -0.75);

  // Waterfront houses, gables to the bay.
  const wall = ['#b3342f', '#dba43f', '#a63a2e', '#e8c98a', '#c9644a', '#8a3a30', '#d98b3a'];
  const r = rng(21);
  for (let i = 0; i < 5; i++) {
    const h = 0.55 + r() * 0.45;
    const w = 0.4;
    const hs = house(w, h, 0.55, wall[i % wall.length]!, 2, Math.round(h / 0.22), 30 + i);
    place(hs, 0.3 + i * 0.47, -0.45 + (i % 2) * 0.03, 0.01);
  }
  place(house(0.52, 0.9, 0.6, '#d7b98f', 3, 4, 71), 0.5, -1.15);
  place(house(0.46, 1.05, 0.55, '#b33a30', 2, 5, 72), 1.1, -1.12);
  place(house(0.5, 0.8, 0.55, '#e5c27a', 2, 4, 73), 1.7, -1.0);
  const hotel = block(0.58, 1.9, 0.5, '#4a5262', 3, 9, 88, 0.5);
  hotel.position.y = 0.95;
  place(hotel, 1.35, -1.6, 0.95);
  const hroof = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.54), snowMat);
  hroof.position.set(1.35, G + 1.92, -1.6);
  group.add(hroof);

  // The frozen bay.
  const ice = new THREE.Vector3(0.55, G, 0.98);
  const iceMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.98, 0.98, 0.03, 64),
    new THREE.MeshPhysicalMaterial({
      color: 0xbfe6f4,
      roughness: 0.14,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      emissive: 0x3f6f95,
      emissiveIntensity: 0.28,
    }),
  );
  iceMesh.position.set(ice.x, G + 0.015, ice.z);
  group.add(iceMesh);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.035, 8, 64).rotateX(Math.PI / 2), snowMat);
  rim.position.set(ice.x, G + 0.03, ice.z);
  group.add(rim);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.035, 0.14), std(0xcaa57a));
  deck.position.set(0.55, G + 0.03, -0.1);
  group.add(deck);

  const jackets = [0xd8282f, 0x2b62c8, 0xf0b92b, 0x2f9a58, 0x8f45b8, 0xe9ebef];
  const rs = rng(5);
  jackets.forEach((j, i) => {
    const sk = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.12, 8), std(j));
    body.position.y = 0.13;
    body.rotation.x = 0.18;
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 8), std(0x1d2438));
    legs.position.y = 0.04;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), std(0xf0c9a5));
    head.position.set(0, 0.22, 0.012);
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(i % 2 ? 0xd8282f : 0x1d2438));
    hat.position.set(0, 0.226, 0.012);
    sk.add(body, legs, head, hat);
    if (i % 2 === 0) {
      const stick = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.15, 0.011), std(0x9b6b3a));
      stick.position.set(0.07, 0.1, 0.06);
      stick.rotation.x = 0.5;
      sk.add(stick);
    }
    sk.scale.setScalar(1.15);
    group.add(sk);
    const rx = 0.35 + rs() * 0.4;
    const rz = 0.3 + rs() * 0.35;
    const sp = (0.35 + rs() * 0.45) * (i % 2 ? 1 : -1);
    const ph = rs() * 6.28;
    const cx = (rs() - 0.5) * 0.2;
    const cz = (rs() - 0.5) * 0.2;
    animated.push((t) => {
      const a = ph + sp * t;
      sk.position.set(ice.x + cx + rx * Math.cos(a), G + 0.03, ice.z + cz + rz * Math.sin(a));
      const dx = -rx * Math.sin(a) * Math.sign(sp);
      const dz = rz * Math.cos(a) * Math.sign(sp);
      sk.rotation.y = Math.atan2(dx, dz);
    });
  });

  // Campfire with two people.
  const fire = new THREE.Vector3(1.75, G, 1.05);
  const log = std(0x4b2f1c);
  for (let i = 0; i < 3; i++) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 6), log);
    l.rotation.z = Math.PI / 2;
    l.rotation.y = (i * Math.PI) / 3;
    l.position.set(fire.x, G + 0.03, fire.z);
    group.add(l);
  }
  const flameMat = (c: number) =>
    new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const flames = [new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 8), flameMat(0xff6a14)), new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 8), flameMat(0xffc03a)), new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 8), flameMat(0xffe9a0))];
  flames.forEach((f, i) => {
    f.position.set(fire.x + (i - 1) * 0.015, G + 0.12, fire.z);
    group.add(f);
  });
  const fireLight = new THREE.PointLight(0xff8a3d, 2.2, 1.6, 2);
  fireLight.position.set(fire.x, G + 0.25, fire.z);
  group.add(fireLight);
  const embers = new THREE.Points(
    new THREE.BufferGeometry(),
    new THREE.PointsMaterial({ map: dotTexture(), color: 0xffa040, size: 0.03, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  const ep = new Float32Array(18 * 3);
  const ev = new Float32Array(18);
  for (let i = 0; i < 18; i++) ev[i] = Math.random();
  embers.geometry.setAttribute('position', new THREE.BufferAttribute(ep, 3));
  embers.frustumCulled = false;
  group.add(embers);
  animated.push((t, dt) => {
    flames.forEach((f, i) => {
      const s = 1 + 0.25 * Math.sin(t * (9 + i * 3) + i) + 0.1 * Math.sin(t * 23 + i * 2);
      f.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
      f.position.y = G + 0.03 + (0.2 - i * 0.04) * 0.5 * s;
    });
    fireLight.intensity = 2.0 + 0.5 * Math.sin(t * 17) + 0.3 * Math.sin(t * 29);
    for (let i = 0; i < 18; i++) {
      ev[i] = ev[i]! + dt * 0.5;
      if (ev[i]! > 1) ev[i] = 0;
      const k = ev[i]!;
      ep[i * 3] = fire.x + Math.sin(i * 12.9 + k * 4) * 0.05 * (0.5 + k);
      ep[i * 3 + 1] = G + 0.1 + k * 0.6;
      ep[i * 3 + 2] = fire.z + Math.cos(i * 7.3 + k * 3) * 0.05 * (0.5 + k);
    }
    embers.geometry.attributes.position!.needsUpdate = true;
  });
  for (const [dx, dz, c, rot] of [
    [-0.24, 0.05, 0x2b62c8, 1.4],
    [0.15, 0.2, 0xd8282f, 3.6],
  ] as const) {
    const p = new THREE.Group();
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.06, 8), std(0xb89972));
    stump.position.y = 0.03;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.1, 8), std(c));
    body.position.y = 0.11;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), std(0xf0c9a5));
    head.position.y = 0.19;
    p.add(stump, body, head);
    place(p, fire.x + dx, fire.z + dz, 0, rot);
  }

  // Snowman.
  const sm = new THREE.Group();
  for (const [y, rr] of [
    [0.08, 0.085],
    [0.2, 0.062],
    [0.29, 0.045],
  ] as const) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(rr, 14, 10), snowMat);
    s.position.y = y;
    sm.add(s);
  }
  const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.06, 6).rotateX(Math.PI / 2), std(0xf08a24));
  carrot.position.set(0, 0.29, 0.06);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 14).rotateX(Math.PI / 2), std(0xd8282f));
  scarf.position.y = 0.245;
  sm.add(carrot, scarf);
  place(sm, -0.55, 1.5, 0.0, 0.5);

  // Street lamps with a warm glow.
  const glowMat = new THREE.SpriteMaterial({ map: dotTexture(0.1), color: 0xffc27a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const [x, z] of [
    [-0.45, 0.65],
    [1.4, 0.2],
    [0.2, 2.0],
    [2.0, 1.45],
    [-1.05, 1.45],
    [1.0, -0.05],
  ] as const) {
    const l = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.36, 6), std(0x2a2f3a));
    pole.position.y = 0.18;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }));
    bulb.position.y = 0.38;
    const glow = new THREE.Sprite(glowMat);
    glow.scale.setScalar(0.3);
    glow.position.y = 0.38;
    l.add(pole, bulb, glow);
    place(l, x, z);
  }

  // Forest.
  const spruce = new THREE.InstancedMesh(spruceGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 90);
  const avoid: Array<[number, number, number]> = [
    [-0.75, -0.95, 0.85],
    [-1.75, 0.2, 0.55],
    [-1.2, 0.5, 0.45],
    [ice.x, ice.z, 1.15],
    [1.2, -0.45, 1.25],
    [1.0, -1.1, 0.8],
    [1.35, -1.6, 0.5],
    [fire.x, fire.z, 0.5],
    [-0.55, 1.5, 0.3],
    [0.5, -1.15, 0.4],
  ];
  const rt = rng(99);
  const m = new THREE.Matrix4();
  const col = new THREE.Color();
  let placed = 0;
  for (let tries = 0; tries < 2000 && placed < 90; tries++) {
    const ang = rt() * Math.PI * 2;
    const rad = Math.sqrt(rt()) * 2.35;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    const edge = (z < -0.3 && rad > 1.0) || x < -1.2 || (x > 2.0 && z < 0.2);
    if (!edge || z > 0.6) continue;
    if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar)) continue;
    if (placed > 0 && tries % 3 === 0 && rad < 1.9) continue;
    const s = (0.5 + rt() * 0.55) * (rad > 1.9 ? 1.05 : 0.85);
    m.compose(new THREE.Vector3(x, G, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rt() * 6), new THREE.Vector3(s, s * (0.9 + rt() * 0.3), s));
    spruce.setMatrixAt(placed, m);
    col.setScalar(0.8 + rt() * 0.3);
    spruce.setColorAt(placed, col);
    placed++;
  }
  spruce.count = placed;
  group.add(spruce);

  group.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.InstancedMesh) {
      const basic = (o.material as THREE.Material).type === 'MeshBasicMaterial';
      o.castShadow = !basic;
      o.receiveShadow = !basic;
    }
  });

  return {
    group,
    update(t, dt) {
      for (const a of animated) a(t, dt);
    },
  };
}
