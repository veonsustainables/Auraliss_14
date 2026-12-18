/** Shared timing, in seconds. Keep in step with src/styles/tokens.css. */
export const time = { react: 0.2, ui: 0.6, reveal: 1.25 } as const;
export const ease = { settle: 'expo.out', move: 'power2.inOut' } as const;
/** The phone layout: words under the picture. The styles use the same rule. A phone held sideways gets the wide layout. */
export const phone = '(max-width: 36rem), (max-width: 54rem) and (max-aspect-ratio: 1/1)';
