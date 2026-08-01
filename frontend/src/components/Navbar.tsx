import { NavLink } from 'react-router-dom';

const navLinkClasses = ({ isActive }: { isActive: boolean }) =>
  `rounded-full px-4 py-2 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-brand-600 text-white'
      : 'text-ink-600 hover:bg-brand-50 hover:text-brand-700'
  }`;

export default function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-ink-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <NavLink to="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-base font-bold text-white">
            SW
          </span>
          <span className="text-lg font-semibold tracking-tight text-ink-900">
            SheWelcome
          </span>
        </NavLink>

        <nav className="hidden items-center gap-1 sm:flex">
          <NavLink to="/" end className={navLinkClasses}>
            Browse
          </NavLink>
          <NavLink to="/submit" className={navLinkClasses}>
            Share a review
          </NavLink>
          <NavLink to="/verify" className={navLinkClasses}>
            Verify
          </NavLink>
          <NavLink to="/moderation" className={navLinkClasses}>
            Moderation
          </NavLink>
        </nav>

        <NavLink
          to="/submit"
          className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-brand-200 transition-colors hover:bg-brand-700 sm:hidden"
        >
          Share
        </NavLink>
      </div>
      <nav className="flex items-center gap-1 overflow-x-auto border-t border-ink-100 px-4 py-2 sm:hidden">
        <NavLink to="/" end className={navLinkClasses}>
          Browse
        </NavLink>
        <NavLink to="/verify" className={navLinkClasses}>
          Verify
        </NavLink>
        <NavLink to="/moderation" className={navLinkClasses}>
          Moderation
        </NavLink>
      </nav>
    </header>
  );
}
