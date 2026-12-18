/** Ayam's page: pointing at a part in the list picks it out of the open machine. */
import { cue, direct } from '../../stage/score';

export default function ayam() {
  const list = document.querySelector<HTMLElement>('[data-parts]');
  if (!list) return;
  const buttons = [...list.querySelectorAll<HTMLButtonElement>('button')];
  const pick = (button: HTMLButtonElement | null) => {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    direct('motor', { focus: button ? Number(button.dataset.part) : 0 });
    if (button) cue('ayam', 'perk');
  };
  const over = (event: Event) => { const b = (event.target as Element).closest<HTMLButtonElement>('button'); if (b && b.getAttribute('aria-pressed') !== 'true') pick(b); };
  list.addEventListener('pointerover', over);
  list.addEventListener('focusin', over);
  list.addEventListener('click', over);
  return () => { list.removeEventListener('pointerover', over); list.removeEventListener('focusin', over); list.removeEventListener('click', over); };
}
