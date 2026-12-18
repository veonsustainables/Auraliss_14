/**
 * The stage: one full-screen canvas behind the whole site. It starts once and is never rebuilt.
 * Sections choose the weather with data-scene. Marks choose which robot or machine stands where.
 * Only what a page needs is loaded.
 */
import { DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, Vector2, WebGLRenderer } from 'three';
import gsap from 'gsap';
import type { Actor, MarkData, View } from './actor';
import { phone } from '../motion/tokens';
import { createAtmosphere, MAX_QUIET } from './atmosphere';
import { createMotes } from './motes';
import { createPicture, MAX_LIGHT } from './picture';
import { loadModel } from './robots/models';
import { clamp, follow, mix, smooth } from './robots/motion';
import { makeStudio, TURQUOISE } from './robots/studio';
import { mood, type ActorName } from './score';
import { weather, weatherKeys, type Weather, type WeatherName } from './weather';

const FOV = 27;

export async function createStage(canvas: HTMLCanvasElement, videos: string[]) {
  const coarse = matchMedia('(pointer: coarse)').matches, small = Math.min(innerWidth, innerHeight) < 640 || (coarse && innerWidth < 1000);
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  /** Pixels drawn for each pixel of the page. Very large screens are drawn a little smaller and scaled up, which nobody sees in soft light. */
  let ratio = 1, quality = 1;
  const MOST = 4.4e6;

  const picture = createPicture(renderer, small ? 2 : 4), atmosphere = createAtmosphere(videos), motes = createMotes(small ? 46 : 90, picture.uniforms.uSections);
  const front = new Scene(), actors = new Scene(), camera = new PerspectiveCamera(FOV, 1, 100, 20000);
  front.add(motes.points);
  const env = makeStudio(renderer);
  const key = new DirectionalLight(0xffffff, 1), rim = new DirectionalLight(TURQUOISE, 1), fill = new HemisphereLight(0xffffff, 0x88a5a2, 0);
  key.position.set(-0.5, 1.1, 0.9);
  actors.add(key, rim, fill);

  const narrow = matchMedia(phone);
  let W = 1, H = 1;
  function resize() {
    W = canvas.clientWidth || innerWidth;
    H = canvas.clientHeight || innerHeight;
    ratio = Math.min(devicePixelRatio, small ? 1.6 : 1.75, Math.sqrt(MOST / (W * H))) * quality;
    renderer.setPixelRatio(ratio);
    renderer.setSize(W, H, false);
    picture.resize(W, H, ratio);
    camera.aspect = W / H;
    // At this distance one unit is one pixel, so robots can be placed in the layout like any other element.
    const far = H / 2 / Math.tan((FOV * Math.PI) / 360);
    camera.position.set(0, 0, far);
    camera.near = far * 0.2;
    camera.far = far * 3;
    camera.updateProjectionMatrix();
    atmosphere.uniforms.uAspect.value = motes.uniforms.uAspect.value = W / H;
    motes.uniforms.uHeight.value = H * ratio;
  }
  resize();

  /* Actors are made the first time a page asks for them. */
  const cast = new Map<ActorName, Actor>(), making = new Map<ActorName, Promise<void>>();
  async function make(name: ActorName): Promise<Actor> {
    if (name === 'zyren' || name === 'ayam') {
      const [{ ZyrenActor, AyamActor }, model] = await Promise.all([import('./robots/cast'), loadModel(name)]);
      return name === 'zyren' ? new ZyrenActor(model, env) : new AyamActor(model, env);
    }
    if (name === 'motor' || name === 'twin') {
      const [{ MotorActor }, model] = await Promise.all([import('./machines/motor'), loadModel('motor')]);
      return new MotorActor(name, model, env);
    }
    if (name === 'cell') {
      const [{ CellActor }, arm, motor] = await Promise.all([import('./machines/cell'), loadModel('arm'), loadModel('motor')]);
      return new CellActor(arm, motor, env);
    }
    if (name === 'kiln') return new (await import('./agents/kiln')).KilnActor(env, small);
    return new (await import('./agents/murmur')).MurmurActor(small);
  }
  function need(name: ActorName) {
    let job = making.get(name);
    if (!job) {
      job = make(name).then(async (actor) => {
        actors.add(actor.root, actor.shadow);
        // Shaders are prepared before the first appearance, so nothing stutters on stage.
        await renderer.compileAsync(actors, camera).catch(() => {});
        cast.set(name, actor);
        actor.setMarks(marks.filter((m) => m.el.dataset.actor === name));
        fresh.set(name, 0);
      });
      making.set(name, job);
    }
    return job;
  }
  /** How far each actor has faded in since it was ready. */
  const fresh = new Map<ActorName, number>();

  interface Section { el: HTMLElement; /** The part that stays in view, if the section has one. */ hold: HTMLElement; air: Weather; video: number }
  let sections: Section[] = [], lights: HTMLElement[] = [], quiets: HTMLElement[] = [], marks: MarkData[] = [];
  const now: Weather = { ...weather.still, power: 0, floor: 0 };
  let first = true, lastScroll = scrollY, quick = false;

  /** Reads the sections and marks of the current page. Returns when its actors are ready. */
  function setPage() {
    sections = [...document.querySelectorAll<HTMLElement>('[data-scene]')].map((el) => ({ el, hold: el.querySelector<HTMLElement>('[data-hold]') ?? el, air: { ...weather[el.dataset.scene as WeatherName], ...JSON.parse(el.dataset.air ?? '{}') }, video: Number(el.dataset.video ?? 0) }));
    lights = [...document.querySelectorAll<HTMLElement>('[data-ground="light"]')];
    quiets = [...document.querySelectorAll<HTMLElement>('[data-quiet]')];
    marks = [...document.querySelectorAll<HTMLElement>('[data-actor]')].map((el) => ({ el, section: el.closest('section') ?? el, ask: JSON.parse(el.dataset.ask ?? '{}'), enter: el.dataset.enter ?? 'here' }));
    lastScroll = scrollY;
    for (const [name, actor] of cast) actor.setMarks(marks.filter((m) => m.el.dataset.actor === name));
    const names = [...new Set(marks.map((m) => m.el.dataset.actor as ActorName))];
    const opening = names.filter((name) => marks.some((m) => m.el.dataset.actor === name && m.el.getBoundingClientRect().top < H * 1.2));
    // What the first screen shows comes first, the rest follows in a quiet moment.
    const ready = Promise.all(opening.map(need));
    void ready.then(() => names.forEach((name) => void need(name)));
    return ready.then(() => {});
  }

  /** How far a section has moved from its place, in screen heights. Robots, floor and horizon move by the same amount. */
  function moved(s: Section) {
    const r = s.hold.getBoundingClientRect();
    if (r.height < H * 0.98) return (H / 2 - (r.top + r.height / 2)) / H;
    return (r.top > 0 ? -r.top : r.bottom < H ? H - r.bottom : 0) / H;
  }
  let shift = 0;

  /** Blends the weather of the sections around the middle of the screen. */
  function forecast(dt: number) {
    if (!sections.length || !sections[0]!.el.isConnected) return 0;
    const middle = H / 2, zone = H * 0.42;
    let i = 0, t = 0;
    for (; i < sections.length - 1; i++) {
      const edge = (sections[i]!.el.getBoundingClientRect().bottom + sections[i + 1]!.el.getBoundingClientRect().top) / 2;
      t = clamp((middle + zone - edge) / (2 * zone));
      if (t < 1) break;
    }
    if (i === sections.length - 1) t = 0;
    const a = sections[i]!, b = sections[Math.min(i + 1, sections.length - 1)]!, k = smooth(t);
    shift = mix(moved(a), moved(b), k);
    const ease = first ? 1 : follow(1.9, dt);
    for (const name of weatherKeys) {
      const goal = mix(a.air[name], b.air[name], k);
      // A floor never rises through the picture: it fades in where it belongs.
      if (name === 'horizon' && (now.floor < 0.03 || first)) now.horizon = goal;
      else now[name] += (goal - now[name]) * ease;
    }
    atmosphere.setVideo(mix(a.video, b.video, k));
    if (first) { now.power *= 0; now.floor *= 0; }
    first = false;
    return k;
  }

  function readPage() {
    const u = picture.uniforms.uSections.value;
    let i = 0;
    u.forEach((v) => v.set(-9, -9));
    let day = 0;
    for (const el of lights) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -H * 0.3 || r.top > H * 1.3 || i >= MAX_LIGHT) continue;
      u[i++]!.set(r.top / H, r.bottom / H);
      if (r.top < H / 2 && r.bottom > H / 2) day = 1;
    }
    const q = atmosphere.uniforms.uQuiet.value, aspect = W / H;
    q.forEach((v) => v.set(0, 0, 0, 0));
    i = 0;
    for (const el of quiets) {
      const r = el.getBoundingClientRect();
      if (!r.height || r.bottom < -40 || r.top > H + 40 || i >= MAX_QUIET) continue;
      q[i++]!.set(((r.left + r.width / 2) / W - 0.5) * aspect, 0.5 - (r.top + r.height / 2) / H, r.width / 2 / H, r.height / 2 / H);
    }
    return day;
  }

  /* Cursor */
  const pointer = { x: W / 2, y: H / 2, on: 0 }, cursor = { x: W / 2, y: H / 2, on: 0 }, lean = new Vector2();
  if (!coarse) {
    addEventListener('pointermove', (e) => { cursor.x = e.clientX; cursor.y = e.clientY; cursor.on = 1; }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { cursor.on = 0; });
  }

  let running = false, last = 0, slow = 0, checked = 0, time = 0, day = 0, shown = 0;
  const tick = (seconds: number) => {
    const raw = seconds - last, dt = clamp(raw, 0.001, 0.05);
    last = seconds;
    time += dt;
    const moved = scrollY - lastScroll;
    lastScroll = scrollY;
    quick = Math.abs(moved) > H * 0.5;
    motes.uniforms.uScroll.value += clamp(moved, -H, H) / H;

    const k = follow(6, dt);
    pointer.x += (cursor.x - pointer.x) * k;
    pointer.y += (cursor.y - pointer.y) * k;
    pointer.on += (cursor.on - pointer.on) * follow(1.6, dt);
    lean.set((pointer.x / W - 0.5) * 2 * pointer.on, (0.5 - pointer.y / H) * 2 * pointer.on);

    forecast(dt);
    day += (readPage() - day) * follow(3, dt);
    const air = atmosphere.air;
    for (const name of weatherKeys) air[name].value = now[name];
    air.horizon.value = now.horizon + shift;
    air.auraY.value = now.auraY + shift * 0.45;
    atmosphere.uniforms.uPointer.value.copy(lean);
    atmosphere.update(dt);

    // Robots take their light from the aura behind them.
    const view: View = { W, H, dt, time, pointer, actors: cast, quick, narrow: narrow.matches };
    key.intensity = now.key * 1.5;
    rim.intensity = now.rim * 1.7;
    rim.position.set(now.auraX * (W / H) * 0.5 + 0.12, now.auraY + shift * 0.45 + 0.35, -0.75);
    fill.intensity = day * 1.3;
    let any = 0;
    for (const [name, actor] of cast) {
      actor.update(view);
      if (actor.visible) { fresh.set(name, Math.min(1, (fresh.get(name) ?? 0) + dt / 1.1)); any = Math.max(any, smooth(fresh.get(name)!)); }
    }
    shown = any;

    picture.air(atmosphere.material);
    const u = picture.uniforms;
    u.uActors.value = shown;
    u.uLimit.value = Math.min(9, ...[...cast.values()].map((a) => a.limit / H));
    u.uTime.value = motes.uniforms.uTime.value = time;
    u.uDark.value = mood.dark * 0.82;
    u.uDay.value = motes.uniforms.uDay.value = 1 - smooth(mood.dark);
    u.uShow.value = 1 - smooth(mood.dark * 1.3);
    motes.uniforms.uMotes.value = now.motes * (1 - mood.dark);
    motes.uniforms.uAura.value.set(now.auraX * (W / H) * 0.5, now.auraY + shift * 0.45);
    motes.uniforms.uPointer.value.copy(lean);
    const reflect = !small && now.floor > 0.05;
    if (shown > 0) picture.world(actors, camera, reflect ? (on) => cast.forEach((a) => a.visible && a.reflect(on)) : null);
    picture.show();
    renderer.render(front, camera);

    // On a machine that stays slow, lower the resolution in steps instead of dropping frames.
    if (time > 5 && raw < 0.25) { checked++; if (raw > 0.0215) slow++; }
    if (checked === 120) { if (slow > 60 && ratio > 0.6 && W * H * ratio * ratio > 6e5) { quality *= 0.84; resize(); } slow = checked = 0; }
  };

  let queued = 0;
  addEventListener('resize', () => { cancelAnimationFrame(queued); queued = requestAnimationFrame(resize); });

  return {
    setPage,
    start() { if (running) return; running = true; last = gsap.ticker.time; gsap.ticker.add(tick); },
    stop() { running = false; gsap.ticker.remove(tick); },
    /** For tests and for the still pictures (scripts/stills.mjs). */
    renderer, layer: picture.layer,
    inspect: () => ({ ratio, time, air: { ...now }, actors: Object.fromEntries([...cast].map(([name, a]) => [name, { visible: a.visible, spot: a.spot.toArray(), scale: a.scale, floor: a.floor, mark: a.mark?.el.className ?? null }])) }),
    actors: cast,
  };
}
export type Stage = Awaited<ReturnType<typeof createStage>>;
