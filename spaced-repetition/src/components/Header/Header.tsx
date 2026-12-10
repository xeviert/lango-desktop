import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';

const TABS = [
  { label: 'Français', to: '/', match: (path: string) => !path.startsWith('/civic') },
  { label: 'Examen civique', to: '/civic', match: (path: string) => path.startsWith('/civic') },
];

export default function Header() {
  const { pathname } = useLocation();

  return (
    <header className="sticky top-0 z-40 bg-white/70 backdrop-blur-md border-b border-white/20 shadow-sm">
      <div className="max-w-4xl mx-auto px-6 py-3 flex items-center justify-between">
        <Link
          to="/"
          className="text-2xl font-extrabold bg-gradient-to-r from-blue-500 to-teal-400 bg-clip-text text-transparent no-underline hover:brightness-110 transition-all"
        >
          Lango
        </Link>
        <nav className="flex gap-1 rounded-full bg-gray-100 p-1">
          {TABS.map((tab) => (
            <Link
              key={tab.to}
              to={tab.to}
              className={cn(
                'px-4 py-1.5 rounded-full text-sm font-semibold no-underline transition-colors',
                tab.match(pathname) ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              )}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
