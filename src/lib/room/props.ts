// The things on the desk, in metres, y = 0 at the desk's top. Everything is
// built from primitives here: there are no model files to download.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { aod, beerMat, cloth, drape, falloff, harmonograph, wood } from './textures';

type Mat = THREE.Material;
const std = (color: THREE.ColorRepresentation, roughness = 0.6, metalness = 0, more: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
const glow = (color: THREE.ColorRepresentation) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

export function mesh(geo: THREE.BufferGeometry, mat: Mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = shadow;
  return m;
}
const box = (w: number, h: number, d: number, r: number, mat: Mat, x = 0, y = 0, z = 0) => mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z);
const lathe = (pts: [number, number][], mat: Mat, n = 48) => mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), mat);
const tube = (pts: [number, number, number][], r: number, mat: Mat, n = 48) =>
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 8), mat);
/** A rod from a to b. */
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: Mat) {
  const m = mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 16), mat);
  m.position.copy(a).lerp(b, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

const black = std('#17181c', 0.55, 0.1);
const blackSoft = std('#1f2026', 0.8);
const steel = std('#2a2b31', 0.38, 0.75);

// ---- monitors -----------------------------------------------------------------
/** A monitor around a w × h screen, its origin the middle of the glass. */
export function monitor(w: number, h: number, up: number, chin = 0.017) {
  const g = new THREE.Group();
  const e = 0.008;
  const lip = 0.0009; // the frame laps over the picture, so no seam shows
  const shape = new THREE.Shape();
  const [l, r, t, b] = [-w / 2 - e, w / 2 + e, h / 2 + e, -h / 2 - chin];
  const c = 0.006;
  shape.moveTo(l + c, b).lineTo(r - c, b).quadraticCurveTo(r, b, r, b + c).lineTo(r, t - c).quadraticCurveTo(r, t, r - c, t)
    .lineTo(l + c, t).quadraticCurveTo(l, t, l, t - c).lineTo(l, b + c).quadraticCurveTo(l, b, l + c, b);
  const hole = new THREE.Path();
  hole.moveTo(-w / 2 + lip, -h / 2 + lip).lineTo(-w / 2 + lip, h / 2 - lip).lineTo(w / 2 - lip, h / 2 - lip).lineTo(w / 2 - lip, -h / 2 + lip).closePath();
  shape.holes.push(hole);
  g.add(mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: false, curveSegments: 6 }), black, 0, 0, -0.02));
  const mid = (t + b) / 2;
  g.add(box(r - l - 0.004, t - b - 0.004, 0.02, 0.008, black, 0, mid, -0.029));
  g.add(box(w * 0.62, h * 0.6, 0.03, 0.013, blackSoft, 0, mid, -0.05));
  // the stand: a post behind, a flat foot under
  g.add(box(0.062, up + 0.03, 0.026, 0.008, steel, 0, -up / 2 + 0.01, -0.095));
  g.add(box(0.07, 0.07, 0.05, 0.01, steel, 0, 0, -0.07));
  g.add(box(Math.min(0.3, w * 0.8), 0.009, 0.21, 0.004, steel, 0, -up + 0.0046, -0.06));
  g.add(mesh(new THREE.CircleGeometry(0.0016, 12), glow('#f4f6ff'), w / 2 - 0.02, -h / 2 - chin / 2, 0.0024, false));
  return g;
}

// ---- keyboard and mouse ---------------------------------------------------------
function keyboard() {
  const g = new THREE.Group();
  const U = 0.019;
  const run = (n: number) => Array<number>(n).fill(1);
  // widths in key units, a negative one is a gap; sixteen units a row
  const rows = [
    [1, -0.5, ...run(12), -0.5, 1, 1], [...run(13), 2, 1], [1.5, ...run(12), 1.5, 1],
    [1.75, ...run(11), 2.25, 1], [2.25, ...run(10), 1.75, 1, 1], [1.25, 1.25, 1.25, 6.25, ...run(6)],
  ];
  const keys: { x: number; z: number; w: number; row: number; i: number }[] = [];
  rows.forEach((row, r) => {
    let x = -8;
    row.forEach((w, i) => {
      if (w > 0) keys.push({ x: (x + w / 2) * U, z: (r - 2.5) * U + (r ? 0.003 : -0.002), w, row: r, i });
      x += Math.abs(w);
    });
  });
  const caps = new THREE.InstancedMesh(new RoundedBoxGeometry(U * 0.88, 0.009, U * 0.88, 2, 0.0022), std('#ffffff', 0.72), keys.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  keys.forEach((k, i) => {
    m.compose(new THREE.Vector3(k.x, 0.0205 + (2.5 - k.row) * 0.0012, k.z), q, new THREE.Vector3((k.w * U - U * 0.12) / (U * 0.88), 1, 1));
    caps.setMatrixAt(i, m);
    const mod = k.w !== 1 || k.row === 0;
    caps.setColorAt(i, new THREE.Color(k.row === 0 && k.i === 0 ? '#ff8000' : k.w > 6 ? '#c9c7d6' : mod ? '#7d7f9c' : '#c9c7d6'));
  });
  caps.castShadow = caps.receiveShadow = true;
  g.add(box(16 * U + 0.016, 0.018, 6 * U + 0.02, 0.005, std('#34364a', 0.5, 0.3), 0, 0.0105, 0), caps);
  g.rotation.x = 0.045;
  g.position.y = 0.004;
  return g;
}

function mouse() {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(1, 40, 28);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i); // -1 is the buttons' end
    const y = Math.max(0, p.getY(i) + 0.12);
    const waist = 1 - 0.13 * Math.exp(-((z + 0.05) ** 2) * 6);
    p.setXYZ(i, p.getX(i) * 0.034 * waist * (1 - 0.1 * z * z), y * 0.036 * (1 - 0.32 * Math.max(0, -z) + 0.06 * z), z * 0.061);
  }
  geo.computeVertexNormals();
  g.add(mesh(geo, std('#1b1c22', 0.42, 0.1), 0, 0.001, 0));
  const seam = std('#060608', 0.9);
  g.add(box(0.0013, 0.012, 0.05, 0.0006, seam, 0, 0.0245, -0.03));
  const wheel = mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.0065, 20), std('#8b8e9c', 0.3, 0.8), 0, 0.0265, -0.032);
  wheel.rotation.z = Math.PI / 2;
  g.add(wheel, mesh(new THREE.CapsuleGeometry(0.0014, 0.014, 4, 8), glow('#5aa9ff'), -0.0285, 0.018, -0.006, false));
  g.children.at(-1)!.rotation.x = Math.PI / 2 - 0.2;
  return g;
}

// ---- the duck -----------------------------------------------------------------
// For the debugging. He wears headphones, Autoduck being about whose sound gets to play.
export function duck() {
  const g = new THREE.Group();
  const rubber = new THREE.MeshPhysicalMaterial({ color: '#ffc928', roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.3, emissive: '#ffae00', emissiveIntensity: 0 });
  const orange = new THREE.MeshPhysicalMaterial({ color: '#ff8a1a', roughness: 0.4, clearcoat: 0.4, emissive: '#ff7a00', emissiveIntensity: 0 });
  const ink = std('#0b0b0e', 0.12);
  const body = new THREE.SphereGeometry(0.031, 36, 26);
  const p = body.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i) / 0.031;
    let y = p.getY(i) / 0.031;
    const tail = Math.max(0, -z - 0.35);
    y = Math.max(-0.72, y * (1 - 0.25 * tail) + tail * tail * 2.1);
    p.setXYZ(i, p.getX(i) * (1.02 - tail * 0.75), y * 0.026, z * 0.038);
  }
  body.computeVertexNormals();
  g.add(mesh(body, rubber, 0, 0.0187, 0));
  for (const s of [-1, 1]) {
    const wing = mesh(new THREE.SphereGeometry(0.016, 20, 14), rubber, s * 0.0285, 0.022, -0.006);
    wing.scale.set(0.38, 0.62, 1.15);
    wing.rotation.set(0.35, s * 0.15, 0);
    g.add(wing);
  }
  const head = new THREE.Group();
  head.position.set(0, 0.043, 0.016);
  head.add(mesh(new THREE.SphereGeometry(0.0205, 32, 24), rubber, 0, 0.009, 0));
  // the bill: a flat spoon that turns up at the tip, and a smaller one under it
  for (const [y, wide, long, up] of [[0.0078, 0.0098, 0.0165, 0.0034], [0.0046, 0.0072, 0.0115, 0.001]] as const) {
    const geo = new THREE.SphereGeometry(1, 26, 16);
    const b = geo.attributes.position;
    for (let i = 0; i < b.count; i++) {
      const z = b.getZ(i);
      b.setXYZ(i, b.getX(i) * wide * (1 + 0.18 * z), b.getY(i) * 0.0034 + up * z * z * Math.sign(z), z * long);
    }
    geo.computeVertexNormals();
    head.add(mesh(geo, orange, 0, y, 0.0175));
  }
  for (const s of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.0037, 14, 10), ink, s * 0.0102, 0.0165, 0.0157, false));
    head.add(mesh(new THREE.SphereGeometry(0.0009, 8, 6), glow('#ffffff'), s * 0.0102 + 0.0013, 0.0181, 0.019, false));
    const cup = mesh(new THREE.CylinderGeometry(0.0092, 0.0092, 0.007, 24), black, s * 0.0218, 0.0095, 0);
    const ring = mesh(new THREE.TorusGeometry(0.0066, 0.0012, 8, 24), glow('#bb9af7'), s * 0.0255, 0.0095, 0, false);
    cup.rotation.z = Math.PI / 2;
    ring.rotation.y = Math.PI / 2;
    head.add(cup, ring);
  }
  head.add(mesh(new THREE.TorusGeometry(0.0232, 0.0021, 10, 32, Math.PI), black, 0, 0.0095, 0));
  g.add(head);
  return { group: g, head, paint: [rubber, orange] };
}

// ---- the PC --------------------------------------------------------------------
function tower() {
  const g = new THREE.Group();
  const [w, h, d] = [0.215, 0.43, 0.4];
  const inside = std('#14151b', 0.7, 0.2);
  const pane = new THREE.MeshPhysicalMaterial({ color: '#0b0c14', roughness: 0.06, transparent: true, opacity: 0.32, depthWrite: false });
  const t = 0.012;
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(box(t, h, t, 0.004, steel, (x * (w - t)) / 2, h / 2 + 0.012, (z * (d - t)) / 2));
  g.add(box(w, t, d, 0.004, steel, 0, 0.018, 0), box(w, t, d, 0.004, steel, 0, h + 0.006, 0));
  g.add(box(0.006, h - 0.02, d - 0.02, 0.002, inside, w / 2 - 0.006, h / 2 + 0.012, 0), box(w - 0.02, h - 0.02, 0.006, 0.002, inside, 0, h / 2 + 0.012, -d / 2 + 0.006));
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 16), black, x * 0.08, 0.006, z * 0.16));
  // the board, the card, the memory, the pump
  g.add(box(0.004, 0.27, 0.24, 0.001, std('#1c2130', 0.6, 0.2), w / 2 - 0.014, 0.275, -0.06));
  g.add(box(0.11, 0.05, 0.27, 0.006, std('#2b2d36', 0.4, 0.5), 0.03, 0.17, -0.045));
  g.add(box(0.0015, 0.007, 0.2, 0.0005, glow('#7dcfff'), -0.0262, 0.186, -0.045));
  for (let i = 0; i < 4; i++) g.add(box(0.034, 0.1, 0.005, 0.001, glow(['#bb9af7', '#a58cf0', '#8f9cf5', '#7aa2f7'][i]), 0.07, 0.32, 0.005 + i * 0.011));
  const pump = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.04, 32), black, 0.066, 0.315, -0.07);
  pump.rotation.z = Math.PI / 2;
  const halo = mesh(new THREE.TorusGeometry(0.029, 0.0025, 8, 40), glow('#bb9af7'), 0.0455, 0.315, -0.07, false);
  halo.rotation.y = Math.PI / 2;
  g.add(pump, halo, tube([[0.045, 0.32, -0.06], [0.0, 0.35, 0.0], [0.02, 0.4, 0.06], [0.05, 0.42, 0.1]], 0.0065, blackSoft), tube([[0.045, 0.3, -0.055], [-0.02, 0.32, 0.02], [0.0, 0.4, 0.09], [0.05, 0.42, 0.13]], 0.0065, blackSoft));
  // three fans behind the front glass
  const fans: THREE.Group[] = [];
  const blade = new THREE.Shape();
  blade.moveTo(0.014, -0.004).quadraticCurveTo(0.036, -0.02, 0.056, -0.006).lineTo(0.053, 0.013).quadraticCurveTo(0.034, 0.002, 0.014, 0.006).closePath();
  const bladeGeo = new THREE.ShapeGeometry(blade, 8);
  const bladeMat = std('#4a4c66', 0.5, 0, { side: THREE.DoubleSide, emissive: '#5b45a8', emissiveIntensity: 0.5 });
  ['#7aa2f7', '#9d8bf7', '#f7768e'].forEach((color, i) => {
    const y = 0.09 + i * 0.138;
    const fan = new THREE.Group();
    fan.position.set(0, y, d / 2 - 0.03);
    for (let k = 0; k < 9; k++) {
      const b = mesh(bladeGeo, bladeMat, 0, 0, 0, false);
      b.rotation.set(0.0, 0.32, (k / 9) * Math.PI * 2, 'ZYX');
      fan.add(b);
    }
    const hub = mesh(new THREE.CylinderGeometry(0.0165, 0.0165, 0.014, 24), black, 0, 0, 0.002, false);
    hub.rotation.x = Math.PI / 2;
    fan.add(hub);
    fans.push(fan);
    g.add(fan, mesh(new THREE.TorusGeometry(0.0615, 0.0032, 10, 56), glow(color), 0, y, d / 2 - 0.022, false));
  });
  g.add(mesh(new THREE.PlaneGeometry(w - 0.018, h - 0.016), pane, 0, h / 2 + 0.012, d / 2 - 0.002, false));
  const side = mesh(new THREE.PlaneGeometry(d - 0.018, h - 0.016), pane, -w / 2 + 0.002, h / 2 + 0.012, 0, false);
  side.rotation.y = -Math.PI / 2;
  g.add(side);
  const inner = new THREE.PointLight('#a58cff', 0.3, 0.9, 2);
  inner.position.set(-0.07, 0.3, 0.08);
  g.add(inner);
  return { group: g, fans };
}

// ---- beer, phone, lamp, plant ----------------------------------------------------
function pint() {
  const g = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.03, transparent: true, opacity: 0.17, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 });
  const H = 0.15;
  const r = (y: number) => 0.0285 + 0.0125 * (y / H) ** 0.8 + 0.0025 * Math.exp(-(((y - 0.118) / 0.012) ** 2));
  const ys = Array.from({ length: 30 }, (_, i) => (i / 29) * H);
  const beer = new THREE.MeshPhysicalMaterial({ color: '#e58a0e', roughness: 0.12, emissive: '#a84d00', emissiveIntensity: 0.32, clearcoat: 0.6 });
  const fill = 0.118;
  const inner = ys.filter((y) => y > 0.008 && y < fill).map((y) => [r(y) - 0.0018, y] as [number, number]);
  const drink = lathe([[0, 0.008], ...inner, [0, fill]], beer);
  drink.receiveShadow = false;
  const rf = r(fill) - 0.0016;
  const foam = lathe([[0, fill - 0.001], [rf, fill - 0.001], [rf, fill + 0.017], [rf * 0.9, fill + 0.0225], [rf * 0.5, fill + 0.0255], [0, fill + 0.026]], std('#fff6e2', 0.95));
  const shell = lathe([[0, 0.0004], [r(0) - 0.001, 0.0004], ...ys.map((y) => [r(y), y + 0.0004] as [number, number])], glass);
  shell.castShadow = shell.receiveShadow = false;
  shell.renderOrder = 3;
  g.add(drink, foam, shell);
  return g;
}

function phone(screen: THREE.Texture) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  const [w, h] = [0.0725, 0.158];
  body.add(box(w, h, 0.0082, 0.004, std('#3b3d49', 0.3, 0.7)));
  const r = 0.0055;
  const [x, y] = [w / 2 - 0.0026, h / 2 - 0.0026];
  const s = new THREE.Shape();
  s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y)
    .lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  const face = new THREE.ShapeGeometry(s, 8);
  const uv = face.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (2 * x) + 0.5, uv.getY(i) / (2 * y) + 0.5);
  body.add(mesh(face, new THREE.MeshBasicMaterial({ map: screen, color: '#d8d8d8', toneMapped: false }), 0, 0, 0.0043, false));
  body.position.set(0, h / 2 + 0.007, 0);
  body.rotation.x = -0.24;
  g.add(body, box(0.06, 0.008, 0.075, 0.003, steel, 0, 0.004, -0.01), box(0.05, 0.012, 0.006, 0.002, steel, 0, 0.01, 0.03));
  g.add(rod(new THREE.Vector3(0, 0.006, -0.04), new THREE.Vector3(0, 0.09, -0.018), 0.004, steel));
  g.add(tube([[0, 0.012, 0.018], [0.0, 0.003, 0.05], [-0.05, 0.003, 0.06], [-0.1, 0.003, -0.02], [-0.06, 0.003, -0.2], [0.02, 0.003, -0.4]], 0.0019, std('#e9e6df', 0.7), 80));
  return g;
}

function lamp() {
  const g = new THREE.Group();
  const paintwork = std('#ff8000', 0.38, 0.05, { side: THREE.DoubleSide });
  const foot = new THREE.Vector3(0, 0.02, 0);
  const elbow = new THREE.Vector3(0.05, 0.27, -0.03);
  const wrist = new THREE.Vector3(-0.015, 0.47, 0.13);
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.063, 0.016, 48), black, 0, 0.008, 0));
  g.add(rod(foot, elbow, 0.0045, steel), rod(elbow, wrist, 0.0045, steel));
  for (const v of [elbow, wrist, foot]) g.add(mesh(new THREE.SphereGeometry(0.0095, 20, 14), steel, v.x, v.y, v.z));
  const head = new THREE.Group();
  head.position.copy(wrist);
  head.rotation.set(-0.3, 0, -0.22);
  head.add(lathe([[0.012, 0.012], [0.018, 0.01], [0.022, -0.012], [0.05, -0.06], [0.056, -0.078], [0.0535, -0.078], [0.047, -0.06], [0.019, -0.012]], paintwork));
  const bulb = mesh(new THREE.SphereGeometry(0.019, 24, 16), glow('#fff0cf'), 0, -0.05, 0, false);
  head.add(bulb);
  g.add(head);
  const light = new THREE.SpotLight('#ffb469', 1, 2.4, 1.02, 0.85, 1.6);
  light.position.set(0, -0.06, 0);
  light.target.position.set(0, -1, 0);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.camera.near = 0.03;
  light.shadow.bias = -0.0006;
  light.shadow.radius = 5;
  head.add(light, light.target);
  return { group: g, light, bulb };
}

function plant() {
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [0.05, 0], [0.056, 0.004], [0.068, 0.108], [0.071, 0.114], [0.066, 0.115], [0.062, 0.1], [0, 0.1]], std('#e8e2d6', 0.75)));
  g.add(mesh(new THREE.CircleGeometry(0.063, 32).rotateX(-Math.PI / 2), std('#2b211a', 1), 0, 0.101, 0));
  const leaf = std('#ffffff', 0.55, 0, { side: THREE.DoubleSide, vertexColors: true });
  const edge = new THREE.Color('#b9c26a');
  const green = new THREE.Color('#2f6b3f');
  const dark = new THREE.Color('#1c4a30');
  const mix = new THREE.Color();
  const N = 15;
  for (let i = 0; i < N; i++) {
    const a = i * 2.4;
    const out = 0.012 + 0.034 * Math.sqrt(i / N);
    const tall = 0.3 - 0.13 * (i / N) + 0.05 * Math.sin(i * 5.1);
    const wide = 0.021 + 0.005 * Math.sin(i * 3.3);
    const lean = 0.04 + 0.34 * (i / N);
    const geo = new THREE.PlaneGeometry(1, 1, 6, 18);
    const p = geo.attributes.position;
    const col = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) {
      const u = p.getX(k) * 2; // -1 to 1 across
      const v = p.getY(k) + 0.5; // 0 to 1 up
      const half = wide * Math.min(1, 0.62 + v * 1.1) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.45) / 0.55) ** 2.4));
      const turn = v * 0.9 * Math.sin(i * 1.9);
      const x = u * half;
      const cup = u * u * half * 0.35;
      const bend = lean * v * v * tall;
      p.setXYZ(k, x * Math.cos(turn) - cup * Math.sin(turn), v * tall, bend + x * Math.sin(turn) + cup * Math.cos(turn));
      const stripe = 0.5 + 0.5 * Math.sin(v * 44 + Math.sin(u * 3 + i) * 1.6);
      mix.copy(dark).lerp(green, 0.35 + 0.65 * stripe).lerp(edge, Math.abs(u) > 0.9 ? 0.85 : 0);
      mix.toArray(col, k * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const m = mesh(geo, leaf, Math.sin(a) * out, 0.095, Math.cos(a) * out);
    m.rotation.y = a;
    g.add(m);
  }
  return g;
}

function picture() {
  const g = new THREE.Group();
  const [w, h] = [0.22, 0.287];
  const wood = std('#1b1a1d', 0.5);
  g.add(box(w + 0.03, 0.015, 0.022, 0.002, wood, 0, (h + 0.015) / 2, 0), box(w + 0.03, 0.015, 0.022, 0.002, wood, 0, -(h + 0.015) / 2, 0));
  g.add(box(0.015, h, 0.022, 0.002, wood, (w + 0.015) / 2, 0, 0), box(0.015, h, 0.022, 0.002, wood, -(w + 0.015) / 2, 0, 0));
  g.add(mesh(new THREE.PlaneGeometry(w, h), std('#ffffff', 0.85, 0, { map: harmonograph() }), 0, 0, 0.001));
  return g;
}

// ---- the whole room -----------------------------------------------------------
export const SCREEN_W = 0.708; // a 32" panel
export const SCREEN_Y = 0.365; // its middle, over the desk
const FLOOR = -0.735;
const WALL = -0.34;

export function furnish(scene: THREE.Scene, phoneScreen: THREE.Texture) {
  const shade = falloff();
  /** The dark under a thing, where the shadow maps are too coarse. */
  const contact = (x: number, z: number, w: number, d: number, o = 0.5, y = 0.0007) => {
    const m = mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shade, color: '#000', transparent: true, opacity: o, depthWrite: false }), x, y, z, false);
    m.renderOrder = 1;
    scene.add(m);
  };

  const wall = mesh(new THREE.PlaneGeometry(12, 5), std('#c9c5c0', 0.95, 0, { dithering: true }), 0, 1.7, WALL);
  const planks = wood(1024, 512, [58, 40, 30], [122, 90, 66], 5);
  planks.wrapS = planks.wrapT = THREE.RepeatWrapping;
  planks.repeat.set(4, 3);
  const floor = mesh(new THREE.PlaneGeometry(8, 4).rotateX(-Math.PI / 2), std('#ffffff', 0.55, 0, { map: planks, dithering: true }), 0, FLOOR, WALL + 2);
  const skirting = box(12, 0.09, 0.014, 0.003, std('#dedad4', 0.7), 0, FLOOR + 0.045, WALL + 0.007);
  scene.add(wall, floor, skirting);

  // under the desk it is darker, whatever the light
  const under = mesh(new THREE.PlaneGeometry(2.7, 0.78), new THREE.MeshBasicMaterial({ map: drape(), transparent: true, depthWrite: false }), 0, -0.39, WALL + 0.004, false);
  scene.add(under);

  // the desk
  const [dw, dd, dz] = [2.02, 0.78, 0.085];
  const top = wood(1536, 560, [70, 40, 24], [158, 104, 66]);
  const oak = std('#ffffff', 0.46, 0, { map: top, dithering: true });
  scene.add(box(dw, 0.032, dd, 0.006, oak, 0, -0.0165, dz));
  for (const s of [-1, 1]) {
    const x = s * (dw / 2 - 0.13);
    scene.add(box(0.06, 0.025, dd - 0.1, 0.004, steel, x, -0.045, dz), box(0.06, 0.025, dd - 0.06, 0.004, steel, x, FLOOR + 0.013, dz), box(0.07, -FLOOR - 0.05, 0.05, 0.006, steel, x, (FLOOR - 0.04) / 2, dz - 0.05));
  }
  const mat = mesh(new RoundedBoxGeometry(0.92, 0.003, 0.36, 2, 0.0014), std('#ffffff', 0.95, 0, { map: cloth() }), 0.04, 0.0015, 0.275);
  scene.add(mat);

  const kb = keyboard();
  kb.position.set(-0.05, 0.004, 0.285);
  const rat = mouse();
  rat.position.set(0.225, 0.003, 0.3);
  rat.rotation.y = 0.14;
  scene.add(kb, rat, tube([[0.216, 0.012, 0.24], [0.2, 0.005, 0.17], [0.27, 0.005, 0.08], [0.22, 0.004, -0.05], [0.16, 0.004, -0.2]], 0.0021, blackSoft));

  // the second monitor, upright, turned towards the chair
  const clock = aod();
  const [aw, ah] = [0.336, 0.597];
  const tall = monitor(aw, ah, 0.385, 0.012);
  tall.position.set(-0.6, 0.385, 0.035);
  tall.rotation.y = 0.36;
  tall.add(mesh(new THREE.PlaneGeometry(aw, ah), new THREE.MeshBasicMaterial({ map: clock.tex, toneMapped: false }), 0, 0, 0, false));
  scene.add(tall);

  const pc = tower();
  pc.group.position.set(0.8, 0, -0.03);
  pc.group.rotation.y = 0.55;
  const light = lamp();
  light.group.position.set(0.5, 0, -0.14);
  scene.add(pc.group, light.group);

  const beer = pint();
  beer.position.set(0.53, 0.0032, 0.15);
  const disc = (tex: THREE.Texture, x: number, y: number, z: number, turn: number) => {
    const card = std('#d9c9a4', 0.95);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.0024, 48), [card, std('#ffffff', 0.95, 0, { map: tex }), card]);
    m.position.set(x, y, z);
    m.rotation.y = turn;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  disc(beerMat('#1f3fae', [[90, 90, 166, 166], [166, 90, 90, 166]]), 0.53, 0.0013, 0.15, 0.4);
  const spare = disc(beerMat('#b3261e', [[84, 150, 100, 172, 128, 181, 156, 172, 172, 150], [104, 96, 104, 116], [152, 96, 152, 116]]), 0.625, 0.0013, 0.275, -0.5);
  scene.add(beer);

  const handset = phone(phoneScreen);
  handset.position.set(-0.43, 0, 0.215);
  handset.rotation.y = 0.3;
  const green = plant();
  green.position.set(-0.89, 0, -0.1);
  const art = picture();
  art.position.set(0.85, 0.672, WALL + 0.012);
  scene.add(handset, green, art);

  contact(0, -0.06, 0.42, 0.32, 0.55);
  contact(-0.62, -0.02, 0.4, 0.32, 0.5);
  contact(-0.05, 0.285, 0.42, 0.2, 0.55, 0.0034);
  contact(0.225, 0.3, 0.11, 0.17, 0.6, 0.0034);
  contact(0.8, -0.03, 0.55, 0.62, 0.7);
  contact(0.5, -0.14, 0.2, 0.2, 0.5);
  contact(0.53, 0.15, 0.15, 0.15, 0.55);
  contact(-0.43, 0.205, 0.13, 0.15, 0.5);
  contact(-0.89, -0.1, 0.22, 0.22, 0.6);
  contact(0, dz, 2.6, 1.3, 0.75, FLOOR + 0.002);

  return { shade, under, plaster: wall.material as THREE.MeshStandardMaterial, skirting: skirting.material as THREE.MeshStandardMaterial, clock, pc, lamp: light, beer, spare, handset, tall, art, wall: WALL };
}
