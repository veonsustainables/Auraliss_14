/** The visitor's motion choice. An inline script in Base.astro applies it before first paint. */
const KEY = 'auraliss-motion';

export const isReduced = () => document.documentElement.dataset.motion === 'reduce';

export function setReduced(reduce: boolean) {
  document.documentElement.dataset.motion = reduce ? 'reduce' : 'full';
  try {
    localStorage.setItem(KEY, reduce ? 'reduce' : 'full');
  } catch {
    // Storage can be blocked. The choice then lasts until the page is reloaded.
  }
  document.dispatchEvent(new CustomEvent('motion:change'));
}
