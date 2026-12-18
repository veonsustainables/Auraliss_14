/**
 * The contact form. It checks the answers on the page and sends nothing.
 * To connect it, send `new FormData(form)` to your email service where marked below, and change the messages in src/data/contact.ts.
 */
type Field = HTMLInputElement | HTMLTextAreaElement;

function check(field: Field) {
  const bad = !field.validity.valid || !field.value.trim();
  const box = field.closest('[data-field]')!;
  box.toggleAttribute('data-invalid', bad);
  field.setAttribute('aria-invalid', String(bad));
  box.querySelector('.error')!.textContent = bad ? field.dataset.error! : '';
  return !bad;
}

export function startForm() {
  const form = document.querySelector<HTMLFormElement>('[data-contact-form]');
  if (!form) return;
  const fields = [...form.querySelectorAll<Field>('[required]')], result = form.querySelector<HTMLElement>('[data-result]')!;
  fields.forEach((field) => {
    field.addEventListener('blur', () => { if (field.value) check(field); });
    field.addEventListener('input', () => { if (field.getAttribute('aria-invalid') === 'true') check(field); });
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const wrong = fields.filter((field) => !check(field));
    const ok = wrong.length === 0;
    // Connect an email service here, when `ok` is true.
    result.textContent = ok ? form.dataset.done! : form.dataset.fix!;
    result.toggleAttribute('data-show', true);
    form.dispatchEvent(new CustomEvent('form:checked', { detail: ok }));
    if (ok) result.focus();
    else wrong[0]!.focus();
  });
}
