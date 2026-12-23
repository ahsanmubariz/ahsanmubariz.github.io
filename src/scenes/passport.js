import './passport.css';
import { Renderer, Program, Mesh, Triangle, Texture } from 'ogl';
import { gsap, ScrollTrigger } from '../motion/core.js';

const VERT = `attribute vec2 position; attribute vec2 uv; varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position, 0.0, 1.0); }`;

const FRAG = `precision highp float;
varying vec2 vUv;
uniform sampler2D uMask;
uniform vec2 uTilt, uC, uPtr;
uniform float uScroll, uTime, uUV, uAspect, uRev, uRadius;
vec3 pal(float t){ return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }
void main(){
  vec2 p = vec2(vUv.x, 1.0 - vUv.y);
  float m = texture2D(uMask, p).r;
  float h = p.x * 0.55 + p.y * 0.35 + uTilt.x * 0.8 + uTilt.y * 0.5 + uScroll * 0.9 + 0.06 * sin(p.y * 7.0 + uTime * 0.4);
  vec3 c = pal(h);
  vec3 colD = mix(vec3(dot(c, vec3(0.333))), c, 0.75) * 0.85;
  vec3 colU = mix(vec3(1.0, 0.89, 0.36), vec3(1.0, 0.44, 0.71), 0.5 + 0.5 * sin(h * 9.0));
  float gl = exp(-pow(length((p - uPtr) * vec2(uAspect, 1.0)) * 3.0, 2.0));
  float a = mix(0.32, 0.24, uUV) * m * (1.0 + gl * 1.5);
  vec3 col = mix(colD, colU, uUV);

  vec2 d = (p - uC) * vec2(uAspect, 1.0);
  float r = length(d);
  float ang = atan(d.y, d.x);
  float inP = 1.0 - smoothstep(uRadius - 0.004, uRadius, r);
  float k = 0.5 + 0.5 * sin(r * 260.0 - uTilt.x * 9.0 + sin(ang * 10.0 + uTilt.y * 7.0) * 1.6 + uScroll * 10.0);
  float rim = smoothstep(uRadius - 0.012, uRadius - 0.006, r) * inP;
  float thread = step(abs(p.x - 0.935), 0.003) * step(0.5, fract(p.y * 28.0 + uScroll * 3.0));
  float pa = clamp(inP * mix(0.1 + 0.3 * k, 0.25 + 0.6 * k, uUV) + rim * 0.4 + thread * 0.5, 0.0, 1.0);
  vec3 pc = mix(mix(vec3(0.6), pal(h * 1.6 + k * 0.4 + 0.2), 0.55), colU, uUV);

  float at = a + pa * (1.0 - a);
  vec3 cc = (col * a + pc * pa * (1.0 - a)) / max(at, 0.0001);
  at *= 1.0 - smoothstep(uRev * 1.8 - 0.35, uRev * 1.8, p.x + p.y * 0.4);
  gl_FragColor = vec4(cc * at, at);
}`;

/* Guilloche wave bands, a rosette and a double frame, drawn once and used as the foil's mask. */
function drawMask(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff';
  g.lineWidth = 1.1;
  const N = 46;
  for (let i = 0; i < N; i++) {
    const y0 = ((i + 0.5) / N) * h;
    g.beginPath();
    for (let x = 0; x <= w; x += 6) {
      const t = x / w;
      const y = y0 + 0.014 * h * Math.sin(t * 9 + i * 0.22) * Math.sin(t * 3.1 + i * 0.07) + 0.005 * h * Math.sin(t * 23 + i * 0.5);
      x ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
  const R = Math.min(w, h) * 0.42;
  for (let k = 0; k < 16; k++) {
    const base = R * 0.35 + k * R * 0.045;
    g.beginPath();
    for (let i = 0; i <= 360; i++) {
      const t = (i / 360) * Math.PI * 2;
      const r = base + R * 0.05 * Math.sin(11 * t + k * 0.2);
      const x = w * 0.74 + r * Math.cos(t);
      const y = h * 0.7 + r * Math.sin(t);
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
  g.lineWidth = 2;
  g.strokeRect(14, 14, w - 28, h - 28);
  g.lineWidth = 1;
  g.strokeRect(22, 22, w - 44, h - 44);
  return c;
}

export default function mount() {
  const doc = document.querySelector('.doc');
  const card = doc?.querySelector('.doc-card');
  const portrait = card?.querySelector('.doc-portrait');
  const pSvg = portrait?.querySelector('svg');
  const mrz = card?.querySelector('.mrz');
  const ground = document.querySelector('.ground');
  if (!card || !portrait || !mrz || !ground) return () => {};

  const root = document.documentElement;
  const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
  const cleanups = [];
  const add = (el, ev, fn, opt) => {
    el.addEventListener(ev, fn, opt);
    cleanups.push(() => el.removeEventListener(ev, fn, opt));
  };
  const inject = (el, first) => {
    first ? card.prepend(el) : card.append(el);
    cleanups.push(() => el.remove());
    return el;
  };
  const div = (cls) => Object.assign(document.createElement('div'), { className: cls });

  // S carries everything the scroll timeline and the intro animate; the ticker applies it.
  const S = { rx: 0, rz: 0, y: 0, s: 1, p: 0, spin: 0, scan: 0, k: 1, rev: 0 };
  const tilt = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };
  const ptr = { x: 0.5, y: 0.5 };
  let visible = true;
  let dead = false;
  let uv = root.hasAttribute('data-uv') ? 1 : 0;
  const maxDeg = touch ? 5 : 10;

  doc.style.perspective = '1400px';
  cleanups.push(() => {
    doc.style.perspective = '';
    gsap.set(card, { clearProps: 'transform,opacity' });
    if (pSvg) pSvg.style.rotate = '';
  });

  /* ---------- glare ---------- */
  inject(div('pp-glare'));
  const glare = card.lastElementChild;

  /* ---------- UV torch (pointer devices only) ---------- */
  let torch, ring, cap, shown = false, capTimer;
  const place = () => {
    if (!torch) return;
    const p = torch.querySelector('.doc-portrait');
    Object.assign(p.style, {
      left: `${portrait.offsetLeft}px`, top: `${portrait.offsetTop}px`,
      width: `${portrait.offsetWidth}px`, height: `${portrait.offsetHeight}px`,
    });
  };
  if (!touch) {
    torch = inject(div('pp-torch'));
    torch.setAttribute('aria-hidden', 'true');
    const pc = portrait.cloneNode(true);
    pc.querySelector('svg').removeAttribute('data-rosette');
    pc.querySelector('svg').removeAttribute('role');
    torch.append(pc, card.querySelector('.uv-ink').cloneNode(true));
    ring = inject(div('pp-ring'));
    cap = inject(div('pp-cap'));
    cap.textContent = 'UV torch — press UV light for the full sheet';
    cap.setAttribute('aria-hidden', 'true');
    const move = (e) => {
      const r = card.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * card.offsetWidth;
      const y = ((e.clientY - r.top) / r.height) * card.offsetHeight;
      torch.style.setProperty('--mx', `${x}px`);
      torch.style.setProperty('--my', `${y}px`);
      ring.style.transform = `translate(${x}px, ${y}px)`;
    };
    add(card, 'pointermove', move);
    add(card, 'pointerenter', (e) => {
      move(e);
      torch.classList.add('is-lit');
      ring.classList.add('is-lit');
      if (!shown && !root.hasAttribute('data-uv')) {
        shown = true;
        cap.classList.add('is-on');
        capTimer = setTimeout(() => cap.classList.remove('is-on'), 4200);
      }
    });
    add(card, 'pointerleave', () => {
      torch.classList.remove('is-lit');
      ring.classList.remove('is-lit');
    });
    cleanups.push(() => clearTimeout(capTimer));
  }

  /* ---------- laser scan over the MRZ ---------- */
  const scan = inject(div('pp-scan'));
  scan.setAttribute('aria-hidden', 'true');
  const bar = document.createElement('i');
  scan.append(bar);
  const layout = () => {
    Object.assign(scan.style, {
      left: `${mrz.offsetLeft}px`, top: `${mrz.offsetTop}px`,
      width: `${mrz.offsetWidth}px`, height: `${mrz.offsetHeight}px`,
    });
    place();
  };
  layout();

  /* ---------- foil (WebGL) ---------- */
  let renderer, mesh, program, tex;
  try {
    const canvas = document.createElement('canvas');
    canvas.className = 'pp-foil';
    canvas.setAttribute('aria-hidden', 'true');
    renderer = new Renderer({ canvas, alpha: true, premultipliedAlpha: true, antialias: false, dpr: Math.min(devicePixelRatio || 1, touch ? 1.5 : 2) });
    const gl = renderer.gl;
    if (!gl) throw new Error('no webgl');
    inject(canvas, true);
    add(canvas, 'webglcontextlost', (e) => {
      e.preventDefault();
      dead = true;
    });
    const w = card.offsetWidth || 600;
    const h = card.offsetHeight || 700;
    tex = new Texture(gl, { image: drawMask(1024, Math.round(1024 * Math.min(1.6, Math.max(0.7, h / w)))), flipY: false, generateMipmaps: false, minFilter: gl.LINEAR });
    program = new Program(gl, {
      vertex: VERT, fragment: FRAG, depthTest: false, cullFace: false,
      uniforms: {
        uMask: { value: tex }, uTilt: { value: [0, 0] }, uC: { value: [0.4, 0.5] }, uPtr: { value: [0.5, 0.5] },
        uScroll: { value: 0 }, uTime: { value: 0 }, uUV: { value: uv }, uAspect: { value: w / h },
        uRev: { value: 0 }, uRadius: { value: 0.07 },
      },
    });
    mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
    cleanups.push(() => {
      tex.image = null;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    });
  } catch {
    renderer = null; // static card stays as is
  }

  const resize = () => {
    layout();
    if (!renderer) return;
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    renderer.setSize(w, h);
    const u = program.uniforms;
    u.uAspect.value = w / h;
    // Patch sits in the empty corner right of the fields, above the MRZ, never on the portrait.
    u.uC.value = [0.84, (portrait.offsetTop + portrait.offsetHeight * 0.88) / h];
    u.uRadius.value = Math.min(w, h) * 0.075 / h;
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(card);
  cleanups.push(() => ro.disconnect());
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  io.observe(card);
  cleanups.push(() => io.disconnect());

  /* ---------- tilt input ---------- */
  if (!touch) {
    add(window, 'pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = card.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      target.x = gsap.utils.clamp(-1, 1, (e.clientX - cx) / r.width);
      target.y = gsap.utils.clamp(-1, 1, (e.clientY - cy) / r.height);
      ptr.x = gsap.utils.clamp(0, 1, (e.clientX - r.left) / r.width);
      ptr.y = gsap.utils.clamp(0, 1, (e.clientY - r.top) / r.height);
    });
  }

  /* ---------- frame loop ---------- */
  const tick = (time) => {
    if (!visible || dead) return;
    const k = 1 - Math.pow(0.88, gsap.ticker.deltaRatio());
    if (touch) {
      target.x = Math.sin(scrollY * 0.005) * 0.7;
      target.y = Math.cos(scrollY * 0.004) * 0.6;
      ptr.x = 0.5 + target.x * 0.4;
      ptr.y = 0.5 + target.y * 0.4;
    }
    tilt.x += (target.x - tilt.x) * k;
    tilt.y += (target.y - tilt.y) * k;
    const rotY = tilt.x * maxDeg;
    const rotX = -tilt.y * maxDeg;
    gsap.set(card, {
      rotationX: rotX + S.rx - S.k * 26,
      rotationY: rotY,
      rotationZ: S.rz + S.k * 3,
      y: S.y + S.k * 60,
      scale: S.s,
      force3D: true,
    });
    if (pSvg) pSvg.style.rotate = `${S.spin}deg`;
    const gx = ptr.x * 100;
    const gy = ptr.y * 100;
    glare.style.setProperty('--gx', `${gx}%`);
    glare.style.setProperty('--gy', `${gy}%`);
    glare.style.setProperty('--ga', String(Math.min(1, (Math.abs(tilt.x) + Math.abs(tilt.y)) * 1.1) * 0.55));
    const sc = S.scan;
    scan.style.opacity = sc > 0.001 && sc < 0.999 ? '1' : '0';
    bar.style.transform = `translateX(${-100 + sc * (100 / 0.38 + 100)}%)`;
    if (renderer) {
      uv += ((root.hasAttribute('data-uv') ? 1 : 0) - uv) * Math.min(1, 0.12 * gsap.ticker.deltaRatio());
      const u = program.uniforms;
      u.uTilt.value = [tilt.x, tilt.y];
      u.uPtr.value = [ptr.x, ptr.y];
      u.uScroll.value = S.p;
      u.uTime.value = time;
      u.uUV.value = uv;
      u.uRev.value = S.rev;
      renderer.render({ scene: mesh });
    }
  };
  gsap.ticker.add(tick);
  cleanups.push(() => gsap.ticker.remove(tick));

  /* ---------- intro + scroll sequence ---------- */
  const ctx = gsap.context(() => {
    gsap
      .timeline({ scrollTrigger: { trigger: doc, start: 'top 80%', once: true } })
      .from(card, { opacity: 0, duration: 0.9, ease: 'power2.out' }, 0)
      .to(S, { k: 0, duration: 1.5, ease: 'expo.out' }, 0)
      .to(S, { rev: 1, duration: 2.2, ease: 'power2.inOut' }, 0.3);
    gsap
      .timeline({ scrollTrigger: { trigger: doc, start: 'center center', end: 'bottom top', scrub: 0.6 } })
      .to(S, { rx: 55, rz: -7, y: 70, s: 0.88, p: 1, spin: 200, ease: 'none', duration: 1 }, 0)
      .fromTo(S, { scan: 0 }, { scan: 1, ease: 'none', duration: 0.6 }, 0.12);
  });
  cleanups.push(() => ctx.revert());

  return () => {
    cleanups.reverse().forEach((fn) => fn());
    ScrollTrigger.refresh();
  };
}
