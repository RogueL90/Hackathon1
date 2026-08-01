/**
 * Trust & safety screening pipeline (plan.md sections 4 and 5.2/5.3).
 *
 * This is intentionally simple regex/keyword heuristics appropriate for an
 * MVP/hackathon — swap in a real NER model or moderation API later. The goal
 * is to categorize findings so the API layer can decide what to block vs.
 * warn vs. flag for human moderation.
 */

// Common capitalized words that look like names but usually aren't, to cut
// down on false positives from sentence-start capitalization, month names, etc.
const NAME_FALSE_POSITIVES = new Set(
  [
    "I",
    "The",
    "My",
    "Our",
    "They",
    "He",
    "She",
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
    "HR",
    "EEOC",
  ].map((w) => w.toLowerCase())
);

// Matches "Firstname Lastname" style two-capitalized-word sequences, plus
// common honorifics followed by a name.
const FULL_NAME_REGEX = /\b([A-Z][a-z]{1,20})\s+([A-Z][a-z]{1,20})\b/g;
const HONORIFIC_REGEX = /\b(Mr|Mrs|Ms|Mx|Dr)\.?\s+[A-Z][a-z]{1,20}\b/g;

// Harassment / discrimination / safety patterns that indicate the report
// belongs with HR/legal/EEOC rather than (or in addition to) a public review.
const SCOPE_BOUNDARY_PATTERNS: { key: string; regex: RegExp }[] = [
  { key: "physical_safety", regex: /\b(assault(ed)?|groped|touched me|physically (threatened|hurt)|unsafe|followed me home)\b/i },
  { key: "quid_pro_quo", regex: /\b(quid pro quo|sleep with (me|him|her)|sex(ual)? favou?rs?|promotion (if|for) sex)\b/i },
  { key: "retaliation", regex: /\b(fired me|demoted me (after|because)|retaliat(ed|ion)|terminated me (after|because))\b/i },
  { key: "hostile_environment", regex: /\bhostile work environment\b/i },
  { key: "discrimination", regex: /\b(discriminat(ed|ion|e) (against|because)|denied (promotion|raise) because (i'?m|i am|of my))\b/i },
  { key: "legal_reference", regex: /\b(eeoc|lawsuit|sued|filed a complaint with|attorney|lawyer)\b/i },
  { key: "threat", regex: /\b(threatened (me|to)|said (he|she|they)('d| would) (hurt|kill|fire) me)\b/i },
];

export interface ScreeningResult {
  blocked: boolean; // must be fixed before submission is accepted at all
  scopeFlagged: boolean; // matches harassment/discrimination/safety — route to resources
  smallTeamWarning: boolean; // department is small enough that content may be identifiable
  findings: ScreeningFinding[];
}

export interface ScreeningFinding {
  type: "possible_name" | "scope_boundary" | "small_team";
  detail: string;
}

export function detectPossibleNames(text: string): string[] {
  const matches = new Set<string>();
  for (const m of text.matchAll(FULL_NAME_REGEX)) {
    const [full, first] = m;
    if (NAME_FALSE_POSITIVES.has(first.toLowerCase())) continue;
    matches.add(full);
  }
  for (const m of text.matchAll(HONORIFIC_REGEX)) {
    matches.add(m[0]);
  }
  return Array.from(matches);
}

export function detectScopeBoundary(text: string): string[] {
  const hits: string[] = [];
  for (const { key, regex } of SCOPE_BOUNDARY_PATTERNS) {
    if (regex.test(text)) hits.push(key);
  }
  return hits;
}

const SMALL_TEAM_THRESHOLD = 5;

/**
 * Runs the full screen. `combinedText` should include the narrative plus any
 * free-text category fields (e.g. "Other").
 */
export function runScreening(params: {
  combinedText: string;
  departmentSizeEstimate: number | null | undefined;
  acknowledgedSmallTeam: boolean;
  acknowledgedScope: boolean;
}): ScreeningResult {
  const findings: ScreeningFinding[] = [];

  const possibleNames = detectPossibleNames(params.combinedText);
  if (possibleNames.length > 0) {
    findings.push({
      type: "possible_name",
      detail: `Possible named individual(s) detected: ${possibleNames.join(", ")}`,
    });
  }

  const scopeHits = detectScopeBoundary(params.combinedText);
  if (scopeHits.length > 0) {
    findings.push({
      type: "scope_boundary",
      detail: `Matches patterns suggestive of: ${scopeHits.join(", ")}`,
    });
  }

  let smallTeamWarning = false;
  if (
    typeof params.departmentSizeEstimate === "number" &&
    params.departmentSizeEstimate > 0 &&
    params.departmentSizeEstimate <= SMALL_TEAM_THRESHOLD
  ) {
    smallTeamWarning = true;
    findings.push({
      type: "small_team",
      detail: `This department has an estimated ${params.departmentSizeEstimate} people — your review may be identifiable.`,
    });
  }

  // Named individuals are a hard block — the single biggest lever for
  // reducing defamation exposure (plan.md 5.2). User must edit and resubmit.
  const blocked = possibleNames.length > 0;

  // Scope boundary and small-team warnings can be overridden by explicit
  // user acknowledgement (interstitial "continue anyway" per plan.md 5.3).
  const scopeFlagged = scopeHits.length > 0 && !params.acknowledgedScope;
  if (smallTeamWarning && !params.acknowledgedSmallTeam) {
    // Not blocked outright, but surfaced back to caller via findings; the
    // route layer decides whether to require acknowledgement before saving.
  }

  return {
    blocked,
    scopeFlagged,
    smallTeamWarning: smallTeamWarning && !params.acknowledgedSmallTeam,
    findings,
  };
}
