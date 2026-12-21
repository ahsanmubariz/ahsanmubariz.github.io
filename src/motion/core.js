// Shared motion runtime. Scene modules register a mount function that sets up
// its animations and returns a cleanup that restores the static page.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

gsap.registerPlugin(ScrollTrigger, SplitText);

export { gsap, ScrollTrigger, SplitText };

const root = document.documentElement;
const mounts = [];
let cleanups = [];
let running = false;

/** The live Lenis instance while motion is on, else null. */
export let lenis = null;

export const motionOn = () => root.getAttribute('data-motion') !== 'off';

/** Register a scene: mount() runs whenever motion turns on and returns a cleanup. */
export function register(mount) {
  mounts.push(mount);
}

const raf = (time) => lenis?.raf(time * 1000);

export function start() {
  if (running || !motionOn()) return;
  running = true;
  lenis = new Lenis({ lerp: 0.09, anchors: { offset: -72 } });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);
  cleanups = mounts.map((mount) => {
    try {
      return mount() ?? (() => {});
    } catch (error) {
      console.error('Scene failed to mount; the static page stays usable.', error);
      return () => {};
    }
  });
  ScrollTrigger.refresh();
}

export function stop() {
  if (!running) return;
  running = false;
  cleanups.reverse().forEach((cleanup) => cleanup());
  cleanups = [];
  ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
  gsap.ticker.remove(raf);
  lenis?.destroy();
  lenis = null;
}
