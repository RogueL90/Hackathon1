export default function NotFormalComplaintBanner() {
  return (
    <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <svg viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 h-5 w-5 shrink-0 text-amber-500">
        <path
          fillRule="evenodd"
          d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 6a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 6zm0 8a1 1 0 100-2 1 1 0 000 2z"
          clipRule="evenodd"
        />
      </svg>
      <div>
        <p className="font-semibold">This is not a formal complaint.</p>
        <p className="mt-1 text-amber-800">
          Reviews here are aggregated, anonymous pattern reports — not a fact-checked
          accusation service or a substitute for HR, legal counsel, or the EEOC. If you
          need to report harassment, discrimination, or a safety concern, please use{' '}
          <a href="#" className="font-medium underline">
            these resources
          </a>{' '}
          instead of or in addition to a review.
        </p>
      </div>
    </div>
  );
}
