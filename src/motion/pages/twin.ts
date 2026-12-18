/** Digital Twin: the slider drives the copy and nothing else. That is the point of having one. */
import { direct } from '../../stage/score';

export default function twin() {
  const input = document.querySelector<HTMLInputElement>('[data-speed]')!, value = document.querySelector('[data-speed-value]')!, message = document.querySelector('[data-speed-message]')!;
  const messages: string[] = JSON.parse(input.dataset.messages!);
  let level = 0;
  const change = () => {
    const v = Number(input.value), next = v > 165 ? 2 : v > 115 ? 1 : 0;
    value.textContent = `${v}%`;
    direct('twin', { speed: v / 90, strain: next === 2 ? 1 : next === 1 ? 0.15 + (v - 115) / 120 : 0 });
    if (next !== level) message.textContent = messages[(level = next)]!;
  };
  input.addEventListener('input', change);
  return () => input.removeEventListener('input', change);
}
