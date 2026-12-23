import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/martian-mono/wdth.css';
import './style.css';
import './scenes/vista.css';
import { motionOn, register, start, stop } from './motion/core.js';
import passport from './scenes/passport.js';
import stack from './scenes/stack.js';
import vista from './scenes/vista.js';
import type from './fx/type.js';

const SVG = 'http://www.w3.org/2000/svg';
const root = document.documentElement;
// Motion is on by default, whatever the OS setting; this switch turns it off (WCAG 2.2.2).
const motionToggle = document.querySelector('[data-motion-toggle]');
motionToggle.setAttribute('aria-pressed', String(motionOn()));
motionToggle.addEventListener('click', () => {
  const on = !motionOn();
  if (on) root.removeAttribute('data-motion');
  else root.setAttribute('data-motion', 'off');
  motionToggle.setAttribute('aria-pressed', String(on));
  try {
    localStorage.setItem('motion', on ? 'on' : 'off');
  } catch {}
  if (on) start();
  else stop();
});

document.querySelector('[data-year]').textContent = new Date().getFullYear();

/* Guilloche: bands of closed curves whose radius is a sum of sines.
   Each ring shifts its phase a little, so neighbours cross and weave. */
const BANDS = {
  portrait: [
    { from: 70, to: 94, rings: 22, petals: 24, amp: 7, wobble: 5, ink: 'a' },
    { from: 30, to: 62, rings: 20, petals: 13, amp: 11, wobble: 3, ink: 'b' },
    { from: 8, to: 24, rings: 10, petals: 7, amp: 6, wobble: 0, ink: 'a' },
  ],
  mark: [
    { from: 60, to: 92, rings: 5, petals: 10, amp: 10, wobble: 0, ink: 'a' },
    { from: 24, to: 46, rings: 4, petals: 6, amp: 9, wobble: 0, ink: 'b' },
  ],
};

function ring(base, petals, amp, wobble, phase, steps = 480) {
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const r = base + amp * Math.sin(petals * t + phase) + wobble * Math.sin(3 * t - phase * 2);
    d += `${i ? 'L' : 'M'}${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}`;
  }
  return `${d}Z`;
}

for (const svg of document.querySelectorAll('[data-rosette]')) {
  let index = 0;
  for (const band of BANDS[svg.dataset.rosette]) {
    for (let k = 0; k < band.rings; k++) {
      const p = document.createElementNS(SVG, 'path');
      const base = band.from + ((band.to - band.from) * k) / Math.max(1, band.rings - 1);
      p.setAttribute('d', ring(base, band.petals, band.amp, band.wobble, (k * Math.PI) / band.rings));
      p.setAttribute('pathLength', '1');
      p.setAttribute('class', `ink-${band.ink}`);
      p.style.setProperty('--i', index++);
      svg.append(p);
    }
  }
}

/* Security-paper fibres: short curved strokes from a seeded generator,
   so every visit gets the same sheet of paper. */
const fibers = document.querySelector('[data-fibers]');
let seed = 9303;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
fibers.setAttribute('viewBox', '0 0 1000 1000');
for (let i = 0; i < 90; i++) {
  const x = rand() * 1000;
  const y = rand() * 1000;
  const a = rand() * Math.PI * 2;
  const len = 6 + rand() * 12;
  const p = document.createElementNS(SVG, 'path');
  const bend = (rand() - 0.5) * 10;
  p.setAttribute(
    'd',
    `M${x} ${y}q${(Math.cos(a) * len) / 2 + bend} ${(Math.sin(a) * len) / 2 - bend} ${Math.cos(a) * len} ${Math.sin(a) * len}`,
  );
  p.setAttribute('class', `fiber fiber-${i % 3}`);
  fibers.append(p);
}

/* UV light: the theme switch. With View Transitions it sweeps out from the
   button like a lamp being switched on; without them it just changes. */
const toggle = document.querySelector('[data-uv-toggle]');
const themeColor = document.querySelector('meta[name="theme-color"]');

function syncToggle() {
  const on = root.hasAttribute('data-uv');
  toggle.setAttribute('aria-pressed', String(on));
  themeColor.content = on ? '#0f0a24' : '#e8ece4';
}
syncToggle();

toggle.addEventListener('click', () => {
  const flip = () => {
    root.toggleAttribute('data-uv');
    try {
      localStorage.setItem('uv', root.hasAttribute('data-uv') ? '1' : '0');
    } catch {}
    syncToggle();
  };

  if (!document.startViewTransition || !motionOn()) return flip();

  const box = toggle.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

  document.startViewTransition(flip).ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 650, easing: 'cubic-bezier(.2,.7,.1,1)', pseudoElement: '::view-transition-new(root)' },
    );
  });
});

/* Scenes mount after the rosettes and fibres exist, so they can animate them. */
register(vista);
register(passport);
register(stack);
register(type);
start();
