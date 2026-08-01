const steps = [
  { id: 'parentPortal', label: 'Parent portal' },
  { id: 'childSetup', label: 'Child set-up' },
  { id: 'diagnostic', label: 'Thea diagnostic' },
  { id: 'results', label: 'Diagnostic report' },
  { id: 'learningPath', label: 'Videos + MCQs' },
  { id: 'studySkills', label: 'Study Skills MVP' }
];

const COURSE_PDF = 'docs/study-skills/Estia_Study_Skills_Full_Video_Scripts_and_MCQ_Bank.pdf';

const studyWeeks = [
  {
    week: 1,
    term: 'Foundation',
    title: 'Why reading is not revision',
    concept: 'Recognition vs recall',
    script: 'Welcome to Estia Study Skills. Today we are going to test one big idea: reading is not the same as knowing. When you read notes again, your brain says, "I have seen this before." That feeling is familiarity. But exams do not ask, "Have you seen this?" They ask you to produce an answer on a blank page. So we judge revision by what you can get back out: understand it, shrink it, test it, explain it, fix it, repeat it.',
    activity: 'Read a short paragraph, hide it, then write everything you can remember before checking.',
    artefact: 'Study habits scorecard',
    thea: 'Thea asks: Did you answer from memory before checking?',
    parent: 'Your child learned the difference between recognising notes and recalling them without help.',
    mcqs: [
      { q: 'Why is rereading alone weak revision?', options: ['It only creates familiarity', 'It is always too difficult', 'It stops you writing', 'It is only useful for English'], answer: 0, why: 'Rereading can feel comfortable because the page looks familiar, but exams need recall.' },
      { q: 'What is the stronger habit?', options: ['Attempt first, then check', 'Highlight every sentence', 'Copy the page twice', 'Wait until the night before'], answer: 0, why: 'An attempt shows what the learner can retrieve without support.' }
    ]
  },
  {
    week: 2,
    term: 'Foundation',
    title: 'Your study habits audit',
    concept: 'Habit loop: cue, routine, reward',
    script: 'Before we change how you study, we need to see how you study now. This is not about blame. Most students were never taught how to learn properly, so they use the easiest methods: rereading, highlighting, copying, or watching a lesson again. Today you score your habits honestly. Do you attempt before checking? Do you write answers down? Do you keep a list of mistakes? Improvement starts when you know the truth.',
    activity: 'Rank your current habits: reading, highlighting, testing, explaining and paper practice.',
    artefact: 'Personal study pledge',
    thea: 'Thea records the learner\'s current study behaviour baseline.',
    parent: 'Your child has created a baseline, so progress can be shown rather than guessed.',
    mcqs: [
      { q: 'What is the purpose of a study habits audit?', options: ['To find a truthful starting point', 'To blame the learner', 'To avoid school work', 'To make revision longer'], answer: 0, why: 'A baseline lets Thea and tutors show behaviour change over time.' },
      { q: 'Which is the best weekly pledge?', options: ['Answer before I check', 'Never make mistakes', 'Only revise easy topics', 'Copy notes neatly'], answer: 0, why: 'Answering before checking is the high-leverage behaviour.' }
    ]
  },
  {
    week: 3,
    term: 'Foundation',
    title: 'Make nothing a mystery',
    concept: 'Annotation = finding gaps and filling them',
    script: 'Take the material your teacher gave you. It might be slides, notes, a worksheet or a textbook page. Your job is to make sure nothing on that page is a mystery. If there is a word, formula, diagram, quote, method or example you cannot explain, circle it. Then add the explanation in your own words. Half-understood material turns into weak memory.',
    activity: 'Use a real slide or worksheet; circle unknowns; add explanations in your own words.',
    artefact: 'Annotated page',
    thea: 'Thea checks whether the learner can explain key words and examples.',
    parent: 'Your child turned confusing material into a clearer page they can explain.',
    mcqs: [
      { q: 'What should you circle on a page?', options: ['Anything you cannot explain', 'Only pretty headings', 'Every sentence', 'Nothing, just read it'], answer: 0, why: 'Mystery items become the first gaps to fix.' },
      { q: 'Why write explanations in your own words?', options: ['It proves understanding', 'It makes the page longer', 'It replaces practice', 'It avoids questions'], answer: 0, why: 'Own-word explanations show the idea has been processed.' }
    ]
  },
  {
    week: 4,
    term: 'Foundation',
    title: 'How to ask better questions',
    concept: 'Better questions create better learning',
    script: 'Weak questions sound like: I do not get it. Strong questions point to the exact block: I understand the first step, but why do we divide here? Today you will turn confusion into useful questions. A better question gives your tutor, teacher or Thea something precise to work with.',
    activity: 'Turn three vague problems into specific questions using: I know..., I am stuck at..., I need...',
    artefact: 'Three better questions',
    thea: 'Thea prompts the learner to identify the exact point of confusion.',
    parent: 'Your child practised asking precise questions instead of sitting stuck.',
    mcqs: [
      { q: 'Which is the strongest question?', options: ['I know step one, but why divide here?', 'I do not get maths', 'Can you do it for me?', 'Is this in the test?'], answer: 0, why: 'It names what is understood and where help is needed.' },
      { q: 'What does a precise question help the tutor do?', options: ['Target the right gap quickly', 'Skip the work', 'Make the lesson longer', 'Avoid feedback'], answer: 0, why: 'Precise questions reduce wasted time.' }
    ]
  },
  {
    week: 5,
    term: 'Foundation',
    title: 'Turn a page into a one-page summary',
    concept: 'Shrink information without losing meaning',
    script: 'A good summary is not a copied page in smaller writing. It is the page after your brain has chosen what matters. Today you will shrink one school page into five parts: title, key idea, three must-know facts, one example, and one test question. If you can shrink it, you probably understand it.',
    activity: 'Convert a school page into a five-part one-page summary.',
    artefact: 'One-page summary',
    thea: 'Thea asks the learner to explain why each item was included.',
    parent: 'Your child created a compact revision page that can be tested later.',
    mcqs: [
      { q: 'What is a good summary?', options: ['A shorter version with the meaning kept', 'A full page copied again', 'A decorated title page', 'A list with no examples'], answer: 0, why: 'Shrinking forces the learner to choose what matters.' },
      { q: 'What should every one-page summary include?', options: ['A test question', 'Only colours', 'Every textbook sentence', 'No examples'], answer: 0, why: 'A test question turns the summary into active revision.' }
    ]
  },
  {
    week: 6,
    term: 'Foundation',
    title: 'Visual summaries and memory maps',
    concept: 'Show how ideas connect',
    script: 'Some topics are easier to remember when you can see the connections. A memory map starts with one topic in the middle, then branches into rules, examples, mistakes and test questions. The goal is not art. The goal is to show how ideas fit together so your brain has a route back to the answer.',
    activity: 'Build a memory map with branches for rules, examples, mistakes and questions.',
    artefact: 'Memory map',
    thea: 'Thea checks whether the map has connections, not just copied words.',
    parent: 'Your child created a visual route through the topic, making revision easier to revisit.',
    mcqs: [
      { q: 'What is the main goal of a memory map?', options: ['Show connections between ideas', 'Make perfect art', 'Avoid questions', 'Copy all notes'], answer: 0, why: 'Connections make recall easier.' },
      { q: 'Which branch is most useful for future improvement?', options: ['Mistakes to retest', 'Random colours', 'A blank space', 'Only the title'], answer: 0, why: 'Mistakes tell the learner what to fix next.' }
    ]
  }
];

const courseTerms = [
  { name: 'Foundation', range: 'Weeks 1-12', focus: 'Active learning, annotation, summaries, explaining aloud, routines and confidence.' },
  { name: 'Retrieval', range: 'Weeks 13-24', focus: 'Brain dumps, flashcards, question ladders, self-marking, correction loops and independent study blocks.' },
  { name: 'Exam Performance', range: 'Weeks 25-36', focus: 'Past papers, mark schemes, timing, command words, mocks and a personal revision operating system.' }
];

const questions = [
  { q: 'What is 1/2 of 18?', options: ['6', '8', '9', '12'], answer: '9', topic: 'Fractions of quantities' },
  { q: 'Which fraction is equivalent to 2/4?', options: ['1/4', '1/2', '3/4', '4/8 only'], answer: '1/2', topic: 'Equivalent fractions' },
  { q: '25% is the same as...', options: ['1/2', '1/3', '1/4', '3/4'], answer: '1/4', topic: 'Percentage basics' },
  { q: 'A shirt costs £20 and has 10% off. What is the sale price?', options: ['£10', '£18', '£19', '£22'], answer: '£18', topic: 'Percentages in context' },
  { q: 'A recipe uses 2 cups of flour for 4 cakes. How many cups for 8 cakes?', options: ['2', '3', '4', '8'], answer: '4', topic: 'Ratio and scaling' }
];

const lessons = [
  { title: 'Fractions foundation', type: 'Video + 4 MCQs', status: 'Recommended first', focus: 'Parts of a whole and fractions of quantities' },
  { title: 'Percentages starter', type: 'Video + 5 MCQs', status: 'Next gap', focus: '25%, 50%, 10% and simple discounts' },
  { title: 'Word problem confidence', type: 'Video + 6 MCQs', status: 'Tutor support', focus: 'Spot the operation before calculating' },
  { title: 'Ratio basics', type: 'Video + 5 MCQs', status: 'Unlock after percentages', focus: 'Scaling recipes and drawings' },
  { title: 'Mixed confidence sprint', type: 'Timed MCQ set', status: 'Streak task', focus: '10-minute mixed practice' },
  { title: 'Parent proof checkpoint', type: 'Report', status: 'Weekly', focus: 'Translate progress into parent language' }
];

const defaultState = {
  current: 'parentPortal',
  child: { name: 'Amelia', year: 'Year 7', subject: 'Maths', concern: 'Confidence has dropped', goal: 'Build confidence with fractions, percentages and word problems.' },
  quizIndex: 0,
  answers: [],
  completedLessons: 1,
  selectedStudyWeek: 1,
  completedStudyWeeks: [1],
  studyAnswers: {}
};

let state = loadState();

function loadState() {
  try {
    return { ...defaultState, ...(JSON.parse(localStorage.getItem('estiaTheaDemo')) || {}) };
  } catch {
    return structuredClone(defaultState);
  }
}
function saveState() { localStorage.setItem('estiaTheaDemo', JSON.stringify(state)); }

function renderNav() {
  const nav = document.getElementById('journeyNav');
  nav.innerHTML = steps.map((step, i) => `
    <button class="step-btn ${state.current === step.id ? 'active' : ''}" data-step="${step.id}">
      <span>${i + 1}</span>${step.label}
    </button>`).join('');
  nav.querySelectorAll('[data-step]').forEach(btn => btn.addEventListener('click', () => go(btn.dataset.step)));
}

function template(id) {
  return document.getElementById(`${id}Tpl`).content.cloneNode(true);
}

function render() {
  renderNav();
  const app = document.getElementById('app');
  app.innerHTML = '';
  app.appendChild(template(state.current));
  bindActions(app);
  if (state.current === 'childSetup') bindChildForm();
  if (state.current === 'diagnostic') renderQuiz();
  if (state.current === 'results') renderResults();
  if (state.current === 'learningPath') renderLearningPath();
  if (state.current === 'studySkills') renderStudySkills();
  saveState();
}

function bindActions(root) {
  root.querySelectorAll('[data-action]').forEach(el => {
    el.addEventListener('click', () => {
      const action = el.dataset.action;
      if (action === 'next') nextStep();
      if (action === 'back') prevStep();
      if (action === 'jump') go(el.dataset.target);
    });
  });
}

function go(step) {
  state.current = step;
  if (step === 'diagnostic' && state.quizIndex >= questions.length) state.quizIndex = 0;
  render();
}
function nextStep() {
  const i = steps.findIndex(s => s.id === state.current);
  go(steps[Math.min(i + 1, steps.length - 1)].id);
}
function prevStep() {
  const i = steps.findIndex(s => s.id === state.current);
  go(steps[Math.max(i - 1, 0)].id);
}

function bindChildForm() {
  const form = document.getElementById('childForm');
  Object.entries(state.child).forEach(([key, value]) => { if (form.elements[key]) form.elements[key].value = value; });
  form.addEventListener('submit', evt => {
    evt.preventDefault();
    state.child = Object.fromEntries(new FormData(form).entries());
    state.quizIndex = 0;
    state.answers = [];
    go('diagnostic');
  });
}

function renderQuiz() {
  const mount = document.getElementById('quizMount');
  const q = questions[state.quizIndex];
  const selected = state.answers[state.quizIndex];
  mount.innerHTML = `
    <div class="quiz-progress">Question ${state.quizIndex + 1} of ${questions.length}</div>
    <h3>${q.q}</h3>
    <p class="muted">Topic: ${q.topic}</p>
    ${q.options.map(opt => `<button class="option ${selected === opt ? 'selected' : ''}" data-answer="${opt}">${opt}</button>`).join('')}
    <div class="cta-row">
      <button id="quizNext" ${selected ? '' : 'disabled'}>${state.quizIndex === questions.length - 1 ? 'Finish diagnostic' : 'Next question'}</button>
      <button class="secondary" id="quizBack" ${state.quizIndex === 0 ? 'disabled' : ''}>Previous</button>
    </div>`;
  mount.querySelectorAll('[data-answer]').forEach(btn => btn.addEventListener('click', () => {
    state.answers[state.quizIndex] = btn.dataset.answer;
    renderQuiz();
  }));
  mount.querySelector('#quizNext').addEventListener('click', () => {
    if (state.quizIndex < questions.length - 1) {
      state.quizIndex += 1;
      renderQuiz();
    } else {
      state.current = 'results';
      render();
    }
  });
  mount.querySelector('#quizBack').addEventListener('click', () => {
    state.quizIndex = Math.max(0, state.quizIndex - 1);
    renderQuiz();
  });
}

function calculateScore() {
  const correct = questions.reduce((sum, q, i) => sum + (state.answers[i] === q.answer ? 1 : 0), 0);
  return { correct, pct: Math.round((correct / questions.length) * 100) };
}

function renderResults() {
  const { correct, pct } = calculateScore();
  document.getElementById('scorePct').textContent = `${pct}%`;
  document.querySelector('.score-ring').style.setProperty('--score', pct);
  document.getElementById('strengthText').textContent = correct >= 3 ? `${state.child.name} has a workable foundation and responds well to short guided questions.` : `${state.child.name} completed the diagnostic calmly, giving us a clear starting point.`;
  document.getElementById('gapText').textContent = correct >= 4 ? 'Next priority: increase speed and accuracy through mixed word problems.' : 'Next priority: rebuild fractions and percentages using short videos before independent practice.';
}

function renderLearningPath() {
  const grid = document.getElementById('pathGrid');
  grid.innerHTML = lessons.map((lesson, i) => `
    <article class="lesson-card">
      <div class="lesson-top">${i + 1}</div>
      <span class="badge">${lesson.status}</span>
      <h3>${lesson.title}</h3>
      <p class="muted">${lesson.focus}</p>
      <strong>${lesson.type}</strong>
    </article>`).join('');
}

function text(el, value) {
  if (el) el.textContent = value;
}

function selectedStudyWeek() {
  return studyWeeks.find(week => week.week === state.selectedStudyWeek) || studyWeeks[0];
}

function renderStudySkills() {
  const completed = new Set(state.completedStudyWeeks || []);
  const progressPct = Math.round((completed.size / 36) * 100);
  text(document.getElementById('studyProgressPct'), `${progressPct}%`);

  const bars = document.getElementById('miniBars');
  bars.innerHTML = Array.from({ length: 36 }, (_, i) => `<span class="${completed.has(i + 1) ? 'done' : ''}"></span>`).join('');

  const termGrid = document.getElementById('termGrid');
  termGrid.innerHTML = courseTerms.map(term => `
    <article class="term-card">
      <span>${term.range}</span>
      <h3>${term.name}</h3>
      <p>${term.focus}</p>
    </article>`).join('');

  const list = document.getElementById('studyWeekList');
  list.innerHTML = studyWeeks.map(week => `
    <button class="week-btn ${week.week === state.selectedStudyWeek ? 'active' : ''} ${completed.has(week.week) ? 'complete' : ''}" data-study-week="${week.week}">
      <span>Week ${week.week}</span>
      <strong>${week.title}</strong>
      <small>${completed.has(week.week) ? 'Complete' : week.term}</small>
    </button>`).join('');
  list.querySelectorAll('[data-study-week]').forEach(button => button.addEventListener('click', () => {
    state.selectedStudyWeek = Number(button.dataset.studyWeek);
    renderStudySkills();
    saveState();
  }));

  const week = selectedStudyWeek();
  text(document.getElementById('studyWeekMeta'), `Week ${week.week} / ${week.term}`);
  text(document.getElementById('studyWeekTitle'), week.title);
  text(document.getElementById('studyWeekConcept'), week.concept);
  text(document.getElementById('studyScript'), week.script);
  text(document.getElementById('studyActivity'), week.activity);
  text(document.getElementById('studyArtefact'), week.artefact);
  text(document.getElementById('studyThea'), week.thea);

  const completeBtn = document.getElementById('markStudyComplete');
  completeBtn.textContent = completed.has(week.week) ? 'Week completed ✓' : 'Mark this week complete';
  completeBtn.onclick = () => {
    const next = new Set(state.completedStudyWeeks || []);
    next.add(week.week);
    state.completedStudyWeeks = [...next].sort((a, b) => a - b);
    renderStudySkills();
    saveState();
  };

  renderStudyQuiz(week);
  renderStudyParentProof(completed, week);
}

function renderStudyQuiz(week) {
  const mount = document.getElementById('studyQuizMount');
  const answers = state.studyAnswers?.[week.week] || {};
  const correct = week.mcqs.reduce((sum, q, i) => sum + (answers[i] === q.answer ? 1 : 0), 0);
  const attempted = Object.keys(answers).length;
  text(document.getElementById('studyQuizScore'), attempted ? `${correct}/${week.mcqs.length} correct` : 'Not attempted');
  mount.innerHTML = week.mcqs.map((q, qi) => {
    const picked = answers[qi];
    const rationale = picked === undefined ? '' : `<p class="rationale ${picked === q.answer ? 'right' : 'wrong'}">${picked === q.answer ? 'Correct' : 'Try again'}: ${q.why}</p>`;
    return `<article class="study-mcq">
      <h4>${qi + 1}. ${q.q}</h4>
      <div class="mcq-options">
        ${q.options.map((option, oi) => `<button class="option ${picked === oi ? 'selected' : ''} ${picked !== undefined && oi === q.answer ? 'correct' : ''}" data-study-answer="${qi}:${oi}">${option}</button>`).join('')}
      </div>
      ${rationale}
    </article>`;
  }).join('');

  mount.querySelectorAll('[data-study-answer]').forEach(button => button.addEventListener('click', () => {
    const [questionIndex, optionIndex] = button.dataset.studyAnswer.split(':').map(Number);
    state.studyAnswers = state.studyAnswers || {};
    state.studyAnswers[week.week] = { ...(state.studyAnswers[week.week] || {}), [questionIndex]: optionIndex };
    renderStudyQuiz(week);
    saveState();
  }));
}

function renderStudyParentProof(completed, week) {
  const artefacts = studyWeeks.filter(item => completed.has(item.week)).map(item => item.artefact);
  text(document.getElementById('parentConfidence'), completed.size >= 3 ? `${state.child.name} is building an independent study routine with visible evidence each week.` : `${state.child.name} has started the Study Skills loop and can show the first artefact.`);
  text(document.getElementById('parentArtefacts'), artefacts.length ? artefacts.join(', ') : `Current target: ${week.artefact}`);
}

document.getElementById('resetDemo').addEventListener('click', () => {
  localStorage.removeItem('estiaTheaDemo');
  state = structuredClone(defaultState);
  render();
});

render();
