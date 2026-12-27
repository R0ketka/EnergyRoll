/* EnergyRoll — новогодняя тема: включается переключателем в настройках */
(function () {
'use strict';
const KEY = 'energyroll_newyear';
const COLORS = ['#ff4d5e', '#ffd23f', '#3ddc84', '#4da3ff', '#d77bff'];

const css = document.createElement('style');
css.textContent = `
.ny-deco { position: fixed; pointer-events: none; z-index: 60; }
#ny-snow { inset: 0; width: 100vw; height: 100vh; z-index: 99990; }
#ny-garland { top: 0; left: 0; right: 0; height: 30px; display: flex; justify-content: space-between; overflow: hidden; }
#ny-garland i { flex: 0 0 34px; height: 30px; position: relative; }
#ny-garland i::before { content: ''; position: absolute; left: -2px; right: -2px; top: -8px; height: 14px; border-bottom: 2px solid #1f6b3a; border-radius: 50%; }
#ny-garland i::after { content: ''; position: absolute; left: 12px; top: 7px; width: 10px; height: 15px; border-radius: 50% 50% 50% 50% / 40% 40% 60% 60%; background: var(--c); box-shadow: 0 0 10px 3px var(--c); animation: ny-blink 1.6s ease-in-out infinite; animation-delay: var(--d); }
@keyframes ny-blink { 50% { opacity: .35; box-shadow: 0 0 2px var(--c); } }
.ny-tree { bottom: 0; width: clamp(60px, 6vw, 108px); }
.ny-tree.left { left: 0; } .ny-tree.right { right: 0; }
.ny-tree svg, #ny-santa svg, .ny-ball svg { display: block; width: 100%; height: auto; overflow: visible; }
.ny-tree circle.l { animation: ny-twinkle 1.4s ease-in-out infinite; }
@keyframes ny-twinkle { 50% { opacity: .25; } }
#ny-drift { left: 0; right: 0; bottom: 0; height: 26px; width: 100%; z-index: 59; }
.ny-ball { top: 0; width: 34px; transform-origin: 50% 0; animation: ny-swing 3.5s ease-in-out infinite alternate; }
@keyframes ny-swing { from { transform: rotate(-6deg); } to { transform: rotate(6deg); } }
#ny-santa { top: 12vh; left: 0; width: 210px; transform: translateX(-240px); animation: ny-fly 30s linear infinite; }
@keyframes ny-fly { 0% { transform: translate(-240px, 0); } 12% { transform: translate(50vw, -30px); } 25%, 100% { transform: translate(calc(100vw + 40px), 0); } }
body.ny .logo-text { position: relative; }
body.ny .logo-text::after { content: ''; position: absolute; left: -15px; top: -17px; width: 30px; height: 26px; transform: rotate(-18deg); background: var(--ny-hat) center / contain no-repeat; }
body.ny .panel-header { background-image: var(--ny-cap); background-repeat: repeat-x; background-position: top left; background-size: 90px 12px; }
body.ny .modal-content:not(.spinning):not(.settings-modal-content) { border: 6px solid transparent; background-clip: padding-box; box-shadow: 0 0 0 6px transparent; }
body.ny .modal-content:not(.spinning):not(.settings-modal-content) { border-image: repeating-linear-gradient(45deg, #e5243b 0 10px, #fff 10px 20px) 6; }
body.ny .winner-name-row::before { content: '🎄'; } body.ny .winner-name-row::after { content: '🎁'; }`;
document.head.appendChild(css);

const svgUrl = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const HAT = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 52"><path d="M8 40C12 16 30 2 46 8c8 4 10 14 9 20L45 20c-2 8 2 14 5 20z" fill="#e5243b"/><rect x="3" y="37" width="52" height="12" rx="6" fill="#fff"/><circle cx="54" cy="30" r="6" fill="#fff"/></svg>';
const CAP = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 12" preserveAspectRatio="none"><path d="M0 0H90V3C84 3 84 9 78 9S72 3 64 3 56 11 49 11 42 4 34 4 28 7 22 7 14 2 9 3 4 5 0 3Z" fill="#fff" fill-opacity=".9"/></svg>';
document.documentElement.style.setProperty('--ny-hat', svgUrl(HAT));
document.documentElement.style.setProperty('--ny-cap', svgUrl(CAP));

function tree() {
  const lights = [[60, 48], [46, 72], [72, 80], [36, 108], [62, 104], [86, 112], [28, 140], [52, 134], [78, 142], [96, 146]]
    .map(([x, y], i) => `<circle class="l" cx="${x}" cy="${y}" r="4" fill="${COLORS[i % 5]}" style="animation-delay:${(i % 4) * 0.35}s"/>`).join('');
  return `<svg viewBox="0 0 120 180"><rect x="52" y="150" width="16" height="22" fill="#6b3f22"/>
<path d="M60 22 92 72H78L104 114H86L116 156H4L34 114H16L42 72H28Z" fill="#1e7a43"/>
<path d="M60 22 74 44 66 40 60 46 52 40 46 44Z" fill="#fff"/>${lights}
<path d="M60 4 65 17 79 17 68 26 72 39 60 31 48 39 52 26 41 17 55 17Z" fill="#ffd23f"/>
<rect x="6" y="156" width="28" height="22" rx="3" fill="#e5243b"/><rect x="18" y="156" width="5" height="22" fill="#ffd23f"/>
<rect x="84" y="162" width="24" height="16" rx="3" fill="#4da3ff"/><rect x="93" y="162" width="5" height="16" fill="#fff"/></svg>`;
}
const SANTA = `<svg viewBox="0 0 220 80"><path d="M110 40 156 34" stroke="#caa15a" stroke-width="2"/>
<g fill="#a86b32"><ellipse cx="178" cy="38" rx="20" ry="10"/><circle cx="200" cy="24" r="9"/><path d="M188 36 198 24 206 30 196 44Z"/>
<path d="M164 44l-10 18M172 46l-2 19M186 46l6 18M194 42l14 14" stroke="#a86b32" stroke-width="4" fill="none"/></g>
<path d="M198 16l-6-12M198 9l6-5M204 17l7-11" stroke="#7a4a20" stroke-width="3" fill="none"/><circle cx="209" cy="26" r="3.5" fill="#ff3b3b"/>
<path d="M14 38q4 28 34 28h50q18 0 16-26-12 10-26 8H44Q30 46 14 38Z" fill="#c8102e"/>
<path d="M20 74h88q14 0 14-12M44 66v8M90 66v8" stroke="#ffd23f" stroke-width="4" fill="none"/>
<ellipse cx="38" cy="36" rx="18" ry="16" fill="#8a5a2b"/><rect x="62" y="30" width="28" height="22" rx="10" fill="#e5243b"/>
<circle cx="76" cy="24" r="9" fill="#ffd9bf"/><path d="M68 27q8 16 16 0l-4 3h-8Z" fill="#fff"/><path d="M66 20q8-18 22-8l4 8-8-4Z" fill="#e5243b"/><circle cx="93" cy="21" r="4" fill="#fff"/></svg>`;
const ball = (c) => `<svg viewBox="0 0 34 80"><path d="M17 0V48" stroke="#d9c58a" stroke-width="1.5"/><rect x="12" y="45" width="10" height="7" fill="#ffd23f"/><circle cx="17" cy="64" r="14" fill="${c}"/><ellipse cx="12" cy="59" rx="4" ry="6" fill="#fff" opacity=".45"/></svg>`;

let nodes = [], raf = 0;
function deco(id, cls, html) {
  const d = document.createElement('div');
  d.className = 'ny-deco' + (cls ? ' ' + cls : ''); if (id) d.id = id;
  if (html) d.innerHTML = html;
  d.setAttribute('aria-hidden', 'true');
  document.body.appendChild(d); nodes.push(d);
  return d;
}

function snow() {
  const c = document.createElement('canvas');
  c.id = 'ny-snow'; c.className = 'ny-deco'; c.setAttribute('aria-hidden', 'true');
  document.body.appendChild(c); nodes.push(c);
  const ctx = c.getContext('2d');
  const flakes = Array.from({ length: 130 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.8, v: 25 + Math.random() * 45, p: Math.random() * 7 }));
  let last = null;
  const step = (t) => {
    const dt = last === null ? 0 : Math.min(0.05, (t - last) / 1000); last = t;
    if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; }
    ctx.clearRect(0, 0, c.width, c.height); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath();
    for (const f of flakes) {
      f.y += (f.v * dt) / c.height; if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      const x = f.x * c.width + Math.sin(t / 1400 + f.p) * 18, y = f.y * c.height;
      ctx.moveTo(x + f.r, y); ctx.arc(x, y, f.r, 0, Math.PI * 2);
    }
    ctx.fill(); raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}

function apply(on) {
  cancelAnimationFrame(raf); nodes.forEach((n) => n.remove()); nodes = [];
  document.body.classList.toggle('ny', on);
  if (!on) return;
  const g = deco('ny-garland');
  for (let i = 0; i < Math.ceil(screen.width / 34); i++) {
    const b = document.createElement('i'); b.style.setProperty('--c', COLORS[i % 5]); b.style.setProperty('--d', (i % 3) * 0.5 + 's'); g.appendChild(b);
  }
  [['1.5%', '#e5243b', 0], ['4.5%', '#ffd23f', 1], ['94%', '#4da3ff', 0.5], ['97%', '#d77bff', 1.5]].forEach(([x, c, d]) => {
    const b = deco('', 'ny-ball', ball(c)); b.style.left = x; b.style.animationDelay = -d + 's';
  });
  deco('ny-drift', '', '<svg viewBox="0 0 1200 26" preserveAspectRatio="none" width="100%" height="26"><path d="M0 26V14Q90 0 200 14T420 16T640 12T880 17T1060 10T1200 15V26Z" fill="#eef5ff" opacity=".92"/></svg>');
  deco('', 'ny-tree left', tree()); deco('', 'ny-tree right', tree());
  deco('ny-santa', '', SANTA);
  snow();
}

const toggle = document.getElementById('newyear-toggle');
let enabled = false;
try { enabled = localStorage.getItem(KEY) === '1'; } catch (e) {}
if (toggle) {
  toggle.checked = enabled;
  toggle.addEventListener('change', () => {
    try { localStorage.setItem(KEY, toggle.checked ? '1' : '0'); } catch (e) {}
    apply(toggle.checked);
  });
}
apply(enabled);
})();