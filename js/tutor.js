// The tutor in the hero.
// This is the prototype's built-in tutor (src/lib/tutor/stub.ts in Prototype-V1),
// carried over rule for rule: a fixed set of Socratic hints, no AI model and no
// network. It never knows the answer and never works anything out. It asks the
// kind of questions a good tutor asks, chosen by what sort of question it is
// and how far into the conversation the student is.
// Keep this file in step with stub.ts if the hints there change.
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
  const form = document.getElementById('tutor-form');
  const input = document.getElementById('tutor-input');
  const button = form.querySelector('button');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let sent = 0, tutorTurns = 0, waiting = false;

  function add(who, text) {
    const li = document.createElement('li');
    if (who === 'wait') {
      li.className = 'p-wait';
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

  function send(text) {
    const message = text.trim().slice(0, 500);
    if (message === '' || waiting) return;
    talk.querySelector('.p-empty')?.remove();
    if (sent >= LIMIT) {
      add('wait', `That is the limit of ${LIMIT} messages for one question.`);
      return;
    }
    sent += 1;
    add('you', message);
    input.value = '';
    const answer = replyTo(message, tutorTurns);
    tutorTurns += 1;
    const finish = () => { waiting = false; button.disabled = false; add('tutor', answer); };
    // With reduced motion the reply is simply there; otherwise it takes a moment, as it does in the app.
    if (still) { finish(); return; }
    waiting = true;
    button.disabled = true;
    const thinking = add('wait', 'The tutor is thinking…');
    setTimeout(() => { thinking.remove(); finish(); }, 650);
  }

  form.addEventListener('submit', (event) => { event.preventDefault(); send(input.value); });
  for (const example of document.querySelectorAll('#tutor-try button')) {
    example.addEventListener('click', () => {
      send(example.textContent);
      // The examples sit above the app window, so bring the conversation into view.
      document.getElementById('tutor').scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
    });
  }
})();
