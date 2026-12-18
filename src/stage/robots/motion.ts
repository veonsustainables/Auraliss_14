/** Small tools for movement that has weight. */
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (v: number) => { v = clamp(v); return v * v * (3 - 2 * v); };
export const follow = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** A value on a spring. `stiff` sets how fast it answers, `damp` how little it overshoots (1 is none). */
export class Spring {
  speed = 0;
  constructor(public value = 0, public stiff = 5, public damp = 1) {}
  to(target: number, dt: number) {
    // Solved in small steps, so a slow frame never makes it jump.
    const w = this.stiff, steps = Math.max(1, Math.ceil(dt / 0.012)), h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.speed += (w * w * (target - this.value) - 2 * this.damp * w * this.speed) * h;
      this.value += this.speed * h;
    }
    return this.value;
  }
  set(value: number) { this.value = value; this.speed = 0; }
}

/** Slow wandering between -1 and 1 that never visibly repeats. */
export const wander = (t: number, seed: number) => (Math.sin(t + seed) + Math.sin(t * 0.618 + seed * 2.3) * 0.8 + Math.sin(t * 0.377 + seed * 4.1) * 0.6) / 2.4;
