// Hemisphere Education — scroll animation and the small demos.
// No libraries. Each pinned "scene" gets a --p custom property (0 to 1) for
// how far the visitor has scrolled through it, and CSS does the rest.
// If the visitor has asked for reduced motion, the page shows every section
// in its finished state and only the Ask buttons still do anything.
(() => {
  const root = document.documentElement;
  const motion = root.classList.contains('motion');
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

  // ── Illustrations are drawn at a fixed size and scaled to fit ──
  const stages = $$('.stage');
  function fitStages() {
    const vh = window.innerHeight;
    const narrow = window.innerWidth <= 900;
    for (const stage of stages) {
      const w = +stage.dataset.w, h = +stage.dataset.h, box = stage.parentElement;
      const maxH = motion ? (narrow ? vh * 0.42 : vh - 190) : Infinity;
      const k = Math.min(1, box.clientWidth / w, maxH / h);
      stage.style.setProperty('--k', k.toFixed(4));
      box.style.height = Math.round(h * k) + 'px';
    }
  }
  fitStages();
  window.addEventListener('resize', fitStages);

  // Stagger indexes for lists that animate in one item at a time.
  for (const list of $$('.seats, .checks')) {
    $$(':scope > i, :scope > li', list).forEach((el, n) => el.style.setProperty('--n', n));
  }

  // ── Ask demo ──
  // Each example is a question the prototype's Ask box understands, with the
  // kind of answer it gives. All of it is sample data.
  const EXAMPLES = [
    {
      lead: ['4 students', ' are below grade level in Word problems.'],
      rows: [['Maya R.', 'Below', '48%'], ['Devon K.', 'Below', '51%'], ['Theo L.', 'Below', '55%'], ['Anya S.', 'Below', '57%']],
    },
    {
      lead: ['2 students', ' have not turned in Homework 12.'],
      rows: [['Jo P.', 'Missing', 'Homework 12'], ['Kai M.', 'Missing', 'Homework 11 and 12']],
    },
    {
      lead: ['Word problems.', ' It has the lowest class average of the four topics.'],
      rows: [['Word problems', 'Weakest', '54%'], ['Inequalities', '', '70%'], ['Graphing', '', '78%'], ['Linear equations', '', '86%']],
    },
    {
      lead: ['Maya R.', ' is at 62% overall, down 12 points over the last four weeks.'],
      rows: [['Word problems', 'Below', '48%'], ['Inequalities', 'At', '64%'], ['Graphing', 'At', '70%']],
    },
  ];
  const askDemo = document.getElementById('ask-demo');
  const askText = document.getElementById('ask-text');
  const askAnswer = document.getElementById('ask-answer');
  const askButtons = $$('#asks button');
  let askTimers = [], askAuto = true, askAt = 0, askVisible = false;

  function showAnswer(example) {
    const lead = askAnswer.querySelector('.a-lead');
    lead.textContent = '';
    const strong = document.createElement('b');
    strong.textContent = example.lead[0];
    lead.append(strong, example.lead[1]);
    const list = askAnswer.querySelector('ul');
    list.textContent = '';
    for (const [name, tag, value] of example.rows) {
      const li = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = name;
      const pill = document.createElement('em');
      pill.textContent = tag;
      if (tag === 'At') pill.className = 'plain';
      if (!tag) pill.hidden = true;
      const figure = document.createElement('b');
      figure.textContent = value;
      li.append(label, pill, figure);
      list.append(li);
    }
  }

  function playAsk(n) {
    askTimers.forEach(clearTimeout);
    askTimers = [];
    askAt = n;
    const question = askButtons[n].textContent;
    askButtons.forEach((b, i) => b.classList.toggle('on', i === n));
    if (!motion) {
      askText.textContent = question;
      showAnswer(EXAMPLES[n]);
      return;
    }
    askDemo.classList.remove('answered');
    askDemo.classList.add('listening');
    askText.textContent = '';
    for (let c = 1; c <= question.length; c++) {
      askTimers.push(setTimeout(() => { askText.textContent = question.slice(0, c); }, 250 + c * 42));
    }
    const spoken = 250 + question.length * 42;
    askTimers.push(setTimeout(() => {
      showAnswer(EXAMPLES[n]);
      askDemo.classList.remove('listening');
      askDemo.classList.add('answered');
    }, spoken + 450));
    askTimers.push(setTimeout(() => {
      if (askAuto && askVisible) playAsk((n + 1) % EXAMPLES.length);
    }, spoken + 6500));
  }
  askButtons.forEach((button, n) => button.addEventListener('click', () => { askAuto = false; playAsk(n); }));

  if (!motion) return;

  // ── Scoring Window: fill the question dots as the visitor scrolls ──
  const sw = document.getElementById('sw');
  const swRows = $$('.sw-row', sw);
  const swDots = $$('.dots i', sw);
  const swMeter = sw.querySelector('.sw-meter');
  const swDone = sw.querySelector('.sw-done');
  let swCount = -1;
  function drawScoring(p) {
    const count = Math.floor(clamp((p - 0.04) / 0.8) * swDots.length + 0.001);
    if (count === swCount) return;
    swCount = count;
    swDots.forEach((dot, n) => dot.classList.toggle('on', n < count));
    let level = '';
    swRows.forEach((row, n) => {
      const finished = count >= (n + 1) * 5;
      row.classList.toggle('started', count > n * 5 || (n === 0 && count === 0));
      row.querySelector('b').classList.toggle('on', finished);
      if (finished) level = row.dataset.l;
    });
    swMeter.dataset.l = level;
    swDone.classList.toggle('on', count >= swDots.length);
  }

  // ── Scene progress ──
  const scenes = $$('[data-scene]').map((el) => ({
    el,
    steps: (el.dataset.steps || '').split(',').filter(Boolean).map(Number),
    p: -1,
    step: -1,
  }));

  let queued = false;
  function frame() {
    queued = false;
    const vh = window.innerHeight;
    for (const s of scenes) {
      const r = s.el.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, r.height - vh));
      if (Math.abs(p - s.p) < 0.0005) continue;
      s.p = p;
      s.el.style.setProperty('--p', p.toFixed(4));
      if (s.steps.length) {
        let step = 0;
        s.steps.forEach((at, n) => { if (p >= at) step = n; });
        if (step !== s.step) { s.step = step; s.el.dataset.step = step; }
      }
      if (s.el.id === 'adapts') drawScoring(p);
    }
  }
  function queue() {
    if (!queued) { queued = true; requestAnimationFrame(frame); }
  }
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  frame();

  // ── Fade sections in as they arrive ──
  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('in');
      seen.unobserve(entry.target);
      const counter = entry.target.querySelector('[data-count]');
      if (counter) runCount(counter);
    }
  }, { threshold: 0.01, rootMargin: '0px 0px 12% 0px' });
  $$('.reveal').forEach((el) => seen.observe(el));

  // The Ask demo plays while it is on screen and stops when it is not.
  askDemo.classList.remove('answered');
  new IntersectionObserver(([entry]) => {
    const was = askVisible;
    askVisible = entry.isIntersecting;
    if (askVisible && !was && askAuto) playAsk(askAt);
  }, { threshold: 0.4 }).observe(askDemo);

  // ── Numbers count up (or down to zero) ──
  function runCount(el) {
    const to = +el.dataset.count;
    const from = el.dataset.from ? +el.dataset.from : 0;
    const start = performance.now(), length = 1100;
    el.textContent = from;
    (function tick(now) {
      const t = clamp((now - start) / length);
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(tick);
    })(start);
  }
})();

// ── Animations on or off ──
// The page starts still on a device that asks for less motion. Many school
// computers ask for that as a blanket setting, so the visitor can choose here.
// The choice is remembered in this browser.
(() => {
  const on = document.documentElement.classList.contains('motion');
  const asksForLess = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const button of document.querySelectorAll('[data-motion-switch]')) {
    // In the header the switch only shows while animations are off. The footer always has it.
    if (button.dataset.motionSwitch === 'header' && on) continue;
    button.hidden = false;
    button.textContent = on ? 'Turn off animations' : 'Turn on animations';
    button.setAttribute('aria-pressed', String(on));
    if (!on && asksForLess) button.title = 'This device asks websites for less motion, so the page is showing its still version.';
    button.addEventListener('click', () => {
      const next = on ? 'off' : 'on';
      let saved = true;
      try { localStorage.setItem('he-motion', next); } catch (error) { saved = false; }
      window.scrollTo(0, 0);
      // If this browser will not remember the choice, carry it in the address instead.
      if (saved) location.replace(location.pathname + location.hash);
      else location.replace(`${location.pathname}?motion=${next}`);
    });
  }
})();
