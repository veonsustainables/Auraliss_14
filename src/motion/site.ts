/** Runs once for the whole visit. Page animation is built on each page load and removed before the next page. */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { mood, resetScore } from '../stage/score';
import type { Stage } from '../stage';
import { startCursor } from './cursor';
import { startForm } from './form';
import { isReduced } from './preference';
import { reveal } from './reveal';
import { scenes } from './scenes';
import { ease, time } from './tokens';

gsap.registerPlugin(ScrollTrigger);
gsap.ticker.lagSmoothing(0);
ScrollTrigger.config({ ignoreMobileResize: true });

/** Pages with something of their own to run. Loaded only when the page is opened. May return a clean-up function. */
const extras: Record<string, () => Promise<{ default: () => void | (() => void) }>> = {
  'digital-twin': () => import('./pages/twin'),
  ayam: () => import('./pages/ayam'),
  agents: () => import('./pages/agents'),
  contact: () => import('./pages/contact'),
};

const root = document.documentElement;
let lenis: Lenis | null = null;
let page: gsap.Context | null = null;
let stage: Stage | null = null;
let visit = 0;

/* ---------- smooth scroll: the wheel is softened a little, nothing is ever held or forced ---------- */

const tick = (seconds: number) => lenis?.raf(seconds * 1000);

function startSmoothScroll() {
  if (lenis || isReduced()) return;
  lenis = new Lenis({ autoRaf: false, lerp: 0.14, anchors: { offset: -80 } });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(tick);
}
function stopSmoothScroll() {
  gsap.ticker.remove(tick);
  lenis?.destroy();
  lenis = null;
}
/** Used by the phone menu and the loader. */
export function lockScroll(lock: boolean) {
  if (lock) lenis?.stop();
  else lenis?.start();
  root.style.overflow = lock ? 'clip' : '';
}

/* ---------- stage ---------- */

/** Browsers prepare some effects the first time they appear. A tiny, almost invisible panel gets that over with early. */
function warmUp() {
  const el = Object.assign(document.createElement('div'), { className: 'card warm' });
  el.setAttribute('aria-hidden', 'true');
  el.dataset.live = '';
  document.body.append(el);
  setTimeout(() => el.remove(), 1500);
}

let starting: Promise<void> | null = null;
function startStage() {
  starting ??= (async () => {
    const host = document.querySelector<HTMLElement>('[data-stage]'), canvas = host?.querySelector('canvas');
    if (!host || !canvas || !document.createElement('canvas').getContext('webgl2')) return;
    try {
      warmUp();
      const { createStage } = await import('../stage');
      stage = await createStage(canvas, JSON.parse(host.dataset.videos ?? '[]'));
    } catch (error) {
      // The still background and pictures stay in place.
      console.warn('The animated background could not start.', error);
    }
  })();
  return starting;
}
/** Shows the stage for the current page. Resolves when the first screen's robots are ready. */
function showStage() {
  root.classList.remove('stage-wait');
  if (!stage) return Promise.resolve();
  root.classList.add('stage-on');
  const ready = stage.setPage();
  stage.start();
  return ready.catch((error) => console.warn('A model could not be loaded.', error));
}

/* ---------- loader ---------- */

function runLoader() {
  const el = document.querySelector<HTMLElement>('[data-loader]'), count = el?.querySelector('[data-loader-count]'), bar = el?.querySelector('[data-loader-bar]');
  const shown = { value: 0 }, draw = () => { if (count) count.textContent = String(Math.round(shown.value)); gsap.set(bar ?? [], { scaleX: shown.value / 100 }); };
  if (el) gsap.to(shown, { value: 90, duration: 3.2, ease: 'power2.out', onUpdate: draw });
  return async () => {
    if (!el || !root.classList.contains('loading')) return;
    await gsap.to(shown, { value: 100, duration: 0.35, ease: 'power2.out', overwrite: true, onUpdate: draw });
    root.classList.remove('loading');
    el.remove();
  };
}

/* ---------- pages ---------- */

/** Idle motion on panels runs only while they are on screen. */
const onScreen = new IntersectionObserver((entries) => entries.forEach((e) => e.target.toggleAttribute('data-live', e.isIntersecting)), { rootMargin: '80px' });

async function build() {
  const mine = ++visit, first = mine === 1;
  page?.revert();
  page = null;
  const name = document.querySelector<HTMLElement>('main')?.dataset.page ?? '';
  if (isReduced()) {
    stopSmoothScroll();
    stage?.stop();
    root.classList.remove('stage-on', 'stage-wait', 'loading');
    // Tools and sliders still work. Only the movement is left out.
    const extra = await extras[name]?.();
    if (mine === visit) page = gsap.context(() => extra?.default());
    return;
  }
  startSmoothScroll();
  lenis?.resize();
  lenis?.scrollTo(window.scrollY, { immediate: true, force: true });
  resetScore();

  const loading = root.classList.contains('loading');
  // Also when motion is switched on later in the visit.
  if (!stage) mood.dark = 1;
  const finish = loading ? runLoader() : null;
  if (loading) lockScroll(true);
  const [extra] = await Promise.all([extras[name]?.(), document.fonts.ready]);
  if (mine !== visit) return;

  const shown = stage ? showStage() : startStage().then(() => showStage());
  if (finish) {
    // Never hold a visitor on the loader for long: the robots can join a moment later.
    await Promise.race([shown, new Promise((r) => setTimeout(r, 4500))]);
    if (mine !== visit) return;
    await finish();
    lockScroll(false);
  }
  page = gsap.context(() => {
    const leave = extra?.default();
    scenes();
    reveal();
    return () => leave?.();
  });
  onScreen.disconnect();
  document.querySelectorAll('.card, .frame').forEach((el) => onScreen.observe(el));
  if (first) gsap.from('[data-header] .brand, [data-header] .item, [data-header] [data-menu-button]', { autoAlpha: 0, y: -14, duration: time.reveal, ease: ease.settle, stagger: 0.04, clearProps: 'all' });
  ScrollTrigger.refresh();
  // The light comes up once everything is in place.
  void shown.then(() => { if (mine === visit) gsap.to(mood, { dark: 0, duration: first ? 2.6 : 1.5, ease: 'power2.out', overwrite: true }); });
}

/* Leaving a page: the words lift away and the light sinks. The next page rises out of the same dark. */
document.addEventListener('astro:before-preparation', (event) => {
  if (isReduced()) return;
  const load = event.loader;
  event.loader = async () => {
    gsap.to(mood, { dark: 1, duration: 0.55, ease: 'power2.inOut', overwrite: true });
    await Promise.all([load(), gsap.to('main, footer', { opacity: 0, y: -24, duration: 0.5, ease: 'power2.in' })]);
  };
});
document.addEventListener('astro:before-swap', () => {
  lockScroll(false);
  page?.revert();
  page = null;
  ScrollTrigger.getAll().forEach((t) => t.kill());
});
document.addEventListener('astro:page-load', startForm);
document.addEventListener('astro:page-load', build);
document.addEventListener('motion:change', build);
startCursor();

declare global { interface Window { __stage?: () => Stage | null } }
if (import.meta.env.DEV || new URLSearchParams(location.search).has('stage')) window.__stage = () => stage;
