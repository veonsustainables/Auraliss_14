/**
 * The agents' workspace. It plays written demonstrations: Kiln shows its plan and hands over a small tool that works,
 * Murmur listens and answers. Nothing here calls an AI. All texts are in src/data/agents.ts.
 */
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { direct } from '../../stage/score';
import { isReduced } from '../preference';

type Who = 'kiln' | 'murmur';

export function startWorkspace() {
  const space = document.querySelector<HTMLElement>('[data-space]'), result = space?.querySelector<HTMLElement>('[data-result]');
  if (!space || !result) return () => {};
  const tabs = [...space.querySelectorAll<HTMLButtonElement>('[data-tab]')], empty = result.querySelector('[data-empty]')!.cloneNode(true);
  const stop = new AbortController(), on = { signal: stop.signal };
  let run = 0, timer = 0;
  const wait = (ms: number) => new Promise((r) => setTimeout(r, isReduced() ? 0 : ms));
  const rest = () => { direct('kiln', { shape: 0, speed: 1 }); direct('murmur', { shape: 0, focus: 0, speed: 1 }); };

  function choose(tab: HTMLButtonElement) {
    run++;
    clearInterval(timer);
    tabs.forEach((t) => { const active = t === tab; t.setAttribute('aria-selected', String(active)); t.tabIndex = active ? 0 : -1; space!.querySelector<HTMLElement>(`[data-asks="${t.dataset.tab}"]`)!.hidden = !active; });
    space!.querySelectorAll('[data-ask]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    result!.replaceChildren(empty.cloneNode(true));
    rest();
  }

  // Arriving from the scenes above, both sit down and wait for a request.
  ScrollTrigger.create({ trigger: space, start: 'top 55%', onEnter: () => { if (!space.querySelector('[data-ask][aria-pressed="true"]')) rest(); } });

  async function answer(button: HTMLButtonElement) {
    const mine = ++run, who = button.closest<HTMLElement>('[data-asks]')!.dataset.asks as Who, plan: string[] = JSON.parse(button.dataset.plan!);
    clearInterval(timer);
    space!.querySelectorAll('[data-ask]').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    if (who === 'kiln') {
      direct('kiln', { shape: 2, speed: 2 });
      const list = document.createElement('ol');
      list.className = 'plan';
      plan.forEach((text) => { const li = document.createElement('li'); li.textContent = text; list.append(li); });
      result!.replaceChildren(list);
      for (const li of list.children) { await wait(620); if (mine !== run) return; li.setAttribute('data-done', ''); }
      await wait(520);
      if (mine !== run) return;
      direct('kiln', { shape: 1, speed: 1 });
    } else {
      direct('murmur', { shape: 1, focus: 0, speed: 1.4 });
      const p = document.createElement('p');
      p.className = 'empty';
      p.textContent = 'Listening…';
      result!.replaceChildren(p);
      await wait(1500);
      if (mine !== run) return;
      direct('murmur', { shape: 0, focus: 1, speed: 0.9 });
    }
    const made = space!.querySelector<HTMLTemplateElement>(`template[data-for="${button.dataset.ask}"]`)!.content.firstElementChild!.cloneNode(true) as HTMLElement;
    result!.replaceChildren(made);
    if (!isReduced()) made.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 800, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    const tool = made.dataset.tool;
    if (tool === 'counter') counter(made);
    if (tool === 'handover') handover(made);
    if (tool === 'warm') timer = warm(made);
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => choose(tab), on);
    tab.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const next = tabs[(i + 1) % tabs.length]!;
      next.focus();
      choose(next);
    }, on);
  });
  space.querySelectorAll<HTMLButtonElement>('[data-ask]').forEach((b) => { b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => void answer(b), on); });
  return () => { run++; clearInterval(timer); stop.abort(); };
}

/* ---------- the three small tools ---------- */

function counter(root: HTMLElement) {
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-tap]')], counts = buttons.map(() => 0), taps: number[] = [], undo = root.querySelector<HTMLButtonElement>('[data-undo]')!;
  const draw = () => {
    const most = Math.max(1, ...counts);
    root.querySelector('[data-total]')!.textContent = String(taps.length);
    buttons.forEach((b, i) => { b.querySelector('[data-count]')!.textContent = String(counts[i]); b.style.setProperty('--part', String(counts[i]! / most)); });
    undo.disabled = taps.length === 0;
  };
  buttons.forEach((b, i) => b.addEventListener('click', () => { counts[i]!++; taps.push(i); draw(); }));
  undo.addEventListener('click', () => { const i = taps.pop(); if (i !== undefined) counts[i]!--; draw(); });
}

function handover(root: HTMLElement) {
  const boxes = [...root.querySelectorAll<HTMLInputElement>('input')], button = root.querySelector<HTMLButtonElement>('[data-handover]')!, said = root.querySelector('[data-said]')!;
  boxes.forEach((box) => box.addEventListener('change', () => { const left = boxes.filter((b) => !b.checked).length; button.disabled = left > 0; said.textContent = left ? `${left} to go.` : 'Everything is checked.'; }));
  button.addEventListener('click', () => { said.textContent = `Handed over at ${new Intl.DateTimeFormat('en-GB', { timeStyle: 'short' }).format(new Date())}.`; boxes.forEach((b) => { b.disabled = true; }); button.disabled = true; });
}

/** A made-up temperature that wanders, so the limit has something to catch. */
function warm(root: HTMLElement) {
  const input = root.querySelector<HTMLInputElement>('[data-limit]')!, said = root.querySelector<HTMLElement>('[data-said]')!, trace: number[] = Array.from({ length: 60 }, (_, i) => 64 + Math.sin(i * 0.2) * 3);
  const y = (v: number) => 100 - ((v - 55) / 28) * 100;
  let t = 0, hot: boolean | null = null;
  const draw = () => {
    const now = trace.at(-1)!, limit = Number(input.value), over = now > limit;
    root.querySelector('[data-now]')!.textContent = String(Math.round(now));
    root.querySelector('[data-limit-value]')!.textContent = `${limit} °C`;
    root.querySelector('[data-trace]')!.setAttribute('d', trace.map((v, i) => `${i ? 'L' : 'M'}${(i / 59) * 400} ${y(v).toFixed(1)}`).join(''));
    root.querySelector('[data-limit-line]')!.setAttribute('d', `M0 ${y(limit)}H400`);
    if (over === hot) return;
    hot = over;
    said.textContent = over ? 'Too warm. You would get a message now.' : 'Below the limit. No warning.';
    said.toggleAttribute('data-hot', over);
  };
  input.addEventListener('input', draw);
  draw();
  return window.setInterval(() => { t++; trace.push(66.5 + Math.sin(t * 0.07) * 6 + Math.sin(t * 0.31) * 1.2); trace.shift(); draw(); }, 220);
}

export default startWorkspace;
