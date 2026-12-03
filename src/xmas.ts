// The christmassy page around the globe: string lights across the top, a countdown, snow falling behind the glass.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NS = 'http://www.w3.org/2000/svg';
const COLORS = ['#ff3b30', '#ffc23a', '#35d06a', '#3aa0ff'];

function drawLights(): void {
  const host = document.querySelector<SVGSVGElement>('#lights');
  if (!host) return;
  const w = innerWidth;
  const swag = Math.max(90, Math.min(140, w / 9));
  const n = Math.ceil(w / swag);
  host.replaceChildren();
  host.setAttribute('width', String(w));
  host.setAttribute('height', '58');
  let d = '';
  const bulbs: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const x0 = i * swag;
    const x1 = x0 + swag;
    const cx = (x0 + x1) / 2;
    d += `M${x0},3 Q${cx},43 ${x1},3 `;
    for (const t of [0.14, 0.38, 0.62, 0.86]) {
      const u = 1 - t;
      bulbs.push([u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * 3 + 2 * u * t * 43 + t * t * 3]);
    }
  }
  const wire = document.createElementNS(NS, 'path');
  wire.setAttribute('d', d);
  wire.setAttribute('fill', 'none');
  wire.setAttribute('stroke', '#0c2e22');
  wire.setAttribute('stroke-width', '2');
  host.appendChild(wire);
  bulbs.forEach(([x, y], i) => {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)})`);
    g.setAttribute('class', `b c${i % 4}`);
    g.style.color = COLORS[i % 4]!;
    const cap = document.createElementNS(NS, 'rect');
    cap.setAttribute('x', '-2.5');
    cap.setAttribute('width', '5');
    cap.setAttribute('height', '5');
    cap.setAttribute('fill', '#c9a24a');
    const bulb = document.createElementNS(NS, 'ellipse');
    bulb.setAttribute('cy', '11');
    bulb.setAttribute('rx', '4.6');
    bulb.setAttribute('ry', '6.6');
    bulb.setAttribute('fill', 'currentColor');
    g.append(cap, bulb);
    host.appendChild(g);
  });
}
drawLights();
addEventListener('resize', drawLights);

function countdown(): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((new Date(now.getFullYear(), 11, 24).getTime() - today.getTime()) / 86400000);
  if (days > 1) return `${days} days until Christmas Eve`;
  if (days === 1) return 'Christmas Eve is tomorrow';
  if (days === 0) return 'It is Christmas Eve';
  return 'God jul och gott nytt år';
}
const cd = document.querySelector('#countdown');
if (cd) cd.textContent = countdown();

const cv = document.querySelector<HTMLCanvasElement>('#bgsnow');
if (cv && !reduce) {
  const ctx = cv.getContext('2d')!;
  let w = 0;
  let h = 0;
  const flakes: Array<{ x: number; y: number; r: number; v: number; ph: number }> = [];
  const size = (): void => {
    const dpr = Math.min(devicePixelRatio, 1.5);
    w = innerWidth;
    h = innerHeight;
    cv.width = w * dpr;
    cv.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const want = Math.min(170, Math.round((w * h) / 9000));
    while (flakes.length < want) flakes.push({ x: Math.random() * w, y: Math.random() * h, r: 0.8 + Math.random() * 2.2, v: 14 + Math.random() * 30, ph: Math.random() * 6.28 });
    flakes.length = want;
  };
  size();
  addEventListener('resize', size);
  let last = performance.now();
  const tick = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.y += f.v * dt;
      f.x += Math.sin(now / 1700 + f.ph) * 9 * dt;
      if (f.y > h + 4) {
        f.y = -4;
        f.x = Math.random() * w;
      }
      ctx.fillStyle = `rgba(255,255,255,${0.25 + f.r * 0.17})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, 6.3);
      ctx.fill();
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
