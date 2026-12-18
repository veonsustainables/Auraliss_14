/** Cursor ring, magnetic buttons and the spotlight on cards. Only where there is a real mouse. */
import gsap from 'gsap';
import { isReduced } from './preference';

const MAGNETIC = '.button, [data-magnetic]';
const CLICKABLE = 'a, button, input, textarea, select, label, [role="button"]';

export function startCursor() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const ring = document.querySelector<HTMLElement>('[data-cursor]');
  if (!ring) return;
  gsap.set(ring, { xPercent: -50, yPercent: -50 });
  const x = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' }), y = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
  let held: HTMLElement | null = null;

  const release = () => {
    if (held) gsap.to(held, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.5)', overwrite: 'auto' });
    held = null;
  };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || isReduced()) return;
    const target = e.target instanceof Element ? e.target : null;
    ring.dataset.on = '';
    x(e.clientX);
    y(e.clientY);
    ring.toggleAttribute('data-link', !!target?.closest(CLICKABLE));

    const card = target?.closest<HTMLElement>('.card');
    if (card) {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    }
    const magnet = target?.closest<HTMLElement>(MAGNETIC) ?? null;
    if (magnet !== held) release();
    if (magnet) {
      held = magnet;
      const r = magnet.getBoundingClientRect();
      gsap.to(magnet, { x: (e.clientX - r.left - r.width / 2) * 0.18, y: (e.clientY - r.top - r.height / 2) * 0.28, duration: 0.5, ease: 'power3', overwrite: 'auto' });
    }
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { delete ring.dataset.on; release(); });
  addEventListener('pointerdown', () => ring.setAttribute('data-down', ''));
  addEventListener('pointerup', () => ring.removeAttribute('data-down'));
  document.addEventListener('astro:before-swap', () => { held = null; });
}
