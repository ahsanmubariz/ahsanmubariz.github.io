import './stack.css';
import { gsap, ScrollTrigger, lenis } from '../motion/core.js';

const NS = 'http://www.w3.org/2000/svg';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v) => v * v * (3 - 2 * v);

/* Per-layer line art, drawn on a 250×160 plate. Strokes use currentColor. */
function rosette(cx, cy) {
  let d = '';
  for (let k = 0; k < 9; k++) {
    const base = 18 + k * 5;
    for (let i = 0; i <= 160; i++) {
      const t = (i / 160) * Math.PI * 2;
      const r = base + 7 * Math.sin(9 * t + k * 0.35);
      d += `${i ? 'L' : 'M'}${(cx + r * Math.cos(t)).toFixed(1)} ${(cy + r * Math.sin(t) * 0.72).toFixed(1)}`;
    }
    d += 'Z';
  }
  return `<path d="${d}"/>`;
}
function ribbons() {
  let a = '', b = '';
  for (let i = 0; i <= 120; i++) {
    const x = 12 + (i / 120) * 226;
    a += `${i ? 'L' : 'M'}${x.toFixed(1)} ${(80 + 34 * Math.sin(i / 9)).toFixed(1)}`;
    b += `${i ? 'L' : 'M'}${x.toFixed(1)} ${(80 + 34 * Math.sin(i / 9 + Math.PI)).toFixed(1)}`;
  }
  return `<path d="${a}"/><path d="${b}"/><circle cx="125" cy="80" r="11"/><path d="M125 69V91M114 80H136"/>`;
}
function grid(x0, x1, y0, y1, s) {
  let d = '';
  for (let x = x0; x <= x1; x += s) d += `M${x} ${y0}V${y1}`;
  for (let y = y0; y <= y1; y += s) d += `M${x0} ${y}H${x1}`;
  return `<path d="${d}" opacity=".3"/>`;
}
const ART = [
  // Silicon: die with bond fingers
  () =>
    grid(10, 240, 10, 150, 14) +
    '<rect x="70" y="40" width="110" height="80"/><rect x="86" y="56" width="78" height="48"/>' +
    '<path d="M70 60H28M70 80H28M70 100H28M180 60H222M180 80H222M180 100H222M100 40V14M125 40V14M150 40V14M100 120V146M125 120V146M150 120V146"/>' +
    '<path d="M100 72H150M100 88H150M112 72V88M138 72V88"/>',
  // Chip: ISO 7816 contact pad inside an antenna loop
  () => {
    let s = '';
    for (let k = 0; k < 4; k++) s += `<rect x="${12 + k * 6}" y="${12 + k * 6}" width="${226 - k * 12}" height="${136 - k * 12}" rx="8"/>`;
    for (let c = 0; c < 2; c++) for (let r = 0; r < 4; r++) s += `<rect x="${97 + c * 34}" y="${34 + r * 24}" width="26" height="18" rx="3"/>`;
    return s + '<path d="M123 34V124M97 80H149" opacity=".5"/>';
  },
  // Network: nodes and links
  () => {
    const n = [[30, 110], [70, 40], [110, 100], [150, 36], [190, 96], [226, 50], [125, 138]];
    let s = '';
    for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) if ((i * 7 + j * 3) % 4 < 2) s += `M${n[i]}L${n[j]}`;
    return `<path d="${s}" opacity=".6"/>` + n.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/>`).join('') + '<path d="M96 28A40 40 0 0 1 154 28M84 18A58 58 0 0 1 166 18"/>';
  },
  // Credential: guilloche rosette
  () => rosette(125, 80) + '<rect x="12" y="12" width="226" height="136" rx="6" opacity=".5"/>',
  // Session: two ribbons locked by a key
  ribbons,
  // Device: a window with lines of text
  () =>
    '<rect x="26" y="20" width="198" height="120" rx="5"/><path d="M26 40H224"/><circle cx="38" cy="30" r="2.5"/><circle cx="48" cy="30" r="2.5"/><circle cx="58" cy="30" r="2.5"/>' +
    '<path d="M44 62H150M44 76H190M44 90H130M44 104H176M44 118H108" opacity=".7"/><rect x="164" y="100" width="46" height="26" rx="3"/>',
];

/* Project a rig-space point the way CSS does (rotateX · rotateZ · perspective). */
function project(x, y, z, rx, rz, persp) {
  const c = Math.cos(rz), s = Math.sin(rz);
  const x1 = x * c - y * s;
  const y1 = x * s + y * c;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const y2 = y1 * cx - z * sx;
  const z2 = y1 * sx + z * cx;
  const k = persp / (persp - z2);
  return [x1 * k, y2 * k];
}

export default function mount() {
  const section = document.querySelector('#stack');
  const list = section?.querySelector('.layers');
  if (!section || !list) return () => {};
  const layers = [...list.querySelectorAll(':scope > .layer')];
  const N = layers.length;
  const mm = gsap.matchMedia();

  mm.add(
    {
      desktop: '(min-width: 64rem)',
      mobile: '(max-width: 63.999rem)',
    },
    (ctx) => (ctx.conditions.desktop ? desktop() : mobile()),
  );

  return () => mm.revert();

  /* ---------------- tablet / mobile: ply wipe + gauge fill ---------------- */
  function mobile() {
    section.classList.add('stk-m');
    const gctx = gsap.context(() => {
      layers.forEach((li) => {
        gsap.fromTo(
          li,
          { clipPath: 'polygon(0 0, 0 0, -14% 100%, -14% 100%)', '--fill': 0 },
          {
            clipPath: 'polygon(0 0, 114% 0, 100% 100%, -14% 100%)',
            '--fill': 1,
            ease: 'power3.out',
            duration: 1,
            scrollTrigger: { trigger: li, start: 'top 88%', toggleActions: 'play none none none' },
            onComplete: () => gsap.set(li, { clearProps: 'clipPath' }),
          },
        );
      });
    }, section);
    return () => {
      gctx.revert();
      section.classList.remove('stk-m');
    };
  }

  /* ---------------- desktop: pinned exploded laminate ---------------- */
  function desktop() {
    const el = (tag, cls, parent, ns) => {
      const e = ns ? document.createElementNS(NS, tag) : document.createElement(tag);
      if (cls) e.setAttribute('class', cls);
      parent?.append(e);
      return e;
    };
    const stage = el('div', 'stk-stage');
    stage.setAttribute('role', 'group');
    stage.setAttribute('aria-label', 'Layers, deepest first');
    const scene = el('div', 'stk-scene', stage);
    scene.setAttribute('aria-hidden', 'true');
    const rig = el('div', 'stk-rig', scene);
    const svg = el('svg', 'stk-leader', stage, true);
    svg.setAttribute('aria-hidden', 'true');
    const path = el('path', '', svg, true);
    const dotA = el('circle', '', svg, true);
    dotA.setAttribute('r', '4');
    const dotB = el('rect', '', svg, true);
    dotB.setAttribute('width', '8');
    dotB.setAttribute('height', '8');
    const panel = el('div', 'stk-panel', stage);
    const status = el('p', 'stk-status', stage);
    status.setAttribute('aria-live', 'polite');
    const gauge = el('nav', 'stk-gauge', stage);
    gauge.setAttribute('aria-label', 'Depth gauge');

    /* Plies */
    const plies = layers.map((li, i) => {
      const ply = el('div', 'stk-ply', rig);
      ply.style.setProperty('--c', i % 2 ? 'var(--ink-b)' : 'var(--ink-a)');
      el('div', 'stk-halo', ply);
      const top = el('div', 'stk-top', ply);
      const art = el('svg', 'stk-art', top, true);
      art.setAttribute('viewBox', '0 0 250 160');
      art.innerHTML = ART[i]();
      const lab = el('span', 'stk-ply-label', top);
      lab.textContent = `L${String(i + 1).padStart(2, '0')} · ${li.querySelector('.layer-name').textContent}`;
      ['n', 'e', 's', 'w'].forEach((s) => el('div', `stk-side stk-${s}`, ply));
      return ply;
    });

    /* Panel cards: re-parent the real nodes, remember how to put them back. */
    const home = layers.map((li) => [...li.children]);
    const cards = layers.map((li, i) => {
      const card = el('div', 'stk-card', panel);
      card.dataset.i = i;
      home[i].forEach((n) => card.append(n));
      return card;
    });
    const parts = cards.map((c) => [...c.children]);

    /* Gauge cells */
    const cells = layers.map((li, i) => {
      const b = el('button', 'stk-cell', gauge);
      b.type = 'button';
      b.setAttribute('aria-label', `Go to layer ${i + 1} of ${N}: ${home[i][0].textContent}`);
      b.innerHTML = `<span class="stk-cell-i">${String(i + 1).padStart(2, '0')}</span><span class="stk-cell-n">${home[i][0].textContent}</span><span class="stk-cell-bar"><i></i></span>`;
      b.addEventListener('click', () => goTo(i));
      return { b, fill: b.querySelector('i') };
    });

    section.classList.add('stk-on');
    list.before(stage);

    /* Geometry, cached outside the animation loop. */
    const g = { W: 340, H: 218, T: 12, gap: 66, cx: 0, cy: 0, px: 0, pTop: 0, pH: 0, persp: 1600 };
    const measure = () => {
      const sw = scene.offsetWidth, sh = scene.offsetHeight;
      g.W = clamp(sw * 0.74, 260, 560);
      g.H = g.W * 0.64;
      g.gap = clamp((sh - 120) / 6.2, 44, 96);
      g.cx = scene.offsetLeft + sw / 2;
      g.cy = scene.offsetTop + sh * 0.5;
      g.px = panel.offsetLeft;
      g.pTop = panel.offsetTop;
      g.pH = panel.offsetHeight;
      rig.style.setProperty('--w', `${g.W}px`);
      rig.style.setProperty('--h', `${g.H}px`);
      rig.style.setProperty('--t', `${g.T}px`);
      rig.style.left = '50%';
      rig.style.top = '50%';
      svg.setAttribute('viewBox', `0 0 ${stage.offsetWidth} ${stage.offsetHeight}`);
    };

    /* State driven by the scrubbed timeline; render() paints it. */
    const S = { enter: 0, e: 0, f: 0, m: 0, o: 0 };
    let active = -1;
    const t0 = performance.now();

    const render = () => {
      const t = (performance.now() - t0) / 1000;
      const e = S.e * (1 - S.o);
      const rx = ((58 + 4 * S.enter) * Math.PI) / 180;
      const rz = ((-36 + 22 * S.e + 4 * S.f + 24 * S.o + 4 * Math.sin(t * 0.4)) * Math.PI) / 180;
      rig.style.transform = `translateY(${(1 - S.enter) * 60}px) rotateX(${rx}rad) rotateZ(${rz}rad)`;
      rig.style.opacity = S.enter;
      let best = null;
      plies.forEach((p, i) => {
        const a = smooth(clamp(1 - Math.abs(S.f - i))) * S.m;
        const z = (i - (N - 1) / 2) * g.gap * e + a * 34 + (1 - e) * (i - 2.5) * 0.6;
        const x = a * g.W * 0.16;
        p.style.transform = `translate3d(${x}px,0,${z}px)`;
        p.style.setProperty('--a', a.toFixed(3));
        p.style.opacity = 1 - (1 - a) * 0.45 * S.m * (0.4 + 0.6 * e);
        if (a > 0.01 && (!best || a > best.a)) best = { a, i, x, z };
      });
      // leader line: from the active ply's rightmost corner to the panel
      if (best && S.m > 0.02) {
        let pt = null;
        for (const [sx, sy] of [[1, -1], [1, 1], [-1, -1], [-1, 1]]) {
          const q = project(best.x + (sx * g.W) / 2, (sy * g.H) / 2, best.z, rx, rz, g.persp);
          if (!pt || q[0] > pt[0]) pt = q;
        }
        const k = 1 - (1 - S.enter) * 0; // keep scale in sync
        const sc = 1;
        const ax = g.cx + pt[0] * sc * k;
        const ay = g.cy + pt[1] * sc + (1 - S.enter) * 60;
        const by = clamp(ay, g.pTop + 24, g.pTop + g.pH - 24);
        const mid = Math.max(ax + 24, g.px - 56);
        path.setAttribute('d', `M${ax} ${ay}H${mid}L${mid + (g.px - mid) * 0.55} ${by}H${g.px - 6}`);
        dotA.setAttribute('cx', ax);
        dotA.setAttribute('cy', ay);
        dotB.setAttribute('x', g.px - 10);
        dotB.setAttribute('y', by - 4);
        svg.style.opacity = best.a;
      } else svg.style.opacity = 0;
      stage.style.setProperty('--m', S.m.toFixed(3));
      cells.forEach((c, i) => {
        c.fill.style.transform = `scaleX(${clamp(S.f - i + 1) * S.m})`;
      });
      const idx = clamp(Math.round(S.f), 0, N - 1);
      if (S.m > 0.5 && idx !== active) show(idx);
      
    };

    /* Crisp mask reveal of the active card. */
    const show = (idx) => {
      const prev = active;
      active = idx;
      cells.forEach((c, i) => {
        c.b.toggleAttribute('data-on', i === idx);
        c.b.setAttribute('aria-current', i === idx ? 'step' : 'false');
      });
      if (prev >= 0 && prev !== idx) {
        gsap.killTweensOf(parts[prev]);
        gsap.to(parts[prev], { clipPath: 'inset(100% 0 0 0)', y: -14, duration: 0.28, ease: 'power3.in', stagger: 0.02, overwrite: true, onComplete: () => cards[prev].classList.remove('is-on') });
      }
      if (idx >= 0) {
        cards[idx].classList.add('is-on');
        status.textContent = `Layer ${idx + 1} of ${N}: ${home[idx][0].textContent}`;
        gsap.killTweensOf(parts[idx]);
        gsap.fromTo(parts[idx], { clipPath: 'inset(0 0 100% 0)', y: 22 }, { clipPath: 'inset(0 0 0% 0)', y: 0, duration: 0.7, ease: 'expo.out', stagger: 0.07, delay: prev >= 0 ? 0.18 : 0 });
      }
    };

    const gctx = gsap.context(() => {
      gsap.set(parts.flat(), { clipPath: 'inset(100% 0 0 0)' });
      measure();

      // enter: the compressed card rises into view before the pin
      gsap.to(S, { enter: 1, ease: 'none', scrollTrigger: { trigger: stage, start: 'top 95%', end: 'top 20%', scrub: 1 } });

      // pinned sequence: explode, step through layers, compress
      const tl = gsap.timeline({ defaults: { ease: 'none' } });
      tl.to(S, { e: 1, duration: 1.5, ease: 'power3.inOut' }, 0.15)
        .to(S, { m: 1, duration: 0.5, ease: 'power2.out' }, '>-0.35');
      for (let k = 0; k < N; k++) {
        tl.addLabel(`s${k}`);
        if (k < N - 1) tl.to(S, { f: k + 1, duration: 0.75, ease: 'power3.inOut' }, '+=0.6');
      }
      tl.to({}, { duration: 0.6 }).to(S, { o: 1, duration: 1.1, ease: 'power3.inOut' }, '>').to({}, { duration: 0.5 });
      const total = tl.duration();

      const st = ScrollTrigger.create({
        trigger: stage,
        start: 'top top',
        end: () => `+=${innerHeight * 6}`,
        pin: true,
        animation: tl,
        scrub: 1,
        invalidateOnRefresh: true,
        onRefreshInit: measure,
      });
      const posOf = (k) => st.start + (tl.labels[`s${k}`] / total) * (st.end - st.start);
      goTo = (k) => {
        const y = posOf(k) + 1;
        if (lenis) lenis.scrollTo(y, { duration: 1.4 });
        else scrollTo({ top: y, behavior: 'smooth' });
      };

      // keep painting only while the section is near the viewport
      const tick = () => render();
      ScrollTrigger.create({
        trigger: stage,
        start: 'top bottom+=200',
        end: () => `+=${innerHeight * 7.2}`,
        onToggle: (self) => (self.isActive ? gsap.ticker.add(tick) : gsap.ticker.remove(tick)),
      });
      cleanups.push(() => gsap.ticker.remove(tick));
      render();
    }, section);

    // keyboard: focus on a link in a hidden step moves the scene there
    const onFocus = (ev) => {
      const card = ev.target.closest?.('.stk-card');
      if (card && +card.dataset.i !== active) goTo(+card.dataset.i);
    };
    panel.addEventListener('focusin', onFocus);
    const ro = new ResizeObserver(() => ScrollTrigger.refresh());
    ro.observe(scene);

    return () => {
      ro.disconnect();
      panel.removeEventListener('focusin', onFocus);
      cleanups.splice(0).forEach((fn) => fn());
      gsap.killTweensOf(parts.flat());
      gctx.revert();
      layers.forEach((li, i) => {
        parts[i].forEach((n) => n.removeAttribute('style'));
        li.append(...home[i]);
      });
      stage.remove();
      section.classList.remove('stk-on');
      goTo = () => {};
    };
  }
}
let goTo = () => {};
const cleanups = [];
