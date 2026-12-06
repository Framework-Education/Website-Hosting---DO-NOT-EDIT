// Framework Education — how the page behaves.
// 0. "Show animation" switches between the animated page and a plain scrolling one.
// 1. Stories. A section marked data-story is pinned to the window while the visitor
//    scrolls through it. How far through they are picks which claim shows on the left
//    and which state the panel on the right is in. Inside the panel, an element with
//    data-from="2" shows from the third claim on, and data-until="1" shows up to the
//    second. On a narrow screen, or when the visitor's device asks for reduced motion,
//    nothing is pinned: the claims are stacked and the panel shows its last state.
// 2. Things marked .reveal fade up into place as they come on screen.
// 3. The numbers count up once.
// 4. Ask: the example buttons swap the question and its answer.
// How a change looks is decided in css/site.css. No libraries.
(() => {
  const motion = document.documentElement.classList.contains('motion');
  const wide = window.matchMedia('(min-width: 901px)');
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

  // ── Stories ──
  const stories = $$('[data-story]').map((el) => ({
    el, steps: $$('.step', el), parts: $$('[data-from], [data-until]', el), state: -1,
  }));
  for (const row of $$('.sw-row p')) $$('i', row).forEach((dot, n) => dot.style.setProperty('--n', n));

  function show(story, state, all) {
    story.steps.forEach((step, n) => step.classList.toggle('on', all || n === state));
    if (state === story.state) return;
    story.state = state;
    story.el.dataset.state = state;
    for (const part of story.parts) {
      const early = part.dataset.from !== undefined && state < +part.dataset.from;
      const late = part.dataset.until !== undefined && state > +part.dataset.until;
      part.classList.toggle('off', early || late);
    }
  }

  let queued = false;
  function update() {
    queued = false;
    const pinned = motion && wide.matches;
    for (const story of stories) {
      const last = story.steps.length - 1;
      if (!pinned) { show(story, last, true); continue; }
      const box = story.el.getBoundingClientRect();
      const through = clamp(-box.top / Math.max(1, box.height - window.innerHeight));
      show(story, Math.min(last, Math.floor(through * story.steps.length)), false);
    }
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };

  // ── Panels are sized to the window ──
  // A panel is drawn 760px wide and then scaled: up on a large display, down on a
  // small one. In a pinned section it is also kept short enough to sit under its
  // claim without leaving the window.
  function fit() {
    const panels = $$('.sticky, .evidence > .product');
    if (!wide.matches) { panels.forEach((panel) => panel.style.removeProperty('--fit')); return; }
    const byWidth = Math.min(1.7, Math.max(0.7, window.innerWidth / 1280));
    for (const panel of panels) {
      let scale = byWidth;
      const story = panel.closest('[data-story]');
      if (story && motion) {
        panel.style.setProperty('--fit', '1');
        const natural = panel.getBoundingClientRect().height;
        const room = window.innerHeight - 56 - story.querySelector('.claim').offsetHeight - 96;
        scale = Math.max(0.45, Math.min(byWidth, room / natural));
      }
      panel.style.setProperty('--fit', scale.toFixed(3));
    }
  }

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', () => { fit(); queue(); });
  fit();
  update();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

  // ── Show animation ──
  // The box switches between the animated page and a plain scrolling one, and the
  // choice is remembered. The page reloads so everything starts in the right state.
  for (const box of $$('[data-motion-switch]')) {
    box.checked = motion;
    box.addEventListener('change', () => {
      try { localStorage.setItem('fw-motion', box.checked ? 'on' : 'off'); } catch (e) {}
      window.scrollTo(0, 0);
      location.reload();
    });
  }

  // ── Reveal and count ──
  function count(el) {
    const to = +el.dataset.count, from = +(el.dataset.from || 0), started = performance.now();
    (function tick(now) {
      const t = clamp((now - started) / 1100);
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(tick);
    })(started);
  }
  if (motion && 'IntersectionObserver' in window) {
    const seen = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('in');
        seen.unobserve(entry.target);
        const number = entry.target.querySelector('[data-count]');
        if (number) count(number);
      }
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    $$('.reveal').forEach((el) => seen.observe(el));
  } else {
    $$('.reveal').forEach((el) => el.classList.add('in'));
  }

  // ── Ask ──
  // Each example is a question the prototype's Ask box understands, with the kind of
  // answer it gives. All of it is sample data.
  const EXAMPLES = [
    { lead: ['4 students', ' are below grade level in Word problems.'],
      rows: [['Maya R.', 'Below', '48%'], ['Devon K.', 'Below', '51%'], ['Theo L.', 'Below', '55%'], ['Anya S.', 'Below', '57%']] },
    { lead: ['2 students', ' have not turned in Homework 12.'],
      rows: [['Jo P.', 'Missing', 'Homework 12'], ['Kai M.', 'Missing', 'Homework 11 and 12']] },
    { lead: ['Word problems.', ' It has the lowest class average of the four topics.'],
      rows: [['Word problems', 'Weakest', '54%'], ['Inequalities', '', '70%'], ['Graphing', '', '78%'], ['Linear equations', '', '86%']] },
    { lead: ['Maya R.', ' is at 62% overall, down 12 points over the last four weeks.'],
      rows: [['Word problems', 'Below', '48%'], ['Inequalities', 'At', '64%'], ['Graphing', 'At', '70%']] },
  ];
  const buttons = $$('#asks button');
  const question = document.getElementById('ask-text');
  const answer = document.getElementById('ask-answer');
  let timers = [];

  function fill(example) {
    const lead = answer.querySelector('.ask-lead');
    lead.textContent = '';
    const strong = document.createElement('b');
    strong.textContent = example.lead[0];
    lead.append(strong, example.lead[1]);
    const list = answer.querySelector('ul');
    list.textContent = '';
    example.rows.forEach(([name, tag, value], n) => {
      const li = document.createElement('li');
      li.style.setProperty('--n', n);
      const label = document.createElement('span');
      label.textContent = name;
      li.append(label);
      if (tag) {
        const pill = document.createElement('em');
        pill.textContent = tag;
        if (tag === 'At') pill.className = 'plain';
        li.append(pill);
      }
      const figure = document.createElement('b');
      figure.textContent = value;
      li.append(figure);
      list.append(li);
    });
  }

  buttons.forEach((button, n) => button.addEventListener('click', () => {
    timers.forEach(clearTimeout);
    timers = [];
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    const text = button.textContent;
    if (!motion) { question.textContent = text; fill(EXAMPLES[n]); return; }
    // The question is typed out, then the answer arrives.
    answer.classList.add('waiting');
    question.textContent = '';
    for (let c = 1; c <= text.length; c++) timers.push(setTimeout(() => { question.textContent = text.slice(0, c); }, c * 24));
    timers.push(setTimeout(() => { fill(EXAMPLES[n]); answer.classList.remove('waiting'); }, text.length * 24 + 260));
  }));
})();
