// Framework Education — how the page behaves. No libraries.
// 1. Stories. A section marked data-story is pinned to the window while the visitor
//    scrolls through it. How far through they are picks which claim shows on the left
//    and which state the element on the right is in. Inside the element, data-from="2"
//    means "from the third claim on" and data-until="1" means "up to the second".
//    A fraction places a part inside a claim: data-from="1.5" is halfway through the
//    second. So the parts of an element arrive one at a time as the visitor scrolls,
//    and leave again when they scroll back. The same number is given to the stylesheet
//    as --at, for the few things that are drawn by the scroll directly.
//    Without animation, or on a narrow screen, nothing is pinned: the claims are
//    stacked and the element shows its last state.
// 2. Elements are drawn at a fixed width and scaled to the largest size that fits.
// 3. Things marked .reveal fade up as they arrive, and the numbers count up once.
//    In the sections after the stories the text holds still while the element scrolls past (CSS).
// 4. The header: which section you are in, and light or dark. Whether the page moves at
//    all is the device's own reduced-motion setting; there is no switch on the page.
//    On the scrolling page the sections are listed down the left side in groups, with a Next button.
//    A link to a section goes straight there instead of scrolling through everything between.
// 5. Ask: while the section is pinned, the question is typed as you scroll and the
//    answer follows it. The buttons play one on their own. The tutor (js/tutor.js)
//    is played by the scroll in the same way.
// How a change looks is decided in css/site.css.
(() => {
  const root = document.documentElement;
  let motion = root.classList.contains('motion');
  const wide = window.matchMedia('(min-width: 901px)');
  const pinned = () => motion && wide.matches;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  // How a pinned section spends its scroll. The first claim holds for LEAD of it as the
  // section arrives, the last for TAIL before it lets go; the claims share the rest.
  // Without this the first claim is already changing as it pins and the last is cut off.
  const LEAD = 0.06, TAIL = 0.1;
  const atOf = (progress, steps) => clamp((progress - LEAD) / (1 - LEAD - TAIL)) * steps;
  const progressOf = (at, steps) => LEAD + (at / steps) * (1 - LEAD - TAIL);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

  // ── 1. Stories ── (each claim is labelled "2 of 5" in CSS from data-count)
  $$('[data-story]').forEach((el) => { const steps = $$('.step', el); steps.forEach((s, k) => { s.dataset.count = `${k + 1} of ${steps.length}`; }); });
  // Each claim's line is shown word by word as it arrives (CSS, .w with --i), at about reading
  // pace. readUntil is when the line on screen will be whole: until then a scroll onward waits.
  for (const p of $$('[data-story] .step p')) {
    const words = p.textContent.trim().split(/\s+/);
    p.textContent = '';
    words.forEach((word, i) => {
      const w = document.createElement('span');
      w.className = 'w';
      w.style.setProperty('--i', i);
      w.textContent = word;
      p.append(w, i < words.length - 1 ? ' ' : '');
    });
    p.closest('.step').dataset.words = words.length;
  }
  let readUntil = 0;
  // A whole number in data-until means "to the end of that claim".
  const stories = $$('[data-story]').map((el) => ({
    el, steps: $$('.step', el), state: -1, at: -1,
    parts: $$('[data-from], [data-until]', el).map((part) => {
      const until = part.dataset.until === undefined ? Infinity : +part.dataset.until;
      return { el: part, from: part.dataset.from === undefined ? -Infinity : +part.dataset.from, until: Number.isInteger(until) ? until + 1 : until, off: null };
    }),
  }));

  // "at" counts claims: 2.5 is halfway through the third.
  function show(story, at, all) {
    const state = Math.min(story.steps.length - 1, Math.floor(at));
    story.steps.forEach((step, n) => step.classList.toggle('on', all || n === state));
    if (at === story.at) return;
    story.at = at;
    story.el.style.setProperty('--at', at.toFixed(3));
    if (state !== story.state) {
      if (story.state >= 0 || state > 0) readUntil = performance.now() + 500 + (+story.steps[state].dataset.words || 0) * 70;
      story.state = state; story.el.dataset.state = state;
    }
    for (const part of story.parts) {
      const off = at < part.from || at >= part.until;
      if (off !== part.off) { part.off = off; part.el.classList.toggle('off', off); }
    }
  }
  // Two elements are played by the scroll in more detail. Ask is filled in further down.
  let askScroll = () => {};
  const tutor = window.fwTutor || { scroll() {}, rest() {} };


  // ── 4. Header: where you are ──
  const bar = document.querySelector('.bar');
  const links = $$('.bar nav a, .rail a').filter((a) => a.getAttribute('href').startsWith('#'))
    .map((a) => ({ a, section: document.getElementById(a.getAttribute('href').slice(1)) })).filter((link) => link.section);
  const rail = document.querySelector('.rail');
  const nextButton = document.querySelector('[data-next]');
  let nextLink = null;

  // ── The last screen: the contact page and the footer together ──
  // The footer is measured into --foot, and the contact page fills what is left of the window.
  const foot = document.querySelector('.foot');
  // A held section stops centred below the header, or, if it is taller than that, with its foot
  // just above the bottom of the window.
  const holds = $$('.section.hold > .grid');
  const measureFoot = () => {
    if (foot) root.style.setProperty('--foot', `${foot.offsetHeight}px`);
    for (const g of holds) {
      const h = g.offsetHeight, room = window.innerHeight - 68;
      g.style.setProperty('--hold-top', `${Math.round(h <= room ? 68 + (room - h) / 2 : window.innerHeight - h - 24)}px`);
    }
  };
  // Stops. Every claim of a pinned section, and each held section, is a stop. One wheel or
  // trackpad gesture can carry the page to the next stop and no further: it glides there and
  // holds until that gesture is over, so a hard flick can't carry the page past words nobody
  // has read. Between stops scrolling is ordinary. Keys, the scrollbar and touch are untouched.
  function stopsNow() {
    const list = [];
    for (const story of stories) {
      const top = window.scrollY + story.el.getBoundingClientRect().top, run = story.el.offsetHeight - window.innerHeight;
      story.steps.forEach((_, k) => list.push(top + run * progressOf(k + 0.5, story.steps.length)));
    }
    for (const g of holds) {
      const section = g.parentElement, holdTop = parseFloat(g.style.getPropertyValue('--hold-top')) || 68;
      list.push(window.scrollY + section.getBoundingClientRect().top + parseFloat(getComputedStyle(section).paddingTop) - holdTop + window.innerHeight * 0.15);
    }
    return list.map(Math.round);
  }
  let lastWheel = 0, held = false, heldAt = 0, aim = 0;
  window.addEventListener('wheel', (e) => {
    if (!pinned() || e.ctrlKey || !root.classList.contains('tour')) return;
    const now = performance.now(), quiet = now - lastWheel;
    lastWheel = now;
    if (quiet > 180 && now - heldAt > 550) { held = false; aim = window.scrollY; }
    if (held) { e.preventDefault(); return; }
    // Onward waits until the line on screen has finished appearing. Going back never waits.
    if (e.deltaY > 0 && now < readUntil && stories.some((s) => { const b = s.el.getBoundingClientRect(); return b.top <= 1 && b.bottom >= window.innerHeight - 1; })) { e.preventDefault(); return; }
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);
    if (!delta) return;
    const from = aim, to = from + delta;
    const ahead = stopsNow().filter((s) => (delta > 0 ? s > from + 1 && s <= to : s < from - 1 && s >= to));
    if (!ahead.length) { aim = Math.max(0, Math.min(root.scrollHeight - window.innerHeight, to)); return; }
    const goal = delta > 0 ? Math.min(...ahead) : Math.max(...ahead);
    e.preventDefault();
    held = true; heldAt = now; aim = goal;
    const was = window.scrollY;
    window.scrollTo({ top: goal, behavior: motion ? 'smooth' : 'instant' });
    // If the glide never starts (a tab drawing no frames), go there directly: never stuck.
    setTimeout(() => { if (Math.abs(window.scrollY - was) < 2 && Math.abs(goal - was) > 2) window.scrollTo({ top: goal, behavior: 'instant' }); }, 650);
  }, { passive: false });
  measureFoot();
  // Once the footer comes into view the header slides away, and a button takes the visitor
  // back to the top, where the header comes back.
  const toTop = document.createElement('button');
  toTop.type = 'button';
  toTop.className = 'to-top';
  toTop.hidden = true;
  toTop.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>Scroll up';
  toTop.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: motion ? 'smooth' : 'instant' });
    history.replaceState(null, '', location.pathname + location.search);
  });
  document.body.append(toTop);

  // Questions that open: opening one closes the others in the same list.
  for (const item of $$('details')) {
    item.addEventListener('toggle', () => {
      if (!item.open) return;
      for (const other of item.parentElement.querySelectorAll(':scope > details[open]')) if (other !== item) other.open = false;
    });
  }

  // Anything that scrolls inside an element (the tutor's conversation) hides its scrollbar and gets
  // the same thin yellow bar instead, filling as it scrolls. Hidden while there is nothing to scroll.
  for (const box of $$('.p-talk')) {
    const wrap = document.createElement('div');
    wrap.className = 'scroller';
    box.before(wrap);
    const ybar = document.createElement('span');
    ybar.className = 'ybar';
    ybar.setAttribute('aria-hidden', 'true');
    ybar.innerHTML = '<i></i>';
    wrap.append(box, ybar);
    const draw = () => {
      const room = box.scrollHeight - box.clientHeight;
      ybar.hidden = room < 2;
      ybar.style.setProperty('--p', room < 2 ? 0 : (box.scrollTop / room).toFixed(3));
    };
    box.addEventListener('scroll', draw, { passive: true });
    new MutationObserver(() => requestAnimationFrame(draw)).observe(box, { childList: true, subtree: true });
    window.addEventListener('resize', draw);
    draw();
  }
  const atFoot = () => !!foot && foot.getBoundingClientRect().top < window.innerHeight - 4;

  // ── How it works: the arrow down, and the progress line ──
  // The line is not even. Each section moves it at its own pace per pixel scrolled: the long
  // pinned stories quickly, the title screen normally, and the plain sections at the end slowly,
  // so the end of the page takes up only a short stretch of the line.
  const cue = document.querySelector('[data-cue]');
  const progress = document.querySelector('[data-progress]');
  const PACE = { story: 1.3, title: 1, plain: 0.6 };
  let spans = [], total = 1, measuredFor = '';
  function measureProgress() {
    if (!progress) return;
    measuredFor = `${root.scrollHeight}x${window.innerHeight}`;
    const max = Math.max(1, root.scrollHeight - window.innerHeight);
    const secs = $$('main > section');
    const starts = secs.map((s, n) => (n === 0 ? 0 : Math.min(max, window.scrollY + s.getBoundingClientRect().top)));
    let sum = 0;
    spans = secs.map((s, n) => {
      const start = starts[n], end = n + 1 < secs.length ? starts[n + 1] : max;
      const pace = s.hasAttribute('data-story') ? PACE.story : n === 0 ? PACE.title : PACE.plain;
      const span = { el: s, start, end, from: sum, weight: Math.max(0, end - start) * pace };
      sum += span.weight;
      return span;
    });
    total = Math.max(1, sum);
  }
  function drawProgress() {
    if (!progress) return;
    // The page changes height as fonts and elements settle; measure again so the bar never stalls.
    if (measuredFor !== `${root.scrollHeight}x${window.innerHeight}`) measureProgress();
    if (!spans.length) return;
    const y = window.scrollY;
    let p = 1;
    for (const span of spans) {
      if (y < span.end || span === spans[spans.length - 1]) {
        p = (span.from + clamp((y - span.start) / Math.max(1, span.end - span.start)) * span.weight) / total;
        break;
      }
    }
    progress.style.setProperty('--p', p.toFixed(4));
  }

  let queued = false;
  function update() {
    queued = false;
    drawProgress();
    if (cue) cue.classList.toggle('gone', window.scrollY > 40);
    const pin = pinned();
    for (const story of stories) {
      const last = story.steps.length - 1;
      if (!pin) { show(story, story.steps.length, true); continue; }
      const box = story.el.getBoundingClientRect();
      const at = atOf(clamp(-box.top / Math.max(1, box.height - window.innerHeight)), story.steps.length);
      const state = Math.min(last, Math.floor(at));
      show(story, at, false);
      // For these two: which claim is on screen (-1 when the section is not). Each claim then plays
      // on a clock, at reading speed, however fast the page got there.
      const shown = box.top < window.innerHeight * 0.5 && box.bottom > window.innerHeight * 0.5 ? state : -1;
      if (story.el.id === 'ask') askScroll(shown);
      if (story.el.id === 'tutor-section') tutor.scroll(shown);
    }
    bar.classList.toggle('scrolled', window.scrollY > 8);
    const end = atFoot();
    toTop.hidden = !end;
    if (rail) rail.classList.toggle('away', end);
    let here = null;
    for (const link of links) if (link.section.getBoundingClientRect().top <= window.innerHeight * 0.4) here = link;
    for (const link of links) link.a.classList.toggle('here', link === here);
    if (rail) {
      // Each name grows as its part of the page comes up, and shrinks as the next one takes over.
      // "pos" counts groups: 2.5 is halfway through the third.
      const mark = window.innerHeight * 0.4, own = here ? links.indexOf(here) : -1;
      let pos = -0.5;
      if (own >= 0) {
        const start = here.section.getBoundingClientRect().top, after = links[own + 1];
        const end = after ? after.section.getBoundingClientRect().top : start + here.section.offsetHeight;
        pos = own + clamp((mark - start) / Math.max(1, end - start));
      }
      // Inside its part a name stays at full size. Only near the edge between two parts do they
      // trade places: one shrinks and fades as the other grows. EDGE is how much of a part that takes.
      const EDGE = 0.12, ease = (v) => v * v * (3 - 2 * v);
      links.forEach((link, n) => {
        const rise = clamp((pos - (n - EDGE)) / (2 * EDGE)), fall = clamp((n + 1 + EDGE - pos) / (2 * EDGE));
        link.a.style.setProperty('--near', ease(Math.min(rise, fall)).toFixed(3));
      });
      // Before the first section, Next goes to it.
      nextLink = links[here ? links.indexOf(here) + 1 : 0] || null;
      nextButton.hidden = !nextLink;
      if (nextLink) nextButton.textContent = `Next: ${nextLink.a.textContent}`;
    }
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };

  // ── 2. Elements are scaled to fit ──
  // Each element has a width it was drawn for. It is scaled to fill its column, and
  // beside a story it is also kept short enough to stay inside the window.
  // An element that grows as its story goes on is measured in its last state.
  const NARROW = { 'one-app': 640, testing: 560, adaptive: 520, assignments: 480, curriculum: 420, ask: 440, 'tutor-section': 400, also: 380 };
  function fit() {
    root.classList.add('measuring');
    const kept = stories.map((story) => story.el.dataset.state);
    stories.forEach((story) => { story.el.dataset.state = story.steps.length - 1; });
    for (const panel of $$('.sticky')) {
      const section = panel.closest('section');
      const drawn = wide.matches ? +panel.dataset.w : (NARROW[section.id] || +panel.dataset.w);
      const column = panel.parentElement.clientWidth;
      panel.style.setProperty('--w', drawn);
      let scale = Math.min(column / drawn, wide.matches ? 1.9 : 1);
      if (wide.matches && section.hasAttribute('data-story')) {
        panel.style.setProperty('--fit', '1');
        scale = Math.min(scale, (window.innerHeight - bar.offsetHeight - 40) / panel.getBoundingClientRect().height);
      }
      panel.style.setProperty('--fit', Math.max(0.3, scale).toFixed(3));
    }
    stories.forEach((story, n) => { if (kept[n] === undefined) delete story.el.dataset.state; else story.el.dataset.state = kept[n]; });
    void root.offsetHeight;
    root.classList.remove('measuring');
  }

  window.addEventListener('scroll', queue, { passive: true });
  let sizing = false;
  window.addEventListener('resize', () => {
    if (sizing) return;
    sizing = true;
    requestAnimationFrame(() => { sizing = false; fit(); measureFoot(); measureProgress(); update(); });
  });
  fit();
  measureProgress();
  update();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { fit(); measureFoot(); measureProgress(); update(); });

  // ── 3. Reveal and count ──
  function count(el) {
    const to = +el.dataset.count, from = +(el.dataset.from || 0), started = performance.now();
    (function tick(now) {
      const t = clamp((now - started) / 1100);
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(tick);
    })(started);
  }
  const reveals = $$('.reveal');
  const seen = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('in');
      seen.unobserve(entry.target);
      const number = entry.target.querySelector('[data-count]');
      if (number && motion) count(number);
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }) : null;
  // With movement on, anything still below the window waits to be scrolled to.
  // Everything else is simply there.
  function arm(fresh) {
    for (const el of reveals) {
      const waits = motion && seen && (fresh || el.getBoundingClientRect().top > window.innerHeight);
      if (waits) { el.classList.remove('in'); seen.observe(el); }
      else { el.classList.add('in'); if (seen) seen.unobserve(el); }
    }
  }
  arm(true);

  // ── 4. Header: light and dark ──
  // Movement can still be turned off and on in place, keeping the visitor on the claim
  // they were reading (pinned sections unpin into a list, or the other way round). No page
  // offers that switch now: the device's reduced-motion setting decides.
  const sections = $$('main > section');
  function place() {
    let section = sections[0];
    for (const s of sections) if (s.getBoundingClientRect().top <= window.innerHeight * 0.4) section = s;
    const story = stories.find((s) => s.el === section);
    if (!story) return { section, into: -section.getBoundingClientRect().top };
    let step = 0;
    if (pinned()) step = Math.max(0, story.state);
    else story.steps.forEach((el, n) => { if (el.getBoundingClientRect().top <= window.innerHeight * 0.45) step = n; });
    return { section, story, step };
  }
  function goTo(mark) {
    const top = window.scrollY + mark.section.getBoundingClientRect().top;
    if (!mark.story) return window.scrollTo({ top: top + mark.into, behavior: 'instant' });
    if (pinned()) return window.scrollTo(0, top + (mark.section.offsetHeight - window.innerHeight) * progressOf(mark.step + 0.5, mark.story.steps.length));
    const step = mark.story.steps[mark.step];
    window.scrollTo({ top: Math.max(top - 68, window.scrollY + step.getBoundingClientRect().top - window.innerHeight * 0.28), behavior: 'instant' });
  }
  const main = document.getElementById('main');
  // Wait for a fade, but never for long: a window in the background may not run it at all.
  const faded = (fade) => Promise.race([fade.finished.catch(() => {}), new Promise((done) => setTimeout(done, 240))]);
  const boxes = $$('[data-motion-switch]');
  let switching = false;
  async function setMotion(on) {
    if (switching || on === motion) return;
    switching = true;
    try { localStorage.setItem('fw-motion', on ? 'on' : 'off'); } catch (e) {}
    boxes.forEach((box) => { box.checked = on; });
    const mark = place();
    // A short fade covers the change of layout. It is done with the Web Animations
    // API so it still plays when the page's own animation is switched off.
    const fade = main.animate ? main.animate({ opacity: [1, 0] }, { duration: 160, easing: 'ease-in', fill: 'forwards' }) : null;
    if (fade) await faded(fade);
    motion = on;
    root.classList.toggle('motion', on);
    for (const story of stories) story.at = -1;
    askRest();
    tutor.rest();
    fit();
    update();
    goTo(mark);
    update();
    arm(false);
    if (fade) { fade.cancel(); main.animate({ opacity: [0, 1] }, { duration: 320, easing: 'ease-out' }); }
    switching = false;
  }
  // Going to a section: a pinned one is entered at the point where it pins.
  function land(section) {
    const top = window.scrollY + section.getBoundingClientRect().top;
    window.scrollTo({ top: Math.max(0, pinned() && section.hasAttribute('data-story') ? top + 1 : top - bar.offsetHeight - 12), behavior: 'instant' });
    update();
  }
  async function jump(section) {
    if (switching) return;
    if (!(pinned() && section.hasAttribute('data-story'))) {
      const top = window.scrollY + section.getBoundingClientRect().top - bar.offsetHeight - 12;
      window.scrollTo({ top: Math.max(0, top), behavior: motion ? 'smooth' : 'instant' });
      return update();
    }
    switching = true;
    const fade = motion && main.animate ? main.animate({ opacity: [1, 0] }, { duration: 130, easing: 'ease-in', fill: 'forwards' }) : null;
    if (fade) await faded(fade);
    land(section);
    if (fade) { fade.cancel(); main.animate({ opacity: [0, 1] }, { duration: 280, easing: 'ease-out' }); }
    switching = false;
  }
  for (const link of links) link.a.addEventListener('click', (event) => {
    event.preventDefault();
    history.replaceState(null, '', link.a.getAttribute('href'));
    jump(link.section);
  });
  if (nextButton) nextButton.addEventListener('click', () => { if (nextLink) jump(nextLink.section); });
  if (cue) cue.addEventListener('click', (event) => {
    const target = document.getElementById(cue.getAttribute('href').slice(1));
    if (!target) return;
    event.preventDefault();
    jump(target);
  });
  // Arriving from the home page with a section in the address.
  const wanted = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
  if (wanted && wanted.matches('main > section')) land(wanted);

  for (const box of boxes) {
    box.checked = motion;
    box.addEventListener('change', () => setMotion(box.checked));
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
  // filled: which example's answer is in the box. chosen: true after a button is
  // pressed, until the visitor scrolls on to the next claim.
  let timers = [], filled = 0, chosen = false, claim = -1, visible = false, played = false;

  function fill(n) {
    const example = EXAMPLES[n];
    filled = n;
    const lead = answer.querySelector('.ask-lead');
    lead.textContent = '';
    const strong = document.createElement('b');
    strong.textContent = example.lead[0];
    lead.append(strong, example.lead[1]);
    const list = answer.querySelector('ul');
    list.textContent = '';
    example.rows.forEach(([name, tag, value], row) => {
      const li = document.createElement('li');
      li.style.setProperty('--n', row);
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
  const press = (n) => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
  const stop = () => { timers.forEach(clearTimeout); timers = []; };

  // Played on a clock: when a button is pressed, and where the section is not pinned.
  function play(n) {
    stop();
    press(n);
    const text = buttons[n].textContent;
    if (!motion) { heard.textContent = text; fill(n); return; }
    // The mic listens while the question is spoken, then the answer arrives.
    voice.classList.remove('answered');
    voice.classList.add('listening');
    heard.textContent = '';
    for (let c = 1; c <= text.length; c++) timers.push(setTimeout(() => { heard.textContent = text.slice(0, c); }, 250 + c * 42));
    const spoken = 250 + text.length * 42;
    timers.push(setTimeout(() => { fill(n); voice.classList.remove('listening'); voice.classList.add('answered'); }, spoken + 450));
  }
  buttons.forEach((button, n) => button.addEventListener('click', () => { chosen = true; play(n); }));

  // Reaching a claim plays its question: typed out at speaking pace, then the answer.
  // Tying it to the scroll made it flash past, so the scroll only says which one.
  askScroll = (state) => {
    if (state === claim) return;
    claim = state;
    chosen = false;
    if (state < 0) { stop(); return; }
    play(state);
  };
  // Standing still: the first question with its answer, as the page is written.
  function askRest() {
    if (!voice) return;
    stop();
    chosen = false;
    claim = -1;
    played = false;
    press(0);
    heard.textContent = buttons[0].textContent;
    fill(0);
    voice.classList.remove('listening');
    voice.classList.add('answered');
  }
  // On a narrow screen nothing is pinned, so the first question plays once when the demo is on screen.
  if (voice && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && motion && !pinned() && !played) { played = true; play(0); }
    }, { threshold: 0.4 }).observe(voice);
  }
  update();
})();
