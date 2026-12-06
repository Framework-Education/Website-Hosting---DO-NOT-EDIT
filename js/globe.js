// The globe: the one element that runs the length of the page.
// It is built as a framework. Ribs of latitude and longitude make the frame, and
// the spaces between them are panels. Under the headline about a quarter of the
// panels are in place. As the visitor scrolls, the globe turns and more panels are
// fitted, a few of them in gold, until by the end of the page the frame is full.
// Under the headline and at the end it is a large dome along the bottom of the
// window; in between it sits lower and fainter, behind the page.
// Drawn on a 2D canvas with flat faces: no libraries, no images, no glow.
// Without animation it is drawn once, under the headline, and does not move.
(() => {
  const canvas = document.getElementById('globe');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const motion = document.documentElement.classList.contains('motion');

  const BANDS = 16, SLICES = 32, STEP = Math.PI / BANDS;      // a rib every 11.25 degrees
  const RIB = '59, 42, 120';                                  // ink purple, as r, g, b
  const BODY = [[143, 122, 224], [74, 52, 150]];              // a panel in light, in shade
  const GOLD = [[236, 200, 110], [176, 134, 40]];
  const LIGHT = { x: -0.5, y: 0.62, z: 0.6 };

  // Where it sits: [x, y, radius, strength]. x and y are fractions of the window,
  // radius is a fraction of its height.
  const wide = () => window.innerWidth > 900;
  const POSES = {
    top: () => (wide() ? [0.5, 1.44, 0.8, 1] : [0.5, 1.2, 0.44, 1]),
    rest: () => (wide() ? [0.5, 1.8, 0.92, 0.42] : [0.5, 1.5, 0.6, 0.3]),
    contact: () => (wide() ? [0.5, 1.36, 0.8, 1] : [0.5, 1.16, 0.44, 1]),
  };
  const marks = [['top', 'top'], ['numbers', 'rest'], ['contact', 'contact']]
    .map(([id, pose]) => ({ el: document.getElementById(id), pose })).filter((mark) => mark.el);

  // Each panel has a fixed place in the order they are fitted.
  let seed = 23;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const panels = [];
  for (let band = 0; band < BANDS; band++) for (let slice = 0; slice < SLICES; slice++) {
    panels.push({ band, slice, order: random(), gold: random() < 0.07, shown: 0 });
  }

  let width = 0, height = 0;
  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth; height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!motion) still();
  }

  function target() {
    const vh = window.innerHeight;
    let at = 0;
    marks.forEach((mark, n) => { if (mark.el.getBoundingClientRect().top <= vh) at = n; });
    const to = POSES[marks[at].pose]();
    if (at === 0) return to;
    const from = POSES[marks[at - 1].pose]();
    let t = Math.min(1, Math.max(0, 1 - marks[at].el.getBoundingClientRect().top / vh));
    t = t * t * (3 - 2 * t);
    return from.map((v, n) => v + (to[n] - v) * t);
  }

  const mix = (pair, t) => `rgb(${pair[1].map((dark, n) => Math.round(dark + (pair[0][n] - dark) * t)).join(', ')})`;

  function draw(pose, spin, alphaOf) {
    const cx = width * pose[0], cy = height * pose[1], r = height * pose[2], strength = pose[3];
    ctx.clearRect(0, 0, width, height);
    if (strength < 0.01 || cy - r > height) return;

    // Lay the axis well over to one side, so the dome shows the even grid of the
    // middle bands and not the pole where the ribs meet, then spin about it.
    const a = -0.22, b = -1.12;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cs = Math.cos(spin), ss = Math.sin(spin);
    const place = (lat, lon) => {
      const x0 = Math.cos(lat) * Math.sin(lon), y0 = Math.sin(lat), z0 = Math.cos(lat) * Math.cos(lon);
      const x1 = x0 * cs + z0 * ss, z1 = -x0 * ss + z0 * cs;          // spin
      const x2 = x1 * cb - y0 * sb, y2 = x1 * sb + y0 * cb;           // lean
      return [x2, y2 * ca - z1 * sa, y2 * sa + z1 * ca];              // tip forward
    };
    const X = (v) => cx + v[0] * r, Y = (v) => cy - v[1] * r;

    // A faint disc, so the globe reads as a solid thing even where no panel is fitted.
    ctx.fillStyle = `rgba(${RIB}, ${0.045 * strength})`;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();

    const corners = [];
    for (let band = 0; band <= BANDS; band++) {
      corners.push([]);
      for (let slice = 0; slice <= SLICES; slice++) corners[band].push(place(-Math.PI / 2 + band * STEP, slice * STEP));
    }

    // Panels: the far side first and fainter, then the near side.
    for (const near of [false, true]) {
      for (const panel of panels) {
        const shown = alphaOf(panel);
        if (shown < 0.01) continue;
        const q = [corners[panel.band][panel.slice], corners[panel.band][panel.slice + 1], corners[panel.band + 1][panel.slice + 1], corners[panel.band + 1][panel.slice]];
        const n = [0, 1, 2].map((k) => (q[0][k] + q[1][k] + q[2][k] + q[3][k]) / 4);
        if ((n[2] > 0) !== near || n[1] * r < cy - height - r * 0.1) continue;
        const lit = Math.max(0, Math.min(1, 0.25 + 0.85 * (n[0] * LIGHT.x + n[1] * LIGHT.y + n[2] * LIGHT.z)));
        ctx.globalAlpha = strength * shown * (near ? 1 : 0.14);
        ctx.fillStyle = mix(panel.gold ? GOLD : BODY, near ? lit : 0.2);
        ctx.beginPath();
        ctx.moveTo(X(q[0]), Y(q[0])); ctx.lineTo(X(q[1]), Y(q[1])); ctx.lineTo(X(q[2]), Y(q[2])); ctx.lineTo(X(q[3]), Y(q[3]));
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Ribs: far side faint, near side firm.
    ctx.lineWidth = Math.max(1, r / 520);
    for (const near of [false, true]) {
      ctx.strokeStyle = `rgba(${RIB}, ${(near ? 0.5 : 0.13) * strength})`;
      ctx.beginPath();
      const rib = (from, to) => { if ((from[2] + to[2] > 0) === near) { ctx.moveTo(X(from), Y(from)); ctx.lineTo(X(to), Y(to)); } };
      for (let band = 0; band <= BANDS; band++) for (let slice = 0; slice < SLICES; slice++) {
        if (band > 0 && band < BANDS) rib(corners[band][slice], corners[band][slice + 1]);
        if (band < BANDS) rib(corners[band][slice], corners[band + 1][slice]);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = `rgba(${RIB}, ${0.75 * strength})`;
    ctx.lineWidth = Math.max(1.25, r / 380);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();

    // The gold point beside it, as in the logo.
    ctx.globalAlpha = strength;
    ctx.fillStyle = mix(GOLD, 0.8);
    ctx.beginPath(); ctx.arc(cx + r * 0.69, cy - r * 0.9, Math.max(4, r * 0.02), 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // How much of the frame is filled: about a quarter at the top of the page, all of it at the end.
  const filled = () => {
    const room = document.documentElement.scrollHeight - window.innerHeight;
    return 0.26 + 0.74 * Math.min(1, Math.max(0, window.scrollY / Math.max(1, room)));
  };

  function still() {
    draw(POSES.top(), 0.5, (panel) => (panel.order < 0.5 ? 1 : 0));
  }

  const now = target().slice();
  let spin = 0, idle = 0, last = performance.now();
  function frame(time) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(0.05, (time - last) / 1000);
    last = time;
    const want = target();
    for (let n = 0; n < now.length; n++) now[n] += (want[n] - now[n]) * Math.min(1, dt * 7);
    idle += dt * 0.04;
    spin += (window.scrollY * 0.0011 - spin) * Math.min(1, dt * 6);
    const level = filled();
    draw(now, spin + idle + 0.5, (panel) => {
      panel.shown += ((panel.order < level ? 1 : 0) - panel.shown) * Math.min(1, dt * 5);
      return panel.shown;
    });
  }

  window.addEventListener('resize', resize);
  resize();
  if (motion) requestAnimationFrame(frame);
})();
