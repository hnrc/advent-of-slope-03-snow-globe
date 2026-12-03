// The miniature Örnsköldsvik inside the globe: the colourful Utsikten tower, the wooden ski jump, the waterfront
// houses, the frozen bay with skaters, a campfire and a lot of snowy spruces.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const R = 4; // radius of the glass
export const G = -2; // height of the snow
export const GROUND = Math.sqrt(R * R - G * G); // radius of the snow where it meets the glass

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
export const nightU = { value: 0 };

// Twinkling coloured bulbs: tiny points with their own phase, glowing a little more at night.
export const xmasU = { t: { value: 0 }, scale: { value: 1000 }, night: { value: 0 } };
const BULB_COLORS = [0xff3b30, 0xffc23a, 0x35d06a, 0x3aa0ff, 0xffffff];
const bulbMat = new THREE.ShaderMaterial({
  uniforms: xmasU,
  transparent: true,
  depthWrite: false,
  vertexShader: `attribute float phase; attribute vec3 aColor; varying vec3 vC; varying float vA;
    uniform float t; uniform float scale; uniform float night;
    void main() {
      vC = aColor;
      float tw = 0.5 + 0.5 * sin(t * 2.3 + phase * 6.2831);
      vA = 0.55 + 0.45 * tw;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = (0.055 + 0.05 * night) * scale / -mv.z * (0.85 + 0.35 * tw);
    }`,
  fragmentShader: `varying vec3 vC; varying float vA; uniform float night;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float core = smoothstep(0.5, 0.15, d);
      vec3 c = mix(vC, vec3(1.0), smoothstep(0.22, 0.0, d) * 0.55);
      gl_FragColor = vec4(c * (0.85 + 0.6 * night) * vA, core * (0.7 + 0.3 * night));
    }`,
});
function bulbs(pts: THREE.Vector3[], seed: number): THREE.Points {
  const r = rng(seed);
  const pos = new Float32Array(pts.length * 3);
  const col = new Float32Array(pts.length * 3);
  const ph = new Float32Array(pts.length);
  const c = new THREE.Color();
  pts.forEach((p, i) => {
    pos.set([p.x, p.y, p.z], i * 3);
    c.setHex(BULB_COLORS[Math.floor(r() * BULB_COLORS.length)]!);
    col.set([c.r, c.g, c.b], i * 3);
    ph[i] = r();
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
  const p = new THREE.Points(g, bulbMat);
  p.frustumCulled = false;
  p.raycast = () => {};
  return p;
}

// Candy-cane stripes for the lamp posts.
const candyMat = (() => {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 64;
  const x = c.getContext('2d')!;
  x.fillStyle = '#f6f0e6';
  x.fillRect(0, 0, 32, 64);
  x.fillStyle = '#c8202a';
  for (let i = -2; i < 6; i++) {
    x.beginPath();
    x.moveTo(0, i * 16);
    x.lineTo(32, i * 16 - 16);
    x.lineTo(32, i * 16 - 6);
    x.lineTo(0, i * 16 + 10);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 3);
  return std(0xffffff, { map: t, roughness: 0.4 });
})();

function santaHat(r: number): THREE.Group {
  const g = new THREE.Group();
  const white = std(0xf6f2ea, { roughness: 1 });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(r, r * 2.6, 12), std(0xc8202a));
  cone.position.set(0, r * 1.2, -r * 0.35);
  cone.rotation.x = -0.4;
  const brim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.96, r * 0.28, 8, 18).rotateX(Math.PI / 2), white);
  brim.position.y = r * 0.05;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(r * 0.32, 10, 8), white);
  pom.position.set(0, r * 1.95, -r * 1.2);
  g.add(cone, brim, pom);
  return g;
}

// A five-pointed star that glows, crossed with itself so it shows from every side.
function xmasStar(size: number): THREE.Group {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? 0.45 : 1;
    if (i) sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.35, bevelEnabled: false }).translate(0, 0, -0.175);
  const m = std(0xffd34a, { emissive: 0xffb81c, roughness: 0.4 });
  m.emissiveIntensity = 1.3;
  const g = new THREE.Group();
  const a = new THREE.Mesh(geo, m);
  const b = new THREE.Mesh(geo, m);
  b.rotation.y = Math.PI / 2;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(0.2), color: 0xffc860, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.setScalar(3.2);
  g.add(a, b, glow);
  g.scale.setScalar(size);
  return g;
}
const roofSnow: THREE.Mesh[] = [];

export function landmarkOf(o: THREE.Object3D | null): string | null {
  for (let n: THREE.Object3D | null = o; n; n = n.parent) if (typeof n.userData.landmark === 'string') return n.userData.landmark;
  return null;
}

function addHit(parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number): void {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
  m.position.set(x, y, z);
  m.userData.hitbox = true;
  parent.add(m);
}

// Windows switch on one by one as it gets dark: the emissive map stores a per-window threshold in its red channel.
function patchLit(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = nightU;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;')
      .replace(
        '#include <emissivemap_fragment>',
        `#ifdef USE_EMISSIVEMAP
          vec4 eCol = texture2D( emissiveMap, vEmissiveMapUv );
          float thr = clamp((1.0 - eCol.r) * 1.25, 0.0, 1.0);
          float on = step(0.04, eCol.r) * smoothstep(thr, thr + 0.12, uNight);
          totalEmissiveRadiance *= vec3(1.0, 0.72, 0.38) * on * 1.9;
        #endif`,
      );
  };
  return m;
}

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
        const v = Math.round(255 * (0.35 + 0.65 * r()));
        cb.fillStyle = `rgb(${v},${v},${v})`;
        cb.fillRect(px, py, ww, wh);
      }
      ca.strokeStyle = 'rgba(255,255,255,0.3)';
      ca.lineWidth = 1.5;
      ca.strokeRect(px, py, ww, wh);
    }
  }
  const map = new THREE.CanvasTexture(a);
  const emissiveMap = new THREE.CanvasTexture(b);
  map.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.colorSpace = THREE.NoColorSpace;
  map.anisotropy = emissiveMap.anisotropy = 4;
  return { map, emissiveMap };
}

function block(w: number, h: number, d: number, wall: string, cols: number, rows: number, seed: number, lit = 0.55) {
  const f = facade(wall, cols, rows, seed, lit);
  const side = patchLit(std(0xffffff, { map: f.map, emissive: 0xffffff, emissiveMap: f.emissiveMap }));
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
    roofSnow.push(slab);
  }
  // A wreath with a red bow on the front, and a string of lights under the eaves.
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.02, 8, 20), std(0x1f7a3a));
  wreath.position.set(0, Math.max(0.2, h * 0.42), d / 2 + 0.012);
  const bow = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), std(0xd8282f));
  bow.position.set(0, wreath.position.y - 0.055, d / 2 + 0.03);
  g.add(wreath, bow);
  const eave: THREE.Vector3[] = [];
  for (let i = 0; i <= 6; i++) {
    const u = i / 6;
    eave.push(new THREE.Vector3((u - 0.5) * (w - 0.06), h - 0.025 - 0.035 * Math.sin(Math.PI * u), d / 2 + 0.02));
  }
  g.add(bulbs(eave, Math.round(w * 977 + h * 311)));
  const chH = rh * 0.6 + 0.1;
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.05, chH, 0.05), std(0x5a4a44));
  chim.position.set(w * 0.2, h + chH / 2, d * 0.15);
  g.add(chim);
  g.userData.chimney = new THREE.Vector3(w * 0.2, h + chH, d * 0.15);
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
  const star = xmasStar(0.075);
  star.position.set(0, top + 0.32 + 0.06, 0);
  g.add(star);
  const edge: THREE.Vector3[] = [];
  for (let i = 0; i < 28; i++) {
    const u = (i / 28) * 4;
    const side = Math.floor(u);
    const f = u - side;
    const a = -0.455 + f * 0.91;
    edge.push(side === 0 ? new THREE.Vector3(a, top + 0.03, 0.455) : side === 1 ? new THREE.Vector3(0.455, top + 0.03, -a) : side === 2 ? new THREE.Vector3(-a, top + 0.03, -0.455) : new THREE.Vector3(-0.455, top + 0.03, a));
  }
  g.add(bulbs(edge, 17));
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

const strut = (a: THREE.Vector3, b: THREE.Vector3, t: number): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(t, a.distanceTo(b), t);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
  const m = a.clone().add(b).multiplyScalar(0.5);
  return g.translate(m.x, m.y, m.z);
};

const steel = std(0x5b6573, { roughness: 0.6, metalness: 0.3 });

// A lattice harbour crane, like the two on the quay: a tapering mast, a coloured cab and a slewing boom.
function crane(cab: number): { group: THREE.Group; boom: THREE.Group } {
  const g = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  const H = 1.35;
  const n = 7;
  const corner = (i: number, k: number) => {
    const w = 0.17 + (0.07 - 0.17) * (i / n);
    return new THREE.Vector3((k & 1 ? 1 : -1) * w, (i * H) / n, (k & 2 ? 1 : -1) * w);
  };
  const faces = [
    [0, 1],
    [1, 3],
    [3, 2],
    [2, 0],
  ] as const;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 4; k++) parts.push(strut(corner(i, k), corner(i + 1, k), 0.014));
    for (const [p, q] of faces) {
      parts.push(strut(corner(i, p), corner(i + 1, q), 0.008));
      parts.push(strut(corner(i, q), corner(i + 1, p), 0.008));
    }
  }
  for (let i = 0; i <= n; i++) for (const [p, q] of faces) parts.push(strut(corner(i, p), corner(i, q), 0.01));
  g.add(new THREE.Mesh(mergeGeometries(parts)!, steel));
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.2), steel);
  deck.position.y = H + 0.015;
  const house = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.2), std(cab, { roughness: 0.55 }));
  house.position.y = H + 0.11;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.02, 0.21), snowMat);
  cap.position.y = H + 0.2;
  g.add(deck, house, cap);

  const boom = new THREE.Group();
  boom.position.y = H + 0.12;
  const bp: THREE.BufferGeometry[] = [];
  const ang = 0.62;
  const len = 0.95;
  const tip = new THREE.Vector3(Math.cos(ang) * len, Math.sin(ang) * len, 0);
  for (const z of [-0.03, 0.03]) bp.push(strut(new THREE.Vector3(0.08, 0.05, z), tip.clone().setZ(z), 0.012));
  for (let i = 0; i < 7; i++) {
    const a = new THREE.Vector3(0.08, 0.05, 0).lerp(tip, i / 7);
    const b = new THREE.Vector3(0.08, 0.05, 0).lerp(tip, (i + 1) / 7);
    bp.push(strut(a.clone().setZ(i % 2 ? 0.03 : -0.03), b.clone().setZ(i % 2 ? -0.03 : 0.03), 0.007));
  }
  bp.push(strut(new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(-0.3, 0.07, 0), 0.016));
  bp.push(strut(tip, new THREE.Vector3(tip.x, tip.y - 0.55, 0), 0.004));
  boom.add(new THREE.Mesh(mergeGeometries(bp)!, steel));
  const weight = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.09), std(0x3d4450));
  weight.position.set(-0.32, 0.07, 0);
  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), std(0xe8962a));
  hook.position.set(tip.x, tip.y - 0.56, 0);
  boom.add(weight, hook);
  g.add(boom);
  return { group: g, boom };
}

// The white steamer, frozen into the ice.
function ship(): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.37, -0.1).lineTo(0.2, -0.1).lineTo(0.4, 0).lineTo(0.2, 0.1).lineTo(-0.37, 0.1).closePath();
  const lower = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }).rotateX(-Math.PI / 2), std(0x2b3440));
  const upper = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false }).rotateX(-Math.PI / 2), std(0xf3f5f7));
  upper.position.y = 0.03;
  g.add(lower, upper);
  const cabin = block(0.3, 0.1, 0.16, '#f3f5f7', 6, 1, 14, 0.5);
  cabin.position.set(-0.06, 0.14, 0);
  const deck = block(0.16, 0.07, 0.12, '#f3f5f7', 3, 1, 15, 0.5);
  deck.position.set(-0.08, 0.225, 0);
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.09, 10), std(0xc23a2e));
  funnel.position.set(-0.14, 0.31, 0);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0275, 0.0275, 0.025, 10), std(0x1d2025));
  band.position.set(-0.14, 0.345, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.2, 5), std(0xdddddd));
  mast.position.set(0.2, 0.19, 0);
  g.add(cabin, deck, funnel, band, mast);
  return g;
}

// Hägglunds Arena: grey hall, red tower, dark glass.
function arena(): THREE.Group {
  const g = new THREE.Group();
  const W = 1024;
  const H = 380;
  const a = document.createElement('canvas');
  const b = document.createElement('canvas');
  a.width = b.width = W;
  a.height = b.height = H;
  const ca = a.getContext('2d')!;
  const cb = b.getContext('2d')!;
  ca.fillStyle = '#a3a9b1';
  ca.fillRect(0, 0, W, H);
  cb.fillStyle = '#000';
  cb.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 34) {
    ca.fillStyle = 'rgba(0,0,0,0.07)';
    ca.fillRect(x, 0, 2, H);
  }
  ca.fillStyle = '#6d747d';
  ca.fillRect(0, 0, W, 40);
  ca.fillStyle = '#2a3342';
  ca.fillRect(0, H - 120, W, 90);
  cb.fillStyle = '#ffcf8a';
  for (let x = 14; x < W - 20; x += 46) {
    ca.fillStyle = '#ffd9a0';
    ca.fillRect(x, H - 108, 26, 64);
    cb.fillRect(x, H - 108, 26, 64);
  }
  ca.fillStyle = '#f2f4f6';
  ca.font = '800 66px system-ui, sans-serif';
  ca.textBaseline = 'middle';
  ca.fillText('HÄGGLUNDS ARENA', 40, 130);
  cb.fillStyle = '#ffffff';
  cb.font = '800 66px system-ui, sans-serif';
  cb.textBaseline = 'middle';
  cb.fillText('HÄGGLUNDS ARENA', 40, 130);
  ca.fillStyle = '#c5cbd2';
  ca.fillRect(0, 205, W, 8);
  const map = new THREE.CanvasTexture(a);
  const em = new THREE.CanvasTexture(b);
  map.colorSpace = THREE.SRGBColorSpace;
  em.colorSpace = THREE.NoColorSpace;
  map.anisotropy = 8;
  const plain = std(0xa3a9b1);
  const front = patchLit(std(0xffffff, { map, emissive: 0xffffff, emissiveMap: em }));
  const hall = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.62, 0.7), [plain, plain, snowMat, plain, front, plain]);
  hall.position.set(0.1, 0.31, 0);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.92, 0.7), [std(0xa42a2e), std(0xa42a2e), snowMat, std(0xa42a2e), std(0xa42a2e), std(0xa42a2e)]);
  tower.position.set(-0.58, 0.46, 0);
  const glassMat = std(0x1c2740, { roughness: 0.2, metalness: 0.4, emissive: 0xffbf70, emissiveIntensity: 0.3 });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.02), glassMat);
  strip.position.set(-0.58, 0.46, 0.355);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.62, 0.05), glassMat);
  fin.position.set(0.38, 0.31, 0.36);
  g.add(hall, tower, strip, fin);
  return g;
}

// A ski jumper who rides the in-run of the tower, flies, lands and glides out onto the snow.
function makeJumper(parent: THREE.Object3D, emit: (n: string) => void): { update(dt: number): void; trigger(): void } {
  const L = 1.35;
  const a = 0.52;
  const x0 = 0.26;
  const y0 = 1.5;
  const dx = Math.cos(a);
  const dy = -Math.sin(a);
  const sk = new THREE.Group();
  const torso = new THREE.Group();
  torso.position.y = 0.07;
  const suit = std(0xff7a1a);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.11, 8), suit);
  body.position.y = 0.055;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), std(0xf4f4f6));
  head.position.y = 0.135;
  torso.add(body, head);
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.07, 8), std(0x1d2438));
  legs.position.y = 0.035;
  sk.add(torso, legs);
  for (const z of [-0.022, 0.022]) {
    const ski = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.007, 0.012), std(0x1f2430));
    ski.position.set(0.04, 0.004, z);
    sk.add(ski);
  }
  sk.scale.setScalar(1.25);
  sk.visible = false;
  parent.add(sk);
  let phase: 'wait' | 'slide' | 'fly' | 'glide' | 'fade' = 'wait';
  let timer = 5;
  let u = 0;
  let px = 0;
  let py = 0;
  let vx = 0;
  let vy = 0;
  let pitch = 0;
  let lean = 0;
  return {
    trigger() {
      if (phase === 'wait') timer = Math.min(timer, 0.5);
    },
    update(dt) {
      if (phase === 'wait') {
        timer -= dt;
        if (timer <= 0) {
          phase = 'slide';
          emit('slide');
          u = 0;
          sk.visible = true;
          sk.scale.setScalar(1.25);
        }
      } else if (phase === 'slide') {
        u += dt / 1.5;
        const s = L * Math.min(u, 1) ** 2;
        px = x0 + dx * s;
        py = y0 + dy * s + 0.06;
        pitch = -a;
        lean = 1.1;
        if (u >= 1) {
          phase = 'fly';
          emit('jump');
          vx = 1.15 * dx;
          vy = 1.15 * dy + 0.4;
        }
      } else if (phase === 'fly') {
        vy -= 1.8 * dt;
        px += vx * dt;
        py += vy * dt;
        pitch += (-0.3 - pitch) * Math.min(1, 3 * dt);
        lean += (1.35 - lean) * Math.min(1, 4 * dt);
        if (py <= 0) {
          py = 0;
          phase = 'glide';
          emit('land');
          vx *= 0.8;
        }
      } else if (phase === 'glide') {
        vx *= Math.exp(-2.2 * dt);
        px += vx * dt;
        pitch += (0 - pitch) * Math.min(1, 8 * dt);
        lean += (0.15 - lean) * Math.min(1, 6 * dt);
        if (vx < 0.03) {
          phase = 'fade';
          timer = 1.2;
        }
      } else {
        timer -= dt;
        sk.scale.setScalar(1.25 * Math.max(0, Math.min(1, timer / 0.5)));
        if (timer <= 0) {
          sk.visible = false;
          phase = 'wait';
          timer = 7 + Math.random() * 5;
        }
      }
      sk.position.set(px, py, 0);
      sk.rotation.z = pitch;
      torso.rotation.z = -lean * 0.6;
    },
  };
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


// The town church: grey stone nave with a snow-covered roof, a tower and a green copper spire.
function church(): THREE.Group {
  const g = new THREE.Group();
  const nave = block(0.62, 0.28, 0.3, '#b9b2a4', 6, 1, 41, 0.5);
  nave.position.y = 0.14;
  const roof = new THREE.Mesh(prismGeo, snowMat);
  const rh = 0.17;
  const sy = rh / 1.5;
  roof.rotation.y = Math.PI / 2;
  roof.scale.set((0.32 / 1.732) * 1.05, sy, 0.64);
  roof.position.y = 0.28 + 0.5 * sy;
  const tower = block(0.13, 0.62, 0.13, '#b9b2a4', 1, 4, 42, 0.5);
  tower.position.set(-0.36, 0.31, 0);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 4).rotateY(Math.PI / 4), std(0x5f9e8a));
  spire.position.set(-0.36, 0.62 + 0.16, 0);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.1, 4).rotateY(Math.PI / 4), snowMat);
  tip.scale.setScalar(0.55);
  tip.position.set(-0.36, 0.62 + 0.27, 0);
  g.add(nave, roof, tower, spire, tip);
  addHit(g, 0.8, 0.9, 0.4, -0.15, 0.45, 0);
  return g;
}

// A concrete water tower with the tank on top, like the one on the hill in your photo.
function waterTower(): THREE.Group {
  const g = new THREE.Group();
  const concrete = std(0xd8d8d2);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 0.95, 14), concrete);
  col.position.y = 0.475;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.065, 0.12, 16), concrete);
  neck.position.y = 1.0;
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.17, 16), concrete);
  tank.position.y = 1.145;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.172, 0.03, 16), std(0x3a4658));
  band.position.y = 1.15;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.08, 16), snowMat);
  cap.position.y = 1.275;
  g.add(col, neck, tank, band, cap);
  return g;
}

function makeTrain(glowMat: THREE.SpriteMaterial): THREE.Group {
  const g = new THREE.Group();
  const loco = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.085), std(0xb0302a, { roughness: 0.5 }));
  loco.position.set(0.21, 0.06, 0);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.07), std(0x2a2f3a));
  cab.position.set(0.24, 0.125, 0);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.02, 0.05), new THREE.MeshBasicMaterial({ color: 0xfff0c0 }));
  lamp.position.set(0.312, 0.07, 0);
  const glow = new THREE.Sprite(glowMat);
  glow.scale.setScalar(0.16);
  glow.position.set(0.33, 0.07, 0);
  g.add(loco, cab, lamp, glow);
  for (const [x, c] of [
    [-0.0, 0x3b6f9a],
    [-0.21, 0x4a5058],
  ] as const) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.1, 0.085), std(c, { roughness: 0.55 }));
    w.position.set(x, 0.06, 0);
    const wr = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.012, 0.085), snowMat);
    wr.position.set(x, 0.116, 0);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 0.088), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
    win.position.set(x, 0.075, 0);
    g.add(w, wr, win);
  }
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 0.085), snowMat);
  roofL.position.set(0.21, 0.116, 0);
  g.add(roofL);
  return g;
}

function makeCar(color: number, glowMat: THREE.SpriteMaterial): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.08), std(color, { roughness: 0.4 }));
  body.position.y = 0.035;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.04, 0.07), std(0x1f2a3c, { roughness: 0.3 }));
  cabin.position.set(-0.012, 0.08, 0);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.01, 0.075), snowMat);
  cap.position.set(-0.012, 0.105, 0);
  g.add(body, cabin, cap);
  for (const z of [-0.025, 0.025]) {
    const s = new THREE.Sprite(glowMat);
    s.scale.setScalar(0.1);
    s.position.set(0.085, 0.04, z);
    g.add(s);
  }
  return g;
}

// A rock portal with a snow-covered top and a real arched opening for the railway to run through.
function tunnel(): THREE.Group {
  const g = new THREE.Group();
  const outline: Array<[number, number]> = [[-0.36, 0], [0.36, 0], [0.31, 0.28], [0.19, 0.45], [0, 0.52], [-0.19, 0.45], [-0.31, 0.28]];
  const outer = new THREE.Shape();
  outline.forEach(([x, y], i) => (i ? outer.lineTo(x, y) : outer.moveTo(x, y)));
  const hole = new THREE.Path();
  hole.moveTo(-0.11, 0);
  hole.lineTo(-0.11, 0.15);
  hole.absarc(0, 0.15, 0.11, Math.PI, 0, true);
  hole.lineTo(0.11, 0);
  outer.holes.push(hole);
  const rockGeo = new THREE.ExtrudeGeometry(outer, { depth: 0.8, bevelEnabled: false }).rotateY(Math.PI / 2);
  const rock = new THREE.Mesh(rockGeo, std(0x6a6f78, { roughness: 0.95 }));
  const cap = new THREE.Shape();
  const crescent: Array<[number, number]> = [[-0.385, 0.25], [-0.34, 0.29], [-0.205, 0.465], [0, 0.545], [0.205, 0.465], [0.34, 0.29], [0.385, 0.25], [0.22, 0.34], [0, 0.4], [-0.22, 0.34]];
  crescent.forEach(([x, y], i) => (i ? cap.lineTo(x, y) : cap.moveTo(x, y)));
  const snow = new THREE.Mesh(new THREE.ExtrudeGeometry(cap, { depth: 0.86, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-0.03, 0, 0), snowMat);
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshBasicMaterial({ color: 0x03050a, side: THREE.DoubleSide }));
  dark.rotation.y = Math.PI / 2;
  dark.position.set(0.79, 0.15, 0);
  g.add(rock, snow, dark);
  return g;
}

// Paradiset, the town's swimming and adventure pool: an orange-and-white hall with a teal sign, a round
// white tower with a glass top, and a big red-and-yellow spiral water slide on stilts.
function paradiset(): THREE.Group {
  const g = new THREE.Group();
  const white = std(0xebebe6);
  const lower = block(1.0, 0.26, 0.5, '#c8642c', 6, 2, 61, 0.6);
  lower.position.set(0.2, 0.13, 0);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.5), [white, white, snowMat, white, white, white]);
  strip.position.set(0.2, 0.32, 0);
  const wing = block(0.34, 0.52, 0.46, '#e9e9e4', 2, 3, 63, 0.35);
  wing.position.set(-0.28, 0.26, -0.02);
  g.add(lower, strip, wing);

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 80;
  const x = c.getContext('2d')!;
  x.fillStyle = '#f4f4f0';
  x.fillRect(0, 0, 512, 80);
  x.fillStyle = '#12929a';
  x.beginPath();
  x.arc(52, 40, 26, 0, 7);
  x.fill();
  x.strokeStyle = '#f4f4f0';
  x.lineWidth = 5;
  x.beginPath();
  x.arc(52, 40, 12, 0.5, 5.2);
  x.stroke();
  x.fillStyle = '#12929a';
  x.font = '700 50px system-ui, sans-serif';
  x.textBaseline = 'middle';
  x.fillText('Paradiset', 96, 42);
  const signTex = new THREE.CanvasTexture(c);
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = 8;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.103), std(0xffffff, { map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.18 }));
  sign.position.set(0.36, 0.32, 0.252);
  const sign2 = sign.clone();
  sign2.position.set(0.04, 0.32, -0.252);
  sign2.rotation.y = Math.PI;
  g.add(sign, sign2);

  const concrete = std(0xe4e4de);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.32, 18), concrete);
  tower.position.set(-0.3, 0.68, -0.02);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.1, 18), std(0x9fc4e8, { emissive: 0xffc27a, emissiveIntensity: 0.4, roughness: 0.2 }));
  glass.position.set(-0.3, 0.9, -0.02);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.03, 18), snowMat);
  cap.position.set(-0.3, 0.965, -0.02);
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 10), std(0xcfd2d6));
  vent.position.set(0.58, 0.44, -0.12);
  g.add(tower, glass, cap, vent);

  // The slide, as in the photo: a thick red-and-yellow tube leaves the tower, then winds in wide, flat loops
  // down to the ground on stilts, and runs out along the snow.
  const cx = -1.02;
  const cz = 0.16;
  const SR = 0.4;
  const turns = 3;
  const a0 = -0.22;
  const pts: THREE.Vector3[] = [new THREE.Vector3(-0.4, 0.7, -0.02), new THREE.Vector3(-0.5, 0.7, 0.01)];
  const N = 120;
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    const ang = a0 + t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(cx + Math.cos(ang) * SR * (1 - 0.1 * t), 0.7 - t * 0.6, cz + Math.sin(ang) * SR * (1 - 0.1 * t)));
  }
  const endAng = a0 + turns * Math.PI * 2;
  const tx = -Math.sin(endAng);
  const tz = Math.cos(endAng);
  const last = pts[pts.length - 1]!;
  pts.push(new THREE.Vector3(last.x + tx * 0.14, 0.085, last.z + tz * 0.14), new THREE.Vector3(last.x + tx * 0.3, 0.06, last.z + tz * 0.3));
  const curve = new THREE.CatmullRomCurve3(pts);
  const RAD = 12;
  const tube = new THREE.TubeGeometry(curve, 400, 0.062, RAD, false);
  const cols = new Float32Array(tube.attributes.position!.count * 3);
  const yellow = new THREE.Color(0xf2b320);
  const red = new THREE.Color(0xd8362a);
  for (let i = 0; i < tube.attributes.position!.count; i++) {
    const j = i % (RAD + 1);
    (j >= 3 && j <= 9 ? yellow : red).toArray(cols, i * 3);
  }
  tube.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.add(new THREE.Mesh(tube, std(0xffffff, { vertexColors: true, roughness: 0.45 })));
  const stilts: THREE.BufferGeometry[] = [];
  for (let k = 0.1; k < 0.97; k += 0.055) {
    const p = curve.getPoint(k);
    stilts.push(new THREE.CylinderGeometry(0.011, 0.011, p.y - 0.04, 6).translate(p.x, (p.y - 0.04) / 2 + 0.0, p.z));
  }
  g.add(new THREE.Mesh(mergeGeometries(stilts)!, std(0x6c7480)));
  addHit(g, 2.1, 1.0, 1.0, -0.3, 0.5, 0.15);
  return g;
}

// The big decorated Christmas tree with its star, tinsel, baubles, lights and a pile of presents.
function christmasTree(): THREE.Group {
  const g = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  parts.push(colored(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 8).translate(0, 0.15, 0), 0x4a3524));
  for (let i = 0; i < 5; i++) {
    const r = 0.58 - i * 0.1;
    const y = 0.22 + i * 0.28;
    parts.push(colored(new THREE.ConeGeometry(r, 0.52, 14).translate(0, y + 0.26, 0), 0x1f7d3c));
    const sh = 0.3;
    parts.push(colored(new THREE.ConeGeometry(r * 0.6 * 1.06, sh, 14).translate(0, y + 0.52 - sh / 2 + 0.005, 0), 0xf3f7ff));
  }
  g.add(new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })));
  const top = 0.22 + 4 * 0.28 + 0.52;
  const star = xmasStar(0.13);
  star.position.y = top + 0.08;
  g.add(star);
  const radiusAt = (y: number): number => 0.58 * Math.max(0, 1 - (y - 0.22) / (top - 0.22)) + 0.04;

  // Gold tinsel spiralling down.
  const pts: THREE.Vector3[] = [];
  for (let k = 0; k <= 160; k++) {
    const t = k / 160;
    const y = 0.32 + t * (top - 0.5);
    const a = t * Math.PI * 2 * 3.4;
    pts.push(new THREE.Vector3(Math.cos(a) * (radiusAt(y) + 0.015), y, Math.sin(a) * (radiusAt(y) + 0.015)));
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 300, 0.014, 5, false), std(0xe8b84a, { emissive: 0x7a5a10, roughness: 0.35 })));

  // Baubles.
  const rb = rng(55);
  const cols = [0xd8282f, 0xe8b84a, 0x2b62c8, 0xf6f2ea, 0xb83fb0];
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.04, 12, 10), new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.55 }), 26);
  const mm = new THREE.Matrix4();
  const cc = new THREE.Color();
  for (let i = 0; i < 26; i++) {
    const y = 0.34 + rb() * (top - 0.7);
    const a = rb() * 6.283;
    const rr = radiusAt(y) + 0.02;
    mm.makeTranslation(Math.cos(a) * rr, y - 0.03, Math.sin(a) * rr);
    balls.setMatrixAt(i, mm);
    balls.setColorAt(i, cc.setHex(cols[i % cols.length]!));
  }
  g.add(balls);

  // Lights.
  const lp: THREE.Vector3[] = [];
  for (let k = 0; k < 34; k++) {
    const t = k / 34;
    const y = 0.3 + t * (top - 0.45);
    const a = t * Math.PI * 2 * 2.6 + 1;
    lp.push(new THREE.Vector3(Math.cos(a) * (radiusAt(y) + 0.045), y, Math.sin(a) * (radiusAt(y) + 0.045)));
  }
  g.add(bulbs(lp, 91));

  // Presents.
  const ribbon = std(0xe8b84a, { roughness: 0.4 });
  for (const [x, z, w, h, c, rot] of [
    [0.62, 0.12, 0.2, 0.15, 0xd8282f, 0.3],
    [0.42, 0.46, 0.16, 0.2, 0x2b62c8, -0.4],
    [0.7, -0.2, 0.13, 0.11, 0x2f9a58, 0.8],
    [0.1, 0.62, 0.18, 0.13, 0xf6f2ea, 0.1],
  ] as const) {
    const gift = new THREE.Group();
    gift.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, w), std(c)));
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, h + 0.01, 0.025), ribbon);
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.025, h + 0.01, w + 0.01), ribbon);
    const top1 = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), ribbon);
    top1.position.y = h / 2 + 0.01;
    gift.add(r1, r2, top1);
    gift.position.set(x, h / 2, z);
    gift.rotation.y = rot;
    g.add(gift);
  }
  g.userData.top = top;
  return g;
}

export interface Town {
  group: THREE.Group;
  update(t: number, dt: number): void;
  setNight(n: number): void;
  jump(): void;
  setListener(fn: (name: string) => void): void;
  setSnow(level: number): void;
  setWind(w: number): void;
}

export function buildTown(): Town {
  const group = new THREE.Group();
  const animated: Array<(t: number, dt: number) => void> = [];
  let listener: (name: string) => void = () => {};
  const emit = (name: string): void => listener(name);
  const glows: THREE.Sprite[] = [];
  const chimneys: THREE.Vector3[] = [];
  let windVal = 0;
  let fireBase = 2.0;
  const place = (o: THREE.Object3D, x: number, z: number, y = 0, rot = 0) => {
    o.position.set(x, G + y, z);
    o.rotation.y = rot;
    group.add(o);
    return o;
  };

  // Ground and snowdrifts. The drifts sit at the rim only: nothing that moves ever crosses one.
  const ground = new THREE.Mesh(new THREE.CylinderGeometry(GROUND + 0.05, GROUND + 0.05, 0.1, 96), snowMat);
  ground.position.y = G - 0.05;
  group.add(ground);
  const hillGeo = new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2); // a dome: nothing hangs below the snow
  const hills: Array<{ m: THREE.Mesh; sy: number }> = [];
  for (const [x, z, sx, sy, sz] of [
    [-3.15, -0.25, 0.4, 0.22, 0.5],
    [-1.4, -2.85, 0.9, 0.28, 0.55],
    [0.5, -3.05, 0.9, 0.22, 0.4],
    [-2.6, -2.0, 0.55, 0.25, 0.55],
  ] as const) {
    // Keep every drift inside the rim: if it reaches past the glass, slide it inwards.
    let cx = x;
    let cz = z;
    let far = 0;
    for (let a = 0; a < 32; a++) far = Math.max(far, Math.hypot(cx + Math.cos((a / 32) * 6.283) * sx, cz + Math.sin((a / 32) * 6.283) * sz));
    if (far > GROUND - 0.08) {
      const k = (Math.hypot(cx, cz) - (far - (GROUND - 0.08))) / Math.hypot(cx, cz);
      cx *= k;
      cz *= k;
    }
    const h = new THREE.Mesh(hillGeo, snowMat);
    h.scale.set(sx, sy, sz);
    h.position.set(cx, G, cz);
    group.add(h);
    hills.push({ m: h, sy });
  }

  // Landmarks.
  place(utsikten(), -1.0, -0.95, 0.08, 0.35).userData.landmark = 'ting1';
  const SKI_ROT = -1.0;
  const ski = place(skiTower(), -2.55, -1.0, 0, SKI_ROT);
  ski.userData.landmark = 'ski';
  addHit(ski, 2.0, 2.7, 0.6, 0.55, 1.3, 0);
  const jumper = makeJumper(ski, emit);
  animated.push((_t, dt) => jumper.update(dt));

  // Waterfront houses, gables to the bay.
  const wall = ['#b3342f', '#dba43f', '#a63a2e', '#e8c98a', '#c9644a', '#8a3a30', '#d98b3a'];
  const r = rng(21);
  for (let i = 0; i < 3; i++) {
    const h = 0.55 + r() * 0.45;
    const w = 0.4;
    const hs = house(w, h, 0.55, wall[i % wall.length]!, 2, Math.round(h / 0.22), 30 + i);
    place(hs, -0.1 + i * 0.47, -0.5 + (i % 2) * 0.03, 0.01);
    chimneys.push(hs.position.clone().add(hs.userData.chimney as THREE.Vector3));
  }
  for (const [hs, hx, hz] of [
    [house(0.52, 0.9, 0.6, '#d7b98f', 3, 4, 71), 0.35, -1.15],
    [house(0.46, 1.05, 0.55, '#b33a30', 2, 5, 72), 0.95, -1.05],
  ] as const) {
    place(hs, hx, hz);
    chimneys.push(hs.position.clone().add(hs.userData.chimney as THREE.Vector3));
  }
  const hotel = block(0.58, 1.9, 0.5, '#dfe5ea', 3, 9, 88, 0.5);
  hotel.position.y = 0.95;
  place(hotel, 0.5, -2.15, 0.95);
  const hroof = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.54), snowMat);
  hroof.position.set(0.5, G + 1.92, -2.15);
  group.add(hroof);

  // Paradiset, the pool and its slide, on the right: it doesn't need the water.
  const pool = place(paradiset(), 1.6, -1.2, 0.0, 1.83);
  pool.scale.setScalar(0.8);
  pool.userData.landmark = 'paradiset';

  // Hägglunds Arena, the hockey temple.
  const arenaObj = place(arena(), 2.3, 0.4, 0.0, -0.25);
  arenaObj.scale.setScalar(0.6);
  arenaObj.userData.landmark = 'arena';

  // The quay with its two harbour cranes, and the old steamer frozen into the bay.
  const qm = std(0x7d848d);
  place(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 1.3), [qm, qm, snowMat, qm, qm, qm]), 1.5, 1.0, 0.035);
  for (const [z, cab, ph] of [
    [0.62, 0x2f7d4f, 0],
    [1.38, 0x2a6bb8, 2.1],
  ] as const) {
    const c = crane(cab);
    place(c.group, 1.5, z, 0.07).userData.landmark = 'cranes';
    addHit(c.group, 0.5, 1.7, 0.5, 0, 0.85, 0);
    animated.push((t) => {
      c.boom.rotation.y = Math.PI + 0.3 * Math.sin(t * 0.22 + ph);
    });
  }
  const ice = new THREE.Vector3(0.2, G, 1.0);
  place(ship(), ice.x + 0.82, ice.z, 0.02, Math.PI / 2);


  // The frozen bay.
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
  deck.position.set(ice.x, G + 0.03, -0.12);
  group.add(deck);

  const skaters: THREE.Group[] = [];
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
    const hat = santaHat(0.034);
    hat.position.set(0, 0.236, 0.012);
    sk.add(body, legs, head, hat);
    {
      const stick = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.15, 0.011), std(0x9b6b3a));
      stick.position.set(0.07, 0.1, 0.06);
      stick.rotation.x = 0.5;
      sk.add(stick);
    }
    sk.scale.setScalar(1.15);
    group.add(sk);
    skaters.push(sk);
    const rx = 0.22 + rs() * 0.36;
    const rz = 0.2 + rs() * 0.3;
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

  // Two goals and a puck that gets passed from skater to skater.
  for (const dir of [1, -1]) {
    const goal = new THREE.Group();
    const red = std(0xc92a2a);
    for (const x of [-0.07, 0.07]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.07, 0.012), red);
      post.position.set(x, 0.035, 0);
      goal.add(post);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.012), red);
    bar.position.y = 0.07;
    const net = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.04), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
    net.position.set(0, 0.035, -0.03);
    goal.add(bar, net);
    goal.position.set(ice.x, G + 0.03, ice.z + dir * 0.84);
    goal.rotation.y = dir > 0 ? 0 : Math.PI;
    group.add(goal);
  }
  const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 12), std(0x15171c));
  group.add(puck);
  let holder = 0;
  let target = -1;
  let tHold = 0;
  let tPass = 0;
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  animated.push((t) => {
    const hs = skaters[holder]!;
    const lead = (s: THREE.Object3D, k: number) => new THREE.Vector3(s.position.x + Math.sin(s.rotation.y) * k, G + 0.036, s.position.z + Math.cos(s.rotation.y) * k);
    if (target < 0) {
      puck.position.copy(lead(hs, 0.07));
      if (t - tHold > 1.7) {
        target = (holder + 1 + Math.floor(Math.random() * (skaters.length - 1))) % skaters.length;
        tPass = t;
        emit('pass');
        from.copy(puck.position);
      }
    } else {
      const u = Math.min(1, (t - tPass) / 0.75);
      to.copy(lead(skaters[target]!, 0.18));
      puck.position.lerpVectors(from, to, 1 - (1 - u) ** 2);
      if (u >= 1) {
        holder = target;
        emit('catch');
        target = -1;
        tHold = t;
      }
    }
  });

  // Campfire with two people.
  const fire = new THREE.Vector3(-1.75, G, 1.55);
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
    fireLight.intensity = fireBase + 0.5 * Math.sin(t * 17) + 0.3 * Math.sin(t * 29);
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
  place(sm, -0.65, 0.45, 0.0, 0.7);
  const sHat = santaHat(0.055);
  sHat.position.set(0, 0.32, 0.005);
  sm.add(sHat);
  const xtree = place(christmasTree(), -1.0, 2.15, 0.0, 0.4);
  xtree.scale.setScalar(0.8);


  // ---- The church, a water tower, a railway that runs through two tunnels, a road with cars, chimney smoke.
  place(church(), -0.45, -1.65, 0.0, 0.1).userData.landmark = 'church';
  place(waterTower(), -1.95, -1.7, 0.0);

  // The railway curves along the front-left rim, in front of everything, and goes into a rock tunnel at each end.
  const deg = (d: number): number => THREE.MathUtils.degToRad(d);
  const RR = 3.0;
  const B0 = deg(100);
  const B1 = deg(166);
  const M0 = deg(112); // the tunnel mouths: the train is hidden outside this stretch
  const M1 = deg(154);
  const ballast = new THREE.Mesh(new THREE.RingGeometry(RR - 0.085, RR + 0.085, 96, 1, -B1, B1 - B0).rotateX(-Math.PI / 2), std(0x9aa3b2));
  place(ballast, 0, 0, 0.007);
  const steelRail = std(0x4a4f58, { metalness: 0.5, roughness: 0.4 });
  for (const dr of [-0.045, 0.045]) {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(RR + dr, 0.008, 4, 96, B1 - B0).rotateZ(-B1).rotateX(-Math.PI / 2), steelRail);
    place(rail, 0, 0, 0.02);
  }
  const sleepers: THREE.BufferGeometry[] = [];
  for (let ang = B0 + 0.01; ang < B1; ang += 0.019) {
    const g = new THREE.BoxGeometry(0.022, 0.01, 0.13);
    g.rotateY(Math.atan2(-Math.cos(ang), -Math.sin(ang)));
    g.translate(Math.cos(ang) * RR, 0, Math.sin(ang) * RR);
    sleepers.push(g);
  }
  place(new THREE.Mesh(mergeGeometries(sleepers)!, std(0x5b4636)), 0, 0, 0.017);
  // A tunnel's mouth faces the track; its body runs on out towards the rim.
  const tunnelAt = (ang: number, dir: number): void => {
    const t = tunnel();
    t.position.set(Math.cos(ang) * RR, G, Math.sin(ang) * RR);
    t.rotation.y = Math.atan2(Math.cos(ang) * dir, Math.sin(ang) * dir);
    group.add(t);
  };
  tunnelAt(M0, 1);
  tunnelAt(M1, -1);
  const trainGlow = new THREE.SpriteMaterial({ map: dotTexture(0.1), color: 0xfff0c0, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false });
  const train = makeTrain(trainGlow);
  train.visible = false;
  group.add(train);
  let tDir = 1;
  let tA = B0;
  let tWait = new URLSearchParams(location.search).has('train') ? 0.2 : 5;
  let tRun = false;
  animated.push((_t, dt) => {
    if (!tRun) {
      tWait -= dt;
      if (tWait <= 0) {
        tRun = true;
        tDir = -tDir;
        tA = tDir > 0 ? B0 : B1;
        emit('train');
      }
    } else {
      tA += (tDir * dt * 0.36) / RR;
      if ((tDir > 0 && tA > B1) || (tDir < 0 && tA < B0)) {
        tRun = false;
        tWait = 14 + Math.random() * 14;
      }
    }
    train.visible = tRun && tA > M0 && tA < M1;
    train.position.set(Math.cos(tA) * RR, G + 0.016, Math.sin(tA) * RR);
    train.rotation.y = Math.atan2(-Math.cos(tA) * tDir, -Math.sin(tA) * tDir);
  });

  // The road hugs the front-right rim of the globe, so no drift, tree or house is ever in its way.
  const ROAD = 3.0;
  const A0 = THREE.MathUtils.degToRad(12);
  const A1 = THREE.MathUtils.degToRad(86);
  const roadGeo = new THREE.RingGeometry(ROAD - 0.17, ROAD + 0.17, 72, 1, -A1, A1 - A0).rotateX(-Math.PI / 2);
  place(new THREE.Mesh(roadGeo, std(0xaab3c4, { roughness: 0.9 })), 0, 0, 0.006);
  for (const dr of [-0.2, 0.2]) {
    const bank = new THREE.Mesh(new THREE.TorusGeometry(ROAD + dr, 0.035, 6, 64, A1 - A0).rotateZ(-A1).rotateX(-Math.PI / 2), snowMat);
    bank.scale.y = 0.8;
    place(bank, 0, 0, 0.01);
  }
  const carGlow = new THREE.SpriteMaterial({ map: dotTexture(0.1), color: 0xfff0c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const cars = (
    [
      [0.55, 1, 0xd8282f, 0.3],
      [1.55, 1, 0x2b62c8, 0.26],
      [1.2, -1, 0xf0b92b, 0.28],
      [0.7, -1, 0x2f9a58, 0.24],
    ] as const
  ).map(([a0, dir, color, sp]) => ({ c: makeCar(color, carGlow), a: a0 as number, dir: dir as number, w: sp / ROAD }));
  for (const k of cars) group.add(k.c);
  animated.push((_t, dt) => {
    for (const k of cars) {
      k.a += k.dir * k.w * dt;
      if (k.a > A1) k.a = A0;
      if (k.a < A0) k.a = A1;
      const lane = k.dir > 0 ? ROAD - 0.075 : ROAD + 0.075;
      const fade = Math.min(1, Math.min(k.a - A0, A1 - k.a) / 0.1);
      k.c.scale.setScalar(Math.max(0.02, fade));
      k.c.position.set(Math.cos(k.a) * lane, G + 0.012, Math.sin(k.a) * lane);
      k.c.rotation.y = Math.atan2(-Math.cos(k.a) * k.dir, -Math.sin(k.a) * k.dir);
    }
  });

  const SM = 14;
  const smokePos = new Float32Array(chimneys.length * SM * 3);
  const smokeAge = new Float32Array(chimneys.length * SM).map((_v, i) => (i % SM) / SM);
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  smokeGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 6);
  const smoke = new THREE.Points(smokeGeo, new THREE.PointsMaterial({ map: dotTexture(0.25), color: 0xd5dbe8, size: 0.11, transparent: true, opacity: 0.5, depthWrite: false }));
  group.add(smoke);
  animated.push((t, dt) => {
    chimneys.forEach((c, ci) => {
      for (let j = 0; j < SM; j++) {
        const i = ci * SM + j;
        let a = smokeAge[i]! + dt / 4.5;
        if (a > 1) a -= 1;
        smokeAge[i] = a;
        smokePos[i * 3] = c.x + (0.04 + 0.28 * windVal) * a * a * 1.6 + Math.sin(t * 0.8 + i) * 0.015 * a;
        smokePos[i * 3 + 1] = G + c.y + 0.02 + a * 0.55;
        smokePos[i * 3 + 2] = c.z + Math.cos(t * 0.7 + i * 1.3) * 0.015 * a;
      }
    });
    smokeGeo.attributes.position!.needsUpdate = true;
  });

  // Street lamps with a warm glow.
  const glowMat = new THREE.SpriteMaterial({ map: dotTexture(0.1), color: 0xffc27a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const lampSpots: Array<[number, number]> = [
    [-0.65, -0.12],
    [1.4, -0.12],
    [-0.4, 2.15],
    [1.35, 2.15],
  ];
  for (const d of [28, 50, 72]) lampSpots.push([Math.cos((d * Math.PI) / 180) * 2.72, Math.sin((d * Math.PI) / 180) * 2.72]);
  for (const [x, z] of lampSpots) {
    const l = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.36, 10), candyMat);
    pole.position.y = 0.18;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }));
    bulb.position.y = 0.38;
    const glow = new THREE.Sprite(glowMat);
    glow.scale.setScalar(0.3);
    glow.position.y = 0.38;
    glows.push(glow);
    l.add(pole, bulb, glow);
    place(l, x, z);
  }

  // Forest.
  const spruce = new THREE.InstancedMesh(spruceGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 90);
  // Trees stand only where nothing else does: the outer rim, minus the road, the railway and the ski run.
  const skiDir = new THREE.Vector2(Math.cos(SKI_ROT), -Math.sin(SKI_ROT));
  const skiO = new THREE.Vector2(-2.55, -1.0);
  const keepClear = (x: number, z: number): boolean => {
    const rho = Math.hypot(x, z);
    const ang = Math.atan2(z, x);
    if (ang > deg(0) && ang < deg(178) && rho > 2.4) return true; // the road, the railway and their tunnels along the front rim
    const rx = x - skiO.x;
    const rz = z - skiO.y;
    const along = rx * skiDir.x + rz * skiDir.y;
    if (along > -0.4 && along < 3.0 && Math.abs(rx * skiDir.y - rz * skiDir.x) < 0.65) return true; // the ski run
    for (const [ax, az, ar] of [
      [-1.0, -0.95, 0.9],
      [0.2, 1.0, 1.25],
      [0.4, -0.5, 1.3],
      [-0.45, -1.65, 0.6],
      [-1.95, -1.7, 0.4],
      [-1.75, 1.55, 0.5],
      [-1.0, 2.15, 0.75],
      [-0.65, 0.45, 0.3],
      [1.6, -1.2, 1.15],
      [0.5, -2.15, 0.5],
      [2.3, 0.4, 0.75],
      [1.5, 1.0, 0.85],
    ] as const)
      if (Math.hypot(x - ax, z - az) < ar) return true;
    return false;
  };
  const rt = rng(99);
  const m = new THREE.Matrix4();
  const col = new THREE.Color();
  const treeBulbs: THREE.Vector3[] = [];
  let placed = 0;
  for (let tries = 0; tries < 6000 && placed < 90; tries++) {
    const ang = rt() * Math.PI * 2;
    const rad = 2.2 + Math.sqrt(rt()) * 1.0;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    const s0 = (0.5 + rt() * 0.55) * (rad > 2.8 ? 1.05 : 0.85);
    if (rad > GROUND - 0.12 - 0.46 * s0 || keepClear(x, z)) continue;
    m.compose(new THREE.Vector3(x, G, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rt() * 6), new THREE.Vector3(s0, s0 * (0.9 + rt() * 0.3), s0));
    spruce.setMatrixAt(placed, m);
    if (placed < 22) {
      for (let b = 0; b < 9; b++) {
        const t = b / 8;
        const yy = 0.35 + t * 0.95;
        const aa = t * 5.5 + placed;
        const rr = (0.42 * (1 - (yy - 0.25) / 1.4) + 0.05) * s0;
        treeBulbs.push(new THREE.Vector3(x + Math.cos(aa) * rr, G + yy * s0 * 1.0, z + Math.sin(aa) * rr));
      }
    }
    col.setScalar(0.8 + rt() * 0.3);
    spruce.setColorAt(placed, col);
    placed++;
  }
  spruce.count = placed;
  group.add(bulbs(treeBulbs, 33));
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
    setNight(n) {
      nightU.value = n;
      glowMat.opacity = 0.5 + 0.5 * n;
      for (const g of glows) g.scale.setScalar(0.28 + 0.2 * n);
      (iceMesh.material as THREE.MeshPhysicalMaterial).emissiveIntensity = 0.28 + 0.4 * n;
      fireBase = 2.0 + 1.4 * n;
      carGlow.opacity = 0.1 + 0.7 * n;
      trainGlow.opacity = 0.15 + 0.7 * n;
    },
    setSnow(l) {
      for (const m of roofSnow) m.scale.y = 0.5 + 3.5 * l;
      for (const h of hills) h.m.scale.y = h.sy * (0.75 + 0.5 * l);
    },
    setWind(w) {
      windVal = w;
    },
    jump: () => jumper.trigger(),
    setListener(fn) {
      listener = fn;
    },
  };
}
