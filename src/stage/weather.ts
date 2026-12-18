/**
 * The environment is one place with changing weather. A single light, the aura, travels through the whole site.
 * Each section names a kind of weather with data-scene, and scroll blends from one into the next.
 * Distances are in screen heights from the middle of the screen. auraX is in half widths.
 */
export interface Weather {
  auraX: number; auraY: number;
  /** Size of the aura, and its strength. */
  auraR: number; power: number;
  /** 0 is a soft glow. 1 is an eclipse: a dark disc with a bright edge. */
  eclipse: number;
  /** Height of the floor's far edge, and how strongly the floor mirrors the light. */
  horizon: number; floor: number;
  /** Soft shafts of light from above. */
  beams: number;
  /** A slow fabric of light. */
  silk: number;
  /** How thick the air is, and how many motes drift in it. */
  fog: number; motes: number;
  /** Light on the robots and machines: from the front, and around the edge. */
  key: number; rim: number;
}

const base: Weather = { auraX: 0.4, auraY: 0.25, auraR: 0.2, power: 0.3, eclipse: 0, horizon: -0.75, floor: 0, beams: 0, silk: 0, fog: 0.55, motes: 0.35, key: 0.9, rim: 0.8 };
const make = (changes: Partial<Weather>): Weather => ({ ...base, ...changes });

export const weather = {
  /** First light: the eclipse stands behind the robots. */
  dawn: make({ auraX: 0.4, auraY: 0.06, auraR: 0.29, power: 1, eclipse: 1, horizon: -0.3, floor: 1, fog: 0.75, motes: 0.8, key: 0.7, rim: 1.3 }),
  /** The same light, centred and wide. Closing scenes. */
  corona: make({ auraX: 0, auraY: 0.04, auraR: 0.4, power: 0.85, eclipse: 1, horizon: -0.36, floor: 0.9, fog: 0.7, motes: 0.7, key: 0.75, rim: 1.3 }),
  /** A glow behind one subject on a dark floor. */
  studio: make({ auraX: 0.42, auraY: 0.07, auraR: 0.25, power: 0.72, horizon: -0.33, floor: 0.8, fog: 0.6, motes: 0.5, key: 1.05, rim: 1 }),
  studioLeft: make({ auraX: -0.36, auraY: 0.07, auraR: 0.25, power: 0.72, horizon: -0.33, floor: 0.8, fog: 0.6, motes: 0.5, key: 1.05, rim: 1 }),
  /** A tall hall with light falling through the roof. */
  hall: make({ auraX: 0.15, auraY: 0.5, auraR: 0.16, power: 0.34, horizon: -0.3, floor: 0.6, beams: 1, fog: 0.9, motes: 1, key: 1, rim: 0.8 }),
  /** The slow fabric of light around the agents. */
  silk: make({ auraX: 0.1, auraY: 0.1, auraR: 0.3, power: 0.26, silk: 1, fog: 0.5, motes: 0.3, key: 0.8, rim: 1 }),
  /** Almost nothing. For reading. */
  still: make({ auraX: 0.75, auraY: 0.42, auraR: 0.3, power: 0.26, fog: 0.45, motes: 0.2 }),
  /** Far away and low: the light is leaving or has not come yet. */
  dusk: make({ auraX: -0.35, auraY: -0.28, auraR: 0.14, power: 0.5, horizon: -0.28, floor: 0.75, fog: 0.8, motes: 0.5, key: 0.75, rim: 1.1 }),
  /** Daylight. Used by light sections: the aura is a pale sun. */
  day: make({ auraX: 0.5, auraY: 0.3, auraR: 0.42, power: 1, horizon: -0.34, floor: 0.4, fog: 0.8, motes: 0.2, key: 1.5, rim: 0.35 }),
} satisfies Record<string, Weather>;
export type WeatherName = keyof typeof weather;
export const weatherKeys = Object.keys(base) as (keyof Weather)[];
