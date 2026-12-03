/**
 * Topografik harita arka planı (WebGL).
 * Eş yükselti çizgileri ekranda her zaman aynı piksel kalınlığında çizilir; her 5. çizgi kalın "ana eğri"dir.
 */
class TopographyEngine {
  constructor(canvasId, options = {}) {
    this.canvas = typeof canvasId === 'string' ? document.getElementById(canvasId) : canvasId;
    this.options = Object.assign({
      backdrop: '#a3c9ee', // zemin
      low: '#93bde9',      // alçak yerlerin tonu
      high: '#bcd8f4',     // yüksek yerlerin tonu
      line: '#ffffff',
      bands: 14,           // birim yükseklik başına çizgi sayısı
      scale: 1.1,
      speed: 0.04,         // arazinin yavaşça değişme hızı
      playing: true
    }, options);

    this.playedFor = 0;
    this.startedAt = null;
    const gl = this.gl = this.canvas.getContext('webgl', { alpha: false, antialias: true });
    if (!gl || !gl.getExtension('OES_standard_derivatives')) return;
    this.init();
    this.setPlaying(this.options.playing && this.options.speed !== 0);
  }

  hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }

  init() {
    const gl = this.gl;
    const vs = `
      attribute vec2 a_position;
      varying vec2 v_uv;
      void main() { v_uv = (a_position + 1.0) * 0.5; gl_Position = vec4(a_position, 0.0, 1.0); }
    `;
    const fs = `
      #extension GL_OES_standard_derivatives : enable
      precision highp float;
      varying vec2 v_uv;
      uniform vec2 u_resolution;
      uniform float u_time, u_bands, u_scale;
      uniform vec3 u_backdrop, u_low, u_high, u_line;

      // 3D simplex gürültü (Ashima Arts, MIT)
      vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
      vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
      float snoise(vec3 v) {
        const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
        const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
        vec3 i = floor(v + dot(v, C.yyy));
        vec3 x0 = v - i + dot(i, C.xxx);
        vec3 g = step(x0.yzx, x0.xyz);
        vec3 l = 1.0 - g;
        vec3 i1 = min(g.xyz, l.zxy);
        vec3 i2 = max(g.xyz, l.zxy);
        vec3 x1 = x0 - i1 + C.xxx;
        vec3 x2 = x0 - i2 + C.yyy;
        vec3 x3 = x0 - D.yyy;
        i = mod289(i);
        vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
        vec3 ns = 0.142857142857 * D.wyz - D.xzx;
        vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
        vec4 x_ = floor(j * ns.z);
        vec4 y_ = floor(j - 7.0 * x_);
        vec4 x = x_ * ns.x + ns.yyyy;
        vec4 y = y_ * ns.x + ns.yyyy;
        vec4 h = 1.0 - abs(x) - abs(y);
        vec4 b0 = vec4(x.xy, y.xy);
        vec4 b1 = vec4(x.zw, y.zw);
        vec4 s0 = floor(b0) * 2.0 + 1.0;
        vec4 s1 = floor(b1) * 2.0 + 1.0;
        vec4 sh = -step(h, vec4(0.0));
        vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
        vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
        vec3 p0 = vec3(a0.xy, h.x);
        vec3 p1 = vec3(a0.zw, h.y);
        vec3 p2 = vec3(a1.xy, h.z);
        vec3 p3 = vec3(a1.zw, h.w);
        vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
        p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
        vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
        m = m * m;
        return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
      }

      // Arazi: birkaç kat gürültü, gerçek dağ yamaçları gibi ayrıntılı
      float terrain(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * snoise(vec3(p, u_time + float(i) * 7.3));
          p = mat2(1.6, 1.2, -1.2, 1.6) * p;
          a *= 0.5;
        }
        return v;
      }

      // Bir değerin en yakın tam sayıya uzaklığı, ekran pikseli cinsinden
      float px(float x) { return abs(fract(x + 0.5) - 0.5) / max(fwidth(x), 1e-5); }

      void main() {
        vec2 uv = (v_uv - 0.5) * u_resolution / min(u_resolution.x, u_resolution.y) * u_scale;
        float e = terrain(uv);

        float x = e * u_bands;
        float minor = 1.0 - smoothstep(0.35, 1.1, px(x));          // ~1 px ince eğri
        float major = 1.0 - smoothstep(0.9, 1.8, px(x / 5.0) * 5.0); // ~2 px ana eğri, her 5 çizgide bir

        vec3 color = mix(u_low, u_high, smoothstep(-0.6, 0.6, e));    // yüksekliğe göre hafif ton
        color = mix(u_backdrop, color, 0.6);
        color = mix(color, u_line, max(minor * 0.35, major * 0.8));
        gl_FragColor = vec4(color, 1.0);
      }
    `;

    const prog = this.program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return console.error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    gl.useProgram(prog);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a_position');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);

    this.u = name => gl.getUniformLocation(prog, name);
    const o = this.options;
    for (const k of ['backdrop', 'low', 'high', 'line']) gl.uniform3fv(this.u('u_' + k), this.hexToRgb(o[k]));
    gl.uniform1f(this.u('u_bands'), o.bands);
    gl.uniform1f(this.u('u_scale'), o.scale);
    this.uTime = this.u('u_time'); this.uRes = this.u('u_resolution');

    this.ready = true;
    addEventListener('resize', () => {
      this.resize();
      this.draw();
    }, { passive: true });
    this.resize();
    this.draw();
  }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(innerWidth * dpr);
    this.canvas.height = Math.floor(innerHeight * dpr);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  draw(now = performance.now()) {
    const gl = this.gl;
    const elapsed = this.playedFor + (this.startedAt === null ? 0 : now - this.startedAt);
    gl.uniform1f(this.uTime, elapsed * 0.001 * this.options.speed);
    gl.uniform2f(this.uRes, this.canvas.width, this.canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  animate = now => {
    this.draw(now);
    this.frame = requestAnimationFrame(this.animate);
  };

  setPlaying(playing) {
    if (!this.ready || playing === (this.startedAt !== null)) return;
    const now = performance.now();
    if (playing) {
      this.startedAt = now;
      this.frame = requestAnimationFrame(this.animate);
    } else {
      this.playedFor += now - this.startedAt;
      this.startedAt = null;
      cancelAnimationFrame(this.frame);
      this.draw(now);
    }
  }
}

function setupTopography(canvasId, control) {
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'fadimrak-background-motion';
  let choice;
  try { choice = localStorage.getItem(key); } catch { /* The control also works without storage. */ }

  const engine = new TopographyEngine(canvasId, { playing: false });
  const root = document.documentElement;
  root.classList.toggle('topography-fallback', !engine.ready);

  function apply() {
    const playing = choice === 'on' || (choice !== 'off' && !preference.matches);
    root.dataset.backgroundMotion = playing ? 'on' : 'off';
    engine.setPlaying(playing);
    const label = playing ? 'Pause background animation' : 'Play background animation';
    control.setAttribute('aria-label', label);
    control.title = label;
    control.firstElementChild.textContent = playing ? 'Ⅱ' : '▶';
  }

  control.addEventListener('click', () => {
    choice = root.dataset.backgroundMotion === 'on' ? 'off' : 'on';
    try { localStorage.setItem(key, choice); } catch { /* Keep the choice for this page. */ }
    apply();
  });
  preference.addEventListener('change', apply);
  apply();
  control.hidden = false;
}
