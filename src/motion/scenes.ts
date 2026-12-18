/**
 * Scenes with steps. The picture stays in view while the text scrolls past at its normal speed.
 * Each step says what the robots and machines should do: <li data-cue='{"zyren":{"open":1}}'>.
 * The step in the middle of the screen is the one that counts, in both directions.
 */
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { cue, direct, type ActorName, type Direction } from '../stage/score';
import { phone } from './tokens';

type Cues = Partial<Record<ActorName, Direction & { act?: string }>>;

/** Phones: the words sit under the picture. They fade as they rise toward it, so they never cross a robot. */
const small = matchMedia(phone);
function fade(steps: HTMLElement[], hold: Element | null | undefined) {
  const marks = hold ? [...hold.children] : [], start = hold?.getBoundingClientRect().top ?? 0, feet = Math.max(0, ...marks.map((m) => m.getBoundingClientRect().bottom)) - start;
  for (const step of steps) {
    if (!small.matches || !marks.length) { step.style.removeProperty('--rise'); continue; }
    const box = step.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) continue;
    const top = step.firstElementChild!.getBoundingClientRect().top, resting = top - box.bottom + innerHeight, line = start + Math.min(feet - innerHeight * 0.02, resting - innerHeight * 0.08);
    step.style.setProperty('--rise', String(Math.min(1, Math.max(0, (top - line) / (innerHeight * 0.07))).toFixed(3)));
  }
}

export function scenes() {
  document.querySelectorAll<HTMLElement>('[data-steps]').forEach((list) => {
    const steps = [...list.querySelectorAll<HTMLElement>('[data-cue]')], hold = list.closest('.shot')?.querySelector('[data-hold]');
    let active = -1;
    const pick = (i: number) => {
      if (i === active) return;
      active = i;
      steps.forEach((step, k) => step.toggleAttribute('data-active', k === i));
      const cues: Cues = JSON.parse(steps[i]?.dataset.cue || '{}');
      for (const [who, { act, ...direction }] of Object.entries(cues) as [ActorName, Direction & { act?: string }][]) {
        direct(who, direction);
        if (act) cue(who, act);
      }
    };
    const find = () => {
      const line = innerHeight * 0.62;
      let i = 0;
      steps.forEach((step, k) => { if (step.getBoundingClientRect().top < line) i = k; });
      pick(i);
      fade(steps, hold);
    };
    ScrollTrigger.create({ trigger: list, start: 'top bottom', end: 'bottom top', onUpdate: find, onToggle: find, onRefresh: find });
    find();
  });

  // Single cues outside a scene play once, when their element comes into view.
  document.querySelectorAll<HTMLElement>('[data-cue-once]').forEach((el) => {
    ScrollTrigger.create({
      trigger: el, start: 'top 62%', once: true,
      onEnter: () => { for (const [who, { act, ...direction }] of Object.entries(JSON.parse(el.dataset.cueOnce!) as Cues) as [ActorName, Direction & { act?: string }][]) { direct(who, direction); if (act) cue(who, act); } },
    });
  });
}
