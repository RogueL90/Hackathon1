export default function Footer() {
  return (
    <footer className="border-t border-ink-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-ink-500 sm:px-6">
        <p className="max-w-3xl">
          SheWelcome is a platform for pattern visibility around everyday workplace
          climate issues. It is not a substitute for formal HR, legal, or EEOC
          processes.{' '}
          <a href="#" className="font-medium text-brand-600 hover:underline">
            Learn about scope &amp; resources
          </a>
          .
        </p>
        <p className="mt-4 text-ink-400">© 2026 SheWelcome. Hackathon prototype — not legal advice.</p>
      </div>
    </footer>
  );
}
