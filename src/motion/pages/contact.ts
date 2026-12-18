/** Contact: both robots watch the field being filled in, and answer when the message is checked. */
import { cue, watch } from '../../stage/score';

export default function contact() {
  const form = document.querySelector<HTMLElement>('[data-contact-form]')!;
  const enter = (event: FocusEvent) => watch((event.target as Element).closest('[data-field]'));
  const leave = () => watch(null);
  const checked = (event: Event) => {
    if ((event as CustomEvent<boolean>).detail) { cue('zyren', 'flare'); cue('ayam', 'hop'); leave(); }
    else { cue('zyren', 'nod'); cue('ayam', 'perk'); }
  };
  form.addEventListener('focusin', enter);
  form.addEventListener('focusout', leave);
  form.addEventListener('form:checked', checked);
  return () => { leave(); form.removeEventListener('focusin', enter); form.removeEventListener('focusout', leave); form.removeEventListener('form:checked', checked); };
}
