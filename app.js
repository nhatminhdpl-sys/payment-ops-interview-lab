/**
 * Payment Ops Interview Lab — Interactive Sample App Controller
 * Strict CSP compatible. Uses textContent + createElement only (zero innerHTML).
 */

import { countSentences, countWords, evaluateSubmission } from './lib/evaluator.js';

const INITIAL_TIMER_SECONDS = 10 * 60;

function formatTimer(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function clearElement(el) {
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

function createBreakdownCard(title, score, max, feedbackItems) {
  const card = document.createElement('div');
  card.className = 'breakdown-card';

  const header = document.createElement('div');
  header.className = 'breakdown-title';

  const titleSpan = document.createElement('span');
  titleSpan.textContent = title;

  const ptsSpan = document.createElement('span');
  ptsSpan.className = 'breakdown-pts';
  ptsSpan.textContent = `${score} / ${max} pts`;

  header.appendChild(titleSpan);
  header.appendChild(ptsSpan);
  card.appendChild(header);

  const list = document.createElement('ul');
  list.className = 'feedback-list';

  for (const item of feedbackItems) {
    const li = document.createElement('li');
    const tone = item.status === 'pass' ? 'feedback-pass' : item.status === 'warn' ? 'feedback-warn' : 'feedback-fail';
    li.className = `feedback-item ${tone}`;
    li.textContent = item.text;
    list.appendChild(li);
  }

  card.appendChild(list);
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
  const scoreValue = document.getElementById('score-value');
  const verdictPill = document.getElementById('verdict-pill');
  const breakdownGrid = document.getElementById('breakdown-grid');

  // --- 10-Minute Countdown Timer ---
  let remainingSeconds = INITIAL_TIMER_SECONDS;
  let timerId = null;

  function renderTimer(statusText) {
    timerDisplay.textContent = formatTimer(remainingSeconds);
    timerDisplay.classList.remove('is-warning', 'is-expired');
    if (remainingSeconds === 0) {
      timerDisplay.classList.add('is-expired');
    } else if (remainingSeconds <= 120) {
      timerDisplay.classList.add('is-warning');
    }
    if (statusText !== undefined) {
      timerStatus.textContent = statusText;
    }
  }

  function stopTimerInterval() {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  timerStartBtn.addEventListener('click', () => {
    if (timerId !== null) return;
    if (remainingSeconds === 0) {
      remainingSeconds = INITIAL_TIMER_SECONDS;
    }
    renderTimer('Running');
    timerId = window.setInterval(() => {
      if (remainingSeconds > 0) {
        remainingSeconds -= 1;
        renderTimer(remainingSeconds === 0 ? 'Time Up' : 'Running');
      }
      if (remainingSeconds === 0) {
        stopTimerInterval();
      }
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

  // --- Live Sentence & Word Counter ---
  function updateReplyCounter() {
    const text = replyInput.value;
    const sentences = countSentences(text);
    const words = countWords(text);
    replyCounter.textContent = `${sentences} sentence${sentences === 1 ? '' : 's'} \u00B7 ${words} word${words === 1 ? '' : 's'}`;
    if (sentences > 3) {
      replyCounter.classList.add('is-over');
    } else {
      replyCounter.classList.remove('is-over');
    }
  }

  replyInput.addEventListener('input', updateReplyCounter);
  updateReplyCounter();

  // --- Score My Answer ---
  form.addEventListener('submit', (event) => {
    event.preventDefault();

    const result = evaluateSubmission({
      expectedPayoutInput: expectedInput.value,
      gapInput: gapInput.value,
      diagnosticChecks: [check1Input.value, check2Input.value, check3Input.value],
      merchantReply: replyInput.value
    });

    scoreValue.textContent = String(result.totalScore);
    verdictPill.textContent = result.verdict;
    verdictPill.className = `verdict-pill verdict-${result.verdictTone}`;

    clearElement(breakdownGrid);
    breakdownGrid.appendChild(
      createBreakdownCard(
        '1. Payout Arithmetic',
        result.breakdown.arithmetic.score,
        result.breakdown.arithmetic.max,
        result.breakdown.arithmetic.feedback
      )
    );
    breakdownGrid.appendChild(
      createBreakdownCard(
        '2. Diagnostic Checks',
        result.breakdown.diagnostics.score,
        result.breakdown.diagnostics.max,
        result.breakdown.diagnostics.feedback
      )
    );
    breakdownGrid.appendChild(
      createBreakdownCard(
        '3. Merchant Reply Discipline',
        result.breakdown.merchantReply.score,
        result.breakdown.merchantReply.max,
        result.breakdown.merchantReply.feedback
      )
    );

    resultsPanel.classList.remove('hidden');
    resultsPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  // --- Reveal Model Answer & Hiring Manager Rubric ---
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
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLabApp);
  } else {
    initLabApp();
  }
}
