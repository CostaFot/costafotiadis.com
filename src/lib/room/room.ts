// The room around the /projects/ desktop. The page opens on its own desktop, the
// camera pulls back by itself until that is the picture on a monitor on a desk,
// and scrolling down (or a click on the monitor) goes back into it.
//
// The desktop is never copied: all the way in, the monitor's glass
// covers exactly the desktop's box, the canvas lies over the page with a hole
// punched in it where the glass is, and the live HTML is put under the hole
// with the same projection, as a CSS matrix3d. So it keeps running all the way
// out: the terminals, the loops, Clippy on his bar.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { duck as makeDuck, furnish, mesh, monitor, SCREEN_W, SCREEN_Y } from './props';

type Parts = { stage: HTMLElement; pin: HTMLElement; desk: HTMLElement; canvas: HTMLCanvasElement; tip: HTMLElement; enter: HTMLElement; leave: HTMLElement };
/** How the visitor got here: `inside` by a link to a window, `again` having seen the pull-back. `shown` is when the desktop first was. */
type Arrival = { inside: boolean; again: boolean; shown: number };
type Spot = { name: string; act: () => void; quiet?: boolean };

const FOV = 32;
const TAN = Math.tan((FOV / 2) * (Math.PI / 180));
// The stretch of the scroll that goes in; past it the desktop holds still, so a
// nudge does not send anyone back out.
const START = 0.02;
const IN = 0.9;
const BEAT = 350; // ms of plain desktop before the first pull-back
const OPENING = 1.2; // and how long that takes, in seconds (Costa: 3 s was too long)
const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const reach = (from: number, to: number, dt: number, tau: number) => from + (to - from) * (1 - Math.exp(-dt / tau));

export async function openRoom({ stage, pin, desk, canvas, tip, enter, leave }: Parts, { inside, again, shown }: Arrival, lost: () => void) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0, 0);

  await Promise.all(['200 100px "JetBrains Mono Variable"', '400 20px "JetBrains Mono Variable"'].map((f) => document.fonts.load(f, '0123456789').catch(() => [])));
  const screen = await new THREE.TextureLoader().loadAsync('/projects/desk/not-a-phone.webp');
  screen.colorSpace = THREE.SRGBColorSpace;
  screen.anisotropy = 8;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 20);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const it = furnish(scene, screen);

  // ---- the monitor the page is on ------------------------------------------
  const glass = new THREE.ShaderMaterial({
    // Writes its own alpha over whatever is there: clear, but for a little
    // of the room on the glass.
    blending: THREE.NoBlending, toneMapped: false,
    uniforms: { shine: { value: 0 } },
    vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 u; uniform float shine;
      void main() {
        float d = u.x * 0.75 + u.y;
        float a = shine * (smoothstep(1.05, 1.75, d) * 0.55 + 0.45 * smoothstep(0.02, 0.0, abs(d - 1.12) - 0.05));
        gl_FragColor = vec4(vec3(a), a);
      }`,
  });
  let main = new THREE.Group();
  let glassH = 0;
  const bird = makeDuck();
  bird.group.position.x = 0.19;
  scene.add(bird.group);
  function fitMonitor(h: number) {
    if (Math.abs(h - glassH) < 0.002) return;
    glassH = h;
    scene.remove(main);
    main.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    main = monitor(SCREEN_W, h, SCREEN_Y);
    main.position.y = SCREEN_Y;
    const hole = mesh(new THREE.PlaneGeometry(SCREEN_W - 0.0014, h - 0.0014), glass, 0, 0, 0, false);
    hole.userData.spot = 'screen';
    main.add(hole);
    scene.add(main);
    bird.group.position.y = SCREEN_Y + h / 2 + 0.008;
    renderer.shadowMap.needsUpdate = true;
  }

  // ---- light: the site's light theme is an afternoon, the dark one a night ----
  // What the screen throws on the desk. Three soft spots, not a RectAreaLight:
  // that one's lookup tables are 100 kB gzipped, most of this chunk.
  const picture = [-0.25, 0, 0.25].map((x) => {
    const s = new THREE.SpotLight('#8a74ff', 1, 0, 1.45, 1, 2);
    s.position.set(x, SCREEN_Y - 0.02, 0.012);
    s.target.position.set(x, SCREEN_Y - 0.5, 0.75);
    scene.add(s, s.target);
    return s;
  });
  const sky = new THREE.HemisphereLight('#ffffff', '#8a7a68', 1);
  const sun = new THREE.DirectionalLight('#ffe2b8', 1);
  sun.position.set(-2.1, 2.5, 2.9);
  sun.target.position.set(0.1, 0.25, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -1.9, right: 1.9, top: 1.5, bottom: -1.5, near: 0.5, far: 7 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.004;
  sun.shadow.radius = 4;
  scene.add(sky, sun, sun.target);
  // The window the sun comes through is never seen, only its shadow is.
  const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const frame = new THREE.Group();
  const bar = (w: number, h: number, x: number, y: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), unseen);
    m.position.set(x, y, 0);
    m.castShadow = true;
    frame.add(m);
  };
  for (const x of [-0.42, 0.42]) bar(0.055, 2.2, x, 0);
  for (const y of [-0.32, 0.42]) bar(2.6, 0.05, 0, y);
  bar(1.6, 4, -2.05, 0);
  bar(1.6, 4, 2.05, 0);
  bar(5, 1.4, 0, 1.75);
  frame.position.copy(sun.position).lerp(sun.target.position, 0.42);
  frame.lookAt(sun.position);
  scene.add(frame);
  // the monitor's own light on the wall behind it
  const halo = mesh(new THREE.PlaneGeometry(2.5, 1.9), new THREE.MeshBasicMaterial({ map: it.shade, color: '#6a4fd8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 0, SCREEN_Y + 0.05, it.wall + 0.002, false);
  const spill = mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: it.shade, color: '#c0487f', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 0.8, 0.2, it.wall + 0.003, false);
  scene.add(halo, spill);

  const scheme = matchMedia('(prefers-color-scheme: dark)');
  const dark = () => (document.documentElement.dataset.theme ?? (scheme.matches ? 'dark' : 'light')) === 'dark';
  let night = dark() ? 1 : 0;
  let lampOn = true;
  let lampLevel = 1;
  const mix = (day: number, dusk: number) => day + (dusk - day) * night;
  const dayTop = new THREE.Color('#fff6ea');
  const nightTop = new THREE.Color('#3c49b4');
  const dayWall = new THREE.Color('#c9c5c0');
  const daySkirt = new THREE.Color('#dedad4');
  const nightWall = new THREE.Color('#8d88c4');
  const dayFloor = new THREE.Color('#8a7a68');
  const nightFloor = new THREE.Color('#1b1838');
  function light() {
    renderer.toneMappingExposure = mix(0.92, 1.12);
    scene.environmentIntensity = mix(0.42, 0.045);
    sky.intensity = mix(0.95, 0.24);
    it.plaster.color.copy(dayWall).lerp(nightWall, night);
    it.skirting.color.copy(daySkirt).lerp(nightWall, night);
    sky.groundColor.copy(dayFloor).lerp(nightFloor, night);
    for (const m of bird.paint) m.emissiveIntensity = mix(0, 0.16);
    sky.color.copy(dayTop).lerp(nightTop, night);
    sun.intensity = mix(3.1, 0);
    sun.visible = sun.intensity > 0.01;
    for (const s of picture) s.intensity = mix(0.12, 0.5);
    it.lamp.light.intensity = lampLevel * mix(0.35, 1.05);
    (it.lamp.bulb.material as THREE.MeshBasicMaterial).color.set('#fff0cf').multiplyScalar(0.12 + 0.88 * lampLevel);
    (it.under.material as THREE.MeshBasicMaterial).opacity = mix(0.42, 0.75);
    (halo.material as THREE.MeshBasicMaterial).opacity = mix(0.05, 0.5);
    (spill.material as THREE.MeshBasicMaterial).opacity = mix(0.02, 0.24);
    glass.uniforms.shine.value = mix(0.075, 0.03) * smooth(p);
  }

  // ---- the camera, and the page under the glass --------------------------------
  let W = 1;
  let H = 1;
  const slot = { x: 0, y: 0, w: 1, h: 1 }; // the desktop's box, in the canvas
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const aim = new THREE.Vector3(0.035, 0.295, 0);
  const still = new THREE.Quaternion();
  const turned = new THREE.Quaternion();
  const helper = new THREE.PerspectiveCamera();
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  let near = 1;
  let far = 1;
  let ratios = [Math.min(devicePixelRatio, 1.75), 1, 0.75];

  function layout() {
    const box = pin.getBoundingClientRect();
    W = document.documentElement.clientWidth;
    H = document.documentElement.clientHeight;
    canvas.style.left = `${-box.left}px`;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    Object.assign(slot, { x: box.left + desk.offsetLeft, y: desk.offsetTop, w: desk.offsetWidth, h: desk.offsetHeight });
    fitMonitor((SCREEN_W * slot.h) / slot.w);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratios[0]);
    renderer.setSize(W, H, false);
    // Head on, with the glass over the desktop's box to the pixel.
    const f = H / 2 / TAN;
    near = (SCREEN_W * f) / slot.w;
    from.set((-(slot.x + slot.w / 2 - W / 2) * near) / f, SCREEN_Y + ((slot.y + slot.h / 2 - H / 2) * near) / f, near);
    // And back far enough for the whole desk to fit.
    far = Math.max(2.5, 2.28 / (2 * TAN * camera.aspect));
    pose();
  }

  const eye = new THREE.Vector3();
  function pose() {
    eye.set(0.1 + look.x * 0.18, 0.235 + look.y * 0.08, 1).normalize().multiplyScalar(far);
    to.copy(aim).add(eye);
    const e = smoother(p);
    // Evenly to the eye means by ratio, not by metre.
    const d = near * (far / near) ** e;
    const k = (d - near) / (far - near);
    camera.position.copy(from).lerp(to, k);
    helper.position.copy(to);
    helper.lookAt(aim);
    turned.copy(helper.quaternion);
    camera.quaternion.copy(still).slerp(turned, smooth(k));
    camera.updateMatrixWorld();
  }

  const clip = new THREE.Matrix4();
  const [cu, cv, c0] = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()];
  function carry() {
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    cu.set(SCREEN_W / slot.w, 0, 0, 0).applyMatrix4(clip);
    cv.set(0, -glassH / slot.h, 0, 0).applyMatrix4(clip);
    c0.set(-SCREEN_W / 2, SCREEN_Y + glassH / 2, 0, 1).applyMatrix4(clip);
    const col = (c: THREE.Vector4) => [
      (c.x * W) / 2 + c.w * (W / 2 - slot.x), (-c.y * H) / 2 + c.w * (H / 2 - slot.y), 0, c.w,
    ].map((n) => (n / c0.w).toFixed(8)).join();
    desk.style.transform = `matrix3d(${col(cu)},${col(cv)},0,0,1,0,${col(c0)})`;
  }

  // ---- how far out: 0 is the page, 1 the whole desk -----------------------------
  let p = 0;
  let goal = 0;
  let waiting = false; // the beat before the pull-back
  let ride = 0; // while the camera moves by itself: p per second
  const read = () => {
    const run = stage.offsetHeight - pin.offsetHeight;
    const t = run > 0 ? clamp(-stage.getBoundingClientRect().top / run) : 0;
    goal = 1 - clamp((t - START) / (IN - START));
  };
  const top = () => stage.getBoundingClientRect().top + scrollY;
  const bottom = () => top() + stage.offsetHeight - pin.offsetHeight;
  // Everything is pinned for the whole scroll, so the page can jump to the other
  // end unseen and the camera take its own time over it.
  function travel(y: number, seconds: number) {
    scrollTo({ top: y, behavior: 'instant' });
    read();
    waiting = false;
    ride = 1 / seconds;
    go();
  }
  const zoomIn = (seconds = 0.9) => travel(bottom(), seconds);
  const zoomOut = () => travel(top(), 1.1);
  const visit = (id: string) => { desk.dispatchEvent(new CustomEvent('desk:go', { detail: id })); zoomIn(); };
  // For the next page load in this tab: seen it, and which end they were at.
  let noted = '';
  function note(at: 'in' | 'out') {
    if (at === noted) return;
    noted = at;
    try { sessionStorage.setItem('room', at); } catch { /* private window */ }
  }

  // ---- things to point at --------------------------------------------------------
  const spots: Record<string, Spot> = {
    screen: { name: '', act: () => zoomIn() },
    clock: { name: 'Always-On Display', act: () => visit('always-on-display') },
    phone: { name: 'apk-stream', act: () => visit('apk-stream') },
    beer: { name: 'Guestbook', act: () => { location.href = '/guestbook/'; } },
    art: { name: 'Harmonograph', act: () => { location.href = '/lab/harmonograph/'; } },
    pc: { name: '', act: () => { boost = 1; } },
    lamp: { name: '', act: () => { lampOn = !lampOn; } },
    duck: { name: '', act: () => hop() },
  };
  for (const [id, o] of Object.entries({ clock: it.tall, phone: it.handset, beer: it.beer, art: it.art, pc: it.pc.group, lamp: it.lamp.group, duck: bird.group })) o.userData.spot = id;
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function under(e: PointerEvent | MouseEvent) {
    if (p < 0.12) return undefined;
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(pointer, camera);
    for (const hit of ray.intersectObjects(scene.children, true)) {
      if (hit.object.parent === frame || !(hit.object as THREE.Mesh).isMesh) continue;
      const m = (hit.object as THREE.Mesh).material as THREE.Material;
      if (!Array.isArray(m) && m.transparent && !m.depthWrite && m.blending !== THREE.NormalBlending) continue;
      let o: THREE.Object3D | null = hit.object;
      while (o && !o.userData.spot) o = o.parent;
      if (o) return spots[o.userData.spot];
      if (Array.isArray(m) || !m.transparent) return undefined; // the desk, the wall
    }
    return undefined;
  }
  function point(e: PointerEvent) {
    if (e.pointerType === 'touch') return;
    look.tx = (e.clientX / W) * 2 - 1;
    look.ty = 1 - (e.clientY / H) * 2;
    const spot = under(e);
    canvas.style.cursor = spot ? 'pointer' : '';
    tip.textContent = spot?.name ?? '';
    tip.hidden = !spot?.name;
    if (!spot?.name) return;
    const r = pin.getBoundingClientRect();
    const half = tip.offsetWidth / 2;
    tip.style.transform = `translate(${clamp(e.clientX, half + 8, W - half - 8) - r.left - half}px, ${Math.max(8, e.clientY - r.top - 40)}px)`;
  }
  const away = () => { look.tx = look.ty = 0; tip.hidden = true; };

  // ---- the duck, the fans --------------------------------------------------------
  let boost = 0;
  let spin = 0;
  let hopAt = -9;
  let turns = 0;
  let clock = 0;
  const walk = { from: 0.19, to: 0.19, at: -9, len: 1, next: 7 };
  const hop = () => { if (clock - hopAt > 0.75) { hopAt = clock; turns += 1; } };
  function waddle(dt: number) {
    const g = bird.group;
    if (clock > walk.next && clock - hopAt > 1) {
      const goTo = clamp(walk.to + (Math.random() < 0.5 ? -1 : 1) * (0.08 + Math.random() * 0.22), -0.29, 0.3);
      Object.assign(walk, { from: walk.to, to: goTo, at: clock, len: Math.max(0.6, Math.abs(goTo - walk.to) / 0.075) });
      walk.next = clock + walk.len + 6 + Math.random() * 9;
    }
    const w = clamp((clock - walk.at) / walk.len);
    const walking = w < 1;
    g.position.x = walk.from + (walk.to - walk.from) * w;
    const side = walking ? Math.sign(walk.to - walk.from) * 1.15 : 0.12;
    const step = Math.sin(clock * 11);
    const h = clamp((clock - hopAt) / 0.7);
    const air = h < 1 ? Math.sin(clamp((h - 0.18) / 0.62) * Math.PI) : 0;
    const squash = h < 0.18 ? Math.sin((h / 0.18) * Math.PI * 0.5) * 0.34 : h < 1 && h > 0.8 ? Math.sin(((h - 0.8) / 0.2) * Math.PI) * 0.22 : 0;
    yaw = reach(yaw, side, dt, 0.13);
    const twirl = h < 1 ? (turns - 1 + smooth(clamp((h - 0.18) / 0.62))) * Math.PI * 2 : turns * Math.PI * 2;
    g.position.y = SCREEN_Y + glassH / 2 + 0.008 + air * 0.055 + (walking ? Math.abs(step) * 0.003 : 0);
    g.rotation.set(0, yaw + twirl, walking ? step * 0.1 : 0);
    g.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    const c = walking ? 0 : 1;
    bird.head.rotation.y = reach(bird.head.rotation.y, c * clamp(look.x * 0.9 - 0.1, -0.8, 0.8), dt, 0.15);
    bird.head.rotation.x = reach(bird.head.rotation.x, c * clamp(-look.y * 0.35 + 0.05, -0.3, 0.4), dt, 0.15);
    if (walking || h < 1) renderer.shadowMap.needsUpdate = true;
  }
  let yaw = 0.12;

  // ---- the loop: only while there is a room to see --------------------------------
  let raf = 0;
  let last = 0;
  let seen = false;
  let lastClock = -1;
  let slow = 0;
  let frames = 0;
  function frameOf(now: number) {
    raf = 0;
    const gap = last ? now - last : 16;
    last = now;
    const dt = Math.min(gap, 60) / 1000;
    clock += dt;
    read();
    if (ride) {
      p = Math.abs(goal - p) <= ride * dt ? goal : p + Math.sign(goal - p) * ride * dt;
      if (p === goal) ride = 0;
    } else p = Math.abs(goal - p) < 0.0004 ? goal : reach(p, goal, dt, 0.13);
    if (p <= 0 && goal <= 0) { rest(); return; }
    note(p > 0.5 ? 'out' : 'in');
    look.x = reach(look.x, look.tx, dt, 0.35);
    look.y = reach(look.y, look.ty, dt, 0.35);
    const n = dark() ? 1 : 0;
    night = Math.abs(n - night) < 0.004 ? n : reach(night, n, dt, 0.35);
    const l = lampOn ? 1 : 0;
    lampLevel = Math.abs(l - lampLevel) < 0.004 ? l : reach(lampLevel, l, dt, 0.05);
    boost = Math.max(0, boost - dt / 3.2);
    spin -= dt * (5 + smooth(Math.min(1, boost * 1.6)) * 34);
    it.pc.fans.forEach((f, i) => { f.rotation.z = spin * (1 + i * 0.07) + i; });
    waddle(dt);
    if (clock - lastClock > 0.066 || lastClock < 0) { it.clock.draw(clock); lastClock = clock; }
    light();
    pose();
    carry();
    sign();
    // Keep the layer drawn at full size and shrink that: text set again at 6px is mush.
    desk.style.willChange = 'transform';
    pin.classList.add('out');
    pin.style.setProperty('--room', String(smooth(clamp(p / 0.14))));
    canvas.style.pointerEvents = p > 0.12 ? 'auto' : 'none';
    renderer.render(scene, camera);
    // A machine that cannot keep up gets fewer pixels.
    if (gap < 200 && ++frames > 20) {
      slow = slow * 0.95 + gap * 0.05;
      if (slow > 30 && frames > 80 && ratios.length > 1) {
        ratios = ratios.slice(1);
        frames = 0;
        layout();
      }
    }
    go();
  }
  /** The label hangs under the monitor once the camera is still. */
  const spot = new THREE.Vector3();
  function sign() {
    enter.classList.toggle('on', p > 0.97 && !ride);
    if (p < 0.9) return;
    spot.set(0, SCREEN_Y - glassH / 2 - 0.016, 0).project(camera);
    const left = pin.getBoundingClientRect().left;
    enter.style.transform = `translate(${((spot.x + 1) / 2) * W - left}px, ${((1 - spot.y) / 2) * H}px) translateX(-50%)`;
  }
  /** Fully in: the page is just the page again. */
  function rest() {
    last = 0;
    ride = 0;
    enter.classList.remove('on');
    leave.classList.add('on');
    note('in');
    p = 0;
    desk.style.transform = desk.style.willChange = '';
    pin.classList.remove('out');
    canvas.style.pointerEvents = 'none';
    tip.hidden = true;
  }
  function go() {
    if (raf || waiting || !seen || document.hidden) return;
    if (p === 0) read();
    if (p > 0 || goal > 0) raf = requestAnimationFrame(frameOf);
  }
  const halt = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };

  const off = new AbortController();
  const on = { signal: off.signal, passive: true } as const;
  addEventListener('scroll', go, on);
  addEventListener('resize', () => { layout(); go(); }, on);
  document.addEventListener('visibilitychange', () => (document.hidden ? halt() : go()), on);
  canvas.addEventListener('pointermove', point, on);
  canvas.addEventListener('pointerleave', away, on);
  canvas.addEventListener('click', (e) => { under(e)?.act(); }, on);
  enter.addEventListener('click', () => zoomIn(), on);
  leave.addEventListener('click', zoomOut, on);
  // Tabbing into the desktop from outside brings it back up close.
  desk.addEventListener('focusin', (e) => { if ((p > 0 || waiting) && (e.target as Element).matches(':focus-visible')) zoomIn(0.7); }, on);
  // Whoever starts on the desktop before the pull-back is done stays on it.
  const opening = () => waiting || (ride > 0 && goal > p && p < 0.5);
  desk.addEventListener('pointerdown', () => { if (opening()) zoomIn(0.5); }, on);
  addEventListener('keydown', (e) => { if (opening() && /^(\d|Escape)$/.test(e.key)) zoomIn(0.5); }, on);
  addEventListener('wheel', () => { if (ride) ride = Math.max(ride, 1.4); }, on);
  addEventListener('hashchange', () => { if (goal > 0 && desk.contains(document.getElementById(location.hash.slice(1)))) zoomIn(); }, on);
  // A skin moves the desktop without resizing it.
  const skin = new MutationObserver(() => { layout(); go(); });
  skin.observe(document.documentElement, { attributeFilter: ['data-skin'] });
  const sizes = new ResizeObserver(() => { layout(); go(); });
  sizes.observe(desk);
  sizes.observe(document.documentElement);
  const sight = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) go(); else halt(); });
  sight.observe(stage);

  function close() {
    halt();
    rest();
    off.abort();
    sizes.disconnect();
    sight.disconnect();
    skin.disconnect();
    clearTimeout(beat);
    renderer.dispose();
  }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); close(); lost(); }, { once: true });

  let beat = 0;
  waiting = true;
  layout();
  light();
  // Compile and upload everything now rather than on the first scroll.
  renderer.shadowMap.needsUpdate = true;
  await renderer.compileAsync(scene, camera);
  renderer.render(scene, camera);

  // ---- the way in: a link to a window lands on it, a first visit gets the
  // pull-back, and after that the page opens on the desk
  if (inside && scrollY < bottom()) scrollTo({ top: bottom(), behavior: 'instant' });
  read();
  const begin = () => { waiting = false; if (goal <= 0) rest(); else if (p < goal) ride = 1 / OPENING; go(); };
  if (again && goal > 0) { p = goal; waiting = false; go(); }
  else if (goal > 0) beat = window.setTimeout(begin, Math.max(0, BEAT - (performance.now() - shown)));
  else begin();
  if (import.meta.env.DEV || location.hostname === 'localhost') Object.assign(window, { room: { scene, camera, renderer, jump: (v: number) => { p = v; }, state: () => ({ p, goal, waiting, ride, night, dpr: ratios[0], slow }) } });
  return { close };
}
