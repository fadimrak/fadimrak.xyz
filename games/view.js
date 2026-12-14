import * as T from './vendor/three.module.min.js';
import { atmosphere, terrain } from './scenery.js';
import { vehicle } from './models.js';
import { buildCourse } from './courses.js';
import { reflections } from './bodywork.js';
import { particles } from './effects.js';
import { clamp } from './race.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function blob() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  const gradient = g.createRadialGradient(32, 32, 1, 32, 32, 32);
  gradient.addColorStop(0, '#000e');
  gradient.addColorStop(0.64, '#000a');
  gradient.addColorStop(1, '#0000');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 64, 64);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(3.9, 7.3),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
    }),
  );
  return shadow;
}

function trail(scene, mode) {
  const n = 24;
  const points = new T.BufferAttribute(new Float32Array((n + 1) * 6), 3);
  const geom = new T.BufferGeometry();
  const indices = [];
  for (let i = 0; i < 2 * n; i += 2) indices.push(i, i + 1, i + 2, i + 1, i + 2, i + 3);
  geom.setIndex(indices);
  geom.setAttribute('position', points);
  const ribbon = new T.Mesh(
    geom,
    new T.MeshBasicMaterial({
      color: mode === 0 ? 0x4effff : 0xffffff,
      transparent: true,
      opacity: 0.48,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  ribbon.frustumCulled = false;
  scene.add(ribbon);
  return ribbon;
}

function updateTrail(ribbon, track, r, sign, roll, t) {
  const { mode, at } = track;
  ribbon.visible = r.speed > 5 && (mode !== 0 || r.turbo);
  if (!ribbon.visible) return;
  const pts = ribbon.geometry.attributes.position;
  const rate = Math.min(1, r.speed / track.def.max);
  for (let i = 0; i <= 24; i++) {
    const f = i / 24;
    const back = mode === 2 ? 2.26 + rate * f * 39 : 2 + f * rate * (mode === 0 ? 9 : 18);
    const spread = mode === 1 ? 1 + f * 4 : mode === 2 ? 4 * Math.cos(roll) : 0.93;
    const w = mode === 1 ? (1 - f) * (0.26 + Math.sin(i * 9 + t * 42) * 0.12 + f * 2) : (1 - f) * 0.12;
    const y =
      mode === 1
        ? Math.max(0.06, r.y - 0.55 * back) + 0.24 * (1 - f) * Math.abs(Math.sin(t * 23 + i))
        : mode === 2
          ? r.y + 0.15 + sign * 4 * Math.sin(roll) - f * r.vy * 0.24
          : 0.27;
    const x = r.x - r.vx * (back / r.speed) * 0.72 + spread * sign;
    const a = at(r.s - back, x - w, y),
      b = at(r.s - back, x + w, y + (mode === 2 ? w : 0.035));
    pts.setXYZ(2 * i, a.x, a.y, a.z);
    pts.setXYZ(2 * i + 1, b.x, b.y, b.z);
  }
  pts.needsUpdate = true;
}

function minimap(canvas, track) {
  const g = canvas.getContext('2d'),
    { width, height } = canvas;
  const { frames, at } = track;
  const xs = frames.map((p) => p.x),
    zs = frames.map((p) => p.z);
  const x0 = Math.min(...xs),
    z0 = Math.min(...zs);
  const w = Math.max(...xs) - x0,
    h = Math.max(...zs) - z0;
  const scale = Math.min((width - 46) / w, (height - 46) / h);
  const xy = ({ x, z }) => [(x - x0 - w / 2) * scale + width / 2, (z - z0 - h / 2) * scale + height / 2];
  const path = new Path2D();
  frames.forEach((f, i) => {
    if (i % 8 === 0) path.lineTo(...xy(f));
  });
  path.closePath();
  const point = (r, radius, color) => {
    g.beginPath();
    g.arc(...xy(at(r.s)), radius, 0, 2 * Math.PI);
    g.strokeStyle = '#0a1120';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = color;
    g.fill();
  };
  return (race) => {
    g.clearRect(0, 0, width, height);
    g.lineWidth = 18;
    g.strokeStyle = '#060b1eac';
    g.stroke(path);
    g.lineWidth = 6;
    g.strokeStyle = '#ffffffb3';
    g.stroke(path);
    const [x, y] = xy(at(0));
    g.fillStyle = 'white';
    g.fillRect(x - 16, y - 3, 32, 6);
    for (const r of race.rivals) point(r, 8, 'white');
    point(race.player, 13, '#e2ff30');
  };
}

export class RaceView {
  constructor(canvas, map) {
    this.canvas = canvas;
    this.map = map;
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.camera = new T.PerspectiveCamera(60, 1, 0.16, 2200);
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7, Math.sqrt(2350000 / (w * h))));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  prepare(track) {
    this.resize();
    if (this.track === track) return;
    this.clear();
    this.track = track;
    const { mode } = track;
    const scene = (this.scene = new T.Scene());
    this.sky = atmosphere(scene, track);
    terrain(scene, track);
    buildCourse(scene, track);
    this.drawMap = minimap(this.map, track);
    const map = reflections(track.variant === 1, track.variant === 2);
    this.particles = mode !== 2 ? particles(scene, mode) : null;
    this.vehicles = Array.from({ length: 6 }, (_, i) => {
      const body = vehicle(mode, i, map);
      const shadow = mode !== 2 ? blob() : null;
      scene.add(body);
      if (shadow) scene.add(shadow);
      const ribbons = [trail(scene, mode), trail(scene, mode)];
      return { body, shadow, ribbons };
    });
  }

  render(race, dt) {
    const { camera, track } = this;
    const { mode, at, def } = track;
    const p = race.player;
    const speed = p.speed / def.max;
    const air = mode === 2,
      sea = mode === 1;
    const t = race.time;
    const f = at(p.s);
    const wide = camera.aspect > 1.16;
    const distance =
      (air ? 13.5 : sea ? 9.35 : 7.25) + (wide ? 0 : 1.55) + (air ? Math.max(0, 8.6 / camera.aspect - 15) : 0);
    const height = air ? 4.05 : sea ? 3.96 : 3.29;
    const look = air ? 27 : sea ? 13 : 10;
    const focusY = air ? p.y : sea ? p.y * 0.65 : 0;
    const turn = clamp(p.heading, -0.68, 0.68);
    const heading = f.yaw - turn;
    const loc = at(p.s, p.x, p.y);
    if (this.onboard) {
      const offset = air ? -1.38 : sea ? -0.4 : -0.78;
      camera.position.set(
        loc.x + Math.sin(heading) * offset,
        loc.y + (air ? 1.29 : sea ? 1.36 : 1.12) + -offset * f.pitch,
        loc.z + Math.cos(heading) * offset,
      );
      camera.rotation.set(
        (air ? p.pitch : f.pitch) - 0.069 + (sea ? p.pitch * 0.34 : 0),
        heading,
        p.roll * (air ? 0.68 : 0.54),
        'YXZ',
      );
    } else {
      const chase = at(
        p.s - distance,
        clamp(p.x * 0.94 - turn * distance * 0.52, -def.width, def.width),
        height + focusY,
      );
      const gaze = at(
        p.s + look,
        p.x * 0.8 + turn * look * 0.58,
        focusY + (air ? 0.76 : 0.42) + (air ? p.vy * 0.08 : 0),
      );
      camera.position.set(chase.x, chase.y, chase.z);
      camera.lookAt(gaze.x, gaze.y, gaze.z);
      camera.rotateZ(p.roll * (air ? 0.3 : sea ? 0.22 : 0.42));
    }
    if (race.bump > 0.38 && !reduced.matches) camera.position.y += Math.sin(t * 117) * 0.065;
    const fov =
      (this.onboard ? 75 : air ? 64 : 59) +
      (wide ? 0 : 7) +
      (reduced.matches ? 0 : clamp(speed, 0, 1) * 4 + (p.turbo ? 8 : 0));
    camera.fov += (fov - camera.fov) * (dt ? Math.min(1, dt * 7) : 1);
    camera.updateProjectionMatrix();
    this.sky(camera, t);

    this.vehicles.forEach(({ body, shadow, ribbons }, i) => {
      const r = i === 0 ? p : race.rivals[i - 1];
      const loc = at(r.s, r.x, r.y);
      const pitch = air && !i ? r.pitch : loc.pitch + r.pitch;
      const tilt = r.roll;
      const turn = r.heading;
      body.position.set(loc.x, loc.y, loc.z);
      body.rotation.set(pitch, loc.yaw - turn, tilt, 'YXZ');
      body.userData.animate(r, t);
      if (shadow) {
        shadow.position.set(loc.x, loc.y - r.y + 0.046, loc.z);
        shadow.rotation.set(loc.pitch - Math.PI / 2, loc.yaw - turn, 0, 'YXZ');
        shadow.material.opacity = sea ? 0.4 / (r.y + 1) : 0.89;
      }
      ribbons.forEach((ribbon, j) => updateTrail(ribbon, track, r, j ? 1 : -1, tilt, t));
    });
    if (!reduced.matches) this.particles?.(race, this.vehicles[0].body, dt);
    this.renderer.render(this.scene, camera);
    this.drawMap(race);
  }

  clear() {
    if (!this.scene) return;
    const disposed = new Set();
    this.scene.traverse((obj) => {
      if (obj.isInstancedMesh) obj.dispose();
      for (const resource of [obj.geometry, obj.material?.map, obj.material?.envMap, obj.material]) {
        if (resource && !disposed.has(resource)) {
          resource.dispose();
          disposed.add(resource);
        }
      }
    });
    this.scene = this.track = this.vehicles = this.sky = this.drawMap = this.particles = null;
  }
}
