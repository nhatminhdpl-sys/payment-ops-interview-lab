/**
 * Payment Ops Interview Lab — Core Deterministic Evaluator
 * Exact BigInt minor-unit (cent) arithmetic + rubric keyword & comms discipline scoring.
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

/**
 * Parse a USD string or number into exact BigInt cents.
 * Accepts formats like "$5,490", "5490.00", "50", "-50.25", "USD 5,490.00".
 * Returns null if invalid or empty.
 * @param {string|number|bigint|null|undefined} raw
 * @returns {bigint|null}
 */
export function parseUsdToCents(raw) {
  if (typeof raw === 'bigint') return raw;
  if (raw === null || raw === undefined) return null;

  const str = String(raw).trim();
  if (!str) return null;

  // Strip optional USD prefix, dollar sign, spaces, and thousands commas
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

/**
 * Format BigInt cents as a USD currency string (e.g. 549000n -> "$5,490.00").
 * @param {bigint} cents
 * @returns {string}
 */
export function formatCentsUsd(cents) {
  const isNegative = cents < 0n;
  const abs = isNegative ? -cents : cents;
  const whole = abs / 100n;
  const frac = abs % 100n;

  const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fracFormatted = frac.toString().padStart(2, '0');
  return `${isNegative ? '-' : ''}$${wholeFormatted}.${fracFormatted}`;
}

/**
 * Compute expected net payout in exact BigInt cents:
 * expected = captured - refunded - fees - reserve
 * @param {{ capturedCents: bigint, refundedCents: bigint, feesCents: bigint, reserveCents: bigint }} ledger
 * @returns {bigint}
 */
export function computeExpectedPayoutCents({ capturedCents, refundedCents, feesCents, reserveCents }) {
  return capturedCents - refundedCents - feesCents - reserveCents;
}

/**
 * Compute unexplained variance in exact BigInt cents:
 * gap = expectedPayout - bankReceived
 * @param {bigint} expectedPayoutCents
 * @param {bigint} bankReceivedCents
 * @returns {bigint}
 */
export function computeGapCents(expectedPayoutCents, bankReceivedCents) {
  return expectedPayoutCents - bankReceivedCents;
}

/**
 * Count sentences in a reply without falsely splitting on decimal amounts ($5,490.00)
 * or common abbreviations (e.g., e.g., i.e., vs., Dr., Mr., Ms., Inc., Ltd., U.S., U.K., a.m., p.m.).
 * @param {string} text
 * @returns {number}
 */
export function countSentences(text) {
  if (!text || !String(text).trim()) return 0;

  let normalized = String(text).trim();
  // Protect decimal numbers like 5,490.00 or 50.00
  normalized = normalized.replace(/(\d)\.(\d)/g, '$1<DEC>$2');
  // Protect common abbreviations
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

/**
 * Count words in a string.
 * @param {string} text
 * @returns {number}
 */
export function countWords(text) {
  if (!text || !String(text).trim()) return 0;
  return String(text).trim().split(/\s+/).filter(Boolean).length;
}

const DIAGNOSTIC_RUBRIC = [
  {
    id: 'match-identifiers',
    label: 'Payout ID, currency & settlement date matching',
    points: 14,
    patterns: [
      /\bpayout\s*(id|ref|reference|number|batch)?\b/i,
      /\b(batch|settlement|deposit|value)\s*(id|date|ref|reference|cutoff|window)\b/i,
      /\b(currency|fx|exchange\s*rate|cross[-\s]?border)\b/i,
      /\bmatch(ing|ed)?\b.*\b(bank|statement|report|ledger|deposit)\b/i,
      /\b(trace|utr|ach|wire|sepa|bacs|faster\s*payments)\s*(id|number|ref|reference)?\b/i
    ],
    hitFeedback: 'Verified payout ID, settlement date, and currency/batch alignment between processor report and bank statement.',
    missFeedback: 'Check payout ID, settlement date, and currency/FX alignment between the processor payout report and bank statement first.'
  },
  {
    id: 'batch-adjustments',
    label: 'Unitemized batch adjustments & transfer/bank charges (without assuming)',
    points: 14,
    patterns: [
      /\b(wire|ach|transfer|intermediary|correspondent|receiving|lifting|bank)\s*(fee|fees|charge|charges|deduction)\b/i,
      /\b(batch|manual|prior|carryover|negative|balance)\s*(adjustment|adjustments|deduction|offset|clawback)\b/i,
      /\b(chargeback|dispute|retrieval|monthly|account|payout|fixed)\s*(fee|fees|charge|charges)\b/i,
      /\b(itemized|line[-\s]?item|breakdown|unitemized|fee\s*schedule)\b/i,
      /\b(split\s*payout|partial\s*settlement|second\s*tranche)\b/i
    ],
    hitFeedback: 'Checked for unitemized batch adjustments, dispute fees, or bank/intermediary transfer charges without guessing.',
    missFeedback: 'Inspect line-item batch adjustments, dispute/account fees, or receiving/intermediary bank transfer charges before assuming root cause.'
  },
  {
    id: 'escalate-records',
    label: 'Structured escalation with source records',
    points: 12,
    patterns: [
      /\b(escalat(e|ing|ion)|treasury|settlement\s*ops|banking\s*ops|processor\s*support|bank\s*partner|tier\s*2|l2)\b/i,
      /\b(source\s*record|source\s*records|audit\s*trail|mt940|camt|remittance\s*advice)\b/i,
      /\b(ticket|case|incident)\b.*\b(attach|includ|with|reference|id|csv|statement)\b/i
    ],
    hitFeedback: 'Planned structured escalation with source records (payout ID, bank statement, and trace reference).',
    missFeedback: 'Include an escalation path (Treasury/Settlement Ops or processor support) backed by source records (payout ID, bank statement, trace reference).'
  }
];

const RISKY_REPLY_PATTERNS = [
  {
    id: 'money-lost',
    label: 'Alarmist language ("money is lost" / "missing forever" / "stolen")',
    penalty: 10,
    pattern: /\b(money|funds?|payout|\$?50)\s+(is|are|was|were)\s+(lost|gone|stolen|disappeared)\b|\blost\s+your\s+(money|funds)\b/i
  },
  {
    id: 'premature-refund',
    label: 'Premature refund or credit promise before verification',
    penalty: 10,
    pattern: /\b(we\s+will|i\s+will|i'll|we'll|going\s+to|promise\s+to)\s+(immediately\s+)?(refund|credit|reimburse|wire|send\s+you|cover|pay\s+back)\b/i
  },
  {
    id: 'unverified-blame',
    label: 'Premature blame or guarantee without evidence',
    penalty: 6,
    pattern: /\b(guarantee|definitely\s+(a\s+)?(bank|processor|system)\s+(error|bug|fault|glitch)|100%\s+sure|your\s+bank\s+(took|stole|messed\s+up))\b/i
  }
];

const REPLY_VERIFIED_PATTERNS = [
  /\b(verif(y|ied|ying)|confirm(ed|ing)?|review(ed|ing)?|reconcil(e|ed|ing)|checked)\b/i,
  /\$?\s*5,?490\b|\$?\s*5,?440\b|\$?\s*50\b/i,
  /\b(variance|difference|discrepancy|gap|shortfall|batch|payout)\b/i
];

const REPLY_ETA_PATTERNS = [
  /\b(eta|update\s+you|follow\s+up|get\s+back|circle\s+back|let\s+you\s+know|revert)\b/i,
  /\b(\d+\s*(hour|hours|hr|hrs|business\s*day|business\s*days|day|days|min|mins|minutes)|eod|end\s+of\s+day|today|tomorrow|by\s+\d{1,2}\s*(am|pm|utc|est|et|gmt|bst))\b/i
];

/**
 * Evaluate a candidate's complete answer for the Free Sample Case.
 *
 * @param {{
 *   expectedPayoutInput: string|number,
 *   gapInput: string|number,
 *   diagnosticChecks: string[]|string,
 *   merchantReply: string
 * }} submission
 */
export function evaluateSubmission(submission) {
  const expectedPayoutCents = computeExpectedPayoutCents(SAMPLE_CASE);
  const actualGapCents = computeGapCents(expectedPayoutCents, SAMPLE_CASE.bankReceivedCents);

  const submittedExpectedCents = parseUsdToCents(submission?.expectedPayoutInput);
  const submittedGapCents = parseUsdToCents(submission?.gapInput);

  // 1. Arithmetic Scoring (30 points: 15 expected payout + 15 gap)
  const expectedCorrect = submittedExpectedCents === expectedPayoutCents;
  const gapCorrect = submittedGapCents === actualGapCents;
  const arithmeticScore = (expectedCorrect ? 15 : 0) + (gapCorrect ? 15 : 0);

  const arithmeticFeedback = [];
  if (expectedCorrect) {
    arithmeticFeedback.push({
      status: 'pass',
      text: `Expected net payout exact match: ${formatCentsUsd(expectedPayoutCents)} ($6,400 - $425 - $185 - $300).`
    });
  } else {
    arithmeticFeedback.push({
      status: 'fail',
      text: `Expected net payout should be ${formatCentsUsd(expectedPayoutCents)} ($6,400 captured - $425 refunded - $185 fees - $300 reserve).`
    });
  }

  if (gapCorrect) {
    arithmeticFeedback.push({
      status: 'pass',
      text: `Unexplained variance exact match: ${formatCentsUsd(actualGapCents)} (${formatCentsUsd(expectedPayoutCents)} expected - ${formatCentsUsd(SAMPLE_CASE.bankReceivedCents)} bank deposit).`
    });
  } else {
    arithmeticFeedback.push({
      status: 'fail',
      text: `Unexplained variance should be ${formatCentsUsd(actualGapCents)} (${formatCentsUsd(expectedPayoutCents)} expected minus ${formatCentsUsd(SAMPLE_CASE.bankReceivedCents)} settled at bank).`
    });
  }

  // 2. Diagnostic Rubric Scoring (40 points)
  const rawChecks = Array.isArray(submission?.diagnosticChecks)
    ? submission.diagnosticChecks
    : [String(submission?.diagnosticChecks ?? '')];
  const nonEmptyChecks = rawChecks.map((c) => String(c ?? '').trim()).filter(Boolean);
  const combinedChecks = nonEmptyChecks.join('\n');

  let diagnosticScore = 0;
  const diagnosticFeedback = [];
  const matchedDiagnosticIds = [];

  for (const item of DIAGNOSTIC_RUBRIC) {
    const matched = item.patterns.some((rx) => rx.test(combinedChecks));
    if (matched) {
      diagnosticScore += item.points;
      matchedDiagnosticIds.push(item.id);
      diagnosticFeedback.push({ status: 'pass', text: item.hitFeedback });
    } else {
      diagnosticFeedback.push({ status: 'warn', text: item.missFeedback });
    }
  }

  // 3. Merchant Reply Discipline Scoring (30 points max, floored at 0)
  const replyText = String(submission?.merchantReply ?? '').trim();
  const sentenceCount = countSentences(replyText);
  const wordCount = countWords(replyText);

  let replyScore = 0;
  const replyFeedback = [];
  const riskyFlags = [];

  if (!replyText) {
    replyFeedback.push({
      status: 'fail',
      text: 'No merchant reply provided. Write a concise 2-sentence update stating what was verified and when you will follow up.'
    });
  } else {
    // Conciseness (10 pts)
    if (sentenceCount >= 1 && sentenceCount <= SAMPLE_CASE.maxReplySentences) {
      replyScore += 10;
      replyFeedback.push({
        status: 'pass',
        text: `Concise length: ${sentenceCount} sentence${sentenceCount === 1 ? '' : 's'} (${wordCount} words), within the <= 3 sentence limit.`
      });
    } else {
      replyScore += 3;
      replyFeedback.push({
        status: 'warn',
        text: `Reply has ${sentenceCount} sentences (target: 2 sentences, max 3). Trim to executive merchant-ready length.`
      });
    }

    // Verified facts (10 pts)
    const verifiedMatches = REPLY_VERIFIED_PATTERNS.filter((rx) => rx.test(replyText)).length;
    if (verifiedMatches >= 2) {
      replyScore += 10;
      replyFeedback.push({
        status: 'pass',
        text: 'Clearly states what was verified (payout calculation / $50 variance against bank deposit).'
      });
    } else if (verifiedMatches === 1) {
      replyScore += 5;
      replyFeedback.push({
        status: 'warn',
        text: 'Partially states verified facts. Explicitly reference the verified payout figures ($5,490 vs $5,440 / $50 variance).'
      });
    } else {
      replyFeedback.push({
        status: 'fail',
        text: 'State what you have already verified (e.g., confirmed the $5,490 net payout vs $5,440 bank receipt and $50 variance).'
      });
    }

    // Update ETA / next step (10 pts)
    const hasEta = REPLY_ETA_PATTERNS.some((rx) => rx.test(replyText));
    if (hasEta) {
      replyScore += 10;
      replyFeedback.push({
        status: 'pass',
        text: 'Includes a clear follow-up commitment / update ETA for the merchant.'
      });
    } else {
      replyFeedback.push({
        status: 'warn',
        text: 'Add a concrete update ETA (e.g., "We will update you within 4 business hours / by EOD") so the merchant knows when to expect resolution.'
      });
    }

    // Risky phrase / premature promise penalties
    for (const risk of RISKY_REPLY_PATTERNS) {
      if (risk.pattern.test(replyText)) {
        riskyFlags.push({ id: risk.id, label: risk.label, penalty: risk.penalty });
        replyScore -= risk.penalty;
        replyFeedback.push({
          status: 'fail',
          text: `Risk flag (-${risk.penalty} pts): ${risk.label}. Never promise unverified credits or tell a merchant funds are lost.`
        });
      }
    }
  }

  replyScore = Math.max(0, Math.min(30, replyScore));

  const totalScore = Math.max(0, Math.min(100, arithmeticScore + diagnosticScore + replyScore));

  let verdict = 'Practice Again';
  let verdictTone = 'fail';
  if (totalScore >= 85) {
    verdict = 'Strong Hire Signal';
    verdictTone = 'pass';
  } else if (totalScore >= 70) {
    verdict = 'Solid Hire Signal';
    verdictTone = 'good';
  } else if (totalScore >= 50) {
    verdict = 'Borderline — Tighten Rubric Coverage';
    verdictTone = 'warn';
  }

  return {
    totalScore,
    maxScore: 100,
    verdict,
    verdictTone,
    breakdown: {
      arithmetic: {
        score: arithmeticScore,
        max: 30,
        expectedCorrect,
        gapCorrect,
        expectedPayoutCents,
        actualGapCents,
        submittedExpectedCents,
        submittedGapCents,
        feedback: arithmeticFeedback
      },
      diagnostics: {
        score: diagnosticScore,
        max: 40,
        matchedIds: matchedDiagnosticIds,
        checksProvided: nonEmptyChecks.length,
        feedback: diagnosticFeedback
      },
      merchantReply: {
        score: replyScore,
        max: 30,
        sentenceCount,
        wordCount,
        riskyFlags,
        feedback: replyFeedback
      }
    }
  };
}
