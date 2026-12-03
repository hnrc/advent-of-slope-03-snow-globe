// The christmassy page around the globe: string lights across the top and a countdown.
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
