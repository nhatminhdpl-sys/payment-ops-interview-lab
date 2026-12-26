import { countSentences, countWords, evaluateSubmission } from './lib/evaluator.js';

const INITIAL_TIMER_SECONDS = 10 * 60;

function formatTimer(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
}

function clearElement(el) {
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

function createStatusTag(badgeText, status) {
  const tag = document.createElement('span');
  const tone = status === 'pass' ? 'status-tag-pass' : status === 'warn' ? 'status-tag-warn' : 'status-tag-fail';
  tag.className = 'status-tag ' + tone;
  tag.textContent = badgeText;
  return tag;
}

function createFeedbackList(items) {
  const list = document.createElement('ul');
  list.className = 'feedback-list';
  for (const item of items) {
    const li = document.createElement('li');
    const tone = item.status === 'pass' ? 'feedback-pass' : item.status === 'warn' ? 'feedback-warn' : 'feedback-fail';
    li.className = 'feedback-item ' + tone;
    if (item.badge) {
      li.appendChild(createStatusTag(item.badge, item.status));
      li.appendChild(document.createTextNode(' '));
    }
    const textSpan = document.createElement('span');
    textSpan.textContent = item.text;
    li.appendChild(textSpan);
    list.appendChild(li);
  }
  return list;
}

function createSelfCheckList(headingText, criteria, onToggle) {
  const wrap = document.createElement('div');
  wrap.className = 'checklist-group';
  const heading = document.createElement('p');
  heading.className = 'checklist-heading';
  heading.textContent = headingText;
  wrap.appendChild(heading);
  for (const criterion of criteria) {
    const label = document.createElement('label');
    label.className = 'checklist-item';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.dataset.criterionId = criterion.id;
    checkbox.addEventListener('change', () => {
      label.classList.toggle('is-checked', checkbox.checked);
      onToggle();
    });
    const text = document.createElement('span');
    text.textContent = criterion.label;
    label.appendChild(checkbox);
    label.appendChild(text);
    wrap.appendChild(label);
  }
  return wrap;
}

function createArithmeticCard(arithmetic) {
  const card = document.createElement('div');
  card.className = 'breakdown-card';
  const header = document.createElement('div');
  header.className = 'breakdown-title';
  const titleSpan = document.createElement('span');
  titleSpan.textContent = '1. Payout Arithmetic (Auto-Check)';
  const badge = createStatusTag(arithmetic.status, arithmetic.status === 'PASS' ? 'pass' : 'fail');
  header.appendChild(titleSpan);
  header.appendChild(badge);
  card.appendChild(header);
  card.appendChild(createFeedbackList(arithmetic.feedback));
  return card;
}

function createDiagnosticsCard(diagnostics, onToggle) {
  const card = document.createElement('div');
  card.className = 'breakdown-card';
  const header = document.createElement('div');
  header.className = 'breakdown-title';
  const titleSpan = document.createElement('span');
  titleSpan.textContent = '2. Diagnostic Checks (Self-Check)';
  const countSpan = document.createElement('span');
  countSpan.className = 'breakdown-pts';
  countSpan.textContent = diagnostics.checksProvided + ' / 3 entered';
  header.appendChild(titleSpan);
  header.appendChild(countSpan);
  card.appendChild(header);
  if (diagnostics.checksProvided === 0) {
    card.appendChild(createFeedbackList([{ status: 'warn', badge: 'CHECK', text: 'No diagnostic checks entered yet. Write your 3 checks above before ticking the rubric below.' }]));
  } else {
    const notesBox = document.createElement('div');
    notesBox.className = 'submitted-notes';
    const notesLabel = document.createElement('p');
    notesLabel.className = 'checklist-heading';
    notesLabel.textContent = 'Your notes:';
    notesBox.appendChild(notesLabel);
    const ol = document.createElement('ol');
    for (const note of diagnostics.submittedChecks) {
      const li = document.createElement('li');
      li.textContent = note;
      ol.appendChild(li);
    }
    notesBox.appendChild(ol);
    card.appendChild(notesBox);
  }
  card.appendChild(createSelfCheckList('Tick honestly if your notes clearly covered:', diagnostics.selfCheckCriteria, onToggle));
  return card;
}

function createMerchantReplyCard(merchantReply, onToggle) {
  const card = document.createElement('div');
  card.className = 'breakdown-card';
  const header = document.createElement('div');
  header.className = 'breakdown-title';
  const titleSpan = document.createElement('span');
  titleSpan.textContent = '3. Merchant Reply (Guardrails + Self-Check)';
  const hasMechanicalIssue = merchantReply.isEmpty || !merchantReply.withinSentenceLimit || merchantReply.riskyFlags.length > 0;
  const badge = createStatusTag(hasMechanicalIssue ? 'CHECK' : 'PASS', hasMechanicalIssue ? (merchantReply.isEmpty || merchantReply.riskyFlags.length > 0 ? 'fail' : 'warn') : 'pass');
  header.appendChild(titleSpan);
  header.appendChild(badge);
  card.appendChild(header);
  card.appendChild(createFeedbackList(merchantReply.guardrails));
  card.appendChild(createSelfCheckList('Tick honestly if your reply clearly covered:', merchantReply.selfCheckCriteria, onToggle));
  return card;
}

function initLabApp() {
  const timerDisplay = document.getElementById('timer-display');
  const timerStatus = document.getElementById('timer-status');
  const timerStartBtn = document.getElementById('timer-start');
  const timerPauseBtn = document.getElementById('timer-pause');
  const timerResetBtn = document.getElementById('timer-reset');
  const form = document.getElementById('case-form');
  const expectedInput = document.getElementById('expected-payout');
  const gapInput = document.getElementById('unexplained-gap');
  const check1Input = document.getElementById('check-1');
  const check2Input = document.getElementById('check-2');
  const check3Input = document.getElementById('check-3');
  const replyInput = document.getElementById('merchant-reply');
  const replyCounter = document.getElementById('reply-counter');
  const revealBtn = document.getElementById('reveal-btn');
  const modelAnswerPanel = document.getElementById('model-answer-panel');
  const resultsPanel = document.getElementById('results-panel');
  const mathStatusPill = document.getElementById('math-status-pill');
  const selfCheckProgress = document.getElementById('selfcheck-progress');
  const breakdownGrid = document.getElementById('breakdown-grid');

  let remainingSeconds = INITIAL_TIMER_SECONDS;
  let timerId = null;

  function renderTimer(statusText) {
    timerDisplay.textContent = formatTimer(remainingSeconds);
    timerDisplay.classList.remove('is-warning', 'is-expired');
    if (remainingSeconds === 0) timerDisplay.classList.add('is-expired');
    else if (remainingSeconds <= 120) timerDisplay.classList.add('is-warning');
    if (statusText !== undefined) timerStatus.textContent = statusText;
  }

  function stopTimerInterval() {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  timerStartBtn.addEventListener('click', () => {
    if (timerId !== null) return;
    if (remainingSeconds === 0) remainingSeconds = INITIAL_TIMER_SECONDS;
    renderTimer('Running');
    timerId = window.setInterval(() => {
      if (remainingSeconds > 0) {
        remainingSeconds -= 1;
        renderTimer(remainingSeconds === 0 ? 'Time Up' : 'Running');
      }
      if (remainingSeconds === 0) stopTimerInterval();
    }, 1000);
  });

  timerPauseBtn.addEventListener('click', () => {
    if (timerId === null) return;
    stopTimerInterval();
    renderTimer('Paused');
  });

  timerResetBtn.addEventListener('click', () => {
    stopTimerInterval();
    remainingSeconds = INITIAL_TIMER_SECONDS;
    renderTimer('Ready');
  });

  function updateReplyCounter() {
    const text = replyInput.value;
    const sentences = countSentences(text);
    const words = countWords(text);
    replyCounter.textContent = sentences + ' sentence' + (sentences === 1 ? '' : 's') + ' \u00B7 ' + words + ' word' + (words === 1 ? '' : 's');
    replyCounter.classList.toggle('is-over', sentences > 3);
  }

  replyInput.addEventListener('input', updateReplyCounter);
  updateReplyCounter();

  function updateSelfCheckProgress() {
    const boxes = breakdownGrid.querySelectorAll('input[type="checkbox"]');
    let ticked = 0;
    for (const box of boxes) if (box.checked) ticked += 1;
    selfCheckProgress.textContent = 'Self-Check: ' + ticked + ' / ' + boxes.length + ' ticked';
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const result = evaluateSubmission({
      expectedPayoutInput: expectedInput.value,
      gapInput: gapInput.value,
      diagnosticChecks: [check1Input.value, check2Input.value, check3Input.value],
      merchantReply: replyInput.value
    });
    const mathPassed = result.arithmetic.status === 'PASS';
    mathStatusPill.textContent = mathPassed ? 'Math: PASS' : 'Math: CHECK';
    mathStatusPill.className = 'verdict-pill ' + (mathPassed ? 'verdict-pass' : 'verdict-fail');
    clearElement(breakdownGrid);
    breakdownGrid.appendChild(createArithmeticCard(result.arithmetic));
    breakdownGrid.appendChild(createDiagnosticsCard(result.diagnostics, updateSelfCheckProgress));
    breakdownGrid.appendChild(createMerchantReplyCard(result.merchantReply, updateSelfCheckProgress));
    updateSelfCheckProgress();
    resultsPanel.classList.remove('hidden');
    resultsPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  revealBtn.addEventListener('click', () => {
    const isHidden = modelAnswerPanel.classList.contains('hidden');
    if (isHidden) {
      modelAnswerPanel.classList.remove('hidden');
      revealBtn.setAttribute('aria-expanded', 'true');
      revealBtn.textContent = 'Hide Official Model Answer & Hiring Manager Rubric';
      modelAnswerPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
      modelAnswerPanel.classList.add('hidden');
      revealBtn.setAttribute('aria-expanded', 'false');
      revealBtn.textContent = 'Reveal Official Model Answer & Hiring Manager Rubric';
    }
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initLabApp);
  else initLabApp();
}
