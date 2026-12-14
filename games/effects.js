import * as T from './vendor/three.module.min.js';

// Positions stay in world space after emission, so spray drifts away from a turning hull.
export function particles(scene, mode) {
  const capacity = 384;
  const pos = new T.BufferAttribute(new Float32Array(capacity * 3), 3);
  const life = new T.BufferAttribute(new Float32Array(capacity), 1);
  const velocity = new Float32Array(capacity * 3);
  const size = new T.BufferAttribute(new Float32Array(capacity), 1);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', pos);
  geo.setAttribute('life', life);
  geo.setAttribute('size', size);
  const water = mode === 1;
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: water ? T.NormalBlending : T.AdditiveBlending,
    uniforms: { tone: { value: new T.Color(water ? 0xe0f9ff : 0xff9f21).convertLinearToSRGB() } },
    vertexShader: `
      attribute float size,life;
      varying float a;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(size*(1.55-life)/max(.2,-v.z),1.,48.);
        a=life;
      }`,
    fragmentShader: `
      varying float a;
      uniform vec3 tone;
      void main(){
        float dist=length(gl_PointCoord-.5);
        gl_FragColor=vec4(tone,a*(1.-smoothstep(.17,.5,dist)));
      }`,
  });
  const dust = new T.Points(geo, mat);
  dust.frustumCulled = false;
  scene.add(dust);
  const origin = new T.Vector3(),
    kick = new T.Vector3();
  let next = 0,
    carry = 0;
  return (race, body, dt) => {
    const p = race.player;
    const rate = water
      ? p.jump
        ? 0
        : Math.min(p.speed * 9, 525) + p.spray * 650
      : Math.max(0, race.bump - 0.27) * 1100;
    carry += rate * dt;
    while (carry >= 1) {
      carry--;
      const i = next;
      next = (next + 1) % capacity;
      const side = Math.random() < 0.5 ? -1 : 1;
      origin.set(side * (water ? 1.18 : 0.99), 0.12, (water ? 0.3 : 1.55) + Math.random() * (water ? 2 : 0.44));
      origin.applyQuaternion(body.quaternion).add(body.position);
      kick.set(
        side * (1 + Math.random() * 5),
        (0.4 + Math.random() * 3.4) * (water ? 1 + p.spray : 2),
        -p.speed * (0.42 + 0.2 * Math.random()),
      );
      kick.applyQuaternion(body.quaternion);
      pos.setXYZ(i, origin.x, origin.y, origin.z);
      kick.toArray(velocity, i * 3);
      life.setX(i, 0.52 + Math.random() * 0.48);
      size.setX(i, water ? 35 + Math.random() * 130 : 16 + Math.random() * 24);
    }
    for (let i = 0; i < capacity; i++) {
      if (life.getX(i) <= 0) continue;
      velocity[i * 3 + 1] -= 9.81 * dt;
      for (let j = 3 * i; j < 3 * i + 3; j++) pos.array[j] += velocity[j] * dt;
      life.setX(i, Math.max(0, life.getX(i) - dt * (water ? 2.45 : 3.85)));
    }
    pos.needsUpdate = life.needsUpdate = size.needsUpdate = true;
  };
}
