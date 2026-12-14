import * as T from './vendor/three.module.min.js';

import { Shell, finish, chassis, thrust } from './bodywork.js';

const tau = Math.PI * 2;
const black = 0x12141f,
  dark = 0x272d3b,
  carbon = 0x090d15;
const white = 0xf6fcff,
  gold = 0xffc526,
  steel = 0x8792a3,
  glass = 0x183655;

// Bake colored primitives into a single flat-shaded mesh per model.
export class Model {
  points = [];
  colors = [];
  color = new T.Color();

  tri(a, b, c, hex) {
    this.points.push(...a, ...b, ...c);
    const { r, g, b: blue } = this.color.set(hex);
    for (let i = 0; i < 3; i++) this.colors.push(r, g, blue);
  }
  quad(a, b, c, d, hex) {
    this.tri(a, b, d, hex);
    this.tri(b, c, d, hex);
  }
  box(x, y, z, w, h, d, color) {
    const corners = (v) => [
      [x - w / 2, v, z - d / 2],
      [x + w / 2, v, z - d / 2],
      [x + w / 2, v, z + d / 2],
      [x - w / 2, v, z + d / 2],
    ];
    const a = corners(y - h / 2),
      b = corners(y + h / 2);
    this.quad(...a, color);
    this.quad(...b, color);
    for (let i = 0; i < 4; i++) this.quad(a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i], color);
  }
  // Loft across a set of rings. Each row is [z, half-width, middle height, half-height].
  hull(rows, color, x = 0, sides = 12) {
    if (this.paint) {
      (color === glass ? this.canopy : this.paint).loft(rows, color, x, this.detail);
      return;
    }
    const rings = rows.map(([z, w, y, h]) =>
      Array.from({ length: sides }, (_, i) => {
        const t = (i * tau) / sides;
        return [x + Math.cos(t) * w, y + Math.sin(t) * h, z];
      }),
    );
    for (let j = 1; j < rings.length; j++) {
      const a = rings[j - 1],
        b = rings[j];
      for (let i = 0; i < sides; i++) {
        const k = (i + 1) % sides;
        this.quad(a[i], a[k], b[k], b[i], color);
      }
    }
    for (const ring of [rings[0], rings.at(-1)]) {
      for (let i = 2; i < sides; i++) this.tri(ring[0], ring[i - 1], ring[i], color);
    }
  }
  tube(from, to, r1, r2, color, n = 8) {
    const a = new T.Vector3(...from),
      b = new T.Vector3(...to);
    const axis = b.clone().sub(a).normalize();
    const u = new T.Vector3(0, 1, 0);
    if (Math.abs(axis.y) > 0.95) u.set(1, 0, 0);
    u.cross(axis).normalize();
    const v = u.clone().cross(axis);
    function ring(p, r, i) {
      const t = (i * tau) / n;
      return p
        .clone()
        .addScaledVector(u, r * Math.sin(t))
        .addScaledVector(v, r * Math.cos(t))
        .toArray();
    }
    for (let i = 0; i < n; i++) {
      const c = ring(a, r1, i),
        d = ring(a, r1, i + 1),
        e = ring(b, r2, i + 1),
        f = ring(b, r2, i);
      this.quad(c, d, e, f, color);
      this.tri(from, c, d, color);
      this.tri(to, e, f, color);
    }
  }
  mesh(material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.points, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    geo.computeVertexNormals();
    return new T.Mesh(geo, material);
  }
}

export function paintLabel(text, bg, fg, w, h, font = 'italic 900 78px Arial') {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 120;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg;
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 380, 67, 706);
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const m = new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide });
  return new T.Mesh(new T.PlaneGeometry(w, h), m);
}

function formula(m, c) {
  m.box(0, 0.15, 0.15, 1.76, 0.12, 3.8, carbon);
  m.hull(
    [
      [-2.8, 0.12, 0.19, 0.09],
      [-1.28, 0.27, 0.39, 0.2],
      [-0.65, 0.43, 0.48, 0.31],
      [0.6, 0.47, 0.54, 0.39],
      [1.96, 0.21, 0.33, 0.15],
    ],
    c,
  );
  m.hull(
    [
      [-0.62, 0.26, 0.68, 0.13],
      [-0.35, 0.33, 0.7, 0.18],
      [0.24, 0.32, 0.71, 0.24],
      [0.43, 0.2, 0.77, 0.1],
    ],
    carbon,
  );
  m.hull(
    [
      [0.15, 0.22, 0.89, 0.31],
      [0.36, 0.28, 0.84, 0.52],
      [0.88, 0.23, 0.69, 0.43],
      [1.87, 0.11, 0.44, 0.17],
    ],
    c,
  );
  m.hull(
    [
      [0.32, 0.08, 1.32, 0.05],
      [1.04, 0.054, 1.1, 0.066],
      [1.68, 0.04, 0.89, 0.025],
    ],
    white,
  );
  // Airbox, helmet and cockpit halo
  m.tube([0, 1.21, 0.17], [0, 1.21, 0.59], 0.176, 0.12, black, 14);
  m.hull(
    [
      [-0.55, 0.03, 0.92, 0.05],
      [-0.47, 0.19, 0.94, 0.18],
      [-0.29, 0.24, 0.94, 0.225],
      [-0.1, 0.18, 0.94, 0.19],
      [-0.04, 0.06, 0.94, 0.11],
    ],
    gold,
  );
  m.hull(
    [
      [-0.572, 0.03, 0.95, 0.07],
      [-0.43, 0.22, 0.95, 0.07],
      [-0.24, 0.238, 0.95, 0.07],
    ],
    glass,
  );
  m.tube([0, 0.71, -0.86], [0, 1.04, -0.7], 0.036, 0.042, black);
  m.box(0, 0.18, -2.62, 2.38, 0.1, 0.48, carbon);
  m.box(0, 0.28, -2.46, 2.3, 0.09, 0.19, c);
  for (const side of [-1, 1]) {
    const x = 0.62 * side;
    m.box(1.16 * side, 0.23, -2.65, 0.05, 0.33, 0.57, c);
    m.tube([0, 1.04, -0.7], [0.35 * side, 1.045, -0.38], 0.044, 0.05, carbon);
    m.tube([0.35 * side, 1.045, -0.38], [0.35 * side, 0.77, 0.22], 0.05, 0.064, carbon);
    m.hull(
      [
        [-0.77, 0.25, 0.49, 0.18],
        [-0.56, 0.36, 0.45, 0.28],
        [0.15, 0.39, 0.45, 0.3],
        [0.85, 0.29, 0.37, 0.22],
        [1.56, 0.08, 0.28, 0.08],
      ],
      c,
      x,
    );
    m.hull(
      [
        [-0.62, 0.08, 0.691, 0.024],
        [-0.02, 0.08, 0.743, 0.023],
        [0.81, 0.06, 0.59, 0.017],
        [1.2, 0.03, 0.426, 0.012],
      ],
      white,
      x,
    );
    m.tube([side * 0.27, 0.64, -0.67], [side * 0.79, 0.79, -0.67], 0.023, 0.022, carbon);
    m.box(side * 0.8, 0.79, -0.67, 0.22, 0.105, 0.13, c);
    m.box(side * 0.8, 0.79, -0.599, 0.19, 0.074, 0.015, steel);
    for (const z of [-1.76, 1.67]) {
      for (const offset of [-0.3, 0.3]) {
        m.tube([side * 0.16, 0.28, z + offset], [side * 0.87, 0.35, z], 0.05, 0.041, carbon);
        m.tube([side * 0.22, 0.57, z + offset], [side * 0.83, 0.52, z], 0.032, 0.04, black);
      }
    }
    // Cascaded front wing, raised endplates and rear diffuser.
    for (let i = 0; i < 3; i++) {
      m.box(0.756 * side, 0.22 + i * 0.056, -2.61 + i * 0.136, 0.846, 0.037, 0.122, i === 0 ? white : carbon);
      m.tube([0.49 * side, 0.52 - i * 0.08, 0.69], [0.43 * side, 0.39 - i * 0.08, 1.56], 0.052, 0.016, carbon);
    }
    for (let j = 0; j < 4; j++) {
      const rail = side * (0.21 + j * 0.14);
      m.quad([rail, 0.055, 1.87], [rail, 0.054, 2.38], [rail, 0.263, 2.38], [rail, 0.16, 1.87], black);
    }
    m.box(0.831 * side, 0.205, 2.14, 0.42, 0.056, 0.23, carbon);
    m.box(0.82 * side, 0.957, 2.12, 0.06, 0.56, 0.67, c);
    m.box(0.82 * side, 1.23, 2.2, 0.087, 0.044, 0.53, black);
    m.box(0.82 * side, 0.98, 2.457, 0.064, 0.125, 0.024, white);
    m.tube([0.83 * side, 0.52, 1.67], [0.29 * side, 0.64, 1.16], 0.037, 0.053, steel);
    m.tube([0.32 * side, 0.66, 1.11], [0.23 * side, 0.6, 1.87], 0.048, 0.043, c);
    for (let j = 0; j < 6; j++)
      m.box((0.595 - j * 0.032) * side, 0.694 - j * 0.04, 0.32 + j * 0.103, 0.145, 0.019, 0.062, black);
    m.box(0.25 * side, 0.67, 2.03, 0.055, 0.83, 0.16, black);
    m.box(0.46 * side, 0.205, 2.21, 0.04, 0.18, 0.37, black);
  }
  m.box(0, 0.84, 2.1, 1.62, 0.072, 0.46, c);
  m.box(0, 1.076, 2.2, 1.62, 0.236, 0.195, carbon);
  m.box(0, 1.21, 2.19, 1.7, 0.045, 0.243, c);
  m.box(0, 0.18, 2.08, 1.32, 0.078, 0.52, black);
  m.tube([0, 0.55, 1.7], [0, 0.55, 2.29], 0.17, 0.126, steel, 16);
  m.tube([0, 0.55, 2.289], [0, 0.55, 2.3], 0.098, 0.098, carbon, 16);
  m.box(0, 0.745, 2.13, 1.48, 0.04, 0.32, carbon);
  m.box(0, 0.874, 2.34, 1.64, 0.065, 0.114, white);
  m.box(0, 0.94, 2.25, 1.62, 0.054, 0.21, c);
  m.tube([0, 0.55, 2.295], [0, 0.55, 2.38], 0.117, 0.12, 0x53545c, 24);
  m.tube([0, 0.55, 2.38], [0, 0.55, 2.392], 0.1, 0.1, carbon, 24);
  m.box(0, 0.319, 2.29, 0.19, 0.19, 0.08, 0xff2010);
}

function boat(m, c) {
  m.hull(
    [
      [-2.63, 0.65, 0.25, 0.082],
      [-1.65, 1.05, 0.34, 0.18],
      [0.3, 1.18, 0.27, 0.3],
      [2.25, 1.01, 0.26, 0.26],
    ],
    white,
  );
  m.hull(
    [
      [-2.5, 0.19, 0.3, 0.04],
      [-0.65, 0.75, 0.49, 0.22],
      [1.71, 0.76, 0.53, 0.27],
      [2.24, 0.56, 0.49, 0.09],
    ],
    c,
  );
  m.hull(
    [
      [-1.48, 0.06, 0.51, 0.04],
      [-0.6, 0.49, 0.65, 0.37],
      [0.12, 0.54, 0.71, 0.47],
      [0.76, 0.43, 0.62, 0.34],
      [1.22, 0.25, 0.56, 0.12],
    ],
    glass,
  );
  m.hull(
    [
      [-0.4, 0.085, 1.04, 0.02],
      [0.13, 0.105, 1.179, 0.02],
      [0.74, 0.092, 0.969, 0.023],
      [1.39, 0.1, 0.8, 0.03],
    ],
    white,
  );
  for (const side of [-1, 1]) {
    const x = 1.04 * side;
    m.hull(
      [
        [-3.29, 0.035, 0.28, 0.02],
        [-2.02, 0.265, 0.18, 0.21],
        [0.4, 0.38, 0.085, 0.31],
        [2.57, 0.289, 0.085, 0.28],
      ],
      white,
      x,
    );
    m.hull(
      [
        [-3.14, 0.043, 0.31, 0.05],
        [-1.62, 0.302, 0.35, 0.17],
        [0.4, 0.38, 0.348, 0.24],
        [2.57, 0.29, 0.275, 0.15],
      ],
      c,
      x,
    );
    m.hull(
      [
        [-2.9, 0.05, 0.385, 0.012],
        [-1.62, 0.063, 0.527, 0.02],
        [0.4, 0.1, 0.59, 0.03],
        [2.52, 0.11, 0.436, 0.034],
      ],
      0xff7510,
      x,
    );
    m.box(side * 0.77, 0.45, 1.3, 0.098, 0.13, 1.8, white);
    for (let j = 0; j < 5; j++) m.box(side * 0.37, 0.792, 1.19 + j * 0.117, 0.32, 0.06, 0.066, carbon);
    m.tube([x, 0.19, 2.22], [x, 0.19, 2.73], 0.259, 0.19, dark, 14);
    m.tube([x, 0.19, 2.72], [x, 0.19, 2.75], 0.151, 0.151, carbon, 14);
    m.tube([x, 0.31, 1.85], [x, 0.84, 2.4], 0.13, 0.055, c);
    // Trim tabs, stern grilles and paired pump housings.
    m.box(0.51 * side, 0.247, 2.27, 0.91, 0.36, 0.15, dark);
    m.box(0.483 * side, 0.19, 2.355, 0.59, 0.19, 0.035, carbon);
    for (let j = 0; j < 6; j++) m.box(side * (0.231 + 0.1 * j), 0.19, 2.379, 0.021, 0.192, 0.023, steel);
    m.box(0.5 * side, 0.383, 2.361, 0.53, 0.041, 0.032, 0xff4610);
    m.box(0.548 * side, 0.063, 2.39, 0.76, 0.048, 0.29, steel);
    m.tube([x, 0.19, 2.69], [x, 0.19, 2.79], 0.212, 0.191, steel, 22);
    m.tube([x, 0.19, 2.79], [x, 0.19, 2.82], 0.151, 0.155, carbon, 22);
    m.tube([x, 0.19, 2.818], [x, 0.19, 2.867], 0.074, 0.042, steel, 14);
    m.tube([x, 0.39, 2.56], [x, 0.76, 2.32], 0.034, 0.036, steel);
    m.hull(
      [
        [-1.85, 0.039, 0.41, 0.026],
        [-0.65, 0.099, 0.621, 0.041],
        [0.2, 0.125, 0.668, 0.05],
        [1.73, 0.088, 0.639, 0.044],
        [2.28, 0.071, 0.395, 0.039],
      ],
      white,
      side * 0.742,
    );
    m.box(side * 0.7, 0.66, 2.41, 0.03, 0.42, 0.16, dark);
  }
  m.box(0, 0.86, 2.39, 1.96, 0.098, 0.291, c);
  m.box(0, 0.82, 2.528, 1.96, 0.052, 0.04, 0xff6804);
  m.box(0, 0.68, 2.289, 0.18, 0.27, 0.11, carbon);
  for (const s of [-1, 1]) {
    m.box(0.94 * s, 0.88, 2.4, 0.039, 0.22, 0.33, white);
    m.hull(
      [
        [0.32, 0.14, 0.53, 0.12],
        [0.82, 0.168, 0.67, 0.193],
        [1.34, 0.16, 0.66, 0.243],
        [1.84, 0.132, 0.59, 0.18],
      ],
      c,
      0.57 * s,
    );
    m.tube([0.57 * s, 0.655, 1.79], [0.57 * s, 0.655, 1.89], 0.116, 0.114, dark);
    m.tube([0.57 * s, 0.655, 1.89], [0.57 * s, 0.655, 1.899], 0.089, 0.091, black);
  }
}

function jet(m, c) {
  m.hull(
    [
      [-4.7, 0.022, 0.1, 0.05],
      [-2.9, 0.35, 0.08, 0.348],
      [-1.36, 0.54, 0.1, 0.55],
      [0.66, 0.68, 0.084, 0.63],
      [2.95, 0.4, 0.01, 0.38],
    ],
    c,
    0,
    18,
  );
  m.hull(
    [
      [-2.72, 0.059, 0.4, 0.02],
      [-1.49, 0.405, 0.58, 0.41],
      [-0.96, 0.436, 0.62, 0.472],
      [-0.25, 0.34, 0.6, 0.363],
      [0.79, 0.16, 0.554, 0.136],
    ],
    glass,
  );
  m.hull(
    [
      [-0.03, 0.53, 0.11, 0.426],
      [1, 0.46, 0.095, 0.412],
      [2.32, 0.27, 0.063, 0.256],
    ],
    dark,
    0.58,
  );
  m.hull(
    [
      [-0.03, 0.53, 0.11, 0.426],
      [1, 0.46, 0.095, 0.412],
      [2.32, 0.27, 0.063, 0.256],
    ],
    dark,
    -0.58,
  );
  for (const s of [-1, 1]) {
    // Swept airfoil with a rounded leading edge and a tapered trailing edge.
    const panel = (start, width, color) => {
      const section = (x, f, down) => {
        const chord = 3.09 - 0.485 * x;
        const y = 0.141 + (x - 2) * 0.018 + Math.sin(Math.PI * f) * chord * (down ? -0.066 : 0.085);
        return [s * x, y, -1.62 + x * 0.72 + f * chord];
      };
      for (let j = 0; j < 9; j++)
        for (const down of [true, false]) {
          const v = (x, f) => section(x, f / 9, down);
          m.quad(v(start, j), v(start + width, j), v(start + width, j + 1), v(start, j + 1), down ? dark : color);
        }
    };
    panel(0.44, 1.17, c);
    panel(1.61, 0.14, black);
    panel(1.75, 1.47, c);
    m.tube([s * 0.58, 0.284, -1.05], [s * 4.44, 0.169, 1.58], 0.061, 0.026, black, 10);
    m.tube([s * 0.42, 0.31, 1.8], [s * 1.78, 0.23, 3.015], 0.056, 0.017, white, 8);
    m.tube([s * 0.82, 0.291, 1.24], [s * 0.45, 0.268, 2.67], 0.075, 0.046, c, 12);
    m.hull(
      [
        [-1.64, 0.023, 0.24, 0.028],
        [-0.15, 0.077, 0.32, 0.052],
        [0.89, 0.062, 0.395, 0.05],
        [2.81, 0.03, 0.269, 0.03],
      ],
      white,
      0.434 * s,
    );
    panel(3.22, 0.32, white);
    panel(3.54, 0.18, black);
    panel(3.72, 0.66, c);
    panel(4.38, 0.105, black);
    m.tube([s * 4.44, 0.152, 1.51], [s * 4.44, 0.18, 2.53], 0.054, 0.074, s < 0 ? 0xff0500 : 0x00ffca);
    m.quad([0.24 * s, 0.14, 1.76], [1.83 * s, 0.24, 2.97], [1.82 * s, 0.23, 3.43], [0.24 * s, 0.12, 3.03], c);
    m.quad([0.08 * s, 0.34, 0.72], [0.046 * s, 1.86, 2.68], [0.046 * s, 1.83, 3.19], [0.08 * s, 0.28, 2.86], c);
    m.quad(
      [0.061 * s, 1.54, 2.22],
      [0.056 * s, 1.85, 2.663],
      [0.056 * s, 1.84, 3.207],
      [0.064 * s, 1.55, 3.145],
      black,
    );
  }
  m.quad([-0.08, 0.28, 2.86], [0.08, 0.28, 2.86], [0.062, 1.55, 3.15], [-0.062, 1.55, 3.15], c);
  m.quad([-0.063, 1.54, 3.14], [0.063, 1.54, 3.14], [0.055, 1.85, 3.21], [-0.055, 1.85, 3.21], black);
  for (let i = 0; i < 20; i++) {
    const radial = (angle, r, z) => [Math.cos(angle) * r, 0.04 + Math.sin(angle) * r, z];
    const a = (tau * i) / 20;
    m.quad(
      radial(a, 0.489, 2.58),
      radial(a + 0.285, 0.489, 2.58),
      radial(a + 0.285, 0.365, 3.21),
      radial(a, 0.365, 3.21),
      i % 2 ? steel : dark,
    );
  }
  m.tube([0, 0.04, 2.51], [0, 0.04, 3.23], 0.47, 0.344, dark, 18);
  m.tube([0, 0.04, 3.21], [0, 0.04, 3.26], 0.293, 0.275, 0xff6a00, 18);
  m.tube([0, 0.04, 3.26], [0, 0.04, 3.31], 0.214, 0.196, 0xfffc9e, 18);
}

function decal(text, w, h, color = '#fff') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 168;
  const g = c.getContext('2d');
  g.font = 'italic 1000 159px Arial';
  g.textAlign = 'center';
  g.fillStyle = color;
  g.fillText(text, 117, 145, 226);
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
}

export function vehicle(mode, index, map) {
  const m = new Model();
  m.detail = index === 0;
  m.paint = new Shell();
  m.canopy = new Shell();
  const colors = [[0xff2014, 0x00adff, 0xffaf03][mode], 0x64ef13, 0x7643ff, 0xf6faff, 0xf72d90, 0x09d9d4];
  [formula, boat, jet][mode](m, colors[index]);
  const body = m.mesh(finish(map, 'trim'));
  m.paint.mount(body, map, 'paint');
  m.canopy.mount(body, map, 'glass');
  if (mode === 0) {
    chassis(body, m.detail);
    const wing = paintLabel('OVERDRIVE', '#080d1a', '#ffffff', 1.45, 0.226);
    wing.position.set(0, 1.077, 2.302);
    body.add(wing);
    const mark = decal('27', 0.37, 0.35);
    mark.position.set(0, 0.519, -1.83);
    mark.rotation.x = -Math.PI / 2 - 0.2;
    body.add(mark);
  } else {
    thrust(body, mode === 1);
    if (mode === 1) {
      const label = paintLabel('OVERDRIVE', '#04172a', '#ffffff', 1.38, 0.14);
      label.position.set(0, 0.88, 2.542);
      body.add(label);
      for (const s of [-1, 1]) {
        const mark = decal('27', 0.39, 0.53);
        mark.position.set(s * 1.061, 0.573, 1.28);
        mark.rotation.x = -Math.PI / 2 + 0.088;
        body.add(mark);
      }
    } else {
      body.scale.setScalar(0.91);
      const mark = decal('27', 1.04, 1.08, '#141921');
      mark.position.set(2.41, 0.331, 1.14);
      mark.rotation.x = -Math.PI / 2 + 0.022;
      body.add(mark);
    }
  }
  return body;
}
