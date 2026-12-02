/* Each letter has a stable trait; order and repetition seed the world's geography. */
const NamePlanet = (() => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÇĞİÖŞÜ';
  const features = [
    ['Ocean world', 'ocean', .42], ['Broad rings', 'rings', 1],
    ['Cloud veil', 'clouds', .32], ['Desert dunes', 'desert', .6],
    ['Emerald continents', 'green', .6], ['Fast rotation', 'speed', .18],
    ['Golden atmosphere', 'gold', .7], ['High mountains', 'mountains', .6],
    ['Ice caps', 'ice', .34], ['Jade seas', 'jade', .6],
    ['Crater fields', 'craters', .6], ['Lava rivers', 'lava', .65],
    ['Orbiting moon', 'moons', 1], ['Night lights', 'cities', .7],
    ['Ochre terrain', 'ochre', .7], ['Polar aurora', 'aurora', .7],
    ['Quartz deposits', 'quartz', .65], ['Rose rings', 'rose', 1],
    ['Storm bands', 'bands', .7], ['Tilted axis', 'tilt', .3],
    ['Ultramarine oceans', 'blue', .7], ['Violet haze', 'violet', .7],
    ['White cloud belts', 'belts', .7], ['Dark rifts', 'rifts', .65],
    ['Yellow storms', 'storms', .7], ['Tiny companion', 'tiny', 1],
    ['Copper plains', 'copper', .7], ['Dust halo', 'dust', .6],
    ['Pearl clouds', 'pearl', .7], ['Glacial seas', 'glacier', .7],
    ['Silver rings', 'silver', 1], ['Turquoise atmosphere', 'turquoise', .7]
  ];
  function hash(s) {
    let h = 2166136261;
    for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function create(name) {
    const all = [...name.normalize('NFC').toUpperCase()].filter(c => alphabet.includes(c));
    const letters = all.slice(0, 20), seed = hash(letters.join('') || 'cosmos');
    const p = { letters, cut: all.length > 20, seed, traits: [], hue: seed % 360 };
    for (const c of letters) {
      const [label, key, value] = features[alphabet.indexOf(c)];
      p[key] = (p[key] || 0) + value;
      if (!p.traits.includes(`${c}: ${label}`)) p.traits.push(`${c}: ${label}`);
    }
    return p;
  }
  function rgb(h, s, l) {
    const a = s * Math.min(l, 1 - l);
    return [0, 8, 4].map(n => {
      const k = (n + h / 30) % 12;
      return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    });
  }
  function draw(p, chars, colors, w, h, t) {
    const cx = w / 2, cy = h / 2, radius = 27 + p.seed % 4;
    const depth = new Float32Array(w * h).fill(-Infinity);
    const phase = p.seed % 1000, spin = t * (.16 + Math.min(.5, p.speed || 0));
    const tilt = -.25 - Math.min(.65, p.tilt || 0), ct = Math.cos(tilt), st = Math.sin(tilt);
    const hue = (p.hue + (p.green || 0) * 70 + (p.ochre || 0) * 30 + (p.copper || 0) * 15) % 360;
    const palette = new Map();
    function ink(hue, light) {
      const key = `${Math.round(hue / 6) * 6},${Math.round(light * 20) / 20}`;
      if (!palette.has(key)) {
        const [hh, ll] = key.split(',').map(Number);
        palette.set(key, '#' + rgb((hh + 720) % 360, .62, Math.max(.07, Math.min(.88, ll))).map(v => v.toString(16).padStart(2, '0')).join(''));
      }
      return palette.get(key);
    }
    function put(x, y, z, char, color) {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const i = y * w + x;
      if (z < depth[i]) return;
      depth[i] = z; chars[i] = char; colors[i] = color;
    }
    for (let i = 0; i < 95; i++) {
      const n = hash(`${p.seed}:${i}`), x = n % w, y = (n >>> 12) % h;
      put(x, y, -100, Math.sin(t * .6 + i) > .85 ? '+' : '.', i % 4 ? '#484964' : '#9693b7');
    }
    const ringCount = Math.min(3, (p.rings || 0) + (p.rose || 0) + (p.silver || 0));
    for (let ring = 0; ring < ringCount; ring++) {
      for (let r = 1.25 + ring * .15; r < 1.36 + ring * .15; r += .025) {
        for (let a = 0; a < Math.PI * 2; a += .012) {
          const x = Math.cos(a) * r, z = Math.sin(a) * r, y = z * .33;
          put(cx + (x * ct - y * st) * radius * 2, cy + (x * st + y * ct) * radius,
            z * radius, Math.sin(a * 80 + phase) > 0 ? '=' : '-', ink(p.silver ? 210 : p.rose ? 335 : hue + 35, .48 + .12 * Math.sin(a)));
        }
      }
    }
    for (let y = -radius - 3; y <= radius + 3; y++) {
      for (let x = -radius * 2 - 6; x <= radius * 2 + 6; x++) {
        const nx = x / (radius * 2), ny = y / radius, d = nx * nx + ny * ny;
        if (d > 1) {
          if (d < 1.07 + Math.min(.1, (p.dust || 0) * .03) && (x + y) % 3 === 0) {
            put(cx + x, cy + y, -radius, '.', ink(p.turquoise ? 175 : p.violet ? 275 : p.gold ? 45 : hue, .25));
          }
          continue;
        }
        const nz = Math.sqrt(1 - d), u = nx * ct + ny * st, v = -nx * st + ny * ct;
        const lon = Math.atan2(u, nz) + spin, lat = Math.asin(Math.max(-1, Math.min(1, v)));
        const terrain = Math.sin(lon * 3 + phase + Math.sin(lat * 5)) * .45
          + Math.cos(lat * 7 - lon * 2 + phase) * .3 + Math.sin(lon * 11 + lat * 9 + phase) * .15;
        const light = Math.max(0, -nx * .55 - ny * .35 + nz * .7);
        let tone = hue, level = .15 + light * .38, char;
        const water = terrain < -.12 + Math.min(.4, p.ocean || 0);
        if (water) { tone = p.jade ? 165 : 210 + (p.blue || 0) * 20; level *= .8; }
        else {
          tone += terrain * 35;
          if (p.desert) tone = 35 + terrain * 20;
          if (p.green) tone = 135 + terrain * 30;
          if (p.mountains) level += Math.max(0, terrain) * Math.min(.3, p.mountains * .2);
          if (p.quartz && Math.sin(lon * 35) * Math.cos(lat * 39) > .8) level = .7;
          if (p.craters && Math.sin(lon * 23 + phase) * Math.cos(lat * 19) > .65) level *= .45;
          if (p.rifts && Math.abs(Math.sin(lon * 8 + lat * 12)) < .1) level *= .3;
          if (p.lava && Math.abs(terrain) < .045) { tone = 15; level = .6; }
        }
        if (p.bands && Math.sin(lat * 24 + Math.sin(lon * 3)) > .3) { tone += 35; level *= .8; }
        if ((p.clouds || p.pearl || p.belts) && Math.sin(lon * 6 + lat * (p.belts ? 28 : 13) + spin * .4) + Math.cos(lat * 19) > 1.1) { tone = 220; level = .4 + light * .35; }
        if ((p.ice || p.glacier) && Math.abs(v) > .9 - Math.min(.3, (p.ice || p.glacier) * .25)) { tone = 190; level = .5 + light * .3; }
        if (p.aurora && Math.abs(v) > .7 && Math.abs(v) < .84 && Math.sin(lon * 9 + t) > 0) { tone = 155; level = .65; }
        if (p.storms && Math.sin(lon * 7 + phase) * Math.cos(lat * 15) > .8) { tone = 45; level = .6; }
        if (p.cities && light < .3 && !water && Math.sin(lon * 89) * Math.cos(lat * 73) > .93) { tone = 45; level = .8; char = '*'; }
        put(cx + x, cy + y, nz * radius, char || '.,:;=+*#%@'[Math.min(9, Math.floor(level * 13))], ink(tone, level));
      }
    }
    const moons = Math.min(4, (p.moons || 0) + (p.tiny || 0));
    for (let i = 0; i < moons; i++) {
      const a = spin * (1.2 + i * .2) + phase + i * 2.4, r = p.tiny && !p.moons ? 1.3 : 2.5;
      const mx = cx + Math.cos(a) * (radius * 2 + 12), my = cy + Math.sin(a) * radius * .65;
      for (let y = -3; y <= 3; y++) for (let x = -6; x <= 6; x++) {
        if ((x / 2) ** 2 + y * y <= r * r) put(mx + x, my + y, Math.sin(a) * radius * 1.3, x < 0 ? '@' : ':', ink(hue + 50, x < 0 ? .7 : .3));
      }
    }
  }
  return { create, draw };
})();
