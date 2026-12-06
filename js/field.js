// The field: the one element that repeats down the page.
// It is a 12 by 12 field of square columns, seen from above and in front, drawn on a
// canvas fixed behind the page. Under the headline the tall columns spell the F from
// the logo, with its short bar in gold. In each pinned section the same columns take
// the shape of what that section is about:
//   one app      five separate piles, then one block
//   testing      one slab (a bare score), then four bars, the weakest in gold
//   adaptive     sets of five, right answers tall and misses short, one set at a time
//   assignments  a crowd of fields, then four, then four with results in front
// and at the end of the page they are the F again. Every column glides to its new
// height, so the change itself is the animation.
// Flat, matte faces on a 2D canvas: no libraries, no images, no glow. When the
// visitor's device asks for reduced motion the F is drawn once under the headline
// and nothing else happens.
(() => {
  const canvas = document.getElementById('field');
  const chosen = document.documentElement.dataset;
  if (!canvas || !canvas.getContext || (chosen.element || 'columns') !== 'columns') return;
  const ctx = canvas.getContext('2d');
  const motion = document.documentElement.classList.contains('motion');

  const N = 12, GAP = 0.09, LOW = 0.14;
  const ELEVATION = 0.60;
  const LIGHT = { x: -0.55, z: 0.42 };
  const MATERIALS = {
    base: chosen.theme === 'paper' ? { top: '#e9e4d8', light: '#ddd7c9', dark: '#d2ccbd', edge: '#cfc8b8' } : chosen.theme === 'royal' ? { top: '#35267a', light: '#2f216e', dark: '#291c62', edge: '#4a3c8c' } : { top: '#191230', light: '#140e27', dark: '#100b20', edge: '#2a2140' },
    body: { top: '#5d48b3', light: '#3d2e7d', dark: '#2a1f5a', edge: '#7d69cf' },
    gold: { top: '#e9c46a', light: '#b8954a', dark: '#8c7037', edge: '#f4dc9c' },
  };

  // ── Shapes. Each returns, for a column and row, a height and what it is made of. ──
  const none = [LOW, 'base'];
  const inBox = (c, r, c0, c1, r0, r1) => c >= c0 && c <= c1 && r >= r0 && r <= r1;
  let seed = 11;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const NOISE = Array.from({ length: N * N }, () => random());

  function letter(c, r, tall) {
    if (c <= 2) return [tall, 'body'];
    if (r <= 2 && c >= 4) return [tall, 'body'];
    if (inBox(c, r, 4, 8, 4, 6)) return [tall, 'gold'];
    return none;
  }
  const PILES = [[0, 1, 2.6], [4, 1, 1.5], [8, 1, 2.1], [2, 6, 1.2], [6, 6, 1.8]];
  const SETS = [[1, [1, 1, 1, 1, 1]], [5, [1, 0, 1, 1, 0]], [9, [1, 1, 0, 1, 0]]];
  const BARS = [[0, 3.4], [3, 3.1], [6, 2.8], [9, 2.1]];

  const SHAPES = {
    top: (c, r) => letter(c, r, 2.7),
    end: (c, r) => letter(c, r, 2.7),
    'one-app': (c, r, state) => {
      if (state >= 2) {
        if (!inBox(c, r, 2, 9, 2, 9)) return none;
        return [1.7, inBox(c, r, 5, 6, 9, 9) ? 'gold' : 'body'];
      }
      for (const [c0, r0, h] of PILES) if (inBox(c, r, c0, c0 + 2, r0, r0 + 2)) return [state === 1 ? h * 0.45 : h, 'body'];
      return none;
    },
    testing: (c, r, state) => {
      if (state === 0) return inBox(c, r, 3, 8, 3, 8) ? [2.4, 'body'] : none;
      for (let n = 0; n < BARS.length; n++) {
        if (inBox(c, r, BARS[n][0], BARS[n][0] + 1, 2, 9)) return [BARS[n][1], n === 3 ? 'gold' : 'body'];
      }
      return none;
    },
    adaptive: (c, r, state) => {
      for (let n = 0; n < SETS.length; n++) {
        const [r0, marks] = SETS[n];
        if (r >= r0 && r <= r0 + 1 && c % 2 === 1 && c <= 9 && state >= Math.min(n, 2)) {
          const right = marks[(c - 1) / 2];
          return [right ? 2.2 : 0.7, right ? 'body' : 'gold'];
        }
      }
      return none;
    },
    assignments: (c, r, state) => {
      if (state === 0) return inBox(c, r, 0, 11, 2, 9) ? [0.4 + NOISE[r * N + c] * 2.6, 'body'] : none;
      if (r >= 4 && r <= 6 && c % 3 !== 2) return [2.2, 'body'];
      if (state >= 2 && r >= 9 && r <= 10 && c % 3 !== 2) return [0.7, 'gold'];
      return none;
    },
  };

  // ── Where the field sits for each part of the page: [x, y, size, strength]. ──
  // x and y are fractions of the window. Under the headline and at the end of the
  // page it is part of that section and scrolls with it ("tied"); in the pinned
  // sections it holds a place in the window, below the text. The sections in
  // between have a solid background, so the field passes behind them unseen.
  const AWAY = [0.5, 1.6, 0.6, 0];
  const MARKS = [
    ['top', 'top', { split: [0.76, 0.58, 0.8, 1], bleed: [0.78, 0.74, 0.9, 1] }[chosen.hero] || [0.5, 0.9, 0.82, 1], true],
    ['one-app', 'one-app', [0.19, 0.83, 0.55, 1]],
    ['testing', 'testing', [0.19, 0.83, 0.55, 1]],
    ['adaptive', 'adaptive', [0.19, 0.83, 0.55, 1]],
    ['assignments', 'assignments', [0.19, 0.83, 0.55, 1]],
    ['curriculum', 'end', AWAY],
    ['contact', 'end', [0.5, 0.72, 0.9, 1], true],
  ].map(([id, shape, pose, tied]) => ({ el: document.getElementById(id), shape, pose, tied })).filter((mark) => mark.el);

  const cells = [];
  for (let row = 0; row < N; row++) for (let col = 0; col < N; col++) {
    cells.push({ col, row, x: col - N / 2, z: row - N / 2, h: 0.2 + NOISE[row * N + col] * 3.2, part: 'body' });
  }
  const pose = MARKS[0].pose.slice();
  if (!motion) pose[1] = 0.9;

  let width = 0, height = 0;
  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth; height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!motion) settle();
  }

  function current() {
    let at = MARKS[0];
    if (motion) for (const mark of MARKS) if (mark.el.getBoundingClientRect().top <= window.innerHeight * 0.55) at = mark;
    // On a narrow screen the field only appears under the headline and at the end.
    let target = window.innerWidth <= 900 && !at.tied ? AWAY : at.pose;
    if (at.tied) {
      target = target.slice();
      target[1] += at.el.getBoundingClientRect().top / window.innerHeight;
    }
    return { shape: SHAPES[at.shape], state: +(at.el.dataset.state || 0), target, tied: at.tied };
  }

  function draw(turn) {
    const cos = Math.cos(turn), sin = Math.sin(turn);
    const sinE = Math.sin(ELEVATION), cosE = Math.cos(ELEVATION);
    const scale = Math.min(width / 19.5, (height * 0.56) / 12.4) * pose[2];
    const cx = width * pose[0], cy = height * pose[1];
    const point = (x, y, z) => [cx + (x * cos - z * sin) * scale, cy + ((x * sin + z * cos) * sinE - y * cosE) * scale];
    const sides = [
      { nx: 1, nz: 0, a: [1, 0], b: [1, 1] }, { nx: -1, nz: 0, a: [0, 1], b: [0, 0] },
      { nx: 0, nz: 1, a: [1, 1], b: [0, 1] }, { nx: 0, nz: -1, a: [0, 0], b: [1, 0] },
    ].map((side) => {
      const facing = side.nx * sin + side.nz * cos;
      return { ...side, facing, lit: (side.nx * cos - side.nz * sin) * LIGHT.x + facing * LIGHT.z };
    }).filter((side) => side.facing > 0.001);

    ctx.clearRect(0, 0, width, height);
    if (pose[3] < 0.01 || cy - scale * 9 > height) return;
    ctx.globalAlpha = Math.min(1, pose[3]);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1;
    const order = cells.map((cell) => ({ cell, depth: (cell.x + 0.5) * sin + (cell.z + 0.5) * cos })).sort((p, q) => p.depth - q.depth);
    for (const { cell } of order) {
      const m = MATERIALS[cell.h > LOW + 0.06 ? (cell.part === 'base' ? 'body' : cell.part) : 'base'];
      const xs = [cell.x + GAP, cell.x + 1 - GAP], zs = [cell.z + GAP, cell.z + 1 - GAP], h = cell.h;
      for (const side of sides) {
        const p1 = point(xs[side.a[0]], 0, zs[side.a[1]]), p2 = point(xs[side.b[0]], 0, zs[side.b[1]]);
        const p3 = point(xs[side.b[0]], h, zs[side.b[1]]), p4 = point(xs[side.a[0]], h, zs[side.a[1]]);
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.lineTo(p4[0], p4[1]);
        ctx.closePath();
        ctx.fillStyle = side.lit > 0.12 ? m.light : m.dark;
        ctx.fill();
      }
      const t1 = point(xs[0], h, zs[0]), t2 = point(xs[1], h, zs[0]), t3 = point(xs[1], h, zs[1]), t4 = point(xs[0], h, zs[1]);
      ctx.beginPath();
      ctx.moveTo(t1[0], t1[1]); ctx.lineTo(t2[0], t2[1]); ctx.lineTo(t3[0], t3[1]); ctx.lineTo(t4[0], t4[1]);
      ctx.closePath();
      ctx.fillStyle = m.top;
      ctx.fill();
      ctx.strokeStyle = m.edge;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Without motion: the F, already in place, drawn once.
  function settle() {
    for (const cell of cells) [cell.h, cell.part] = SHAPES.top(cell.col, cell.row, 0);
    draw(-0.6);
  }

  let last = performance.now();
  const started = last;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const { shape, state, target, tied } = current();
    for (let n = 0; n < pose.length; n++) pose[n] += (target[n] - pose[n]) * Math.min(1, dt * 5);
    if (tied && Math.abs(target[0] - pose[0]) < 0.02 && Math.abs(target[2] - pose[2]) < 0.03) pose[1] = target[1];   // scroll with its section, no lag
    const wait = (now - started) / 1000 < 0.35;   // hold the opening pile for a moment
    for (const cell of cells) {
      const [to, part] = shape(cell.col, cell.row, state);
      // Columns move one after another, from the far corner to the near one.
      const speed = wait ? 0 : 4.5 - (cell.col + cell.row) * 0.09;
      cell.h += (to - cell.h) * Math.min(1, dt * speed);
      if (to > LOW || cell.h < LOW + 0.3) cell.part = part;
    }
    draw(-0.6 + Math.sin(window.scrollY * 0.0009) * 0.16 + Math.sin(now / 4000) * 0.03);
  }

  window.addEventListener('resize', resize);
  resize();
  if (motion) requestAnimationFrame(frame);
})();
