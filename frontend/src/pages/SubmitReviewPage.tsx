import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError, getDepartments, listCategories, listCompanies, submitReview } from '../api/client';
import type { CategoryTagMeta, Company, Department } from '../data/types';
import CompanyLogo from '../components/CompanyLogo';
import NotFormalComplaintBanner from '../components/NotFormalComplaintBanner';
import { detectPossibleNames, detectScopeBoundaryConcerns } from '../utils/screening';
import { getSubmissionTicket } from '../utils/session';

const MIN_CHARS = 150;
const MAX_CHARS = 1000;

type Step = 1 | 2 | 3 | 4 | 5;

export default function SubmitReviewPage() {
  const [searchParams] = useSearchParams();
  const preselectedCompanyId = searchParams.get('companyId') ?? undefined;

  const [companies, setCompanies] = useState<Company[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<CategoryTagMeta[]>([]);

  const [step, setStep] = useState<Step>(1);
  const [companyId, setCompanyId] = useState<string | undefined>(preselectedCompanyId);
  const [departmentId, setDepartmentId] = useState<string | undefined>();
  const [tagIds, setTagIds] = useState<Set<string>>(new Set());
  const [text, setText] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  const [acknowledgedScopeBoundary, setAcknowledgedScopeBoundary] = useState(false);
  const [acknowledgedSmallTeam, setAcknowledgedSmallTeam] = useState(false);

  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    listCompanies().then(setCompanies).catch(() => setCompanies([]));
    // "Other" requires an accompanying free-text field the current UI
    // doesn't collect, so it's left out of the picker for now.
    listCategories()
      .then((cats) => setCategoryOptions(cats.filter((c) => !c.isFreeText)))
      .catch(() => setCategoryOptions([]));
  }, []);

  useEffect(() => {
    if (!companyId) {
      setDepartments([]);
      return;
    }
    getDepartments(companyId).then(setDepartments).catch(() => setDepartments([]));
  }, [companyId]);

  const company = companies.find((c) => c.id === companyId);
  const department = departments.find((d) => d.id === departmentId);
  const ticket = companyId ? getSubmissionTicket(companyId) : null;

  const nameDetection = useMemo(() => detectPossibleNames(text), [text]);
  const scopeBoundary = useMemo(() => detectScopeBoundaryConcerns(text), [text]);
  const isSmallTeam =
    typeof department?.sizeEstimate === 'number' && department.sizeEstimate > 0 && department.sizeEstimate <= 5;

  const canContinueStep1 = Boolean(companyId);
  const canContinueStep2 = Boolean(departmentId);
  const canContinueStep3 = tagIds.size > 0;
  const canContinueStep4 =
    text.trim().length >= MIN_CHARS &&
    text.trim().length <= MAX_CHARS &&
    !nameDetection.flagged &&
    (!scopeBoundary.flagged || acknowledgedScopeBoundary) &&
    (!isSmallTeam || acknowledgedSmallTeam);

  const toggleTag = (tagId: string) => {
    setTagIds((prev) => {
      const next = new Set(prev);
      if (next.has(tagId)) next.delete(tagId);
      else next.add(tagId);
      return next;
    });
  };

  const goNext = () => setStep((s) => Math.min(5, s + 1) as Step);
  const goBack = () => setStep((s) => Math.max(1, s - 1) as Step);

  const handleSubmit = async () => {
    if (!companyId || !departmentId) return;
    const currentTicket = getSubmissionTicket(companyId);
    if (!currentTicket) {
      setSubmitError('Your verification has expired or was never completed for this company.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      await submitReview(
        {
          departmentId,
          text: text.trim(),
          rating: rating ?? undefined,
          categories: Array.from(tagIds).map((tagId) => ({ tagId })),
          acknowledgedScope: acknowledgedScopeBoundary,
          acknowledgedSmallTeam: acknowledgedSmallTeam,
        },
        currentTicket,
      );
      setSubmitted(true);
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
      } else {
        setSubmitError('Something went wrong submitting your review.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-8 w-8">
            <path
              fillRule="evenodd"
              d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
              clipRule="evenodd"
            />
          </svg>
        </div>
        <h1 className="mt-6 text-2xl font-bold text-ink-900">Thanks for sharing</h1>
        <p className="mt-3 text-ink-600">
          Your review of <span className="font-medium">{company?.name}</span> ({department?.name})
          has been queued for moderation. Once approved, it may appear with a short
          random delay to protect your anonymity.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link
            to={company ? `/company/${company.id}` : '/'}
            className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Back to {company ? company.name : 'browse'}
          </Link>
          <Link
            to="/moderation"
            className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-inset ring-ink-200 hover:bg-ink-50"
          >
            View moderation queue
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-ink-900">Share a review</h1>
      <p className="mt-1 text-ink-500">
        Anonymous, pattern-focused, and screened before it goes live.
      </p>

      <StepIndicator step={step} />

      <div className="mt-8 rounded-3xl border border-ink-200 bg-white p-6 shadow-sm sm:p-8">
        {step === 1 && (
          <div>
            <h2 className="text-lg font-semibold text-ink-900">Select a company</h2>
            <p className="mt-1 text-sm text-ink-500">
              Only companies in our directory can be selected — free text isn't allowed,
              to reduce identifiability.
            </p>
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {companies.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCompanyId(c.id);
                    setDepartmentId(undefined);
                  }}
                  className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition-colors ${
                    companyId === c.id
                      ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500'
                      : 'border-ink-200 hover:bg-ink-50'
                  }`}
                >
                  <CompanyLogo company={c} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink-900">{c.name}</p>
                    <p className="truncate text-xs text-ink-500">{c.industry}</p>
                  </div>
                </button>
              ))}
              {companies.length === 0 && (
                <p className="col-span-full text-sm text-ink-400">
                  Loading companies… (make sure the backend is running)
                </p>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="text-lg font-semibold text-ink-900">Select a department</h2>
            <p className="mt-1 text-sm text-ink-500">
              Chosen from a controlled list for {company?.name} — no free text.
            </p>
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {departments.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDepartmentId(d.id)}
                  className={`rounded-2xl border p-4 text-left transition-colors ${
                    departmentId === d.id
                      ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500'
                      : 'border-ink-200 hover:bg-ink-50'
                  }`}
                >
                  <p className="font-medium text-ink-900">{d.name}</p>
                  {d.sizeEstimate && <p className="text-xs text-ink-500">~{d.sizeEstimate} people</p>}
                </button>
              ))}
            </div>
            {isSmallTeam && departmentId === department?.id && (
              <div className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 ring-1 ring-inset ring-amber-200">
                ⚠️ This department has an estimated {department?.sizeEstimate} people — your
                review may be more identifiable than usual.
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="text-lg font-semibold text-ink-900">What happened?</h2>
            <p className="mt-1 text-sm text-ink-500">
              Select every category that applies. This powers the aggregate pattern
              view.
            </p>
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {categoryOptions.map((tag) => {
                const active = tagIds.has(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTag(tag.id)}
                    className={`rounded-2xl border p-4 text-left transition-colors ${
                      active
                        ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500'
                        : 'border-ink-200 hover:bg-ink-50'
                    }`}
                  >
                    <p className="font-medium text-ink-900">{tag.label}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <h2 className="text-lg font-semibold text-ink-900">Tell the story</h2>
            <p className="mt-1 text-sm text-ink-500">
              Focus on the pattern, not the person. Avoid names — we screen for them
              automatically. Between {MIN_CHARS}–{MAX_CHARS} characters.
            </p>

            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={7}
              placeholder="Describe what happened, how often, and the impact — without naming individuals…"
              className="mt-4 w-full resize-none rounded-2xl border border-ink-200 p-4 text-sm text-ink-800 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
            />
            <div className="mt-1 flex justify-between text-xs text-ink-400">
              <span>
                {text.trim().length < MIN_CHARS
                  ? `${MIN_CHARS - text.trim().length} more characters needed`
                  : 'Length looks good'}
              </span>
              <span className={text.length > MAX_CHARS ? 'text-red-500' : ''}>
                {text.length}/{MAX_CHARS}
              </span>
            </div>

            {nameDetection.flagged && (
              <div className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-800 ring-1 ring-inset ring-red-200">
                <p className="font-semibold">Possible named individual detected</p>
                <p className="mt-1">
                  We think this text may reference a specific person (
                  {nameDetection.candidates.map((c) => `"${c}"`).join(', ')}
                  ). To reduce identifiability and legal risk, please rephrase to focus
                  on the department or role rather than a named person.
                </p>
              </div>
            )}

            {scopeBoundary.flagged && (
              <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
                <p className="font-semibold">
                  This may be something HR, an employment attorney, or the EEOC can help
                  with more directly
                </p>
                <p className="mt-1">
                  Your description contains language that may go beyond everyday
                  climate issues into harassment, discrimination, or safety concerns.
                  Consider these resources in addition to (or instead of) a public
                  review:
                </p>
                <ul className="mt-2 list-inside list-disc space-y-1">
                  <li>Your company's HR department or ombudsperson</li>
                  <li>An employment attorney consultation</li>
                  <li>
                    The{' '}
                    <a href="https://www.eeoc.gov" target="_blank" rel="noreferrer" className="underline">
                      U.S. Equal Employment Opportunity Commission (EEOC)
                    </a>
                  </li>
                </ul>
                <label className="mt-3 flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={acknowledgedScopeBoundary}
                    onChange={(e) => setAcknowledgedScopeBoundary(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I understand, and I'd still like to continue publishing an
                    anonymous, aggregated review focused on the pattern.
                  </span>
                </label>
              </div>
            )}

            {isSmallTeam && !scopeBoundary.flagged && (
              <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
                <p className="font-semibold">This department is small</p>
                <p className="mt-1">
                  {department?.name} has an estimated {department?.sizeEstimate} people —
                  your review may be identifiable. Consider keeping details general.
                </p>
                <label className="mt-3 flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={acknowledgedSmallTeam}
                    onChange={(e) => setAcknowledgedSmallTeam(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>I understand and would like to continue.</span>
                </label>
              </div>
            )}

            <div className="mt-6">
              <p className="text-sm font-medium text-ink-700">
                Overall climate rating (optional)
              </p>
              <div className="mt-2 flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(rating === n ? null : n)}
                    className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold transition-colors ${
                      rating !== null && n <= rating
                        ? 'bg-amber-400 text-white'
                        : 'bg-ink-100 text-ink-400 hover:bg-ink-200'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 5 && (
          <div>
            <h2 className="text-lg font-semibold text-ink-900">Review &amp; submit</h2>
            <div className="mt-2">
              <NotFormalComplaintBanner />
            </div>

            <dl className="mt-5 space-y-4 text-sm">
              <div className="flex items-center justify-between border-b border-ink-100 pb-3">
                <dt className="text-ink-500">Company</dt>
                <dd className="font-medium text-ink-900">{company?.name}</dd>
              </div>
              <div className="flex items-center justify-between border-b border-ink-100 pb-3">
                <dt className="text-ink-500">Department</dt>
                <dd className="font-medium text-ink-900">{department?.name}</dd>
              </div>
              <div className="flex items-center justify-between border-b border-ink-100 pb-3">
                <dt className="text-ink-500">Categories</dt>
                <dd className="font-medium text-ink-900">{tagIds.size} selected</dd>
              </div>
              <div className="flex items-center justify-between border-b border-ink-100 pb-3">
                <dt className="text-ink-500">Rating</dt>
                <dd className="font-medium text-ink-900">{rating ? `${rating}/5` : 'Not rated'}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Narrative</dt>
                <dd className="mt-2 rounded-xl bg-ink-50 p-4 text-ink-700">{text}</dd>
              </div>
            </dl>

            {ticket ? (
              <div className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 ring-1 ring-inset ring-emerald-200">
                Your employment at {company?.name} is verified for this submission.
                Verification is stored separately and never linked back to this review.
                Your submission will sit in a moderation queue and may post after a
                short random delay.
              </div>
            ) : (
              <div className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
                You haven't verified your employment at {company?.name} yet (or your
                verification expired — tickets last 30 minutes). You'll need to{' '}
                <Link
                  to={`/verify?companyId=${companyId}`}
                  className="font-semibold underline"
                >
                  verify your work email
                </Link>{' '}
                before submitting.
              </div>
            )}

            {submitError && (
              <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-inset ring-red-200">
                {submitError}
              </p>
            )}
          </div>
        )}

        <div className="mt-8 flex items-center justify-between">
          <button
            type="button"
            onClick={goBack}
            disabled={step === 1}
            className="rounded-full px-5 py-2.5 text-sm font-semibold text-ink-500 transition-colors hover:text-ink-700 disabled:cursor-not-allowed disabled:opacity-0"
          >
            ← Back
          </button>

          {step < 5 && (
            <button
              type="button"
              onClick={goNext}
              disabled={
                (step === 1 && !canContinueStep1) ||
                (step === 2 && !canContinueStep2) ||
                (step === 3 && !canContinueStep3) ||
                (step === 4 && !canContinueStep4)
              }
              className="rounded-full bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-ink-200 disabled:text-ink-400"
            >
              Continue
            </button>
          )}
          {step === 5 && (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || !ticket}
              className="rounded-full bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-ink-200 disabled:text-ink-400"
            >
              {submitting ? 'Submitting…' : 'Submit for moderation'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function StepIndicator({ step }: { step: Step }) {
  const labels = ['Company', 'Department', 'Categories', 'Narrative', 'Review'];
  return (
    <ol className="mt-6 flex items-center gap-2 overflow-x-auto">
      {labels.map((label, idx) => {
        const stepNum = (idx + 1) as Step;
        const isActive = stepNum === step;
        const isDone = stepNum < step;
        return (
          <li key={label} className="flex items-center gap-2">
            <div
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                isActive
                  ? 'bg-brand-600 text-white'
                  : isDone
                  ? 'bg-brand-100 text-brand-700'
                  : 'bg-ink-100 text-ink-400'
              }`}
            >
              {isDone ? '✓' : stepNum}
            </div>
            <span
              className={`whitespace-nowrap text-xs font-medium ${
                isActive ? 'text-ink-900' : 'text-ink-400'
              }`}
            >
              {label}
            </span>
            {idx < labels.length - 1 && <span className="mx-1 h-px w-6 bg-ink-200" />}
          </li>
        );
      })}
    </ol>
  );
}
