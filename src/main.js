import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './style.css';

gsap.registerPlugin(ScrollTrigger);

document.querySelector('[data-year]').textContent = new Date().getFullYear();

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(pointer: fine)').matches;

function preparePath(path) {
  const length = path.getTotalLength();
  path.style.strokeDasharray = `${length}`;
  path.style.strokeDashoffset = `${length}`;
  return length;
}

const heroPath = document.querySelector('[data-hero-route]');
const journeyPath = document.querySelector('[data-journey-path]');

if (!reduceMotion) {
  const heroLength = preparePath(heroPath);
  const journeyLength = preparePath(journeyPath);

  const intro = gsap.timeline({ defaults: { ease: 'expo.out' } });
  intro
    .from('.site-header', { yPercent: -110, duration: 1.1 })
    .from('.survey-scale', { clipPath: 'inset(0 100% 0 0)', duration: 1.2 }, 0.15)
    .from('.role-line', { y: 22, autoAlpha: 0, duration: 0.8 }, 0.28)
    .from('.headline-line > span', { yPercent: 110, duration: 1.2, stagger: 0.12 }, 0.32)
    .from('.hero-intro', { y: 28, autoAlpha: 0, duration: 0.9 }, 0.7)
    .to(heroPath, { strokeDashoffset: 0, duration: 1.9 }, 0.45)
    .from('.route-node', { scale: 0, transformOrigin: 'center', duration: 0.8, stagger: 0.1 }, 0.82)
    .from('.trace-link', { x: -30, autoAlpha: 0, duration: 0.8 }, 1.15)
    .from('.hero-coordinates span', { x: 20, autoAlpha: 0, duration: 0.6, stagger: 0.08 }, 1.2);

  const routeChaser = document.querySelector('[data-route-chaser]');
  const chaseState = { distance: 0 };
  const chaseTween = gsap.to(chaseState, {
    distance: heroLength,
    duration: 5.5,
    repeat: -1,
    ease: 'none',
    onUpdate: () => {
      const point = heroPath.getPointAtLength(chaseState.distance);
      gsap.set(routeChaser, { attr: { cx: point.x, cy: point.y } });
    },
  });

  let heroIsVisible = true;
  const syncChaser = () => {
    if (heroIsVisible && !document.hidden) chaseTween.resume();
    else chaseTween.pause();
  };
  new IntersectionObserver(([entry]) => {
    heroIsVisible = entry.isIntersecting;
    syncChaser();
  }, { threshold: 0.02 }).observe(document.querySelector('.hero'));
  document.addEventListener('visibilitychange', syncChaser);

  gsap.to('.hero-copy', {
    yPercent: 18,
    ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.7 },
  });

  gsap.to(journeyPath, {
    strokeDashoffset: 0,
    ease: 'none',
    scrollTrigger: { trigger: '.route-section', start: 'top 65%', end: 'bottom 55%', scrub: 0.5 },
  });

  document.querySelectorAll('.route-band').forEach((band, index) => {
    gsap.from(band.querySelector('h2'), {
      xPercent: index % 2 === 0 ? -30 : 30,
      clipPath: 'inset(0 100% 0 0)',
      ease: 'expo.out',
      scrollTrigger: { trigger: band, start: 'top 78%', end: 'top 35%', scrub: 0.7 },
    });
    gsap.from(band.querySelectorAll('.route-band-copy > *'), {
      y: 42,
      autoAlpha: 0,
      duration: 1,
      stagger: 0.1,
      ease: 'expo.out',
      scrollTrigger: { trigger: band, start: 'top 62%', once: true },
    });
  });

  document.querySelectorAll('.project-row').forEach((row, index) => {
    gsap.from(row, {
      xPercent: index % 2 ? 9 : -9,
      clipPath: index % 2 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)',
      duration: 1.15,
      ease: 'expo.out',
      scrollTrigger: { trigger: row, start: 'top 86%', once: true },
    });
  });

  gsap.from('.experience-track > li', {
    y: 60,
    autoAlpha: 0,
    stagger: 0.16,
    duration: 1,
    ease: 'expo.out',
    scrollTrigger: { trigger: '.experience-track', start: 'top 78%', once: true },
  });

  gsap.to('.contact-route i', {
    scaleX: 1,
    transformOrigin: 'left',
    ease: 'none',
    scrollTrigger: { trigger: '.contact-section', start: 'top 82%', end: 'top 32%', scrub: 0.6 },
  });

  ScrollTrigger.create({
    start: 120,
    onUpdate: (self) => document.querySelector('[data-header]').classList.toggle('is-condensed', self.direction === 1),
  });

  if (finePointer) {
    const hero = document.querySelector('.hero');
    const routeNodes = gsap.utils.toArray('.route-node');
    hero.addEventListener('pointermove', (event) => {
      const bounds = hero.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;
      gsap.to(routeNodes, { x: x * 14, y: y * 10, duration: 0.8, ease: 'expo.out', overwrite: true });
    });
  }

  window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
} else {
  [heroPath, journeyPath].forEach((path) => {
    path.style.strokeDasharray = 'none';
    path.style.strokeDashoffset = '0';
  });
}

if (finePointer && !reduceMotion) {
  const cursor = document.querySelector('[data-cursor]');
  const moveX = gsap.quickTo(cursor, 'x', { duration: 0.32, ease: 'expo.out' });
  const moveY = gsap.quickTo(cursor, 'y', { duration: 0.32, ease: 'expo.out' });

  window.addEventListener('pointermove', (event) => {
    cursor.classList.add('is-visible');
    moveX(event.clientX);
    moveY(event.clientY);
  });

  document.querySelectorAll('a').forEach((link) => {
    link.addEventListener('pointerenter', () => gsap.to(cursor, { scale: 1.6, duration: 0.22, ease: 'expo.out' }));
    link.addEventListener('pointerleave', () => gsap.to(cursor, { scale: 1, duration: 0.18, ease: 'expo.out' }));
  });
}
