import { CatmullRomCurve3, Vector3 } from './vendor/three.module.min.js';

export const events = [
  {
    title: 'Formula Rush',
    venue: 'Azure Coast',
    category: 'Open-wheel racing',
    tip: 'Brake before tight bends and ease back onto the gas at the exit. Follow a rival to charge boost.',
    width: 8.5,
    max: 79,
    accel: 26,
    spacing: 6,
    path: [
      [0, 0, 6],
      [0, -160, 6],
      [80, -255, 11],
      [220, -245, 20],
      [320, -325, 22],
      [420, -275, 12],
      [395, -155, 6],
      [280, -70, 5],
      [340, 45, 7],
      [470, 120, 14],
      [410, 240, 23],
      [250, 285, 18],
      [170, 205, 12],
      [58, 175, 7],
      [0, 105, 6],
    ],
    targets: [-0.42, 0.51, -0.45, 0.42, 0.12, -0.49, 0.47, -0.28],
  },
  {
    title: 'Hydro Blitz',
    venue: 'Reef Lagoon',
    category: 'Powerboat racing',
    tip: 'Turn early and let the hull slide. Line up before a jump. Your speed sets the distance and steering loses grip in the air.',
    width: 14,
    max: 62,
    accel: 19,
    spacing: 8,
    path: [
      [0, 0],
      [-10, -155],
      [100, -220],
      [165, -115],
      [300, -150],
      [410, -90],
      [325, 20],
      [400, 130],
      [315, 250],
      [235, 190],
      [178, 70],
      [85, 122],
      [0, 100],
    ],
    ramps: [56, 445, 710, 987, 1230],
    targets: [0.27, -0.48, 0.41, 0.46, 0.27],
  },
  {
    title: 'Sky Surge',
    venue: 'Solstice Peaks',
    category: 'Jet racing',
    tip: 'Bank to turn. Climb through rising gates and dive to gain speed. Hold X to slow down for tighter bends.',
    width: 23,
    max: 136,
    accel: 42,
    spacing: 14,
    path: [
      [0, 0, 142],
      [0, -310, 129],
      [168, -490, 162],
      [425, -410, 194],
      [705, -515, 138],
      [865, -290, 109],
      [665, -104, 161],
      [490, 64, 178],
      [702, 245, 129],
      [575, 455, 139],
      [340, 390, 196],
      [149, 490, 152],
      [-45, 312, 124],
    ],
    targets: [
      [0, 0],
      [0.4, 6],
      [0.51, -4],
      [0.12, -9],
      [-0.44, -5],
      [-0.5, 6],
      [-0.1, 10],
      [0.4, 3],
      [0.58, -5],
      [0.27, -9],
      [-0.26, 0],
      [-0.5, 8],
      [-0.32, 2],
      [0.14, -6],
      [0.54, -8],
      [0.37, 4],
      [0, 9],
      [-0.34, 2],
      [-0.48, -6],
    ],
  },
];

// Each venue uses [east, south, height] coordinates in metres.
const night = [
  {
    venue: 'Neon Quay',
    path: [
      [0, 0, 7],
      [0, -245, 7],
      [-87, -320, 8],
      [-315, -316, 7],
      [-388, -221, 6],
      [-313, -135, 6],
      [-181, -122, 9],
      [-151, -27, 13],
      [-227, 46, 16],
      [-384, 53, 9],
      [-433, 175, 7],
      [-347, 274, 6],
      [-147, 273, 6],
      [-15, 205, 7],
      [0, 102, 7],
    ],
    targets: [0.4, -0.54, -0.22, 0.5, 0.15, -0.44, -0.37, 0.52, -0.4],
  },
  {
    venue: 'Port Vela',
    path: [
      [0, 0],
      [0, -250],
      [115, -323],
      [249, -280],
      [386, -303],
      [519, -222],
      [518, -100],
      [325, -59],
      [168, -82],
      [115, 20],
      [200, 106],
      [396, 118],
      [469, 226],
      [353, 316],
      [170, 254],
      [16, 230],
      [-31, 123],
    ],
    ramps: [90, 425, 690, 1190, 1620, 2120, 2290, 2550],
    targets: [-0.38, 0.36, 0.54, 0.31, -0.32, 0.35, 0.4, 0.21],
  },
  {
    venue: 'Lunar City',
    path: [
      [0, 0, 108],
      [0, -355, 98],
      [-134, -533, 148],
      [-331, -501, 199],
      [-496, -277, 165],
      [-767, -368, 103],
      [-994, -252, 122],
      [-932, -20, 177],
      [-654, 51, 196],
      [-592, 257, 142],
      [-789, 491, 108],
      [-587, 654, 132],
      [-210, 560, 201],
      [-213, 338, 147],
      [-24, 212, 105],
    ],
    targets: [
      [0, 1],
      [-0.35, 3],
      [-0.25, 9],
      [0.18, 7],
      [0.35, -4],
      [0.23, -4],
      [-0.21, 3],
      [0.08, 8],
      [-0.17, -2],
      [0.4, -5],
      [0.47, -7],
      [0.12, 3],
      [-0.44, 6],
      [-0.36, 9],
      [0.05, 3],
      [0.28, -2],
      [0.44, -5],
      [0.09, 2],
      [-0.25, 3],
      [-0.37, -7],
      [0.12, 0],
    ],
  },
];
const desert = [
  {
    venue: 'Copper Pass',
    path: [
      [0, 0, 9],
      [0, -126, 11],
      [98, -233, 21],
      [280, -237, 26],
      [381, -337, 20],
      [523, -305, 12],
      [567, -141, 8],
      [461, -81, 14],
      [350, -117, 21],
      [226, -49, 14],
      [293, 55, 7],
      [498, 87, 9],
      [574, 181, 14],
      [475, 278, 23],
      [337, 195, 26],
      [238, 227, 19],
      [109, 345, 11],
      [-25, 261, 8],
      [0, 108, 9],
    ],
    targets: [-0.26, 0.2, -0.53, 0.39, 0.45, -0.35, -0.18, 0.54, -0.44, 0.2],
  },
  {
    venue: 'Red Narrows',
    path: [
      [0, 0],
      [0, -114],
      [-82, -233],
      [-261, -236],
      [-383, -309],
      [-512, -220],
      [-425, -118],
      [-220, -38],
      [-241, 64],
      [-396, 88],
      [-480, 203],
      [-381, 262],
      [-142, 165],
      [-5, 198],
      [26, 100],
    ],
    ramps: [105, 315, 495, 950, 1255, 1725, 1930, 2165],
    targets: [-0.38, -0.41, -0.2, -0.29, 0.29, -0.46, 0.38, -0.33],
  },
  {
    venue: 'Ember Rift',
    path: [
      [0, 0, 140],
      [0, -295, 139],
      [168, -464, 113],
      [312, -359, 97],
      [560, -410, 128],
      [753, -541, 193],
      [990, -380, 207],
      [883, -180, 145],
      [693, -77, 121],
      [808, 86, 147],
      [1044, 257, 125],
      [906, 445, 100],
      [664, 321, 121],
      [482, 454, 183],
      [288, 391, 178],
      [400, 90, 137],
      [233, -30, 118],
      [105, 174, 164],
      [-42, 192, 161],
    ],
    targets: [
      [0.1, 1],
      [0.3, -4],
      [0.48, 2],
      [-0.14, 9],
      [-0.33, 1],
      [0.25, -5],
      [0.51, 0],
      [0.12, 6],
      [-0.41, 3],
      [-0.28, -5],
      [0.17, -2],
      [0.29, 6],
      [-0.34, 6],
      [-0.42, -3],
      [0, -7],
      [0.26, 4],
      [0.33, 8],
      [0.08, 3],
      [-0.33, -5],
      [0.05, 0],
      [0.32, 7],
      [0.5, 2],
      [-0.12, -4],
      [-0.33, 3],
    ],
  },
];

export const rounds = [events, night, desert];

export const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const mix = (a, b, t) => a + (b - a) * t;
const tau = 2 * Math.PI;
const mod = (x, n) => ((x % n) + n) % n;
export const angleDiff = (a, b) => mod(b - a + Math.PI, tau) - Math.PI;

export function timeText(t) {
  const ticks = Math.round(t * 100);
  const two = (n) => String(n).padStart(2, '0');
  return Math.floor(ticks / 6000) + ':' + two(Math.floor(ticks / 100) % 60) + '.' + two(ticks % 100);
}

// Sample equal distances once. Driving, track geometry and the map use the same frame.
export function course(mode, variant = 0) {
  const def = { ...events[mode], ...rounds[variant][mode] };
  const curve = new CatmullRomCurve3(
    def.path.map(([x, z, y = 0]) => new Vector3(x, y, z)),
    true,
  );
  curve.arcLengthDivisions = 2048;
  // Smooth the junctions so tangent and turn radius change progressively.
  const path = curve.getSpacedPoints(Math.round(curve.getLength() / 6));
  path.pop();
  const window = [3, 4, 7][mode];
  const smooth = path.map((_, i) => {
    const point = new Vector3();
    for (let d = -window; d <= window; d++)
      point.addScaledVector(path[mod(i + d, path.length)], window + 1 - Math.abs(d));
    return point.divideScalar((window + 1) ** 2);
  });
  const line = new CatmullRomCurve3(smooth, true);
  line.arcLengthDivisions = 4096;
  const length = Math.round(line.getLength());
  const frames = Array.from({ length }, (_, i) => {
    const { x, y, z } = line.getPointAt(i / length);
    const dir = line.getTangentAt(i / length);
    return { x, y, z, yaw: Math.atan2(-dir.x, -dir.z), pitch: Math.asin(dir.y) };
  });
  for (let i = 0; i < length; i++) {
    // Positive curvature is a right turn.
    frames[i].curve = -angleDiff(frames[mod(i - 9, length)].yaw, frames[(i + 9) % length].yaw) / 18;
  }
  function at(s, side = 0, up = 0) {
    s = mod(s, length);
    const i = Math.floor(s),
      t = s - i,
      a = frames[i],
      b = frames[(i + 1) % length];
    const yaw = a.yaw + angleDiff(a.yaw, b.yaw) * t;
    return {
      x: mix(a.x, b.x, t) + side * Math.cos(yaw),
      y: mix(a.y, b.y, t) + up,
      z: mix(a.z, b.z, t) - side * Math.sin(yaw),
      yaw,
      pitch: mix(a.pitch, b.pitch, t),
      curve: mix(a.curve, b.curve, t),
    };
  }
  const targets = def.targets.map((v, i) => {
    const [x, y] = Array.isArray(v) ? v : [v, 0];
    return { s: def.ramps?.[i] ?? (length * (i + 0.58)) / def.targets.length, x: x * def.width, y };
  });
  return { mode, variant, def, length, at, frames, targets };
}
