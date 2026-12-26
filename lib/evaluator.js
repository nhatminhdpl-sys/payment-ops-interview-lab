/**
 * Payment Ops Interview Lab — Core Deterministic Evaluator
 * Exact BigInt minor-unit (cent) arithmetic + mechanical merchant-reply guardrails
 * + honest Hiring Manager self-check rubric criteria.
 * 100% pure, client-side, zero external dependencies, zero DOM/HTML manipulation.
 */

export const SAMPLE_CASE = Object.freeze({
  id: 'missing-50-payout',
  title: 'Where did the missing $50 go?',
  capturedCents: 640000n,
  refundedCents: 42500n,
  feesCents: 18500n,
  reserveCents: 30000n,
  bankReceivedCents: 544000n,
  expectedPayoutCents: 549000n,
  unexplainedGapCents: 5000n,
  maxReplySentences: 3,
  idealReplySentences: 2
});

export const DIAGNOSTIC_SELF_CHECK_CRITERIA = Object.freeze([
  Object.freeze({
    id: 'match-identifiers',
    label: 'Matched payout ID, settlement date, and currency/FX alignment between processor report and bank statement (ruling out cutoff timing or split batches).'
  }),
  Object.freeze({
    id: 'batch-adjustments',
    label: 'Checked itemized batch adjustments, dispute/account fees, and receiving or intermediary bank transfer charges without assuming the root cause.'
  }),
  Object.freeze({
    id: 'escalate-records',
    label: 'Planned a structured escalation to Settlement/Treasury Ops or banking partner with both source records (payout ID, processor CSV, and bank statement/trace reference).'
  })
]);

export const MERCHANT_REPLY_SELF_CHECK_CRITERIA = Object.freeze([
  Object.freeze({
    id: 'verified-facts',
    label: 'Clearly states what was already verified ($5,490.00 expected net payout vs. $5,440.00 bank deposit and confirmed $50.00 variance).'
  }),
  Object.freeze({
    id: 'clear-eta',
    label: 'Gives a clear, concrete update ETA (e.g., within 4 business hours / by EOD) without promising an unverified refund or guessing root cause.'
  })
]);

export function parseUsdToCents(raw) {
  if (typeof raw === 'bigint') return raw;
  if (raw === null || raw === undefined) return null;

  const str = String(raw).trim();
  if (!str) return null;

  const cleaned = str
    .replace(/^USD\s*/i, '')
    .replace(/\$/g, '')
    .replace(/,/g, '')
    .trim();

  if (!/^[+-]?\d+(?:\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }

  const isNegative = cleaned.startsWith('-');
  const unsigned = cleaned.replace(/^[+-]/, '');
  const [wholePart, fracPart = ''] = unsigned.split('.');
  const paddedFrac = (fracPart + '00').slice(0, 2);

  const cents = BigInt(wholePart) * 100n + BigInt(paddedFrac);
  return isNegative ? -cents : cents;
}

export function formatCentsUsd(cents) {
  const isNegative = cents < 0n;
  const abs = isNegative ? -cents : cents;
  const whole = abs / 100n;
  const frac = abs % 100n;

  const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fracFormatted = frac.toString().padStart(2, '0');
  return `${isNegative ? '-' : ''}$${wholeFormatted}.${fracFormatted}`;
}

export function computeExpectedPayoutCents({ capturedCents, refundedCents, feesCents, reserveCents }) {
  return capturedCents - refundedCents - feesCents - reserveCents;
}

export function computeGapCents(expectedPayoutCents, bankReceivedCents) {
  return expectedPayoutCents - bankReceivedCents;
}

export function countSentences(text) {
  if (!text || !String(text).trim()) return 0;

  let normalized = String(text).trim();
  normalized = normalized.replace(/(\d)\.(\d)/g, '$1<DEC>$2');
  normalized = normalized.replace(
    /\b(?:e\.g|i\.e|vs|etc|mr|mrs|ms|dr|inc|ltd|co|st|u\.s|u\.k|a\.m|p\.m|est|pst|gmt|utc|et|pt)\./gi,
    (m) => m.replace(/\./g, '<ABBR>')
  );

  const segments = normalized
    .split(/[.!?]+(?:\s+|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  return segments.length;
}

export function countWords(text) {
  if (!text || !String(text).trim()) return 0;
  return String(text).trim().split(/\s+/).filter(Boolean).length;
}

const RISKY_REPLY_PATTERNS = [
  {
    id: 'money-lost',
    label: 'Alarmist language ("money is lost" / "missing forever" / "stolen")',
    pattern: /\b(money|funds?|payout|\$?50)\s+(is|are|was|were)\s+(lost|gone|stolen|disappeared|missing\s+forever)\b|\blost\s+your\s+(money|funds)\b/i
  },
  {
    id: 'premature-refund',
    label: 'Premature refund or credit promise before verification',
    pattern: /\b(we\s+will|i\s+will|i'll|we'll|going\s+to|promise\s+to)\s+(immediately\s+)?(refund|credit|reimburse|wire|send\s+you|cover|pay\s+back)\b/i
  },
  {
    id: 'unverified-blame',
    label: 'Premature blame or guarantee without evidence',
    pattern: /\b(guarantee|definitely\s+(a\s+)?(bank|processor|system)\s+(error|bug|fault|glitch)|100%\s+sure|your\s+bank\s+(took|stole|messed\s+up))\b/i
  }
];

export function evaluateSubmission(submission) {
  const expectedPayoutCents = computeExpectedPayoutCents(SAMPLE_CASE);
  const actualGapCents = computeGapCents(expectedPayoutCents, SAMPLE_CASE.bankReceivedCents);

  const submittedExpectedCents = parseUsdToCents(submission?.expectedPayoutInput);
  const submittedGapCents = parseUsdToCents(submission?.gapInput);

  const expectedCorrect = submittedExpectedCents === expectedPayoutCents;
  const gapCorrect = submittedGapCents === actualGapCents;
  const expectedStatus = expectedCorrect ? 'PASS' : 'CHECK';
  const gapStatus = gapCorrect ? 'PASS' : 'CHECK';
  const arithmeticStatus = expectedCorrect && gapCorrect ? 'PASS' : 'CHECK';

  const arithmeticFeedback = [
    expectedCorrect
      ? {
          status: 'pass',
          badge: 'PASS',
          text: `Expected net payout exact match: ${formatCentsUsd(expectedPayoutCents)} ($6,400 - $425 - $185 - $300).`
        }
      : {
          status: 'fail',
          badge: 'CHECK',
          text: `Expected net payout should be ${formatCentsUsd(expectedPayoutCents)} ($6,400 captured - $425 refunded - $185 fees - $300 reserve).`
        },
    gapCorrect
      ? {
          status: 'pass',
          badge: 'PASS',
          text: `Unexplained gap exact match: ${formatCentsUsd(actualGapCents)} (${formatCentsUsd(expectedPayoutCents)} expected - ${formatCentsUsd(SAMPLE_CASE.bankReceivedCents)} bank deposit).`
        }
      : {
          status: 'fail',
          badge: 'CHECK',
          text: `Unexplained gap should be ${formatCentsUsd(actualGapCents)} (${formatCentsUsd(expectedPayoutCents)} expected minus ${formatCentsUsd(SAMPLE_CASE.bankReceivedCents)} settled at bank).`
        }
  ];

  const rawChecks = Array.isArray(submission?.diagnosticChecks)
    ? submission.diagnosticChecks
    : [String(submission?.diagnosticChecks ?? '')];
  const submittedChecks = rawChecks.map((c) => String(c ?? '').trim()).filter(Boolean);

  const replyText = String(submission?.merchantReply ?? '').trim();
  const isEmpty = replyText.length === 0;
  const sentenceCount = countSentences(replyText);
  const wordCount = countWords(replyText);
  const withinSentenceLimit = !isEmpty && sentenceCount >= 1 && sentenceCount <= SAMPLE_CASE.maxReplySentences;

  const riskyFlags = [];
  const guardrails = [];

  if (isEmpty) {
    guardrails.push({
      id: 'non-empty',
      status: 'fail',
      badge: 'CHECK',
      text: 'Merchant reply is empty. Draft a concise 2-sentence merchant update before reviewing.'
    });
  } else {
    guardrails.push({
      id: 'non-empty',
      status: 'pass',
      badge: 'PASS',
      text: `Reply provided (${wordCount} word${wordCount === 1 ? '' : 's'}).`
    });

    if (withinSentenceLimit) {
      guardrails.push({
        id: 'sentence-limit',
        status: 'pass',
        badge: 'PASS',
        text: `Sentence limit: ${sentenceCount} sentence${sentenceCount === 1 ? '' : 's'} (within <= ${SAMPLE_CASE.maxReplySentences} sentence limit; aim for 2).`
      });
    } else {
      guardrails.push({
        id: 'sentence-limit',
        status: 'warn',
        badge: 'CHECK',
        text: `Sentence limit exceeded: ${sentenceCount} sentences (${wordCount} words). Trim to <= ${SAMPLE_CASE.maxReplySentences} sentences (target: 2).`
      });
    }

    for (const risk of RISKY_REPLY_PATTERNS) {
      if (risk.pattern.test(replyText)) {
        riskyFlags.push({ id: risk.id, label: risk.label });
        guardrails.push({
          id: risk.id,
          status: 'fail',
          badge: 'FLAG',
          text: `Risky phrasing flagged: ${risk.label}. Never promise unverified credits or tell a merchant funds are lost.`
        });
      }
    }

    if (riskyFlags.length === 0) {
      guardrails.push({
        id: 'risky-phrases',
        status: 'pass',
        badge: 'PASS',
        text: 'Risky-phrase scan: No alarmist loss wording, premature refund promises, or unverified blame detected.'
      });
    }
  }

  return {
    arithmetic: {
      status: arithmeticStatus,
      expectedStatus,
      gapStatus,
      expectedCorrect,
      gapCorrect,
      expectedPayoutCents,
      actualGapCents,
      submittedExpectedCents,
      submittedGapCents,
      feedback: arithmeticFeedback
    },
    diagnostics: {
      checksProvided: submittedChecks.length,
      submittedChecks,
      selfCheckCriteria: DIAGNOSTIC_SELF_CHECK_CRITERIA
    },
    merchantReply: {
      isEmpty,
      sentenceCount,
      wordCount,
      withinSentenceLimit,
      riskyFlags,
      guardrails,
      selfCheckCriteria: MERCHANT_REPLY_SELF_CHECK_CRITERIA
    }
  };
}
