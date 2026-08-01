import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { requestVerification, verifyToken, ApiError } from '../api/client';
import { saveSubmissionTicket } from '../utils/session';
import type { Company } from '../data/types';
import { listCompanies } from '../api/client';

type Stage = 'form' | 'code' | 'done';

export default function VerifyPage() {
  const [searchParams] = useSearchParams();
  const preselectedCompanyId = searchParams.get('companyId') ?? '';

  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState(preselectedCompanyId);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<Stage>('form');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);

  useEffect(() => {
    listCompanies().then(setCompanies).catch(() => setCompanies([]));
  }, []);

  const company = companies.find((c) => c.id === companyId);

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await requestVerification(email, companyId);
      setDevToken(res.devToken ?? null);
      if (res.devToken) setCode(res.devToken);
      setStage('code');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to send verification email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await verifyToken(code.trim(), companyId);
      saveSubmissionTicket(res.submissionTicket, companyId, res.expiresInMinutes);
      setStage('done');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-ink-900">Verify your employment</h1>
      <p className="mt-1 text-ink-500">
        Verification unlocks the ability to submit a review and reduces fake or
        competitor-planted content. It's stored separately from anything you post.
      </p>

      <div className="mt-6 rounded-2xl border border-ink-200 bg-white p-6 shadow-sm sm:p-8">
        {stage === 'form' && (
          <form onSubmit={handleSubmitForm} className="space-y-6">
            <div>
              <label className="text-sm font-medium text-ink-700">Company</label>
              <select
                required
                value={companyId}
                onChange={(e) => setCompanyId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-ink-200 px-4 py-2.5 text-sm text-ink-800 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
              >
                <option value="" disabled>
                  Select your employer
                </option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-medium text-ink-700">Work email address</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={company ? `you@${company.domains.split(',')[0]}` : 'you@company.com'}
                className="mt-1.5 w-full rounded-xl border border-ink-200 px-4 py-2.5 text-sm text-ink-800 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
              />
              {company && (
                <p className="mt-1 text-xs text-ink-400">
                  Must end in one of: {company.domains.split(',').join(', ')}
                </p>
              )}
            </div>

            <div className="rounded-xl bg-ink-50 p-4 text-xs text-ink-500">
              Your verification record is stored separately from any review content,
              with no persistent link after publication — even under legal discovery
              pressure, one dataset can't be used to deanonymize the other. Reviews may
              also post after a random delay to reduce timing-based identification.
            </div>

            {error && (
              <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-inset ring-red-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || !companyId}
              className="w-full rounded-full bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'Sending…' : 'Send verification link'}
            </button>
          </form>
        )}

        {stage === 'code' && (
          <form onSubmit={handleSubmitCode} className="space-y-6">
            <p className="text-sm text-ink-600">
              We sent a verification link to {email || 'your work email'}. Paste the token
              from that email below to continue.
            </p>
            {devToken && (
              <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800 ring-1 ring-inset ring-amber-200">
                Hackathon demo mode: no real email provider is wired up, so we've
                pre-filled the token the backend would have emailed you. In
                production this field would be empty and the token would only
                exist in your inbox.
              </div>
            )}
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Paste verification token"
              className="w-full rounded-xl border border-ink-200 px-4 py-3 text-center text-sm tracking-wide outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
            />
            {error && (
              <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-inset ring-red-200">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'Verifying…' : 'Verify token'}
            </button>
          </form>
        )}

        {stage === 'done' && (
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-7 w-7">
                <path
                  fillRule="evenodd"
                  d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <h2 className="mt-4 text-lg font-semibold text-ink-900">You're verified</h2>
            <p className="mt-2 text-sm text-ink-500">
              Your employment at {company?.name ?? 'this company'} is verified for the
              next 30 minutes. Head to{' '}
              <a href={`/submit?companyId=${companyId}`} className="font-medium text-brand-600 hover:underline">
                Share a review
              </a>{' '}
              to submit — verification isn't linked to what you post.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
