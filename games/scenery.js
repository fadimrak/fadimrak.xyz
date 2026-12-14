import * as T from './vendor/three.module.min.js';
import { Model } from './models.js';

const tau = Math.PI * 2;
const sun = new T.Vector3(0.58, 0.36, -1).normalize();

export function randomSequence(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

// Shared world-space noise for the cloud layer and the rippled sea.
const noise = `
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx)*.1031);
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
      mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float clouds(vec2 p){
    return noise(p)*.54 + noise(p*2.35)*.26 + noise(p*5.1)*.14 + noise(p*12.)*.06;
  }
`;
const vertexShader = `
  varying vec3 pos;
  void main() {
    pos = (modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
  }`;

// Colors in these two shaders are specified directly in display space.
export function atmosphere(scene, track) {
  const high = track.mode === 2;
  const night = track.variant === 1,
    desert = track.variant === 2;
  const haze = night ? 0x45377c : desert ? 0xffbe87 : high ? 0xf3b5a3 : 0xbce8fb;
  scene.fog = new T.Fog(haze, high ? 150 : 78, high ? 1120 : 680);
  scene.add(
    new T.HemisphereLight(
      night ? 0xa9c6ff : high ? 0xffe6ef : 0xe7f4ff,
      night ? 0xa660bf : 0x9295b7,
      night ? 1.32 : 2.12,
    ),
  );
  const key = new T.DirectionalLight(
    night ? 0x96aaff : desert ? 0xffdabd : high ? 0xffc28c : 0xffebc4,
    night ? 1.18 : 2.52,
  );
  key.position.set(0.56, 0.85, -0.45);
  scene.add(key);
  if (night) {
    const fill = new T.DirectionalLight(0xff47a8, 1.3);
    fill.position.set(-2, 0.4, 1);
    scene.add(fill);
  }
  const uniforms = {
    time: { value: 0 },
    sun: { value: sun },
    high: { value: high },
    night: { value: night },
    desert: { value: desert },
    lagoon: { value: track.mode === 1 },
    haze: { value: new T.Color(haze).convertLinearToSRGB() },
  };
  const sky = new T.Mesh(
    new T.SphereGeometry(1600, 32, 18),
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      side: T.BackSide,
      depthWrite: false,
      fragmentShader: `
      uniform vec3 sun, haze;
      uniform bool high, night, desert;
      varying vec3 pos;
      ${noise}
      void main() {
        vec3 dir=normalize(pos-cameraPosition);
        vec3 sky=mix(haze,high?vec3(.23,.18,.51):vec3(.015,.37,.79),smoothstep(.0,.56,dir.y));
        float shine = max(0.,dot(dir,sun));
        vec3 light = high?vec3(1.,.51,.18):vec3(1.,.92,.68);
        if(night) {
          sky=mix(haze,vec3(.014,.025,.115),smoothstep(.0,.44,dir.y));
          float star=hash(floor(dir.xy*620.));
          sky+=smoothstep(.997,1.,star)*smoothstep(.06,.68,dir.y);
          light=vec3(.43,.76,1.);
        }
        if(desert){
          sky=mix(haze,vec3(.13,.41,.69),smoothstep(.02,.52,dir.y));
          light=vec3(1.,.67,.22);
        }
        if(dir.y>0. && !night){
          vec2 uv=dir.xz/(dir.y+.08);
          float n=clouds(uv*vec2(.73,1.52));
          float mask=smoothstep(.48,.73,n)*smoothstep(.0,.14,dir.y);
          vec3 cloud=mix(high?vec3(.91,.55,.58):vec3(.83,.91,1.),vec3(1.,.99,.92),smoothstep(.5,.72,n));
          sky=mix(sky,cloud,mask*.98);
        }
        sky+=light*(pow(shine,8.)*.26+pow(shine,80.)*.65+smoothstep(.9991,.9993,shine));
        gl_FragColor=vec4(sky,1.);
      }`,
    }),
  );
  sky.renderOrder = 10;
  scene.add(sky);
  const sea = new T.Mesh(
    track.mode === 1 ? new T.PlaneGeometry(480, 480, 156, 156) : new T.PlaneGeometry(3600, 3600),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `
        varying vec3 pos;
        uniform bool lagoon;
        uniform float time;
        void main(){
          pos=(modelMatrix*vec4(position,1.)).xyz;
          if(lagoon)pos.y+=.105*sin(.28*pos.x+.34*pos.z-2.*time)+.055*sin(.68*pos.x-.19*pos.z+3.1*time);
          gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
        }`,
      fragmentShader: `
      uniform float time;
      uniform vec3 sun,haze;
      uniform bool high, night, desert, lagoon;
      varying vec3 pos;
      ${noise}
      void main() {
        vec3 look=pos-cameraPosition;
        vec3 dir=normalize(look);
        float dist=length(look);
        vec2 uv=pos.xz*.19;
        vec2 t=time*vec2(.45,.24);
        float ripple=noise(uv*vec2(11.,23.)+t*2.);
        float a=noise(uv*vec2(2.6,6.)+t+ripple*.35);
        float b=noise(uv*vec2(3.4,11.)-t+ripple*.48);
        float ripples=a*.44+b*.37+ripple*.19;
        vec3 normal=normalize(vec3(a-.5,1.6,b-.5));
        float sparkle=pow(max(0.,dot(reflect(dir,normal),sun)),90.);
        vec3 water=mix(vec3(.015,.42,.67),vec3(.06,.91,.85),noise(uv*.12)*.73+ripples*.24);
        water=mix(water,vec3(.0,.27,.54),.62*pow(1.+dir.y,3.));
        water+=vec3(.18,.26,.26)*(ripples-.4);
        water+=vec3(.75,.95,1.)*smoothstep(.71,.91,ripples)*.95+vec3(1.,.99,.85)*sparkle;
        if(high) water=mix(vec3(.52,.38,.55),vec3(1.,.81,.76),smoothstep(.39,.66,clouds(uv*.07)));
        if(desert){
          if(lagoon) water=water*vec3(.94,.78,.75)+vec3(.022,.016,0.);
          else water=mix(vec3(.71,.34,.21),vec3(.99,.74,.46),clouds(uv*.13));
        }
        if(night) {
          float reflection=sin(pos.x*.51+pos.z*.11+ripples*2.);
          water=mix(vec3(.025,.025,.12),vec3(.042,.19,.35),ripples)
            +mix(vec3(.04,.87,1.),vec3(.98,.06,.65),step(0.,reflection))*pow(abs(reflection),18.)*ripples*.69
            +vec3(.18,.58,.96)*sparkle;
        }
        gl_FragColor=vec4(mix(water,haze,smoothstep(30.,lagoon?236.:high?1030.:570.,dist)),1.);
      }`,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = high && !night ? 12 : 0;
  scene.add(sea);
  if (track.mode === 1) {
    const horizon = new T.Mesh(
      new T.PlaneGeometry(3200, 3200),
      new T.MeshBasicMaterial({ color: haze, fog: false }),
    );
    horizon.rotation.x = -Math.PI / 2;
    horizon.position.y = -0.3;
    scene.add(horizon);
  }
  return (cam, time) => {
    sky.position.copy(cam.position);
    sea.position.x = (Math.round((cam.position.x * 156) / 480) * 480) / 156;
    sea.position.z = (Math.round((cam.position.z * 156) / 480) * 480) / 156;
    uniforms.time.value = time;
  };
}

export function place(group, model, p, scale = 1, yaw = 0) {
  const item = model.clone();
  item.position.set(p.x, p.y, p.z);
  item.rotation.y = (p.yaw || 0) + yaw;
  item.scale.multiplyScalar(scale);
  group.add(item);
  return item;
}

function palm() {
  const m = new Model();
  for (let i = 0; i < 8; i++) {
    const x = (t) => 0.018 * t * t;
    m.tube([x(i), i, 0], [x(i + 1), i + 1, 0], 0.25 - i * 0.013, 0.19 - i * 0.013, i % 2 ? 0x935e47 : 0xad7951, 6);
  }
  for (let i = 0; i < 13; i++) {
    const angle = i * 2.4,
      spread = 3.1 + (i % 4) * 0.36;
    const leaf = (f, w) => {
      const r = f * spread;
      return [
        1.15 + Math.cos(angle) * r - Math.sin(angle) * w,
        8 + Math.sin(f * 3) * 1.23 + ((i % 3) - 1.42) * f - Math.abs(w) * 0.57,
        Math.sin(angle) * r + Math.cos(angle) * w,
      ];
    };
    for (let j = 0; j < 5; j++)
      for (const side of [-1, 1]) {
        const t = j / 5;
        m.quad(
          leaf(t, 0),
          leaf(t + 0.2, 0),
          leaf(t + 0.27, 0.5 * side * Math.sin((t + 0.2) * Math.PI)),
          leaf(t + 0.055, 0.52 * side * Math.sin((t + 0.05) * Math.PI)),
          [0x20824a, 0x68ab3b, 0x318e44][i % 3],
        );
      }
  }
  return m.mesh();
}

function mountain(m, x, z, r, h, high, rand) {
  const n = 14;
  const profile = Array.from({ length: n }, () => 0.64 + rand() * 0.45);
  const ring = (y, rad) =>
    profile.map((p, i) => {
      const a = (i * tau) / n;
      return [
        x + rad * p * Math.cos(a) + r * 0.14 * y,
        y * h * (0.86 + 0.25 * rand()) - 2,
        z + rad * p * Math.sin(a),
      ];
    });
  const bands = high
    ? [0x554765, 0x864e58, 0xb67c79, 0xffd9cd, 0xfff3ec]
    : [0x776b62, 0xa9977e, 0x508550, 0x437857, 0x74a044];
  let prev = ring(0, r);
  [0.16, 0.42, 0.65, 0.82, 1].forEach((level, j) => {
    const next = ring(level, r * (1 - level ** 1.48));
    for (let k = 0; k < n; k++) {
      const v = (k + 1) % n;
      const col = bands[j];
      m.tri(prev[k], next[k], prev[v], col);
      m.tri(next[k], next[v], prev[v], j === 2 && rand() < 0.65 ? bands[3] : col);
    }
    prev = next;
  });
}

function villa(m, x, y, z, rand) {
  const w = 4 + rand() * 6,
    h = 3 + rand() * 6;
  m.box(x, y + h / 2 - 2, z, w, h + 4, 6, [0xffd9a6, 0xfff1cf, 0xffaf7b][Math.floor(rand() * 3)]);
  m.box(x, y + h + 0.29, z, w + 0.65, 0.7, 6.6, 0xce5834);
  for (let i = -1; i <= 1; i++) m.box(x + i * w * 0.33, y + h - 1.7, z + 3.06, w * 0.16, 1.7, 0.1, 0x304656);
}

function balloon() {
  const m = new Model();
  m.box(0, 0, 0, 2.8, 2.4, 2.8, 0x743c25);
  const ring = (i, y, r) => [r * Math.cos((i * tau) / 20), y, r * Math.sin((i * tau) / 20)];
  for (let i = 0; i < 20; i++) {
    let a = ring(i, 1, 1),
      b = ring(i + 1, 1, 1);
    for (const [j, [y, r]] of [
      [5, 2.1],
      [12, 7],
      [17, 7.8],
      [21, 6],
      [24, 0.1],
    ].entries()) {
      const c = ring(i + 1, y, r),
        d = ring(i, y, r);
      m.quad(a, b, c, d, j === 0 ? 0x765868 : i % 2 ? 0xff5921 : 0xffeee0);
      a = d;
      b = c;
    }
  }
  return m.mesh();
}

export function terrain(scene, track) {
  const { mode, frames, at, length } = track;
  const high = mode === 2;
  const rand = randomSequence(148 + mode);
  const mountains = new Model();
  const tree = high ? balloon() : palm();
  const near = frames.filter((_, i) => i % 12 === 0);
  const clearance = (x, z) => Math.sqrt(Math.min(...near.map((f) => (x - f.x) ** 2 + (z - f.z) ** 2)));
  if (track.variant !== 0) {
    const environment = track.variant === 1 ? harbor : canyon;
    environment(scene, track, clearance, randomSequence(201 + mode));
    return;
  }
  for (let i = 0; i < 145; i++) {
    const x = (rand() - 0.34) * (high ? 2200 : 1400),
      z = (rand() - 0.5) * (high ? 2200 : 1400);
    const space = clearance(x, z);
    if (space < (high ? 100 : 126)) continue;
    const size = Math.min(space * 0.82, (high ? 140 : 70) * (1 + rand()));
    if (!high && x < 0 && z > 0) continue;
    mountain(mountains, x, z, size, size * (0.58 + rand() * (high ? 1.55 : 0.57)), high, rand);
  }
  scene.add(mountains.mesh());
  if (high) {
    for (let i = 0; i < 25; i++) {
      const p = at((i * length) / 25, (i % 2 ? 1 : -1) * (57 + rand() * 94), rand() * 75 - 55);
      if (clearance(p.x, p.z) > 43) place(scene, tree, p, 0.55 + rand() * 0.9);
    }
    return;
  }
  const landscape = new Model();
  for (let s = 0; s < length; s += 17 + rand() * 13) {
    for (const sign of [-1, 1]) {
      if (rand() < (mode === 0 ? 0.45 : 0.55)) continue;
      const p = at(s, sign * (mode === 0 ? 32 + rand() * 24 : 43 + rand() * 28));
      const space = clearance(p.x, p.z);
      if (space < 33) continue;
      const radius = Math.min(space - 16, 24 + rand() * 22);
      const h = mode === 0 ? p.y + rand() * 12 : 1.65 + rand() * 5;
      const { x, z } = p;
      landscape.tube([x, -1, z], [x, 1.25, z], radius, radius * 0.92, 0xffde9d, 11);
      landscape.tube([x, 1.23, z], [x, h, z], radius * 0.91, radius * 0.65, mode === 0 ? 0xac8e77 : 0x80b657, 11);
      landscape.tube([x, h - 0.2, z], [x, h + 0.35, z], radius * 0.66, radius * 0.63, 0x73ae48, 11);
      if (mode === 0 && rand() < 0.72) {
        villa(landscape, x, h, z, rand);
        if (radius > 24) villa(landscape, x + 6, h, z - 7, rand);
      }
      for (let j = 0; j < 7; j++) {
        const a = (j * tau) / 7;
        const rx = x + radius * 0.69 * Math.sin(a),
          rz = z + radius * 0.69 * Math.cos(a);
        const r = radius * (0.07 + rand() * 0.16);
        landscape.tube(
          [rx, 0.5, rz],
          [rx, h * (0.56 + 0.36 * rand()), rz],
          r,
          r * 0.61,
          mode === 0 ? 0xbf9a76 : 0x807d6b,
          6,
        );
      }
      if (mode === 1 && rand() < 0.6) mountain(landscape, x, z, radius * 0.64, 12 + rand() * 25, false, rand);
      for (const side of [-1, 1])
        place(
          scene,
          tree,
          { x: x + radius * 0.43 * side, y: h, z: z + rand() * 4 },
          0.7 + rand() * 0.96,
          rand() * tau,
        );
    }
  }
  scene.add(landscape.mesh());
  if (!mode) {
    for (let s = 3; s < length; s += 21) {
      const f = at(s);
      const side = f.curve < 0 ? 1 : -1;
      place(scene, tree, at(s, side * 12.7, -0.29), 0.72 + rand() * 0.67, rand() * tau);
    }
  }
}

function facade(rand, index) {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 512;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, ['#192059', '#2f2349', '#0d324b'][index]);
  sky.addColorStop(1, '#060922');
  g.fillStyle = sky;
  g.fillRect(0, 0, 192, 512);
  for (let y = 21; y < 495; y += 10) {
    const glow = rand();
    for (let x = 6; x < 190; x += 10) {
      const on = rand() < 0.26 + glow * 0.23;
      g.fillStyle = on ? ['#9de9ff', '#ffbf83', '#7797ff', '#f9f2d5'][Math.floor(rand() * 4)] : '#060e29';
      g.globalAlpha = on ? 0.32 + rand() * 0.65 : 0.62;
      g.fillRect(x, y, 7, 5);
    }
  }
  g.globalAlpha = 1;
  g.fillStyle = ['#42e4fc', '#ff518c', '#9776ff'][index];
  g.shadowColor = g.fillStyle;
  g.shadowBlur = 10;
  g.fillRect(0, 5, 192, 4);
  g.fillRect(0, 499, 192, 3);
  if (index !== 1) g.fillRect(1, 5, 3, 495);
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return new T.MeshBasicMaterial({ map: texture });
}

function bounds(track) {
  const xs = track.frames.map((f) => f.x),
    zs = track.frames.map((f) => f.z);
  const x0 = Math.min(...xs),
    z0 = Math.min(...zs);
  return { x0, z0, w: Math.max(...xs) - x0, h: Math.max(...zs) - z0 };
}

function harbor(scene, track, clearance, rand) {
  const high = track.mode === 2;
  const { x0, z0, w, h } = bounds(track);
  const towers = [[], [], []],
    roofs = new Model(),
    lights = new Model();
  const colors = [0x45ebff, 0xff48ab, 0x9664ff];
  const grid = high ? 74 : 45;
  for (let i = -8; i < w / grid + 8; i++)
    for (let j = -8; j < h / grid + 8; j++) {
      const x = x0 + grid * (i + rand() * 0.29),
        z = z0 + grid * (j + rand() * 0.31);
      const space = clearance(x, z);
      if (space < (high ? 69 : track.mode === 1 ? 52 : 41) || rand() < 0.24) continue;
      const size = grid * (0.44 + rand() * 0.35);
      const height = grid * (0.6 + rand() ** 2 * 3.1) * (space < 95 ? 0.7 : 1.04);
      const type = Math.floor(rand() * 3);
      const matrix = new T.Matrix4().makeScale(size, height, size);
      matrix.setPosition(x, height / 2, z);
      towers[type].push(matrix);
      roofs.box(x, height + 0.25, z, size + 0.3, 1, size + 0.3, 0x091127);
      roofs.box(x, height + 1.5, z, size * 0.5, 2.7, size * 0.5, 0x343959);
      if (rand() < 0.31) {
        roofs.box(x, height + 7, z, 0.64, 16, 0.64, 0x10102a);
        lights.box(x, height + 15, z, 0.88, 1.44, 0.88, 0xff054f);
      }
      roofs.box(x, 0.63, z, size + 6, 1.6, size + 6, 0x26263f);
      lights.box(x, 1.6, z, size + 6, 0.36, size + 6, colors[type]);
    }
  towers.forEach((blocks, i) => {
    const mesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), facade(rand, i), blocks.length);
    blocks.forEach((m, j) => mesh.setMatrixAt(j, m));
    scene.add(mesh);
  });
  scene.add(roofs.mesh());
  const guard = new Model();
  const loc = (s, x, y) => {
    const a = track.at(s, x, y);
    return [a.x, a.y, a.z];
  };
  for (let s = 0; s < track.length; s += 6) {
    for (const side of [-1, 1]) {
      const x = side * [10.3, 18.3, 31][track.mode];
      const color = side === 1 ? 0xff4b9e : 0x28eeff;
      if (!high) {
        const y = track.mode === 0 ? 0.97 : 0.56;
        lights.quad(loc(s, x, y), loc(s + 6, x, y), loc(s + 6, x, y + 0.16), loc(s, x, y + 0.16), color);
        if (track.mode === 1) {
          guard.quad(loc(s, x, -1), loc(s + 6, x, -1), loc(s + 6, x, y), loc(s, x, y), 0x212545);
        }
      }
      if (s % (high ? 174 : 36) === 0) {
        const y = high ? 26 : 9.5;
        const a = loc(s, x, high ? -track.at(s).y : -0.2),
          b = loc(s, x, y);
        guard.tube(a, b, high ? 1.36 : 0.16, high ? 0.85 : 0.13, 0x252745, 6);
        lights.tube(loc(s, x, y * 0.25), b, high ? 0.99 : 0.21, high ? 0.95 : 0.2, color, 6);
        if (!high) lights.tube(b, loc(s, x * 0.66, y + 0.65), 0.14, 0.11, 0xf2ffff, 5);
      }
    }
  }
  scene.add(guard.mesh());
  scene.add(lights.mesh(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })));
}

function mesa(m, x, z, r, h, rand) {
  const n = 10;
  const phase = rand() * tau;
  const profile = Array.from({ length: n }, () => 0.73 + 0.27 * rand());
  const section = (y, w) =>
    profile.map((p, i) => {
      const a = phase + (tau * i) / n;
      return [x + r * w * p * Math.cos(a), y * h + (y === 0 ? -3 : 0), z + r * w * p * Math.sin(a)];
    });
  let base = section(0, 1);
  // Stepped layers of red sandstone with a narrow cap of sunlit rock.
  for (const [y, w, color] of [
    [0.25, 0.78, 0xb65737],
    [0.46, 0.65, 0xaf4736],
    [0.51, 0.64, 0xea9757],
    [0.55, 0.6, 0x7b3531],
    [0.81, 0.55, 0xd3653d],
    [0.84, 0.57, 0xffb76b],
    [0.93, 0.55, 0x903732],
    [1, 0.49, 0xf18a46],
  ]) {
    const next = section(y, w);
    for (let i = 0; i < n; i++) m.quad(base[i], base[(i + 1) % n], next[(i + 1) % n], next[i], color);
    base = next;
  }
  for (let i = 1; i < n - 1; i++) m.tri(base[0], base[i], base[i + 1], 0xffb761);
}

function canyon(scene, track, clearance, rand) {
  const high = track.mode === 2;
  const { x0, z0, w, h } = bounds(track);
  const stone = new Model();
  for (let i = 0; i < 185; i++) {
    const x = x0 - 440 + (w + 880) * rand(),
      z = z0 - 440 + (h + 880) * rand();
    const space = clearance(x, z);
    if (space < 85) continue;
    const r = Math.min(space - (high ? 44 : 22), (high ? 137 : 84) * (0.7 + rand()));
    mesa(stone, x, z, r, r * (0.5 + rand() * 1.7), rand);
  }
  const plants = new Model();
  for (let s = 0; s < track.length; s += high ? 64 : 32) {
    const side = rand() < 0.5 ? 1 : -1;
    const p = track.at(s, side * ((high ? 100 : 43) + rand() * 44));
    const r = Math.min(48, clearance(p.x, p.z) - (high ? 40 : 19));
    if (r > 14) mesa(stone, p.x, p.z, r, (high ? 76 : 10) + rand() * (high ? 154 : 62), rand);
    if (!high) {
      const base = track.at(s, side * (track.mode === 1 ? 22 : 12.3));
      const { x, y, z } = base;
      if (track.mode === 1) stone.tube([x, -1, z], [x, 1.15, z], 5.5, 4.2, 0xf9ac6e);
      const h = 3 + rand() * 4;
      const green = 0x5d843d;
      plants.tube([x, y - 0.5, z], [x, y + h, z], 0.41, 0.25, green, 7);
      for (const d of [-1, 1]) {
        const v = y + h * (0.37 + (d === 1 ? 0.19 : 0));
        plants.tube([x, v, z], [x + d, v, z], 0.24, 0.21, green, 6);
        plants.tube([x + d, v - 0.12, z], [x + d, v + h * 0.31, z], 0.21, 0.17, green, 6);
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const s = ((i + 0.45) * track.length) / 4;
    const left = track.at(s, high ? -61 : -24),
      right = track.at(s, high ? 61 : 24);
    const crown = track.at(s, 0, high ? 67 : 27);
    for (const edge of [left, right]) {
      const y = crown.y - (high ? 17 : 8);
      stone.tube([edge.x, -1, edge.z], [edge.x, y, edge.z], high ? 25 : 10, high ? 18 : 8, 0xa84b33, 8);
      stone.tube([edge.x, y, edge.z], [crown.x, crown.y, crown.z], high ? 19 : 8, high ? 10 : 4, 0xd36b45, 7);
    }
  }
  scene.add(stone.mesh());
  if (!high) scene.add(plants.mesh());
}
