import './type.css';
import { gsap, ScrollTrigger, SplitText } from '../motion/core.js';

// One rhythm: expo.out for everything that arrives, linear for everything scrubbed by the scroll.
const OUT = 'expo.out';
const FILL = '<<<<<<<ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; // MRZ filler is mostly '<'
const rnd = () => FILL[(Math.random() * FILL.length) | 0];
const $ = (sel, root = document) => [...root.querySelectorAll(sel)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export default function mount() {
  const root = document.documentElement;
  const cleanups = [];
  const splits = [];
  root.classList.add('fx-type');

  const ctx = gsap.context(() => {
    const hero = $('.hero-name')[0];

    /* 1 · Hero name: chars rise out of a mask while the width axis unfolds; afterwards
       scroll velocity squeezes the width and leans the letters, easing back at rest. */
    if (hero) {
      hero.setAttribute('aria-label', hero.textContent.replace(/\s+/g, ' ').trim());
      hero.classList.add('fx');
      const lines = $(':scope > span', hero);
      const chars = lines.flatMap((line) => {
        const s = SplitText.create(line, { type: 'chars', mask: 'chars', aria: 'none' });
        splits.push(s);
        return s.chars;
      });
      lines.forEach((l) => l.setAttribute('aria-hidden', 'true'));
      const state = { wd: 62, skew: 0 };
      let live = false;
      let shown = '';
      const apply = () => {
        const key = `${state.wd.toFixed(1)}|${state.skew.toFixed(2)}`;
        if (key === shown) return;
        shown = key;
        hero.style.setProperty('--wd', state.wd.toFixed(1));
        hero.style.transform = state.skew ? `skewX(${state.skew.toFixed(2)}deg)` : '';
      };
      apply();
      gsap.from(chars, {
        yPercent: 115,
        duration: 1.3,
        ease: OUT,
        stagger: 0.05,
        delay: 0.1,
        // The mask would shave the outline strokes of tightly kerned letters once they have landed.
        onComplete: () => chars.forEach((c) => (c.parentElement.style.overflow = 'visible')),
      });
      gsap.to(state, { wd: 125, duration: 1.9, ease: OUT, delay: 0.1, onComplete: () => (live = true) });

      const vel = ScrollTrigger.create({ start: 0, end: 'max' });
      const tick = () => {
        let { wd, skew } = state;
        if (live) {
          const v = vel.getVelocity(); // px/s, signed
          const k = clamp(Math.abs(v) / 2500, 0, 1);
          wd += (125 - k * 55 - wd) * 0.14;
          skew += (clamp(-v / 600, -6, 6) - skew) * 0.14;
          if (Math.abs(skew) < 0.02) skew = 0;
        }
        state.wd = wd;
        state.skew = skew;
        apply();
      };
      gsap.ticker.add(tick);
      cleanups.push(() => {
        gsap.ticker.remove(tick);
        vel.kill();
        lines.forEach((l) => l.removeAttribute('aria-hidden'));
        hero.removeAttribute('aria-label');
        hero.classList.remove('fx');
        hero.style.removeProperty('--wd');
        hero.style.transform = '';
      });

      // Second line drifts apart as the hero leaves.
      gsap.to(lines[1], {
        letterSpacing: '0.1em',
        opacity: 0,
        ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: () => `+=${innerHeight * 0.85}`, scrub: true },
      });
    }

    /* 3 · Intros: lines rise out of masks. onSplit re-splits on resize and font load. */
    const reveal = (el, vars) =>
      splits.push(
        SplitText.create(el, {
          type: 'lines',
          mask: 'lines',
          autoSplit: true,
          onSplit: (self) => gsap.from(self.lines, { yPercent: 105, duration: 1.1, ease: OUT, stagger: 0.09, ...vars }),
        }),
      );
    $('.hero-lede').forEach((el) => reveal(el, { delay: 0.75 }));
    $('.section-head p').forEach((el) =>
      reveal(el, { delay: 0.12, scrollTrigger: { trigger: el, start: 'top 90%', once: true } }),
    );

    /* 2 · MRZ decode: headings resolve left to right out of '<' and random A–Z0–9. */
    $('.section-head h2, .contact h2').forEach((h2) => {
      const finale = !!h2.closest('.contact');
      splits.push(
        SplitText.create(h2, {
          type: 'words,chars',
          charsClass: 'dc',
          autoSplit: true,
          onSplit(self) {
            const chars = self.chars;
            const real = chars.map((c) => c.textContent);
            const widths = chars.map((c) => c.getBoundingClientRect().width); // read all, then write
            chars.forEach((c, i) => (c.style.width = `${widths[i]}px`));
            const W = 5;
            let stamp = 0;
            const draw = (v) => {
              const r = Math.floor(v * (chars.length + W)) - W;
              const now = performance.now();
              const roll = now - stamp > 45 || v === 1;
              if (roll) stamp = now;
              chars.forEach((c, i) => {
                const zone = i >= r && i < r + W;
                if (zone && !roll) return;
                const t = i < r ? real[i] : zone ? rnd() : '<';
                if (c.textContent !== t) c.textContent = t;
                c.classList.toggle('scr', i >= r);
              });
            };
            draw(0);
            const p = { v: 0 };
            const tl = gsap.timeline({
              scrollTrigger: { trigger: h2, start: 'top 88%', once: true },
              // Widths only hold the line steady while scrambling; the settled heading uses real advances.
              onComplete: () => chars.forEach((c) => c.style.removeProperty('width')),
            });
            tl.to(p, { v: 1, duration: 0.5 + chars.length * (finale ? 0.05 : 0.032), ease: 'power2.inOut', onUpdate: () => draw(p.v) }, 0);
            if (finale) tl.from(chars, { yPercent: 70, opacity: 0, duration: 1.2, ease: OUT, stagger: 0.025 }, 0);
            return tl;
          },
        }),
      );
    });

    /* 4 · Writing */
    $('.year').forEach((year) => {
      gsap.fromTo(
        $('h3', year)[0],
        { x: -26 },
        { x: 26, ease: 'none', scrollTrigger: { trigger: year, start: 'top bottom', end: 'bottom top', scrub: 0.6 } },
      );
    });

    const rows = $('.posts li');
    const mrzLine = '<'.repeat(140);
    const anchors = rows.map((li) => {
      const a = $('a', li)[0];
      const scan = Object.assign(document.createElement('span'), { className: 'scan' });
      const ul = Object.assign(document.createElement('span'), { className: 'mrz-ul', textContent: mrzLine });
      scan.setAttribute('aria-hidden', 'true');
      ul.setAttribute('aria-hidden', 'true');
      li.append(scan);
      a.append(ul);
      cleanups.push(() => (scan.remove(), ul.remove()));
      gsap.set(a, { clipPath: 'inset(0 100% 0 0)' });
      gsap.set(scan, { xPercent: -100 });
      // typed underline on hover/focus
      const type = gsap.fromTo(ul, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.55, ease: 'steps(28)', paused: true });
      const on = () => type.timeScale(1).play();
      const off = () => type.timeScale(2.5).reverse();
      a.addEventListener('pointerenter', on);
      a.addEventListener('pointerleave', off);
      a.addEventListener('focus', on);
      a.addEventListener('blur', off);
      cleanups.push(() => {
        a.removeEventListener('pointerenter', on);
        a.removeEventListener('pointerleave', off);
        a.removeEventListener('focus', on);
        a.removeEventListener('blur', off);
      });
      return { a, scan };
    });
    ScrollTrigger.batch(rows, {
      start: 'top 94%',
      once: true,
      interval: 0.1,
      batchMax: 6,
      onEnter: (batch) => {
        const parts = batch.map((li) => anchors[rows.indexOf(li)]);
        const t = { duration: 1.1, ease: OUT, stagger: 0.07 };
        gsap.to(parts.map((p) => p.a), { clipPath: 'inset(0 0% 0 0)', ...t });
        gsap.to(parts.map((p) => p.scan), { xPercent: 0, ...t });
        gsap.to(parts.map((p) => p.scan), { opacity: 0, duration: 0.4, ease: 'power1.out', stagger: 0.07, delay: 0.9 });
      },
    });

    /* 5 · Record: a spine that draws with the scroll, a node that travels it, flip-clock dates. */
    const tl = $('.timeline')[0];
    if (tl) {
      const spine = Object.assign(document.createElement('div'), { className: 'spine' });
      const fill = Object.assign(document.createElement('div'), { className: 'spine-fill' });
      const dot = Object.assign(document.createElement('div'), { className: 'spine-dot' });
      spine.setAttribute('aria-hidden', 'true');
      dot.setAttribute('aria-hidden', 'true');
      spine.append(fill);
      tl.prepend(spine, dot);
      cleanups.push(() => (spine.remove(), dot.remove()));
      let h = 0;
      ScrollTrigger.create({
        trigger: tl,
        start: 'top 60%',
        end: 'bottom 60%',
        onRefresh: () => (h = tl.offsetHeight),
        onUpdate: ({ progress: p }) => {
          fill.style.transform = `scaleY(${p})`;
          dot.style.transform = `translateY(${p * h}px)`;
        },
      });

      $('li', tl).forEach((li) => {
        ScrollTrigger.create({ trigger: li, start: 'top+=28 60%', end: 'max', toggleClass: { targets: li, className: 'is-on' } });
        const when = $('.when', li)[0];
        const s = SplitText.create(when, { type: 'chars', charsClass: 'flap' });
        splits.push(s);
        gsap.set(s.chars, { rotationX: -90, transformPerspective: 500, transformOrigin: '50% 60%' });
        ScrollTrigger.create({
          trigger: li,
          start: 'top 88%',
          once: true,
          onEnter: () =>
            s.chars.forEach((c, i) => {
              const ch = c.textContent;
              const pool = /\d/.test(ch) ? '0123456789' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
              if (!/[\dA-Za-z]/.test(ch)) return gsap.set(c, { rotationX: 0 });
              gsap.fromTo(
                c,
                { rotationX: -90 },
                {
                  rotationX: 0,
                  duration: 0.16,
                  ease: 'power2.out',
                  delay: i * 0.05,
                  repeat: 3 + i,
                  onRepeat: () => (c.textContent = pool[(Math.random() * pool.length) | 0]),
                  onComplete: () => (c.textContent = ch),
                },
              );
            }),
        });
      });
    }

    /* 6 · Header progress: an MRZ line of '<' that lights up with the page. */
    const header = $('.site-header')[0];
    if (header) {
      const bar = Object.assign(document.createElement('div'), { className: 'prog' });
      bar.setAttribute('aria-hidden', 'true');
      bar.innerHTML = `<span class="dim">${'<'.repeat(600)}</span><span class="lit">${'<'.repeat(600)}</span>`;
      header.append(bar);
      cleanups.push(() => bar.remove());
      const lit = bar.lastChild;
      ScrollTrigger.create({
        start: 0,
        end: 'max',
        onUpdate: ({ progress: p }) => (lit.style.clipPath = `inset(0 ${(1 - p) * 100}% 0 0)`),
      });
    }

    // Contact links draw their underline once the finale has landed.
    const links = $('.contact-links a');
    if (links.length) {
      gsap.fromTo(
        links,
        { backgroundSize: '0% 2px' },
        {
          backgroundSize: '100% 2px',
          duration: 1.1,
          ease: OUT,
          stagger: 0.14,
          scrollTrigger: { trigger: '.contact-links', start: 'top 92%', once: true },
        },
      );
    }
  });

  return () => {
    ctx.revert();
    splits.forEach((s) => s.revert());
    cleanups.forEach((fn) => fn());
    root.classList.remove('fx-type');
    $('.contact h2, .section-head h2, .hero-name').forEach((el) => el.removeAttribute('aria-label'));
  };
}
