// The tutor.
// This is the prototype's built-in tutor (src/lib/tutor/stub.ts in Prototype-V1),
// carried over rule for rule: a fixed set of Socratic hints, no AI model and no
// network. It never knows the answer and never works anything out. It asks the
// kind of questions a good tutor asks, chosen by what sort of question it is
// and how far into the conversation the student is.
// Keep this file in step with stub.ts if the hints there change.
//
// The visitor does not type. There are four premade questions:
// - While the section is pinned, js/site.js plays them in order as the visitor scrolls:
//   the student asks, the tutor's reply is written out with the scroll, and at the end
//   the student picks the answer. Scrolling back undoes it.
// - Pressing one of the questions asks it there and then, until the next claim.
// The replies always come from the rules below, never from a recording.
(() => {
  const QUESTION = 'Solve: 2x + 1 = 9';
  const LIMIT = 20;   // messages per question, the same limit the app has

  const OPENER = "Let's look at it together. In your own words, what is the question asking you to find?";
  const BY_KIND = [
    [/factor/i, 'Which two numbers multiply to give the last number and also add to give the middle one?'],
    [/expand/i, 'What happens when you multiply each term in the first bracket by each term in the second?'],
    [/slope|perpendicular|y-intercept|passes through/i, 'Think about what slope means: how much does y change for each step in x? Where could you read that from here?'],
    [/system|solutions? (?:does|do)|no solution/i, 'Could you use one equation to replace a letter in the other, or line the two up so one letter cancels?'],
    [/f\(|g\(|function|domain|range|inverse/i, 'What do you get if you put the input in place of x everywhere it appears?'],
    [/vertex|discriminant/i, 'Which form or formula goes with that word, and what does each part of it tell you?'],
    [/solve/i, 'What could you do to both sides of the equation to get the unknown by itself?'],
  ];
  const GENERAL = 'What do you already know that might help here? Is there a rule or an example from class that looks like this one?';
  const LATER = [
    "Try that step on paper and tell me what you get. I'll help you check your thinking.",
    'Look at the answer choices. Can you rule any of them out, and why?',
    "You're close to working it out yourself. What is the very next small step?",
  ];
  const WANTS_ANSWER = /\b(answer|tell me|give me|just say|which one|what is it)\b/i;
  const IS_A_GUESS = /\bis it\b|\bi (?:think|got|get)\b|^[\s\S]*=\s*-?\d[\s\S]*\?*$/i;

  function hintFor(tutorTurns) {
    if (tutorTurns === 0) return OPENER;
    if (tutorTurns === 1) return (BY_KIND.find(([pattern]) => pattern.test(QUESTION)) || [, GENERAL])[1];
    return LATER[(tutorTurns - 2) % LATER.length];
  }
  function replyTo(message, tutorTurns) {
    const hint = hintFor(tutorTurns);
    if (WANTS_ANSWER.test(message)) return `I can't give you the answer, but I can help you get there. ${hint}`;
    if (IS_A_GUESS.test(message)) return "I can't tell you whether that's right, but walk me through how you got it. Does it still work if you put it back into the question?";
    return hint;
  }

  const talk = document.getElementById('tutor-talk');
  const buttons = [...document.querySelectorAll('#tutor-try button')];
  const choices = [...document.querySelectorAll('#tutor .p-choices input')];
  const EMPTY = talk.querySelector('.p-empty').textContent;
  // The scroll plays the four questions in the order they are written, one per claim.
  const ASKED = buttons.map((button) => button.textContent);
  const REPLIES = ASKED.map((message, turn) => replyTo(message, turn));
  const moving = () => document.documentElement.classList.contains('motion');
  const clamp = (v) => Math.min(1, Math.max(0, v));
  // chosen: true after a question is pressed, until the visitor scrolls to the next claim.
  let sent = 0, tutorTurns = 0, waiting = false, chosen = false, claim = -1, drawn = '', timer = 0;

  function add(who, text) {
    const li = document.createElement('li');
    if (who === 'wait' || who === 'p-empty') {
      li.className = who === 'wait' ? 'p-wait' : who;
      li.textContent = text;
    } else {
      li.className = who;
      const p = document.createElement('p');
      const label = document.createElement('span');
      label.className = 'sr-only';
      label.textContent = who === 'you' ? 'You: ' : 'Tutor: ';
      p.append(label, text);
      li.append(p);
    }
    talk.append(li);
    talk.scrollTop = talk.scrollHeight;
    return li;
  }

  // Draw the played conversation: every exchange before this claim, then as much of this one as "at" allows.
  function draw(state, asked, thinking, typed, picked) {
    talk.replaceChildren();
    for (let n = 0; n < state; n++) { add('you', ASKED[n]); add('tutor', REPLIES[n]); }
    if (asked) add('you', ASKED[state]);
    if (thinking) add('wait', 'The tutor is thinking…');
    if (typed) add('tutor', REPLIES[state].slice(0, typed));
    if (!talk.children.length) add('p-empty', EMPTY);
    choices.forEach((choice, n) => { choice.checked = picked && n === 0; });
    sent = state + (asked ? 1 : 0);
    tutorTurns = state + (typed ? 1 : 0);
  }

  // Called by js/site.js while the section is pinned. state: which claim is on screen, -1 for none.
  // Reaching a claim plays its exchange on a clock, at reading speed: the question, a moment of
  // "thinking", then the reply typed out. Tying it to the scroll made it flash past.
  let plays = [];
  const stopPlay = () => { plays.forEach(clearTimeout); plays = []; };
  function scroll(state) {
    if (state === claim) return;
    claim = state;
    chosen = false;
    waiting = false;
    clearTimeout(timer);
    stopPlay();
    if (state < 0) return;
    talk.setAttribute('aria-live', 'off');
    const reply = REPLIES[state], last = state === ASKED.length - 1;
    if (!moving()) { draw(state, true, false, reply.length, last); return; }
    const later = (ms, fn) => plays.push(setTimeout(fn, ms));
    draw(state, false, false, 0, false);
    later(400, () => draw(state, true, false, 0, false));
    later(1000, () => draw(state, true, true, 0, false));
    const start = 1800, per = 24;
    for (let c = 2; c < reply.length; c += 2) later(start + c * per, () => draw(state, true, false, c, false));
    later(start + reply.length * per, () => draw(state, true, false, reply.length, last));
  }

  // Standing still: an empty conversation, ready for one of the questions.
  function rest() {
    clearTimeout(timer);
    waiting = chosen = false;
    claim = -1;
    drawn = '';
    draw(0, false, false, 0, false);
  }

  function send(message) {
    if (waiting) return;
    if (!chosen) {
      // Finish whatever the scroll had half written, then carry on from there.
      stopPlay();
      chosen = true;
      if (claim >= 0) { const asked = sent > claim; draw(claim, asked, false, asked ? REPLIES[claim].length : 0, false); }
    }
    talk.setAttribute('aria-live', 'polite');
    talk.querySelector('.p-empty')?.remove();
    if (sent >= LIMIT) { add('wait', `That is the limit of ${LIMIT} messages for one question.`); return; }
    sent += 1;
    add('you', message);
    const answer = replyTo(message, tutorTurns);
    tutorTurns += 1;
    // With animation off the reply is simply there; otherwise it takes a moment, as it does in the app.
    if (!moving()) { add('tutor', answer); return; }
    waiting = true;
    const thinking = add('wait', 'The tutor is thinking…');
    timer = setTimeout(() => { thinking.remove(); waiting = false; add('tutor', answer); }, 650);
  }
  buttons.forEach((button) => button.addEventListener('click', () => send(button.textContent)));

  window.fwTutor = { scroll, rest };
})();
