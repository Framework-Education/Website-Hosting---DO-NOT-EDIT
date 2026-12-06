// Framework Education — how the page behaves. No libraries.
// 1. Stories. A section marked data-story is pinned to the window while the visitor
//    scrolls through it. How far through they are picks which claim shows on the left
//    and which state the element on the right is in. Inside the element, data-from="2"
//    means "from the third claim on" and data-until="1" means "up to the second".
//    Without animation, or on a narrow screen, nothing is pinned: the claims are
//    stacked and the element shows its last state.
// 2. Elements are drawn at a fixed width and scaled to the largest size that fits.
// 3. Things marked .reveal fade up as they arrive, and the numbers count up once.
// 4. The header: which section you are in, the Animation switch, light and dark.
// 5. Ask: the voice demo plays one question per claim as you scroll; the buttons choose one.
// How a change looks is decided in css/site.css.
(() => {
  const root = document.documentElement;
  const motion = root.classList.contains('motion');
  const wide = window.matchMedia('(min-width: 901px)');
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

  // ── 1. Stories ──
  const stories = $$('[data-story]').map((el) => ({ el, steps: $$('.step', el), parts: $$('[data-from], [data-until]', el), state: -1 }));
  for (const list of $$('.sw-row p, .checks, .week, .seats, .f-col .rows, .trio, .rules, .faq, .standards ul, .compare tbody, #tutor .p-body')) $$(':scope > *, :scope b', list).forEach((item, n) => item.style.setProperty('--n', n));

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
    if (story.el.id === 'ask' && !all) askAt(state);
  }
  // Filled in further down: in the Ask section, each claim plays its own question.
  let askAt = () => {};

  // ── 4. Header: where you are ──
  const bar = document.querySelector('.bar');
  const links = $$('.bar nav a').map((a) => ({ a, section: document.querySelector(a.getAttribute('href')) })).filter((link) => link.section);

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
    bar.classList.toggle('scrolled', window.scrollY > 8);
    let here = null;
    for (const link of links) if (link.section.getBoundingClientRect().top <= window.innerHeight * 0.4) here = link;
    for (const link of links) link.a.classList.toggle('here', link === here);
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };

  // ── 2. Elements are scaled to fit ──
  // Each element has a width it was drawn for. It is scaled to fill its column, and
  // in a pinned section it is also kept short enough to stay inside the window.
  const NARROW = { 'one-app': 640, testing: 560, adaptive: 520, assignments: 480, curriculum: 420, ask: 440, 'tutor-section': 400, also: 380 };
  function fit() {
    for (const panel of $$('.sticky')) {
      const section = panel.closest('section');
      const drawn = wide.matches ? +panel.dataset.w : (NARROW[section.id] || +panel.dataset.w);
      const column = panel.parentElement.clientWidth;
      panel.style.setProperty('--w', drawn);
      let scale = Math.min(column / drawn, wide.matches ? 1.9 : 1);
      if (wide.matches && motion && section.hasAttribute('data-story')) {
        panel.style.setProperty('--fit', '1');
        scale = Math.min(scale, (window.innerHeight - 68 - 40) / panel.getBoundingClientRect().height);
      }
      panel.style.setProperty('--fit', Math.max(0.3, scale).toFixed(3));
    }
  }

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', () => { fit(); queue(); });
  fit();
  update();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

  // ── 3. Reveal and count ──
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
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    $$('.reveal').forEach((el) => seen.observe(el));
  } else {
    $$('.reveal').forEach((el) => el.classList.add('in'));
  }

  // ── 4. Header: the two switches ──
  // Both reload the page, so everything starts again in the right state.
  for (const box of $$('[data-motion-switch]')) {
    box.checked = motion;
    box.addEventListener('change', () => {
      try { localStorage.setItem('fw-motion', box.checked ? 'on' : 'off'); } catch (e) {}
      window.scrollTo(0, 0);
      location.reload();
    });
  }
  const dark = root.dataset.theme === 'dark';
  for (const button of $$('[data-theme-switch]')) {
    button.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    button.title = dark ? 'Light mode' : 'Dark mode';
    button.querySelector('use').setAttribute('href', dark ? '#i-sun' : '#i-moon');
    button.addEventListener('click', () => {
      try { localStorage.setItem('fw-theme', dark ? 'light' : 'dark'); } catch (e) {}
      location.reload();
    });
  }

  // ── 5. Ask ──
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
      rows: [['Word problems', 'Below', '48%'], ['Inequalities', '', '64%'], ['Graphing', '', '70%']] },
  ];
  const voice = document.getElementById('voice');
  const heard = document.getElementById('ask-text');
  const answer = document.getElementById('ask-answer');
  const buttons = $$('#asks button');
  let timers = [], at = 0, visible = false, played = false;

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
        pill.className = 'warn';
        pill.textContent = tag;
        li.append(pill);
      }
      const figure = document.createElement('b');
      figure.textContent = value;
      li.append(figure);
      list.append(li);
    });
  }

  function play(n) {
    timers.forEach(clearTimeout);
    timers = [];
    at = n;
    const text = buttons[n].textContent;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
    if (!motion) { heard.textContent = text; fill(EXAMPLES[n]); return; }
    // The mic listens while the question is spoken, then the answer arrives.
    voice.classList.remove('answered');
    voice.classList.add('listening');
    heard.textContent = '';
    for (let c = 1; c <= text.length; c++) timers.push(setTimeout(() => { heard.textContent = text.slice(0, c); }, 250 + c * 42));
    const spoken = 250 + text.length * 42;
    timers.push(setTimeout(() => { fill(EXAMPLES[n]); voice.classList.remove('listening'); voice.classList.add('answered'); }, spoken + 450));
  }
  buttons.forEach((button, n) => button.addEventListener('click', () => play(n)));
  // Scrolling through the pinned Ask section plays one question per claim. The first
  // one waits until the demo is actually on screen.
  askAt = (state) => {
    at = state;
    if (visible) { played = true; play(state); }
  };
  if (motion && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !played) { played = true; play(at); }
    }, { threshold: 0.4 }).observe(voice);
  }
})();
