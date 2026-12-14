import * as T from './vendor/three.module.min.js';

const tau = Math.PI * 2;

// One analytic environment per race. The highlights slide over paint and glass as
// the vehicle rotates, without rendering six extra views every frame.
export function reflections(night, desert) {
  const size = 128;
  const faces = [];
  for (let face = 0; face < 6; face++) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const data = g.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const u = (((i % size) + 0.5) * 2) / size - 1,
        v = ((Math.floor(i / size) + 0.5) * 2) / size - 1;
      const [x, y, z] = [
        [1, -v, -u],
        [-1, -v, u],
        [u, 1, v],
        [u, -1, -v],
        [u, -v, 1],
        [-u, -v, -1],
      ][face];
      const length = Math.hypot(x, y, z),
        alt = y / length,
        az = Math.atan2(z, x);
      const sun = Math.max(0, (x * 0.52 + y * 0.68 - z * 0.52) / length) ** 42;
      const rim = Math.exp(-((alt - 0.16) ** 2) * 140);
      const panel = Math.cos(az * 6 + 0.45) > 0.34 && alt > 0.17 && alt < 0.68;
      const top = night ? [25, 52, 124] : desert ? [255, 192, 132] : [113, 184, 248];
      const horizon = night ? [58, 222, 255] : [235, 247, 255];
      for (let j = 0; j < 3; j++) {
        data.data[i * 4 + j] =
          (alt < 0 ? 13 + j * 4 : top[j] * (0.96 - alt * 0.48)) + horizon[j] * rim + (panel ? 98 : 0) + sun * 490;
      }
      data.data[i * 4 + 3] = 255;
    }
    g.putImageData(data, 0, 0);
    faces.push(c);
  }
  const map = new T.CubeTexture(faces);
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

export function finish(map, gloss) {
  return new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    envMap: map,
    combine: T.AddOperation,
    reflectivity: gloss === 'glass' ? 0.53 : gloss === 'paint' ? 0.16 : 0.033,
    shininess: gloss === 'glass' ? 120 : gloss === 'paint' ? 72 : 38,
    specular: gloss === 'glass' ? 0xffffff : gloss === 'paint' ? 0xb6b8bf : 0x565866,
  });
}

// Share normals across each ring, keep a crisp seam on the end caps and batch
// the different sections of the body by finish.
export class Shell {
  xyz = [];
  colors = [];
  triangles = [];
  vertex(x, y, z, color) {
    this.xyz.push(x, y, z);
    this.colors.push(color.r, color.g, color.b);
    return this.xyz.length / 3 - 1;
  }
  loft(rows, hex, x, detail) {
    const color = new T.Color(hex);
    const n = detail ? 32 : 16;
    const k = detail ? 4 : 2;
    const segments = (rows.length - 1) * k;
    const ring = [];
    for (let i = 0; i <= segments; i++) {
      const j = Math.min(rows.length - 2, Math.floor(i / k)),
        f = i / k - j;
      const a = rows[Math.max(j - 1, 0)],
        b = rows[j],
        c = rows[j + 1],
        d = rows[Math.min(j + 2, rows.length - 1)];
      const z = b[0] + f * (c[0] - b[0]);
      const interp = (q) =>
        b[q] +
        f *
          0.5 *
          (c[q] - a[q] + f * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q] + f * (3 * (b[q] - c[q]) + d[q] - a[q])));
      const w = Math.max(0.006, interp(1)),
        h = Math.max(0.006, interp(3)),
        y = interp(2);
      ring[i] = [];
      for (let v = 0; v < n; v++) {
        const theta = (tau * v) / n;
        ring[i].push(this.vertex(x + Math.cos(theta) * w, y + Math.sin(theta) * h, z, color));
      }
      if (i)
        for (let v = 0; v < n; v++) {
          const p = ring[i - 1],
            q = ring[i],
            next = (v + 1) % n;
          this.triangles.push(p[v], p[next], q[v], q[v], p[next], q[next]);
        }
    }
    for (const end of [0, segments]) {
      const cap = ring[end].map((idx) => this.vertex(...this.xyz.slice(idx * 3, idx * 3 + 3), color));
      if (!end) cap.reverse();
      for (let i = 2; i < n; i++) this.triangles.push(cap[0], cap[i - 1], cap[i]);
    }
  }
  mount(body, map, type) {
    const geo = new T.BufferGeometry();
    geo.setIndex(this.triangles);
    geo.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    geo.computeVertexNormals();
    body.add(new T.Mesh(geo, finish(map, type)));
  }
}

function tire(radius, width, side, detail) {
  const half = width / 2;
  const profile = [
    [0.24, -half],
    [0.33, -half],
    [0.377, -half + 0.012],
    [0.391, -half + 0.034],
    [0.395, -half + 0.06],
    [0.394, -0.05],
    [0.394, 0.05],
    [0.395, half - 0.06],
    [0.391, half - 0.034],
    [0.377, half - 0.012],
    [0.33, half],
    [0.24, half],
    [0.24, -half],
  ].map(([x, y]) => new T.Vector2((x * radius) / 0.395, y));
  const geo = new T.LatheGeometry(profile, detail ? 56 : 24);
  geo.rotateZ(Math.PI / 2);
  const wheel = new T.Mesh(geo, new T.MeshPhongMaterial({ color: 0x13151c, specular: 0x292a30, shininess: 24 }));
  const stripe = new T.Mesh(
    new T.TorusGeometry(radius * 0.81, 0.012, 5, detail ? 48 : 20),
    new T.MeshBasicMaterial({ color: 0xffca26 }),
  );
  stripe.rotation.y = Math.PI / 2;
  stripe.position.x = side * (half + 0.003);
  wheel.add(stripe);
  const rim = new T.Mesh(
    new T.CylinderGeometry(radius * 0.63, radius * 0.63, width + 0.011, 24),
    new T.MeshPhongMaterial({ color: 0x242636, specular: 0x939bb0 }),
  );
  rim.rotation.z = Math.PI / 2;
  wheel.add(rim);
  if (detail) {
    const stripe2 = stripe.clone();
    stripe2.scale.setScalar(0.87);
    wheel.add(stripe2);
    const rotor = new T.Mesh(
      new T.CylinderGeometry(0.076, 0.076, width + 0.06, 12),
      new T.MeshPhongMaterial({ color: 0xd9dae3 }),
    );
    rotor.rotation.z = Math.PI / 2;
    wheel.add(rotor);
    const spoke = new T.Mesh(
      new T.BoxGeometry(0.02, 0.031, radius * 1.24),
      new T.MeshPhongMaterial({ color: 0x717887 }),
    );
    for (let j = 0; j < 6; j++) {
      const s = spoke.clone();
      s.position.x = side * (half + 0.012);
      s.rotation.x = (j * Math.PI) / 6;
      wheel.add(s);
    }
    const patch = new T.Mesh(new T.BoxGeometry(0.032, 0.009, 0.12), new T.MeshBasicMaterial({ color: 0xffdc49 }));
    patch.position.set(side * (half + 0.003), radius * 0.81, 0);
    wheel.add(patch);
  }
  return wheel;
}

export function chassis(body, detail) {
  const wheels = [];
  for (const s of [-1, 1])
    for (const front of [true, false]) {
      const radius = front ? 0.394 : 0.444;
      const wheel = tire(radius, front ? 0.47 : 0.55, s, detail);
      body.add(wheel);
      wheels.push({ wheel, radius, s, front });
    }
  const light = new T.Mesh(new T.BoxGeometry(0.176, 0.159, 0.034), new T.MeshBasicMaterial({ color: 0xff2105 }));
  light.position.set(0, 0.32, 2.34);
  body.add(light);
  body.userData.animate = (r, t) => {
    for (const { wheel, radius, s, front } of wheels) {
      const z = front ? -1.76 : 1.67;
      const x = s * (front ? 0.994 : 0.955);
      wheel.position.set(x, radius - r.roll * x + r.pitch * z, z);
      wheel.rotation.set(-r.wheelSpin / radius, front ? -r.steer * 0.23 : 0, -r.roll, 'YXZ');
    }
    light.material.color.setHex(r.braking ? 0xffba57 : r.turbo ? 0x65feff : 0xf2140a);
    light.scale.y = r.braking ? 1.27 : 0.66;
  };
}

export function thrust(body, boat) {
  const flames = [];
  for (const x of boat ? [-1.04, 1.04] : [0]) {
    const flame = new T.Mesh(
      new T.ConeGeometry(boat ? 0.135 : 0.245, 1, 16),
      new T.MeshBasicMaterial({
        color: 0x81edff,
        transparent: true,
        opacity: 0.8,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    flame.rotation.x = Math.PI / 2;
    flame.position.set(x, boat ? 0.185 : 0.04, 0);
    body.add(flame);
    flames.push(flame);
  }
  const flaps = [];
  if (!boat) {
    for (const s of [-1, 1]) {
      const flap = new T.Mesh(new T.BoxGeometry(1.48, 0.077, 0.32), new T.MeshPhongMaterial({ color: 0x343646 }));
      flap.position.set(s * 2.35, 0.116, 2.14);
      flap.rotation.y = -s * 0.23;
      flap.rotation.order = 'YXZ';
      body.add(flap);
      flaps.push(flap);
    }
  }
  body.userData.animate = (r, time) => {
    for (const flame of flames) {
      const size =
        (r.turbo ? (boat ? 1.6 : 3.85) : boat ? 0 : 0.45 + r.throttle * 0.55) *
        (0.92 + 0.08 * Math.sin(time * 47));
      flame.visible = size > 0 && !(boat && r.jump);
      flame.position.z = (boat ? 2.85 : 3.33) + size * 0.5;
      flame.scale.y = size;
      flame.material.color.setHex(r.turbo ? 0x80eaff : 0xffb330);
    }
    for (const flap of flaps) flap.rotation.x = r.roll * Math.sign(flap.position.x) * 0.5 + (r.braking ? 0.8 : 0);
  };
}
