/**
 * The link between pages and the stage. Pages describe what they want in plain values, the stage reads them.
 * Nothing here loads Three.js, so pages work the same when the stage is off.
 */
export type ActorName = 'zyren' | 'ayam' | 'motor' | 'twin' | 'cell' | 'kiln' | 'murmur';

/** What a scene asks of an actor. Every value eases toward its target, so it can change at any time. */
export interface Direction {
  /** Degrees. 0 faces the visitor, positive turns to the visitor's right. */
  yaw?: number;
  /** Metres from the middle of the mark. */
  x?: number; y?: number; z?: number;
  /** A selector, or "cursor", "other" (the other robot) or "ahead". */
  look?: string;
  /** Brings the actor closer. 1 is the size of the mark. The face stays in the middle of the mark. */
  zoom?: number;
  /** Robots. */
  open?: number; pitch?: number; sit?: number; crouch?: number; tilt?: number; ears?: number; light?: number; pace?: number;
  /** Machines and agents: how far apart, how far built, which step, how fast. */
  apart?: number;
  /** A sheet of light across a machine, 0 to 1. The twin exists only where it has passed. */
  scan?: number;
  /** 1: the motor and its twin share one place. Each is shown on its own side of the sheet. */
  split?: number;
  step?: number; speed?: number; shape?: number; focus?: number; strain?: number;
}

const live = new Map<ActorName, Direction>();
/** Directions on top of what the mark asks for. They are forgotten when the page changes. */
export const direct = (who: ActorName, direction: Direction) => { live.set(who, { ...live.get(who), ...direction }); };
export const directionOf = (who: ActorName) => live.get(who);

/** Short performances: blink, flare, nod, hop. */
type Cue = { who: ActorName; act: string };
const cues: Cue[] = [];
export const cue = (who: ActorName, act: string) => { if (cues.length < 12) cues.push({ who, act }); };
export const takeCue = (who: ActorName) => { const i = cues.findIndex((c) => c.who === who); return i < 0 ? null : cues.splice(i, 1)[0]!.act; };

/** `dark` sinks the light while a page changes. */
export const mood = { dark: 0 };

let watched: Element | null = null;
/** The robots look at this element before anything else. Used by the contact form. */
export const watch = (el: Element | null) => { watched = el; };
export const watching = () => watched;

export function resetScore() {
  live.clear();
  cues.length = 0;
  watched = null;
}
