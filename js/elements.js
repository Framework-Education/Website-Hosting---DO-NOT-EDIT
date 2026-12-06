// Two more background elements the design picker can switch to. Each is drawn on the
// same fixed canvas as the columns (js/field.js), sits under the headline, takes a
// place below the text in the pinned sections, and returns at the end of the page.
//
//   dots    A class of 28 students, one dot each. Under the headline they form the F.
//           In each section they regroup into what that section is about: five
//           separate apps then one, a score then four topic columns, sets of five
//           questions, 26 of 28 turned in.
//   layers  The five parts of the app as five plates: Assessment, Course, Library,
//           Homework, Tutoring. Apart at first, then stacked; the plate a section
//           is about lifts and turns the accent colour.
//
// No libraries. With reduced motion each is drawn once, under the headline.
(() => {
  const root = document.documentElement;
  const which = root.dataset.element;
  const canvas = document.getElementById('field');
  if ((which !== 'dots' && which !== 'layers') || !canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const motion = root.classList.contains('motion');
  const style = getComputedStyle(root);
  const ACCENT = style.getPropertyValue('--gold').trim();
  const MUTED = style.getPropertyValue('--muted').trim();
  const light = root.dataset.theme === 'paper';
  const BODY = light ? '#5a3e9e' : '#a595f0';

  // Where it sits: [x, y, size, strength]; x and y are fractions of the window.
  const AWAY = [0.5, 1.6, 0.6, 0];
  const SIDE = [0.19, 0.83, 0.5, 1];
  const HERO = { split: [0.72, 0.56, 0.9, 1], bleed: [0.78, 0.72, 1, 1] }[root.dataset.hero] || [0.5, 0.83, 0.72, 1];
  const MARKS = [
    ['top', 'top', HERO, true], ['one-app', 'one-app', SIDE], ['testing', 'testing', SIDE],
    ['adaptive', 'adaptive', SIDE], ['assignments', 'assignments', SIDE],
    ['curriculum', 'curriculum', AWAY], ['ask', 'ask', AWAY], ['tutor-section', 'tutor', AWAY], ['rules', 'end', AWAY],
    ['contact', 'end', [0.5, 0.7, 0.95, 1], true],
  ].map(([id, shape, pose, tied]) => ({ el: document.getElementById(id), shape, pose, tied })).filter((m) => m.el);

  let seed = 5;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const grid = (n, cols, cx, cy, s) => Array.from({ length: n }, (_, i) => [cx + ((i % cols) - (cols - 1) / 2) * s, cy + (Math.floor(i / cols) - (Math.ceil(n / cols) - 1) / 2) * s]);

  // ── Dots ──────────────────────────────────────────────────────────────────────
  const N = 28;
  const SCATTER = Array.from({ length: N }, () => [random() * 1.9 - 0.95, random() * 1.6 - 0.8]);
  function dotsFor(shape, state) {
    const out = [];
    const put = (list, gold, alpha = 1) => { for (const [x, y] of list) out.push({ x, y, gold, alpha }); };
    if (shape === 'one-app') {
      if (state >= 2) put(grid(N, 7, 0, 0, 0.24));
      else [[6, -0.7, -0.5], [6, 0, -0.55], [6, 0.7, -0.5], [5, -0.35, 0.45], [5, 0.4, 0.45]].forEach(([n, x, y]) => put(grid(n, 3, x, y, 0.17), false, state === 1 ? 0.4 : 1));
    } else if (shape === 'testing') {
      if (state === 0) put(grid(N, 7, 0, 0, 0.24));
      else [[8, -0.6], [8, -0.2], [7, 0.2], [5, 0.6]].forEach(([n, x], column) => {
        for (let i = 0; i < n; i++) out.push({ x, y: 0.7 - i * 0.2, gold: column === 3 || (state === 3 && column < 3 && i === n - 1), alpha: 1 });
      });
    } else if (shape === 'adaptive') {
      [[1, 1, 1, 1, 1], [1, 0, 1, 1, 0], [1, 1, 0, 1, 0]].forEach((marks, set) => marks.forEach((right, i) => {
        out.push({ x: -0.6 + i * 0.3, y: -0.5 + set * 0.5, gold: !right, alpha: state >= Math.min(set, 2) ? 1 : 0.12 });
      }));
      while (out.length < N) out.push({ x: 0, y: 1.05, gold: false, alpha: 0 });
    } else if (shape === 'assignments') {
      if (state === 0) put(SCATTER);
      else if (state === 1) [-0.66, -0.22, 0.22, 0.66].forEach((x) => put(grid(7, 2, x, 0, 0.2)));
      else { put(grid(26, 7, -0.12, 0, 0.24)); put([[0.86, 0.5], [0.86, 0.76]], true); }
    } else {
      // The F: a stem of 14, a top bar of 8, and a short bar of 6 in the accent colour.
      const s = 0.26, x0 = -0.65, y0 = -0.78;
      for (let r = 0; r < 7; r++) for (let c = 0; c < 2; c++) out.push({ x: x0 + c * s, y: y0 + r * s, gold: false, alpha: 1 });
      for (let r = 0; r < 2; r++) for (let c = 2; c < 6; c++) out.push({ x: x0 + c * s, y: y0 + r * s, gold: false, alpha: 1 });
      for (let r = 3; r < 5; r++) for (let c = 2; c < 5; c++) out.push({ x: x0 + c * s, y: y0 + r * s, gold: true, alpha: 1 });
    }
    return out;
  }
  const dots = SCATTER.map(([x, y]) => ({ x, y, alpha: 1, gold: false }));

  // ── Layers ────────────────────────────────────────────────────────────────────
  const NAMES = ['Assessment', 'Course', 'Library', 'Homework', 'Tutoring'];
  const APART = [[-0.72, -0.62], [0.6, -0.72], [-0.05, -0.08], [-0.66, 0.62], [0.62, 0.5]];
  const ACTIVE = { testing: 0, adaptive: 0, assignments: 3, curriculum: 2, tutor: 4 };
  function layersFor(shape, state) {
    if (shape === 'one-app' && state < 2) return APART.map(([x, y]) => ({ x, y, lift: 0, on: false, alpha: state === 1 ? 0.45 : 1 }));
    const gap = shape === 'one-app' ? 0.15 : shape === 'top' || shape === 'end' ? 0.36 : 0.3;
    return NAMES.map((_, i) => ({ x: 0, y: (i - 2) * gap, lift: ACTIVE[shape] === i ? 0.13 : 0, on: ACTIVE[shape] === i, alpha: 1 }));
  }
  const layers = APART.map(([x, y]) => ({ x, y, lift: 0, on: 0, alpha: 1 }));

  // ── Shared: place, glide, draw ───────────────────────────────────────────────
  const pose = HERO.slice();
  let width = 0, height = 0;
  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth; height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!motion) { step(1, performance.now(), true); }
  }
  function current() {
    let at = MARKS[0];
    if (motion) for (const mark of MARKS) if (mark.el.getBoundingClientRect().top <= window.innerHeight * 0.55) at = mark;
    let target = window.innerWidth <= 900 && !at.tied ? AWAY : at.pose;
    if (at.tied) { target = target.slice(); target[1] += at.el.getBoundingClientRect().top / window.innerHeight; }
    return { shape: at.shape, state: +(at.el.dataset.state || 0), target, tied: at.tied };
  }

  function step(dt, now, snap) {
    const { shape, state, target, tied } = current();
    const k = (speed) => (snap ? 1 : Math.min(1, dt * speed));
    for (let n = 0; n < 4; n++) pose[n] += (target[n] - pose[n]) * k(5);
    if (tied && Math.abs(target[0] - pose[0]) < 0.02) pose[1] = target[1];
    const unit = Math.min(width, height) * 0.3 * pose[2];
    const cx = width * pose[0], cy = height * pose[1];
    ctx.clearRect(0, 0, width, height);
    if (pose[3] < 0.01 || cy - unit * 1.4 > height || cy + unit * 1.4 < 0) return;

    if (which === 'dots') {
      const to = dotsFor(shape, state);
      dots.forEach((dot, i) => {
        const speed = k(5.5 - i * 0.09);
        dot.x += (to[i].x - dot.x) * speed; dot.y += (to[i].y - dot.y) * speed;
        dot.alpha += (to[i].alpha - dot.alpha) * speed; dot.gold = to[i].gold;
        const drift = motion ? Math.sin(now / 1400 + i * 1.7) * 0.012 : 0;
        ctx.globalAlpha = pose[3] * dot.alpha;
        ctx.fillStyle = dot.gold ? ACCENT : BODY;
        ctx.beginPath();
        ctx.arc(cx + dot.x * unit, cy + (dot.y + drift) * unit, unit * 0.078, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      const to = layersFor(shape, state);
      const w = unit * 0.66, d = unit * 0.3, thick = unit * 0.07;
      layers.forEach((plate, i) => {
        const speed = k(5 - i * 0.5);
        plate.x += (to[i].x - plate.x) * speed; plate.y += (to[i].y - plate.y) * speed;
        plate.lift += (to[i].lift - plate.lift) * speed; plate.alpha += (to[i].alpha - plate.alpha) * speed;
        plate.on += ((to[i].on ? 1 : 0) - plate.on) * speed;
      });
      // Lower plates first, so the ones above cover them.
      [...layers.keys()].sort((a, b) => layers[b].y - layers[a].y).forEach((i) => {
        const plate = layers[i];
        const x = cx + plate.x * unit, y = cy + (plate.y - plate.lift) * unit;
        const on = plate.on > 0.5;
        ctx.globalAlpha = pose[3] * plate.alpha;
        ctx.lineJoin = 'round'; ctx.lineWidth = 1;
        ctx.fillStyle = on ? (light ? '#3f2b78' : '#8c7037') : (light ? '#3f2b78' : '#2a1f5a');
        ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x, y + d); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + thick); ctx.lineTo(x, y + d + thick); ctx.lineTo(x - w, y + thick); ctx.closePath(); ctx.fill();
        ctx.fillStyle = on ? ACCENT : (light ? '#6d55b8' : '#5d48b3');
        ctx.strokeStyle = on ? ACCENT : '#8a76d8';
        ctx.beginPath(); ctx.moveTo(x, y - d); ctx.lineTo(x + w, y); ctx.lineTo(x, y + d); ctx.lineTo(x - w, y); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (unit > 150) {
          ctx.fillStyle = on ? ACCENT : MUTED;
          ctx.font = `600 ${Math.round(Math.max(12, unit * 0.058))}px Inter, system-ui, sans-serif`;
          ctx.textBaseline = 'middle';
          ctx.fillText(NAMES[i], x + w + unit * 0.08, y + thick / 2);
        }
      });
    }
    ctx.globalAlpha = 1;
  }

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt, now, false);
  }
  window.addEventListener('resize', resize);
  resize();
  if (motion) requestAnimationFrame(frame);
})();
