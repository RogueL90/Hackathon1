// Lightweight client-side simulation of the trust & safety screening described
// in the spec (5.2 defamation mitigation, 5.3 scope boundary). A real system
// would run NLP/NER server-side; this is a heuristic demo pass.

const COMMON_WORDS_TITLECASE_ALLOWLIST = new Set([
  'I',
  'The',
  'A',
  'An',
  'My',
  'Our',
  'This',
  'That',
  'They',
  'He',
  'She',
  'It',
  'We',
  'You',
  'In',
  'On',
  'At',
  'To',
  'For',
  'And',
  'But',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]);

export interface NameDetectionResult {
  flagged: boolean;
  candidates: string[];
}

/**
 * Very simple heuristic: two consecutive capitalized words (e.g. "Jane Smith")
 * that aren't at the start of a sentence, or a single capitalized word
 * preceded by a name-indicating verb ("named", "called", "manager X").
 */
export function detectPossibleNames(text: string): NameDetectionResult {
  const candidates = new Set<string>();

  const consecutiveCapsRegex = /\b([A-Z][a-z]+)\s+([A-Z][a-z]+)\b/g;
  let match: RegExpExecArray | null;
  while ((match = consecutiveCapsRegex.exec(text)) !== null) {
    const [, first, second] = match;
    if (
      !COMMON_WORDS_TITLECASE_ALLOWLIST.has(first) &&
      !COMMON_WORDS_TITLECASE_ALLOWLIST.has(second)
    ) {
      candidates.add(`${first} ${second}`);
    }
  }

  const namedIndicatorRegex =
    /\b(named|called|manager|coworker|colleague)\s+([A-Z][a-z]+)\b/gi;
  while ((match = namedIndicatorRegex.exec(text)) !== null) {
    const [, , name] = match;
    if (!COMMON_WORDS_TITLECASE_ALLOWLIST.has(name)) {
      candidates.add(name);
    }
  }

  return { flagged: candidates.size > 0, candidates: Array.from(candidates) };
}

export interface ScopeBoundaryResult {
  flagged: boolean;
  matchedTerms: string[];
}

const SCOPE_BOUNDARY_KEYWORDS = [
  'assault',
  'sexual harassment',
  'groped',
  'stalking',
  'threatened',
  'threatening me',
  'physically',
  'hit me',
  'unsafe',
  'fired me for',
  'retaliated',
  'retaliation',
  'discriminat',
  'quid pro quo',
  'blackmail',
  'coerced',
  'coercion',
  'touched me',
  'unwanted contact',
];

/**
 * Detects language suggestive of harassment/discrimination/safety concerns
 * that should be routed to HR/legal/EEOC resources instead of (or in addition
 * to) a public review, per spec section 5.3.
 */
export function detectScopeBoundaryConcerns(text: string): ScopeBoundaryResult {
  const lower = text.toLowerCase();
  const matchedTerms = SCOPE_BOUNDARY_KEYWORDS.filter((term) => lower.includes(term));
  return { flagged: matchedTerms.length > 0, matchedTerms };
}

export function smallTeamWarning(headcountBand: string): string | null {
  if (headcountBand === '<5' || headcountBand === '5-19') {
    return `This department has a small headcount band (${headcountBand} people). Your review may be more identifiable than usual — consider keeping details general.`;
  }
  return null;
}
