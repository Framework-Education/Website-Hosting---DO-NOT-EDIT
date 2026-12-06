// Framework Education — the page's two small behaviours.
// 1. Stories: in a section marked data-story the evidence on the right stays put,
//    and its state follows whichever claim on the left is nearest the middle of
//    the window. Elements carry data-from (shown from that claim on) or data-until
//    (shown up to that claim). On a narrow screen there is no sticky panel, so the
//    evidence simply shows its last state.
// 2. Ask: the example buttons swap the question and its answer.
// Nothing here animates; CSS decides how a change of state looks, and it does
// nothing at all when the visitor has asked for reduced motion.
(() => {
  const narrow = window.matchMedia('(max-width: 900px)');
  const stories = [...document.querySelectorAll('[data-story]')].map((el) => ({
    el,
    steps: [...el.querySelectorAll('.step')],
    parts: [...el.querySelectorAll('[data-from], [data-until]')],
    state: -1,
  }));

  function show(story, state) {
    if (state === story.state) return;
    story.state = state;
    story.el.dataset.state = state;
    for (const part of story.parts) {
      const tooEarly = part.dataset.from !== undefined && state < +part.dataset.from;
      const tooLate = part.dataset.until !== undefined && state > +part.dataset.until;
      part.classList.toggle('off', tooEarly || tooLate);
    }
  }

  let queued = false;
  function update() {
    queued = false;
    const middle = window.innerHeight / 2;
    for (const story of stories) {
      if (narrow.matches) { show(story, story.steps.length - 1); continue; }
      let nearest = 0, best = Infinity;
      story.steps.forEach((step, n) => {
        const box = step.getBoundingClientRect();
        const distance = Math.abs((box.top + box.bottom) / 2 - middle);
        if (distance < best) { best = distance; nearest = n; }
      });
      show(story, nearest);
    }
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  update();

  // ── Ask ──
  // Each example is a question the prototype's Ask box understands, with the kind
  // of answer it gives. All of it is sample data.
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
  const buttons = [...document.querySelectorAll('#asks button')];
  const question = document.getElementById('ask-text');
  const answer = document.getElementById('ask-answer');
  buttons.forEach((button, n) => button.addEventListener('click', () => {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    question.textContent = button.textContent;
    const example = EXAMPLES[n];
    const lead = answer.querySelector('.ask-lead');
    lead.textContent = '';
    const strong = document.createElement('b');
    strong.textContent = example.lead[0];
    lead.append(strong, example.lead[1]);
    const list = answer.querySelector('ul');
    list.textContent = '';
    for (const [name, tag, value] of example.rows) {
      const li = document.createElement('li');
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
    }
  }));
})();
