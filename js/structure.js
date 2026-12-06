// The structure under the headline.
// It is the logo in three dimensions: a 12 by 12 field of square columns seen
// from above and in front. The columns that belong to the F stand tall, the
// short bar of the F is gold, and the rest stay low as a base. When the page
// opens the columns start at uneven heights, like a pile of unsorted scores,
// and settle into the F. After that the whole thing turns a little as the
// page scrolls.
// Drawn on a 2D canvas with flat, matte faces: no libraries, no images, no
// glow. With reduced motion it is drawn once, already settled.
(() => {
  const canvas = document.getElementById('structure');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const N = 12, GAP = 0.09, TALL = 2.7, LOW = 0.16;
  const ELEVATION = 0.60;                       // how far above the camera sits, in radians
  const LIGHT = { x: -0.55, y: 0.72, z: 0.42 }; // fixed, from the upper left and a little in front

  const MATERIALS = {
    base: { top: '#191230', light: '#140e27', dark: '#100b20', edge: '#2a2140' },
    body: { top: '#5d48b3', light: '#3d2e7d', dark: '#2a1f5a', edge: '#7d69cf' },
    gold: { top: '#e9c46a', light: '#b8954a', dark: '#8c7037', edge: '#f4dc9c' },
  };

  // Which part of the F a cell belongs to. Row 0 is the top of the letter (the far side).
  function partOf(col, row) {
    if (col <= 2) return 'body';                               // the stem
    if (row <= 2 && col >= 4) return 'body';                   // the top bar
    if (row >= 4 && row <= 6 && col >= 4 && col <= 8) return 'gold'; // the short bar
    return 'base';
  }

  // A small fixed random sequence, so the opening looks the same on every visit.
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  const cells = [];
  for (let row = 0; row < N; row++) {
    for (let col = 0; col < N; col++) {
      const part = partOf(col, row);
      cells.push({
        x: col - N / 2, z: row - N / 2, part,
        from: 0.2 + random() * 3.2,
        to: part === 'base' ? LOW : TALL,
        delay: (col + row) * 0.045 + random() * 0.15,
      });
    }
  }

  let width = 0, height = 0, scale = 1;
  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth; height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    scale = Math.min(width / 19.5, height / 12.4);
    draw(performance.now());
  }

  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const started = performance.now();

  function draw(now) {
    const seconds = still ? 99 : (now - started) / 1000;
    const turn = still ? -0.6 : -0.6 + window.scrollY * 0.0007 + Math.sin(seconds * 0.25) * 0.035;
    const cos = Math.cos(turn), sin = Math.sin(turn);
    const sinE = Math.sin(ELEVATION), cosE = Math.cos(ELEVATION);
    const cx = width / 2, cy = height * 0.5 + scale * 1.2;
    const point = (x, y, z) => [cx + (x * cos - z * sin) * scale, cy + ((x * sin + z * cos) * sinE - y * cosE) * scale];

    // The four upright faces of a column: which way each faces, and its two bottom corners.
    const sides = [
      { nx: 1, nz: 0, a: [1, 0], b: [1, 1] },
      { nx: -1, nz: 0, a: [0, 1], b: [0, 0] },
      { nx: 0, nz: 1, a: [1, 1], b: [0, 1] },
      { nx: 0, nz: -1, a: [0, 0], b: [1, 0] },
    ].map((side) => {
      const facing = side.nx * sin + side.nz * cos;                 // towards the camera if positive
      const lit = (side.nx * cos - side.nz * sin) * LIGHT.x + facing * LIGHT.z;
      return { ...side, facing, lit };
    }).filter((side) => side.facing > 0.001);

    ctx.clearRect(0, 0, width, height);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1;

    // Far columns first, so near ones are painted over them.
    const order = cells.map((cell) => ({ cell, depth: (cell.x + 0.5) * sin + (cell.z + 0.5) * cos })).sort((p, q) => p.depth - q.depth);
    for (const { cell } of order) {
      const t = ease(Math.min(1, Math.max(0, (seconds - 0.35 - cell.delay) / 1.5)));
      const h = cell.from + (cell.to - cell.from) * t;
      // While it settles, a column that is still far from its place is drawn in the body colour.
      const m = MATERIALS[cell.part === 'base' && h > LOW + 0.05 ? 'body' : cell.part];
      const x0 = cell.x + GAP, x1 = cell.x + 1 - GAP, z0 = cell.z + GAP, z1 = cell.z + 1 - GAP;
      const xs = [x0, x1], zs = [z0, z1];

      for (const side of sides) {
        const [ax, az] = side.a, [bx, bz] = side.b;
        const p1 = point(xs[ax], 0, zs[az]), p2 = point(xs[bx], 0, zs[bz]);
        const p3 = point(xs[bx], h, zs[bz]), p4 = point(xs[ax], h, zs[az]);
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.lineTo(p4[0], p4[1]);
        ctx.closePath();
        ctx.fillStyle = side.lit > 0.12 ? m.light : m.dark;
        ctx.fill();
      }
      const t1 = point(x0, h, z0), t2 = point(x1, h, z0), t3 = point(x1, h, z1), t4 = point(x0, h, z1);
      ctx.beginPath();
      ctx.moveTo(t1[0], t1[1]); ctx.lineTo(t2[0], t2[1]); ctx.lineTo(t3[0], t3[1]); ctx.lineTo(t4[0], t4[1]);
      ctx.closePath();
      ctx.fillStyle = m.top;
      ctx.fill();
      ctx.strokeStyle = m.edge;
      ctx.stroke();
    }
  }

  // Keep drawing only while the structure is on screen.
  let visible = true, running = false;
  function loop(now) {
    if (!visible || still) { running = false; return; }
    draw(now);
    requestAnimationFrame(loop);
  }
  function start() { if (!running && !still) { running = true; requestAnimationFrame(loop); } }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) start(); }).observe(canvas);
  }
  window.addEventListener('resize', resize);
  resize();
  start();
})();
