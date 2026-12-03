import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Sound } from './audio';
import { makeSleigh } from './sleigh';
import { buildTown, dotTexture, G, landmarkOf, R, rng, xmasU } from './town';

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
const coarse = matchMedia('(pointer: coarse)').matches; // a phone or tablet: go easier on the GPU
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
const look = new THREE.Vector3(0, (R + (G - 1.18 * 1.15)) / 2 - 0.35, 0);

// The rig is the whole object you hold: glass, town and wooden base move together.
const rig = new THREE.Group();
const globe = new THREE.Group();
const stand = new THREE.Group();
rig.add(stand, globe);
scene.add(rig);
const S = R / 3; // the wooden base grows with the glass
const SH = 1.15;
const BASE_Y = G - 1.18 * SH;

// ---- Light: a low winter sun behind the town, cold sky fill, warm lamps.
const hemi = new THREE.HemisphereLight(0xaec4ff, 0x6f7aa8, 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc48a, 3.2);
sun.position.set(-5, 3, -3.7);
sun.castShadow = true;
sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
sun.shadow.camera.left = sun.shadow.camera.bottom = -4.1;
sun.shadow.camera.right = sun.shadow.camera.top = 4.1;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 18;
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.02;
globe.add(sun);
const fill = new THREE.DirectionalLight(0xbcd0ff, 1.5);
fill.position.set(2.5, 3, 7);
globe.add(fill);

// ---- Sky dome inside the glass, painted like the last picture: sun on the horizon, spruce forest below it.
function skyTexture(night: boolean): THREE.CanvasTexture {
  const W = 2048;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d')!;
  const horizon = H / 2;
  const g = x.createLinearGradient(0, 0, 0, horizon + 12);
  const stops = night
    ? ['#04061a', '#0a1236', '#17285a', '#2a4274', '#3d5a88']
    : ['#2c3f7a', '#6f84c4', '#d9a7b0', '#ffc67a', '#ffe2a0'];
  [0, 0.45, 0.78, 0.93, 1].forEach((o, i) => g.addColorStop(o, stops[i]!));
  x.fillStyle = g;
  x.fillRect(0, 0, W, horizon + 12);
  const sx = W * 0.8976;
  const sy = horizon - 24;
  const sx2 = night ? W * 0.18 : sx;
  const sy2 = night ? horizon - 330 : sy;
  for (const [rad, a] of night ? ([[260, 0.18], [90, 0.4]] as const) : ([[420, 0.28], [190, 0.45], [70, 0.9]] as const)) {
    const rg = x.createRadialGradient(sx2, sy2, 0, sx2, sy2, rad);
    rg.addColorStop(0, night ? `rgba(190,215,255,${a})` : `rgba(255,236,170,${a})`);
    rg.addColorStop(1, night ? 'rgba(150,180,255,0)' : 'rgba(255,200,120,0)');
    x.fillStyle = rg;
    x.fillRect(sx2 - rad, sy2 - rad, rad * 2, rad * 2);
  }
  x.fillStyle = night ? '#eef3ff' : '#fff6d6';
  x.beginPath();
  x.arc(sx2, sy2, night ? 26 : 15, 0, 7);
  x.fill();
  if (night) {
    x.fillStyle = '#17285a';
    x.beginPath();
    x.arc(sx2 + 14, sy2 - 6, 24, 0, 7);
    x.fill();
    const rs2 = rng(31);
    for (let i = 0; i < 520; i++) {
      x.fillStyle = `rgba(255,255,255,${0.25 + rs2() * 0.75})`;
      const sz = rs2() < 0.1 ? 2.6 : 1.4;
      x.fillRect(rs2() * W, rs2() * (horizon - 30), sz, sz);
    }
  }
  // Streaks of cloud.
  const r = rng(4);
  for (let i = 0; i < 26; i++) {
    const cx = r() * W;
    const cy = 120 + r() * 300;
    const w = 160 + r() * 380;
    const cg = x.createRadialGradient(cx, cy, 0, cx, cy, w);
    cg.addColorStop(0, i % 3 ? 'rgba(255,200,180,0.17)' : 'rgba(120,140,200,0.18)');
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    x.save();
    x.translate(cx, cy);
    x.scale(1, 0.1);
    x.translate(-cx, -cy);
    x.fillStyle = cg;
    x.fillRect(cx - w, cy - w, w * 2, w * 2);
    x.restore();
  }
  // The Höga Kusten: blue hills on the horizon.
  const hr = rng(8);
  for (let layer = 0; layer < 2; layer++) {
    x.fillStyle = night ? (layer ? '#1a2a4c' : '#222f55') : layer ? '#7c8fb3' : '#9aa9c8';
    x.beginPath();
    x.moveTo(0, horizon + 10);
    const ph1 = hr() * 6;
    const ph2 = hr() * 6;
    for (let px = 0; px <= W; px += 8) {
      const hh = (layer ? 34 : 56) + 24 * Math.sin(px * 0.004 + ph1) + 14 * Math.sin(px * 0.011 + ph2) + (layer ? 0 : 18 * Math.sin(px * 0.0021));
      x.lineTo(px, horizon - hh);
    }
    x.lineTo(W, horizon + 10);
    x.fill();
  }
  // Far forest.
  const fg = x.createLinearGradient(0, horizon - 30, 0, H * 0.68);
  fg.addColorStop(0, night ? '#1b2a4a' : '#4a5f86');
  fg.addColorStop(0.35, night ? '#46608d' : '#c4d4ec');
  fg.addColorStop(1, night ? '#5a74a0' : '#eaf1ff');
  x.fillStyle = fg;
  x.fillRect(0, horizon - 4, W, H);
  for (let layer = 0; layer < 2; layer++) {
    x.fillStyle = night ? (layer ? '#0c1b26' : '#14263a') : layer ? '#1f3a40' : '#3b536b';
    const base = horizon + 8 + layer * 14;
    for (let px = -20; px < W + 20; px += 7 + r() * 5) {
      const h = (layer ? 20 : 26) + r() * 28;
      const w = 7 + r() * 6;
      x.beginPath();
      x.moveTo(px - w, base);
      x.lineTo(px, base - h);
      x.lineTo(px + w, base);
      x.fill();
    }
    x.fillRect(0, base - 2, W, 30);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const CUT = Math.acos(G / R);
const domeGeo = new THREE.SphereGeometry(R - 0.04, 64, 48, 0, Math.PI * 2, 0, CUT);
const dome = new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ map: skyTexture(false), side: THREE.BackSide, toneMapped: false }));
const nightMat = new THREE.MeshBasicMaterial({ map: skyTexture(true), side: THREE.BackSide, toneMapped: false, transparent: true, opacity: 0, depthWrite: false });
const nightDome = new THREE.Mesh(domeGeo, nightMat);
nightDome.renderOrder = 1;
const auroraMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.BackSide,
  uniforms: { t: { value: 0 }, k: { value: 0 } },
  vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    varying vec3 p; uniform float t; uniform float k;
    void main(){
      float a = atan(p.z, p.x);
      float h = p.y / ${(R - 0.04).toFixed(2)};
      float band = sin(a * 3.0 + t * 0.35 + sin(a * 7.0 + t * 0.6) * 0.6) * 0.5 + 0.5;
      float curtain = smoothstep(0.12, 0.34, h) * (1.0 - smoothstep(0.34, 0.95, h));
      float rays = 0.55 + 0.45 * sin(a * 46.0 + t * 1.3 + sin(a * 13.0 - t) * 2.0);
      float v = band * curtain * rays * k;
      vec3 c = mix(vec3(0.15, 1.0, 0.55), vec3(0.65, 0.3, 0.95), smoothstep(0.2, 0.7, h + 0.15 * sin(a * 5.0 + t * 0.4)));
      gl_FragColor = vec4(c * v * 0.85, v);
    }`,
});
const aurora = new THREE.Mesh(domeGeo, auroraMat);
aurora.renderOrder = 2;
globe.add(dome, nightDome, aurora);

// ---- The town.
const town = buildTown();
const turntable = new THREE.Group();
turntable.rotation.y = Number(new URLSearchParams(location.search).get('rot') ?? 0);
turntable.add(town.group);
globe.add(turntable);

// ---- The glass, the wooden base and the plaque.
const pmrem = new THREE.PMREMGenerator(renderer);
const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
let night = 0;
const glass = new THREE.Mesh(
  new THREE.SphereGeometry(R, 96, 64, 0, Math.PI * 2, 0, CUT),
  new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.09,
    roughness: 0.02,
    metalness: 0,
    envMap: env,
    envMapIntensity: 1.6,
    clearcoat: 1,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
);
glass.renderOrder = 10;
globe.add(glass);
const rimRing = new THREE.Mesh(
  new THREE.TorusGeometry(Math.sqrt(R * R - G * G), 0.035, 12, 96).rotateX(Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0xd9b46a, metalness: 0.9, roughness: 0.3, envMap: env }),
);
rimRing.position.y = G;
stand.add(rimRing);

const woodTex = (() => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d')!;
  x.fillStyle = '#4a2a1a';
  x.fillRect(0, 0, 512, 256);
  const r = rng(12);
  for (let i = 0; i < 160; i++) {
    x.fillStyle = r() > 0.5 ? 'rgba(20,8,0,0.22)' : 'rgba(210,140,80,0.12)';
    x.fillRect(0, r() * 256, 512, 1 + r() * 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const profile = [
  [0, BASE_Y],
  [3.38 * S, BASE_Y],
  [3.42 * S, BASE_Y + 0.08 * SH],
  [3.36 * S, BASE_Y + 0.3 * SH],
  [3.34 * S, BASE_Y + 0.7 * SH],
  [3.1 * S, BASE_Y + 0.92 * SH],
  [2.95 * S, BASE_Y + 1.0 * SH],
  [2.74 * S, G - 0.07],
  [2.0 * S, G - 0.07],
].map(([a, b]) => new THREE.Vector2(a, b));
const base = new THREE.Mesh(
  new THREE.LatheGeometry(profile, 96),
  new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.45, metalness: 0.05, envMap: env, envMapIntensity: 0.5 }),
);
base.castShadow = false;
stand.add(base);

function plaqueTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 160;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 160);
  g.addColorStop(0, '#f2d58c');
  g.addColorStop(0.5, '#c9a04f');
  g.addColorStop(1, '#9b7630');
  x.fillStyle = g;
  x.fillRect(0, 0, 768, 160);
  x.strokeStyle = 'rgba(70,40,5,0.7)';
  x.lineWidth = 5;
  x.strokeRect(10, 10, 748, 140);
  x.fillStyle = '#3b2408';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '700 72px Georgia, serif';
  x.fillText('ÖRNSKÖLDSVIK', 384, 70);
  x.font = '400 italic 30px Georgia, serif';
  x.fillText('God Jul · 63°17′N', 384, 125);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const plaque = new THREE.Mesh(
  new THREE.BoxGeometry(1.9 * SH, 0.4 * SH, 0.05),
  [0x8a6a2c, 0x8a6a2c, 0x8a6a2c, 0x8a6a2c, new THREE.MeshStandardMaterial({ map: plaqueTexture(), metalness: 0.6, roughness: 0.35, envMap: env }), 0x8a6a2c].map((m) =>
    m instanceof THREE.Material ? m : new THREE.MeshStandardMaterial({ color: m, metalness: 0.7, roughness: 0.4 }),
  ),
);
plaque.position.set(0, BASE_Y + 0.4 * SH, 3.34 * S);
plaque.rotation.x = -0.06;
stand.add(plaque);

// A holly garland round the base, with berries and four big red bows.
{
  const ringY = BASE_Y + 0.74 * SH;
  const ringR = 3.33 * S;
  const rl = rng(808);
  const leaves = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.8 }), 190);
  const berries = new THREE.InstancedMesh(new THREE.SphereGeometry(0.034, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd8282f, roughness: 0.35 }), 54);
  const mt = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const tint = new THREE.Color();
  for (let i = 0; i < 190; i++) {
    const a = (i / 190) * Math.PI * 2;
    const rr = ringR + (rl() - 0.5) * 0.05;
    e.set((rl() - 0.5) * 1.2, -a + (rl() - 0.5) * 0.9, (rl() - 0.5) * 1.2);
    q.setFromEuler(e);
    mt.compose(new THREE.Vector3(Math.cos(a) * rr, ringY + (rl() - 0.5) * 0.09, Math.sin(a) * rr), q, new THREE.Vector3(0.1 + rl() * 0.04, 0.026, 0.045));
    leaves.setMatrixAt(i, mt);
    leaves.setColorAt(i, tint.setHSL(0.33 + (rl() - 0.5) * 0.05, 0.6, 0.2 + rl() * 0.14));
  }
  for (let i = 0; i < 54; i++) {
    const a = (Math.floor(i / 3) / 18) * Math.PI * 2 + 0.17 + (i % 3) * 0.035;
    mt.makeTranslation(Math.cos(a) * (ringR + 0.05), ringY + 0.035 + (i % 3) * 0.012, Math.sin(a) * (ringR + 0.05));
    berries.setMatrixAt(i, mt);
  }
  stand.add(leaves, berries);
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xc8202a, roughness: 0.4 });
  for (const deg of [58, 122, 238, 302]) {
    const a = THREE.MathUtils.degToRad(deg) - Math.PI / 2;
    const bow = new THREE.Group();
    for (const sx of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), ribbonMat);
      loop.scale.set(1.15, 0.7, 0.45);
      loop.position.set(sx * 0.2, 0.04, 0);
      loop.rotation.z = sx * 0.35;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.025), ribbonMat);
      tail.position.set(sx * 0.1, -0.22, 0);
      tail.rotation.z = sx * 0.28;
      bow.add(loop, tail);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), ribbonMat);
    knot.scale.z = 0.8;
    bow.add(knot);
    bow.position.set(Math.cos(a + Math.PI / 2) * (ringR + 0.1), ringY + 0.03, Math.sin(a + Math.PI / 2) * (ringR + 0.1));
    bow.rotation.y = Math.PI / 2 - (a + Math.PI / 2);
    bow.scale.setScalar(0.85);
    stand.add(bow);
  }
}

const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: dotTexture(), color: 0x050818, transparent: true, opacity: 0.55, depthWrite: false }),
);
shadow.scale.set(11 * S, 1, 7 * S);
shadow.position.set(0, BASE_Y - 0.01, 0.2);
scene.add(shadow);

// ---- Time, weather and sound.
const params = new URLSearchParams(location.search);
const sound = new Sound();
town.setListener((n) => sound.event(n));

function stockholmHour(): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
  const get = (t: string): number => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return (get('hour') % 24) + get('minute') / 60;
}
const smooth = (a: number, b: number, x: number): number => {
  const u = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};
// Mid-December at 63°N: the sun is up from about 09:00 to 14:50, so most of the day is dusk or dark.
const darkness = (h: number): number => (h < 12 ? 1 - smooth(7.9, 9.5, h) : smooth(14.0, 15.8, h));
const fmtTime = (h: number): string => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;

const timeEl = document.querySelector<HTMLInputElement>('#time');
const nowBtn = document.querySelector<HTMLButtonElement>('#now');
const infoEl = document.querySelector<HTMLElement>('#info');
const weatherBtn = document.querySelector<HTMLButtonElement>('#weather');
const soundBtn = document.querySelector<HTMLButtonElement>('#sound');
const shakeBtn = document.querySelector<HTMLButtonElement>('#shake');

let manualHour: number | null = params.has('night') ? 0 : params.has('hour') ? Number(params.get('hour')) : null;
let realHour = stockholmHour();
let temp: string | null = null;
const hourNow = (): number => manualHour ?? realHour;
night = darkness(hourNow());

const WEATHER = ['Clear', 'Flurries', 'Blizzard'];
let weather = Number(params.get('weather') ?? 0);
let wf = weather;
let weatherTouched = params.has('weather');
function setWeather(w: number, quiet = false): void {
  weather = w;
  if (weatherBtn) weatherBtn.textContent = WEATHER[w]!;
  if (!quiet) sound.event('weather');
}
setWeather(weather, true);

// The real sky over Örnsköldsvik, if the visitor's browser can reach it. No key, nothing sent about the visitor.
fetch('https://api.open-meteo.com/v1/forecast?latitude=63.29&longitude=18.72&current=temperature_2m,snowfall,wind_speed_10m,weather_code&wind_speed_unit=ms')
  .then((r) => r.json() as Promise<{ current: { temperature_2m: number; snowfall: number; wind_speed_10m: number; weather_code: number } }>)
  .then(({ current: c }) => {
    const deg = Math.round(c.temperature_2m);
    temp = `${deg < 0 ? '−' : ''}${Math.abs(deg)} °C`;
    const snowing = [71, 73, 75, 77, 85, 86].includes(c.weather_code) || c.snowfall > 0;
    const heavy = c.weather_code === 75 || c.weather_code === 86 || c.snowfall >= 1 || c.wind_speed_10m >= 10;
    if (!weatherTouched) setWeather(snowing ? (heavy ? 2 : 1) : 0, true);
  })
  .catch(() => {});

timeEl?.addEventListener('input', () => {
  manualHour = Number(timeEl.value);
  nowBtn?.classList.remove('hidden');
});
nowBtn?.addEventListener('click', () => {
  manualHour = null;
  nowBtn.classList.add('hidden');
  sound.event('click');
});
nowBtn?.classList.toggle('hidden', manualHour === null);
weatherBtn?.addEventListener('click', () => {
  weatherTouched = true;
  setWeather((weather + 1) % 3);
});
soundBtn?.addEventListener('click', () => {
  void sound.toggle().then((on) => {
    soundBtn.textContent = on ? 'Sound on' : 'Sound off';
    soundBtn.classList.toggle('active', on);
  });
});
setInterval(() => {
  realHour = stockholmHour();
}, 20000);

// ---- Landmarks: tap a building and the town turns to face you, the camera moves in and a card tells its story.
interface Info { title: string; text: string; h: number; zoom: number }
const INFO: Record<string, Info> = {
  ting1: {
    title: 'Ting1, “the tower on the Ting”',
    text: 'Eleven floors of glazed ceramic balconies in red, orange, yellow and green, built on top of the grey concrete courthouse from 1967. The architect, Gert Wingårdh, took the colours from the art of Bengt Lindström.',
    h: 1.0,
    zoom: 0.62,
  },
  ski: {
    title: 'Paradiskullen',
    text: 'Sweden’s first plastic-covered ski jump (1961), and a landmark you can see from all over downtown. Örnsköldsvik hosted six ski jumping World Cup competitions between 1985 and 1994.',
    h: 1.1,
    zoom: 0.6,
  },
  arena: {
    title: 'Hägglunds Arena',
    text: 'Home of Modo Hockey since it opened on 26 August 2006, with room for about 7,100 at a hockey game. It has been called Swedbank Arena, Fjällräven Center and, since 2021, Hägglunds Arena.',
    h: 0.3,
    zoom: 0.55,
  },
  cranes: {
    title: 'The harbour cranes',
    text: 'Two luffing cranes made by Jerfeds Mekaniska Verkstad: the green one from the early 1950s and the blue one from the early 1960s. Both have been protected as listed buildings since 13 September 2010.',
    h: 0.8,
    zoom: 0.6,
  },
  paradiset: {
    title: 'Paradiset',
    text: 'The town’s swimming and adventure pool, in the middle of town. It opened as a swimming and sports hall in 1971 and got its adventure pool in 1992. The “Magic Eye” water slide, about 180 metres long, was added in 2004.',
    h: 0.5,
    zoom: 0.55,
  },
  church: {
    title: 'Örnsköldsviks kyrka',
    text: 'The town church, designed by the architect Gustaf Améen and taken into use in 1910.',
    h: 0.4,
    zoom: 0.5,
  },
};
const landmarks = new Map<string, THREE.Object3D>();
town.group.traverse((o) => {
  const n = o.userData.landmark;
  if (typeof n === 'string' && !landmarks.has(n)) landmarks.set(n, o);
});
const cardEl = document.querySelector<HTMLElement>('#card');
const cardTitle = document.querySelector<HTMLElement>('#card-title');
const cardText = document.querySelector<HTMLElement>('#card-text');
let focusName: string | null = null;
let focusF = 0;
let focusYaw = 0;
function openFocus(name: string): void {
  const o = landmarks.get(name);
  const info = INFO[name];
  if (!o || !info) return;
  focusName = name;
  let want = -Math.atan2(o.position.x, o.position.z);
  while (want - turntable.rotation.y > Math.PI) want -= Math.PI * 2;
  while (want - turntable.rotation.y < -Math.PI) want += Math.PI * 2;
  focusYaw = want;
  if (cardTitle) cardTitle.textContent = info.title;
  if (cardText) cardText.textContent = info.text;
  cardEl?.classList.add('open');
  sound.event('click');
}
function closeFocus(): void {
  if (focusName === null) return;
  focusName = null;
  cardEl?.classList.remove('open');
}
document.querySelector('#card-close')?.addEventListener('click', closeFocus);
addEventListener('keydown', (e) => {
  if (e.code === 'Escape') closeFocus();
});
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pick(clientX: number, clientY: number): string | null {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  // Real geometry wins; the invisible, generous hit boxes only catch near misses.
  const hits = raycaster.intersectObject(town.group, true);
  for (const h of hits) if (!h.object.userData.hitbox && landmarkOf(h.object)) return landmarkOf(h.object);
  for (const h of hits) if (landmarkOf(h.object)) return landmarkOf(h.object);
  return null;
}

// ---- Santa's sleigh crosses the sky now and then.
const sleigh = makeSleigh();
globe.add(sleigh.group, sleigh.trail);

// ---- Haze: in a blizzard the sky inside the glass whitens.
const haze = new THREE.Mesh(
  new THREE.SphereGeometry(R - 0.12, 48, 32, 0, Math.PI * 2, 0, CUT),
  new THREE.MeshBasicMaterial({ color: 0xe3ebff, side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
);
haze.renderOrder = 4;
globe.add(haze);

// ---- Snow: flakes live in the globe, with a little physics.
const N = coarse ? 2600 : 4600;
const pos = new Float32Array(N * 3);
const vel = new Float32Array(N * 3);
const seed = new Float32Array(N);
const resting = new Uint8Array(N);
const rf = rng(77);
const FLOOR = G + 0.035;
for (let i = 0; i < N; i++) {
  let x: number, y: number, z: number;
  do {
    x = (rf() * 2 - 1) * R;
    y = FLOOR + rf() * (R - FLOOR);
    z = (rf() * 2 - 1) * R;
  } while (x * x + y * y + z * z > (R - 0.15) ** 2);
  pos.set([x, y, z], i * 3);
  seed[i] = rf() * 100;
}
const flakeGeo = new THREE.BufferGeometry();
flakeGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
flakeGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R);
const flakeMat = new THREE.PointsMaterial({ map: dotTexture(), color: 0xffffff, size: 0.075, transparent: true, opacity: 0.95, depthWrite: false, sizeAttenuation: true });
const flakes = new THREE.Points(flakeGeo, flakeMat);
flakes.renderOrder = 5;
globe.add(flakes);

let snow = 0.35; // how much snow lies on the roofs, 0 to 1
let energy = 1.3; // how shaken the water is
let spin = 0.25;
let interacted = false;

// The rig: a spring-mounted toy. Dragging pulls it around; letting go lets it fall back onto the table.
const body = { x: 0, y: 0, vx: 0, vy: 0 };
const target = { x: 0, y: 0 };
const accel = new THREE.Vector2();
let unitsPerPx = 0.01;
let dragging = false;
let shakeT = -1;

const R2 = (R - 0.1) ** 2;
function respawn(k: number, s: number): void {
  const y = R * (0.55 + 0.4 * ((s * 7.13) % 1));
  const rad = Math.sqrt(Math.max(0.01, R2 - y * y)) * Math.sqrt(((s * 3.7) % 1) * 0.9 + 0.05);
  const a = s * 12.9898 + Math.random() * 6.28;
  pos[k] = Math.cos(a) * rad;
  pos[k + 1] = y;
  pos[k + 2] = Math.sin(a) * rad;
  vel[k] = vel[k + 1] = vel[k + 2] = 0;
}

function stepFlakes(t: number, dt: number): void {
  const e = energy;
  const damp = Math.exp(-(0.9 + e * 0.6) * dt);
  const frac = wf <= 1 ? 0.35 * wf : 0.35 + 0.65 * (wf - 1);
  const gust = 0.5 + 0.5 * Math.sin(t * 0.31) * Math.sin(t * 0.77 + 1);
  const windX = wf * 0.55 * gust;
  const windZ = wf * 0.2 * Math.sin(t * 0.23);
  // Inertia: when the glass is pushed one way the water, and the snow in it, lags the other way.
  const wake = Math.min(40, accel.length() * 0.05 + energy * 6);
  const ix = -accel.x * dt * 0.09;
  const iy = -accel.y * dt * 0.09;
  for (let i = 0; i < N; i++) {
    const k = i * 3;
    const s = seed[i]!;
    const active = i / N < frac;
    if (resting[i]) {
      if (active) {
        resting[i] = 0;
        respawn(k, s);
      } else if (e > 0.1 && Math.random() < Math.min(1, e * dt * 3 + wake * dt)) resting[i] = 0;
      else continue;
    }
    let x = pos[k]!;
    let y = pos[k + 1]!;
    let z = pos[k + 2]!;
    let vx = vel[k]!;
    let vy = vel[k + 1]!;
    let vz = vel[k + 2]!;
    const m = 0.55 + 0.9 * ((s * 1.618) % 1);
    const sink = (-0.22 - (s % 1) * 0.12) * (1 + 0.5 * Math.min(1, wf));
    vy += (sink - vy) * Math.min(1, 2.2 * dt);
    vx += Math.sin(t * 0.9 + s * 3 + y * 2) * 0.1 * dt;
    vz += Math.cos(t * 0.8 + s * 5 + x * 2) * 0.1 * dt;
    if (wf > 0.01) {
      const wk = Math.min(1, 1.2 * dt);
      vx += (windX * (0.6 + 0.8 * (s % 1)) - vx) * wk * Math.min(1, wf);
      vz += (windZ - vz) * wk * 0.5;
      vx += Math.sin(t * 2.1 + s * 9 + y * 3) * 0.7 * (wf - 0.3) * dt;
      vz += Math.cos(t * 1.9 + s * 6 + x * 3) * 0.7 * (wf - 0.3) * dt;
      vy += Math.sin(t * 1.6 + s * 4 + x * 2.5) * 0.35 * Math.max(0, wf - 1) * dt;
    }
    vx += ix * m;
    vy += iy * m;
    if (e > 0.02) {
      const f = e * 7 * dt;
      vx += (-z * 0.9 + Math.sin(t * 3.1 + s * 7 + y * 4) * 1.6) * f;
      vz += (x * 0.9 + Math.cos(t * 2.7 + s * 5 + x * 4) * 1.6) * f;
      vy += (Math.sin(t * 2.3 + s * 11 + z * 3) * 1.8 + (y < G + 0.6 ? 2.5 : 0) * Math.sin(s * 9) ** 2) * f;
    }
    vx *= damp;
    vz *= damp;
    const sp = Math.hypot(vx, vy, vz);
    if (sp > 5) {
      const c = 5 / sp;
      vx *= c;
      vy *= c;
      vz *= c;
    }
    x += vx * dt;
    y += vy * dt;
    z += vz * dt;
    if (y < FLOOR) {
      if (active) {
        respawn(k, s + t);
        continue;
      }
      y = FLOOR;
      vx = vz = 0;
      vy = e > 0.25 ? Math.abs(vy) * 0.3 + 0.2 : 0;
      resting[i] = e > 0.25 ? 0 : 1;
    }
    const d2 = x * x + y * y + z * z;
    if (d2 > R2) {
      // The glass: slide along it, bounce a little off it.
      const d = Math.sqrt(d2);
      const nx = x / d;
      const ny = y / d;
      const nz = z / d;
      const vn = vx * nx + vy * ny + vz * nz;
      if (vn > 0) {
        vx -= 1.35 * vn * nx;
        vy -= 1.35 * vn * ny;
        vz -= 1.35 * vn * nz;
      }
      const sc = (R - 0.1) / d;
      x *= sc;
      y *= sc;
      z *= sc;
    }
    pos[k] = x;
    pos[k + 1] = y;
    pos[k + 2] = z;
    vel[k] = vx;
    vel[k + 1] = vy;
    vel[k + 2] = vz;
  }
  flakeGeo.attributes.position!.needsUpdate = true;
}

function shake(amount: number): void {
  energy = Math.min(1.6, energy + amount);
}

// ---- Input: grab the globe and fling it about. A phone's motion sensors, the button and the space bar do it too.
let lastX = 0;
let lastY = 0;
let downX = 0;
let downY = 0;
let downT = 0;
let moved = false;
let hoverT = 0;
const el = renderer.domElement;
el.addEventListener('pointerdown', (e) => {
  dragging = true;
  interacted = true;
  shakeT = -1;
  lastX = downX = e.clientX;
  lastY = downY = e.clientY;
  downT = performance.now();
  moved = false;
  el.setPointerCapture(e.pointerId);
  el.style.cursor = 'grabbing';
  sound.event('click');
});
el.addEventListener('pointermove', (e) => {
  if (!dragging) {
    const nowT = performance.now();
    if (!coarse && nowT - hoverT > 90) {
      hoverT = nowT;
      el.style.cursor = pick(e.clientX, e.clientY) ? 'pointer' : 'grab';
    }
    return;
  }
  if (!moved && Math.hypot(e.clientX - downX, e.clientY - downY) > 7) {
    moved = true;
    closeFocus();
  }
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;
  target.x = THREE.MathUtils.clamp(target.x + dx * unitsPerPx, -2.6, 2.6);
  target.y = THREE.MathUtils.clamp(target.y - dy * unitsPerPx, -0.2, 2.0);
  turntable.rotation.y += dx * 0.003;
  spin = (dx * 0.003) / 0.016;
});
el.addEventListener('pointerup', (e) => {
  if (dragging && !moved && performance.now() - downT < 400) {
    const n = pick(e.clientX, e.clientY);
    if (n) openFocus(n);
    else closeFocus();
  }
});
const endDrag = (): void => {
  if (!dragging) return;
  dragging = false;
  target.x = 0;
  target.y = 0;
  el.style.cursor = 'grab';
};
el.addEventListener('pointerup', endDrag);
el.addEventListener('pointercancel', endDrag);
el.style.cursor = 'grab';

function autoShake(): void {
  interacted = true;
  sleigh.summon();
  shakeT = 0;
  town.jump();
}
shakeBtn?.addEventListener('click', () => {
  autoShake();
  void enableMotion();
});
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && e.target === document.body) {
    e.preventDefault();
    autoShake();
  }
});

let motionOn = false;
async function enableMotion(): Promise<void> {
  if (motionOn || typeof DeviceMotionEvent === 'undefined') return;
  const DME = DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
  try {
    if (typeof DME.requestPermission === 'function' && (await DME.requestPermission()) !== 'granted') return;
  } catch {
    return;
  }
  motionOn = true;
  addEventListener('devicemotion', (ev) => {
    const a = ev.acceleration ?? ev.accelerationIncludingGravity;
    if (!a) return;
    const ax = a.x ?? 0;
    const ay = a.y ?? 0;
    if (Math.hypot(ax, ay) > 5) {
      body.vx += ax * 0.06;
      body.vy += ay * 0.06;
      interacted = true;
      town.jump();
    }
  });
}

// ---- Layout.
const camBase = new THREE.Vector3();
const focusPt = new THREE.Vector3();
const camFocus = new THREE.Vector3();
const lookNow = new THREE.Vector3();
function resize(): void {
  const w = app!.clientWidth;
  const h = app!.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const vf = THREE.MathUtils.degToRad(camera.fov) / 2;
  const needH = (R - BASE_Y) * 1.2; // globe and base
  const needW = 3.4 * S * 2 * 0.99;
  const dH = needH / 2 / Math.tan(vf);
  const dW = needW / 2 / (Math.tan(vf) * camera.aspect);
  const d = Math.max(dH, dW);
  unitsPerPx = (2 * d * Math.tan(vf)) / h;
  xmasU.scale.value = renderer.domElement.height / (2 * Math.tan(vf));
  camBase.set(0, look.y + 0.35 * d, d);
  camera.position.copy(camBase);
  camera.lookAt(look);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---- Loop.
const clock = new THREE.Clock();
let time = 0;
let infoT = 0;
let shakeSound = 0;
const prevV = new THREE.Vector2();
const frame = (): void => {
  const dt = Math.max(1 / 240, Math.min(clock.getDelta(), 1 / 20));
  time += dt;

  if (params.has('shake') && shakeT < 0 && time > Number(params.get('shake')) && time < Number(params.get('shake')) + 0.1) autoShake();
  // The scripted shake (button, space bar): the globe is hurled left, right, up and down, then lets go.
  if (shakeT >= 0) {
    shakeT += dt;
    const k = Math.max(0, 1 - shakeT / 1.35);
    target.x = Math.sin(shakeT * 24) * 0.55 * k;
    target.y = 0.45 * k + Math.abs(Math.cos(shakeT * 12)) * 0.35 * k;
    if (shakeT > 1.35) {
      shakeT = -1;
      target.x = target.y = 0;
    }
  }
  // Spring-mounted body, with a table to land on.
  const stiff = dragging || shakeT >= 0 ? 260 : 55;
  const damping = dragging || shakeT >= 0 ? 20 : 4.5;
  body.vx += ((target.x - body.x) * stiff - body.vx * damping) * dt;
  body.vy += ((target.y - body.y) * stiff - body.vy * damping - (dragging || shakeT >= 0 ? 0 : 9)) * dt;
  body.x += body.vx * dt;
  body.y += body.vy * dt;
  if (body.y < 0) {
    if (body.vy < -0.8) {
      const hit = Math.min(1.5, -body.vy / 3);
      sound.event('thump', hit);
      shake(0.25 * hit);
    }
    body.y = 0;
    body.vy *= -0.32;
  }
  rig.position.set(body.x, body.y, 0);
  rig.rotation.z = THREE.MathUtils.clamp(-body.vx * 0.045, -0.3, 0.3);
  rig.rotation.x = THREE.MathUtils.clamp(-body.vy * 0.02, -0.15, 0.15);
  shadow.scale.set(11 * S * (1 - Math.min(0.35, body.y * 0.18)), 1, 7 * S * (1 - Math.min(0.35, body.y * 0.18)));
  (shadow.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - Math.min(0.5, body.y * 0.3));
  shadow.position.x = body.x * 0.85;

  // The acceleration of the glass, smoothed, drives the snow.
  const ax = (body.vx - prevV.x) / dt;
  const ay = (body.vy - prevV.y) / dt;
  prevV.set(body.vx, body.vy);
  accel.x += (THREE.MathUtils.clamp(ax, -600, 600) - accel.x) * 0.45;
  accel.y += (THREE.MathUtils.clamp(ay, -600, 600) - accel.y) * 0.45;
  const mag = accel.length();
  const speed = Math.hypot(body.vx, body.vy);
  energy = Math.max(energy, Math.min(1.6, speed * 0.3 + mag * 0.006));
  energy *= Math.exp(-0.42 * dt);
  if (energy < 0.004) energy = 0;
  shakeSound -= dt;
  if (mag > 70 && shakeSound <= 0) {
    sound.event('shake', Math.min(1.5, mag / 220));
    shakeSound = 0.17;
  }

  if (focusName !== null) {
    turntable.rotation.y += (focusYaw - turntable.rotation.y) * Math.min(1, 3.2 * dt);
    spin = 0;
  } else if (!dragging) {
    turntable.rotation.y += spin * dt;
    spin += ((interacted ? 0 : 0.05) - spin) * Math.min(1, 1.3 * dt);
  }

  // Camera: glide in on a tapped landmark.
  focusF += ((focusName !== null ? 1 : 0) - focusF) * Math.min(1, 3.2 * dt);
  const fo = focusName ? landmarks.get(focusName) : undefined;
  if (fo && focusName) {
    const info = INFO[focusName]!;
    focusPt.set(0, G + info.h, Math.hypot(fo.position.x, fo.position.z));
    camFocus.copy(focusPt).addScaledVector(camBase.clone().sub(focusPt), info.zoom * 0.8);
  }
  if (focusF > 0.002 && fo) {
    camera.position.lerpVectors(camBase, camFocus, focusF);
    lookNow.lerpVectors(look, focusPt, focusF);
  } else {
    camera.position.copy(camBase);
    lookNow.copy(look);
  }
  if (params.has('top')) {
    camera.position.set(0, 14, 0.01);
    camera.up.set(0, 0, -1);
    lookNow.set(0, G, 0);
  }
  camera.lookAt(lookNow);

  // Time of day, weather.
  const h = hourNow();
  if (timeEl && manualHour === null && document.activeElement !== timeEl) timeEl.value = String(h);
  wf += (weather - wf) * Math.min(1, 0.7 * dt);
  const n = darkness(h);
  night += (n - night) * Math.min(1, 2.5 * dt);
  nightMat.opacity = night;
  auroraMat.uniforms.t!.value = time;
  auroraMat.uniforms.k!.value = night * (1 - 0.6 * Math.min(1, wf));
  const storm = Math.min(1, wf * 0.55);
  sun.intensity = (3.2 - 2.5 * night) * (1 - 0.55 * storm);
  sun.color.setHex(night > 0.5 ? 0x8fa8ff : 0xffc48a);
  hemi.intensity = (1.25 - 0.7 * night) * (1 - 0.15 * storm);
  fill.intensity = 1.5 - 0.9 * night;
  const hz = Math.max(0, wf - 0.4) * 0.28;
  const hm = haze.material as THREE.MeshBasicMaterial;
  hm.opacity = hz;
  hm.color.setRGB(0.89 - 0.62 * night, 0.92 - 0.6 * night, 1 - 0.5 * night);
  flakeMat.size = 0.075 + 0.02 * Math.min(1, wf);
  // Snow settles on the roofs while it snows, and a hard shake knocks it off again.
  snow += dt * (wf * 0.012 - (wf < 0.05 ? 0.002 : 0) - Math.max(0, energy - 0.5) * 0.3);
  snow = THREE.MathUtils.clamp(snow, 0, 1);
  town.setSnow(snow);
  town.setWind(Math.min(1.5, wf) * (0.5 + 0.5 * Math.sin(time * 0.31) * Math.sin(time * 0.77 + 1)));
  xmasU.t.value = time;
  xmasU.night.value = night;
  sleigh.update(dt, time);
  if (sleigh.active && Math.random() < dt * 5) sound.event('bell');
  town.setNight(night);
  town.update(time, dt);
  stepFlakes(time, dt);
  sound.update({ energy, accel: mag, weather: wf, night }, time, dt);

  infoT -= dt;
  if (infoT <= 0 && infoEl) {
    infoT = 0.5;
    infoEl.textContent = `Örnsköldsvik · ${fmtTime(h)}${manualHour === null ? '' : ' (set)'}${temp ? ' · ' + temp : ''}`;
  }
  renderer.render(scene, camera);
  if (!shown) {
    shown = true;
    document.querySelector('#loading')?.remove();
  }
};
let shown = false;
renderer.setAnimationLoop(frame);
document.addEventListener('visibilitychange', () => {
  sound.setHidden(document.hidden);
  if (document.hidden) renderer.setAnimationLoop(null);
  else {
    clock.getDelta();
    renderer.setAnimationLoop(frame);
  }
});
