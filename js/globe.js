// The globe behind the page.
// It is the globe from the logo in three dimensions: one half solid, the other half
// drawn as lines of longitude and latitude, with a gold point beside it. A fragment
// shader draws it on one WebGL canvas fixed to the window; nothing is loaded from an
// image. It turns as the visitor scrolls. Under the headline it is half and half;
// behind the middle of the page it shows mostly its lined side, so it stays quiet
// behind the content; by the last section the solid side has come most of the way round.
// Light mode and dark mode each have their own colours (PALETTES below).
// No libraries. If WebGL is missing the canvas is removed. Without animation the
// globe still follows the page from section to section, but it does not spin.
(() => {
  const canvas = document.getElementById('globe');
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl || !gl.getExtension('OES_standard_derivatives')) { canvas.remove(); return; }

  // The still version of the page (see the script at the top of index.html):
  // the globe does not spin, and it glides gently between its positions.

  // Where the globe sits for each section: [x, y, radius, strength, light].
  // x and y are fractions of the window, radius is a fraction of its height,
  // strength fades it into the background, and light picks where the sun is:
  // 0 is half lit (the logo), 1 puts the sun behind the globe on the right, so the
  // side under the text is grid lines and the solid part stays clear of it, 2 lights most of it.
  // The globe is on screen the whole way down. It starts half lit under the
  // headline, turns its dark side to the page so text stays readable on top
  // of it, and is mostly lit by the last section.
  // Low enough that the numbers under the headline sit above it, not on its bright side.
  const HERO = { wide: [0.50, 1.66, 0.78, 1.00, 0], narrow: [0.5, 1.30, 0.44, 1.00, 0] };
  const BEHIND = { wide: [0.68, 1.40, 0.84, 1.00, 1], narrow: [0.5, 1.32, 0.50, 0.70, 1] };
  // The scrolling page has no headline section, so it starts in the quiet position.
  const POSES = { top: HERO, numbers: BEHIND, 'one-app': BEHIND, contact: { wide: [0.50, 1.24, 0.76, 1.00, 2], narrow: [0.5, 1.16, 0.44, 1.00, 2] } };

  const marks = Object.keys(POSES).map((id) => ({ el: document.getElementById(id), pose: POSES[id] })).filter((m) => m.el);

  const VERT = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';
  const FRAG = `
    #extension GL_OES_standard_derivatives : enable
    precision highp float;
    uniform vec3 uGlobe;   // centre x, centre y, radius, in pixels
    uniform mat3 uTurn;    // turns a direction on screen into a direction on the globe
    uniform vec3 uSun;     // direction to the light, as seen on screen
    uniform float uDim;

    uniform vec3 cPage, cSolid, cSolidHi, cLined, cLine, cRim, cEdge;
    uniform vec4 cAmounts;   // line strength on the lined half, rim light, halo, grid on the solid half
    const vec3 GOLD = vec3(0.851, 0.702, 0.353);

    float hash(vec3 p) {
      p = fract(p * 0.3183099 + 0.1);
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    float noise(vec3 x) {
      vec3 i = floor(x), f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
        mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
        f.z);
    }
    // A line every "every" degrees, one to two pixels wide however the globe is scaled.
    float gridLine(float degrees, float every) {
      float away = abs(fract(degrees / every - 0.5) - 0.5) * every;
      float pixel = fwidth(degrees);
      return (1.0 - smoothstep(pixel * 0.7, pixel * 1.7, away)) * (1.0 - smoothstep(3.0, 7.0, pixel));
    }

    void main() {
      vec2 p = (gl_FragCoord.xy - uGlobe.xy) / uGlobe.z;
      float d = length(p);
      float inside = 1.0 - smoothstep(1.0 - 2.0 / uGlobe.z, 1.0, d);
      vec3 n = d < 1.0 ? vec3(p, sqrt(1.0 - d * d)) : vec3(p / d, 0.0);
      vec3 m = uTurn * n;

      float lon = degrees(atan(m.x, m.z));
      float lat = degrees(asin(clamp(m.y, -1.0, 1.0)));
      float lines = max(gridLine(lat, 15.0), gridLine(lon, 15.0) * smoothstep(0.05, 0.3, 1.0 - abs(m.y)));

      float ndl = dot(n, uSun);
      float lit = smoothstep(-0.06, 0.2, ndl);
      float shade = 0.62 + 0.38 * max(ndl, 0.0);

      // Solid half: soft and slightly uneven. Lined half: the page colour with grid lines.
      float grain = noise(m * 2.4) * 0.6 + noise(m * 5.5) * 0.4;
      vec3 day = mix(cSolid, cSolidHi, shade) * (0.94 + 0.08 * grain);
      day = mix(day, cSolidHi, lines * cAmounts.w);
      vec3 halfway = normalize(uSun + vec3(0.0, 0.0, 1.0));
      day += pow(max(dot(n, halfway), 0.0), 40.0) * 0.12;
      vec3 night = mix(cLined * (0.96 + 0.08 * grain), cLine, lines * cAmounts.x);
      vec3 surface = mix(night, day, lit);

      float rim = pow(1.0 - n.z, 2.6);
      surface = mix(surface, cRim, rim * (0.5 - 0.3 * lit) * cAmounts.y);
      surface = mix(surface, cEdge, smoothstep(1.0 - 5.0 / uGlobe.z, 1.0, d) * 0.85);   // a thin firm edge

      float halo = pow(1.0 - clamp((d - 1.0) / 0.1, 0.0, 1.0), 3.0) * step(1.0, d);
      vec3 sky = mix(cPage, cRim, halo * cAmounts.z);

      // The gold point, up and to the right of the globe as in the logo.
      float s = length(p - vec2(0.69, 0.895));
      sky = mix(sky, GOLD, clamp((1.0 - smoothstep(0.016, 0.02, s)) + 0.4 * pow(max(0.0, 1.0 - s / 0.13), 2.5) * cAmounts.y, 0.0, 1.0));

      gl_FragColor = vec4(mix(cPage, mix(sky, surface, inside), uDim), 1.0);
    }`;

  function shader(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let program;
  try {
    program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.bindAttribLocation(program, 0, 'a');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  } catch (err) {
    console.warn('Globe switched off:', err.message);
    canvas.remove();
    return;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  for (const name of ['uGlobe', 'uTurn', 'uSun', 'uDim', 'cPage', 'cSolid', 'cSolidHi', 'cLined', 'cLine', 'cRim', 'cEdge', 'cAmounts']) U[name] = gl.getUniformLocation(program, name);

  // The two sets of colours. Light: a purple solid half and a paper half with purple
  // lines. Dark: the first site's colours, a pale lit half and a dark half with pale lines.
  const PALETTES = {
    light: { cPage: '#f6f4ef', cSolid: '#6248b8', cSolidHi: '#8c75dc', cLined: '#e6e0f2', cLine: '#5a3e9e', cRim: '#bfb2ea', cEdge: '#3b2a78', cAmounts: [0.85, 0.0, 0.5, 0.3] },
    dark: { cPage: '#120b24', cSolid: '#cbbdf3', cSolidHi: '#ffffff', cLined: '#241846', cLine: '#cbbdf3', cRim: '#8f74e6', cEdge: '#ffffff', cAmounts: [0.62, 1.0, 0.55, 0.3] },
  };
  const palette = PALETTES[document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'];
  for (const [name, value] of Object.entries(palette)) {
    if (name === 'cAmounts') gl.uniform4f(U[name], ...value);
    else gl.uniform3f(U[name], ...[1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16) / 255));
  }

  let ratio = 1, dirty = true;
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    ratio = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(2.4e6 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    dirty = true;
  }
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', () => { dirty = true; }, { passive: true });

  const ease = (t) => t * t * (3 - 2 * t);
  function target() {
    const vh = window.innerHeight;
    const key = window.innerWidth <= 900 ? 'narrow' : 'wide';
    let at = 0;
    marks.forEach((m, n) => { if (m.el.getBoundingClientRect().top <= vh) at = n; });
    let to = marks[at].pose[key];
    if (at === 0) return to;
    if (mail && marks[at].el.id === 'contact') {
      // At the end of the page the globe rises just below the email address, never behind it.
      to = to.slice();
      to[1] = (mail.getBoundingClientRect().bottom + 40) / vh + to[2];
    }
    const from = marks[at - 1].pose[key];
    const t = ease(Math.min(1, Math.max(0, 1 - marks[at].el.getBoundingClientRect().top / vh)));
    return from.map((v, n) => v + (to[n] - v) * t);
  }

  const mail = document.querySelector('.mail');
  const now = target().slice();
  let spin = 0, idle = 0, last = performance.now();

  function draw(time) {
    requestAnimationFrame(draw);
    if (document.hidden) return;
    const dt = Math.min(0.05, (time - last) / 1000);
    last = time;
    // Read every frame, because the Animation switch changes it without reloading the page.
    const reduced = !document.documentElement.classList.contains('motion');

    const want = target();
    let moving = false;
    for (let n = 0; n < now.length; n++) {
      // Never jump: a globe that snaps across the page as you scroll is harder
      // on the eyes than one that eases over, so the still version eases too, more slowly.
      const step = (want[n] - now[n]) * Math.min(1, dt * (reduced ? 3.5 : 7));
      if (Math.abs(step) > 0.00002) moving = true;
      now[n] += step;
    }
    if (!reduced) {
      idle += dt * 0.05;
      spin += (window.scrollY * 0.0012 - spin) * Math.min(1, dt * 6);
    }
    if (reduced && !dirty && !moving) return;
    dirty = false;

    const vw = window.innerWidth, vh = window.innerHeight;
    gl.uniform3f(U.uGlobe, now[0] * vw * ratio, (1 - now[1]) * vh * ratio, now[2] * vh * ratio);
    gl.uniform1f(U.uDim, now[3]);

    // A tilt to the right, a slight look from above, and the spin about the globe's own axis.
    const a = -0.42, b = -0.3, c = spin + idle;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
    // R = Rx(a) * Rz(b) * Ry(c), written out row by row. The shader wants the
    // transpose, and a column-major transpose is the same list as row-major R.
    const zy = [
      [cb * cc, -sb, cb * sc],
      [sb * cc, cb, sb * sc],
      [-sc, 0, cc],
    ];
    const R = [
      zy[0],
      [ca * zy[1][0] - sa * zy[2][0], ca * zy[1][1] - sa * zy[2][1], ca * zy[1][2] - sa * zy[2][2]],
      [sa * zy[1][0] + ca * zy[2][0], sa * zy[1][1] + ca * zy[2][1], sa * zy[1][2] + ca * zy[2][2]],
    ];
    gl.uniformMatrix3fv(U.uTurn, false, new Float32Array([...R[0], ...R[1], ...R[2]]));

    // Blend between the three sun positions described at the top of the file.
    const SUNS = [[-0.9, 0.25, 0.22], [0.88, -0.05, -0.3], [-0.85, 0.2, 0.42]];
    const k = Math.min(1.999, Math.max(0, now[4])), from = SUNS[Math.floor(k)], to = SUNS[Math.floor(k) + 1], f = k % 1;
    const sun = from.map((v, n) => v + (to[n] - v) * f);
    const len = Math.hypot(...sun);
    gl.uniform3f(U.uSun, sun[0] / len, sun[1] / len, sun[2] / len);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.classList.add('ready');
  }
  requestAnimationFrame(draw);
})();
