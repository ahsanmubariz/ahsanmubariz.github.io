import { gsap } from '../motion/core.js';

/* Pointer parallax for the hero. Scroll parallax is plain CSS in vista.css. */
export default function mount() {
  const vista = document.querySelector('.vista');
  if (!vista || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const move = (e) =>
    gsap.to(vista, {
      '--mx': (e.clientX / innerWidth) * 2 - 1,
      '--my': (e.clientY / innerHeight) * 2 - 1,
      duration: 1.1,
      ease: 'power3.out',
      overwrite: true,
    });
  vista.addEventListener('pointermove', move);
  return () => {
    vista.removeEventListener('pointermove', move);
    gsap.killTweensOf(vista);
    vista.removeAttribute('style');
  };
}
