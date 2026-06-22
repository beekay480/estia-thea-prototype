const steps = [
  { id: 'parentPortal', label: 'Parent portal' },
  { id: 'childSetup', label: 'Child set-up' },
  { id: 'diagnostic', label: 'Thea diagnostic' },
  { id: 'results', label: 'Diagnostic report' },
  { id: 'learningPath', label: 'Videos + MCQs' }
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
  completedLessons: 1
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

document.getElementById('resetDemo').addEventListener('click', () => {
  localStorage.removeItem('estiaTheaDemo');
  state = structuredClone(defaultState);
  render();
});

render();
