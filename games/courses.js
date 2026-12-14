import * as T from './vendor/three.module.min.js';
import { Model, paintLabel } from './models.js';
import { place, randomSequence } from './scenery.js';

const yellow = 0xe6ff12,
  black = 0x141b29,
  white = 0xfaffff,
  red = 0xff361b;
const unlit = () => new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true });

function asphalt(scene, track) {
  const rand = randomSequence(37);
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d');
  const data = g.createImageData(1024, 1024);
  for (let i = 0; i < data.data.length; i += 4) {
    const x = ((i / 4) % 1024) / 1024;
    const marks = Math.sin(x * 5 * Math.PI) ** 20;
    const value = 72 + rand() * 24 - Math.round(11 * marks);
    data.data.set([value, value + 4, value + 15, 255], i);
  }
  g.putImageData(data, 0, 0);
  for (let i = 0; i < 3200; i++) {
    g.fillStyle = rand() < 0.5 ? '#10131c12' : '#fff1';
    g.fillRect(rand() * 1024, rand() * 1024, 1, rand() * 62);
  }
  for (const x of [68, 950]) {
    g.fillStyle = '#fffcf6';
    g.fillRect(x, 0, 6, 1024);
  }
  for (const x of [235, 745]) {
    g.fillStyle = '#f0eee765';
    g.fillRect(x, 0, 4, 126);
    g.fillRect(x, 512, 4, 126);
  }
  if (track.variant === 1) {
    for (const [x, color] of [
      [47, '#10edff'],
      [977, '#ff2783'],
    ]) {
      const aura = g.createRadialGradient(x, 512, 1, x, 512, 430);
      aura.addColorStop(0, color + 'c4');
      aura.addColorStop(1, color + '00');
      g.fillStyle = aura;
      g.fillRect(0, 0, 1024, 1024);
    }
  }
  const texture = new T.CanvasTexture(c);
  texture.wrapT = T.RepeatWrapping;
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  const pos = [],
    uv = [],
    indices = [];
  for (let i = 0; i <= track.length; i++) {
    for (const x of [-9, 9]) {
      const p = track.at(i, x);
      pos.push(p.x, p.y, p.z);
      uv.push(x === -9 ? 0 : 1, (i * 110) / track.length);
    }
    const a = 2 * i;
    if (i) indices.push(a - 2, a - 1, a, a, a - 1, a + 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  scene.add(new T.Mesh(geo, new T.MeshLambertMaterial({ map: texture, side: T.DoubleSide })));
}

function circuit(scene, track) {
  asphalt(scene, track);
  const sides = new Model();
  const turn = new Model();
  turn.box(0, 0, 0, 1.9, 1.5, 0.1, black);
  turn.quad([-0.7, 0.62, 0.06], [0, 0.62, 0.06], [0.69, 0, 0.06], [0, 0, 0.06], yellow);
  turn.quad([-0.7, -0.62, 0.06], [0, -0.62, 0.06], [0.69, 0, 0.06], [0, 0, 0.06], yellow);
  const arrow = turn.mesh(unlit());
  const point = (s, x, y) => {
    const p = track.at(s, x, y);
    return [p.x, p.y, p.z];
  };
  for (let s = 0; s < track.length; s += 2) {
    const end = Math.min(track.length, s + 2);
    for (const k of [-1, 1]) {
      const strip = (x, y, x2, y2, c) =>
        sides.quad(point(s, x * k, y), point(end, x * k, y), point(end, x2 * k, y2), point(s, x2 * k, y2), c);
      const paint = track.variant === 1 ? 0x7d4fde : track.variant === 2 ? 0x252031 : red;
      strip(8, 0.022, 8.94, 0.075, s % 4 ? white : paint);
      strip(8.94, 0.075, 9.95, 0.075, [0x24ad8f, 0x3667ff, 0xfd9322][track.variant]);
      strip(9.95, 0.075, 10, 0.89, Math.floor(s / 10) % 3 === 1 ? paint : white);
      strip(10, 0.89, 10.43, 0.89, white);
      strip(10.43, 0.89, 10.4, -0.14, 0x9ea0aa);
      strip(10.4, -0.14, 14.4, -0.21, [0x80b74e, 0x252640, 0xfab364][track.variant]);
      strip(14.4, -0.21, 14.4, -26, 0x97887e);
      strip(9.98, 0.49, 9.98, 0.59, 0x212531);
      if (s % 8 === 0 && track.at(s).curve * k < -0.0085) {
        const a = place(scene, arrow, track.at(s, k * 10.1, 1.7));
        a.scale.x = -k;
      }
    }
  }
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 32; i++) {
      const x = i * 0.5 - 8,
        s = (j - 2) * 0.5;
      sides.quad(
        point(s, x, 0.028),
        point(s + 0.5, x, 0.028),
        point(s + 0.5, x + 0.5, 0.028),
        point(s, x + 0.5, 0.028),
        (j + i) % 2 ? white : black,
      );
    }
  for (let i = 0; i < 6; i++) {
    const s = i * 6,
      x = (i % 2 ? 0.28 : -0.28) * track.def.width;
    sides.quad(
      point(s - 2.7, x - 1.42, 0.022),
      point(s - 2.7, x + 1.42, 0.022),
      point(s - 2.54, x + 1.42, 0.022),
      point(s - 2.54, x - 1.42, 0.022),
      white,
    );
  }
  scene.add(sides.mesh());
  if (track.variant === 2) return;
  // A ribbed gallery opens onto the ocean on the second half of the lap.
  const ribs = new Model();
  for (const side of [-1, 1]) {
    ribs.box(10.6 * side, 4, 0, 0.9, 8, 1.3, black);
    ribs.box(10 * side, 5, 0, 0.4, 4, 0.85, yellow);
  }
  ribs.box(0, 8, 0, 22.2, 1.1, 1.3, black);
  const rib = ribs.mesh();
  for (let i = 0; i < 13; i++) place(scene, rib, track.at(track.length * 0.58 + i * 9));
}

function buoys(scene, track) {
  const m = new Model();
  m.tube([0, -0.25, 0], [0, 0.46, 0], 0.84, 0.77, 0xff4800);
  m.tube([0, 0.46, 0], [0, 0.79, 0], 0.77, 0.6, white);
  m.tube([0, 0.79, 0], [0, 1.58, 0], 0.6, 0.25, 0xff5800);
  const buoy = m.mesh();
  for (let s = 0; s < track.length; s += 11) {
    for (const side of [-1, 1]) place(scene, buoy, track.at(s, 14.6 * side));
  }
  if (track.variant !== 0) return;
  const sail = new Model();
  sail.hull(
    [
      [-4, 0.07, 0.63, 0.1],
      [-1, 1.28, 0.25, 0.81],
      [3, 1, 0.25, 0.71],
    ],
    white,
  );
  sail.tube([0, 1, 0], [0, 12, 0], 0.12, 0.08, black);
  sail.tri([0, 1.6, 0.13], [0, 12, 0.13], [0, 1.6, 4.2], white);
  sail.tri([0, 1.6, -0.13], [0, 10, -0.13], [0, 1.6, -3.6], red);
  const yacht = sail.mesh();
  for (let i = 0; i < 16; i++)
    place(scene, yacht, track.at((i * track.length) / 16, i % 2 ? 25 : -25), 0.8 + (i % 3) * 0.28, i * 2.7);
}

function gantry(scene, track) {
  const sea = track.mode === 1;
  const w = sea ? 16 : 10.65;
  const h = sea ? 10.7 : 8.15;
  const m = new Model();
  for (const s of [-1, 1]) {
    m.box(s * w, h * 0.5, 0, 1, h + 1.75, 1, black);
    m.box(s * w, h * 0.5, 0.53, 0.42, h - 0.2, 0.09, yellow);
  }
  m.box(0, h, 0, w * 2, 2, 1, black);
  m.box(0, h - 1, 0, w * 2, 0.1, 1, yellow);
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 10; i++)
      for (const side of [-1, 1]) {
        if ((i + row) % 2)
          m.box(side * (w - 0.82 - i * 0.46), h - 0.69 + row * 0.46, 0.518, 0.46, 0.46, 0.06, white);
      }
  const arch = m.mesh();
  const logo = paintLabel('OVERDRIVE', '#141b29', '#e6ff12', 10, 1.66);
  logo.position.set(0, h, 0.53);
  arch.add(logo);
  place(scene, arch, track.at(0));
  const banner = new Model();
  banner.box(0, 2.1, 0, 0.084, 5, 0.084, black);
  banner.box(0.57, 3, 0, 1.08, 3.8, 0.064, yellow);
  for (let i = 0; i < 3; i++) {
    const y = 1.5 + i * 0.58;
    banner.quad([0.05, y, 0.05], [1.11, y + 0.52, 0.05], [1.11, y + 0.84, 0.05], [0.05, y + 0.32, 0.05], black);
  }
  const flag = banner.mesh(unlit());
  for (let s = 0; s < track.length; s += sea ? 66 : 78) {
    for (const side of [-1, 1]) {
      place(scene, flag, track.at(s + 43, side * (w + 0.3)), sea ? 1.36 : 1, side * 0.4);
    }
  }
}

function pad(track, s, x) {
  const ramp = track.mode === 1;
  const w = ramp ? 3.6 : 2.45;
  const m = new Model();
  const corner = (side, d, h = 0) => {
    const p = track.at(s - d, x + side, (ramp ? (11 - d) * 0.19 : 0) + 0.066 + h);
    return [p.x, p.y, p.z];
  };
  const stripe = (x1, x2, color) => {
    for (let d = 0; d < 11; d++) m.quad(corner(x1, d), corner(x2, d), corner(x2, d + 1), corner(x1, d + 1), color);
  };
  stripe(-w, w, black);
  for (const side of [-1, 1]) {
    stripe(side * (w - 0.27), side * w, yellow);
    if (ramp) {
      for (let d = 0; d < 11; d++)
        m.quad(
          corner(side * w, d, -2.2),
          corner(side * w, d),
          corner(side * w, d + 1),
          corner(side * w, d + 1, -2.2),
          0xff820e,
        );
    }
    for (const z of [0.32, 3.8, 7.28]) {
      const point = (x, d) => corner(x * side, d, 0.026);
      m.quad(point(0, z), point(w - 0.42, z + 1.5), point(w - 0.42, z + 3.16), point(0, z + 1.65), yellow);
    }
  }
  return m.mesh(unlit());
}

function rings(scene, track) {
  const hoop = new T.Group();
  function arc(radius, thickness, color, angle, rotation = 0) {
    const mesh = new T.Mesh(
      new T.TorusGeometry(radius, thickness, 8, 64, angle),
      new T.MeshBasicMaterial({ color }),
    );
    mesh.rotation.z = rotation;
    hoop.add(mesh);
  }
  arc(8.42, 0.63, [0xff8900, 0xff207e, 0x073a69][track.variant], Math.PI * 2);
  arc(7.84, 0.24, 0xfff83b, Math.PI * 2);
  for (let i = 0; i < 8; i++) arc(8.43, 0.67, 0xfffaf0, 0.186, (i * Math.PI) / 4);
  const finish = place(scene, hoop, track.at(0), 2.42);
  finish.children[0].material = new T.MeshBasicMaterial({ color: 0x171731 });
  const label = paintLabel('FINISH', '#171731', '#ffffff', 8.4, 1.44);
  label.position.set(0, 7.44, 0);
  finish.add(label);
  for (const { s, x, y } of track.targets) {
    const p = track.at(s, x, y);
    place(scene, hoop, p).rotation.set(p.pitch, p.yaw, 0, 'YXZ');
  }
  // Small floating edge lights make the flying corridor visible between gates.
  const dot = new T.Mesh(new T.OctahedronGeometry(0.92), new T.MeshBasicMaterial({ color: 0xc2ffff }));
  for (let s = 0; s < track.length; s += 22) {
    for (const side of [-1, 1]) place(scene, dot, track.at(s, side * 23, -6));
  }
}

export function buildCourse(scene, track) {
  if (track.mode === 2) {
    rings(scene, track);
    return;
  }
  if (track.mode === 0) circuit(scene, track);
  else buoys(scene, track);
  gantry(scene, track);
  for (const { s, x } of track.targets) scene.add(pad(track, s, x));
}
