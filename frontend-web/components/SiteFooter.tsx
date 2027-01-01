import Link from 'next/link';
import { SaturnLogo } from '@/components/SaturnLogo';

export const GITHUB_URL = 'https://github.com/Franckprivat/Saturn';

// Colonnes du pied de page
const COLUMNS: { title: string; links: { label: string; href: string; external?: boolean }[] }[] = [
  {
    title: 'Saturn',
    links: [
      { label: 'Fonctionnalités', href: '/#fonctionnalites' },
      { label: 'Nouveautés', href: '/#nouveautes' },
      { label: 'Le projet', href: '/#projet' },
    ],
  },
  {
    title: 'Utiliser Saturn',
    links: [
      { label: 'Version web', href: '/login' },
      { label: 'Application mobile', href: `${GITHUB_URL}/tree/main/frontend-mobile`, external: true },
      { label: 'Help Center', href: '/aide' },
      { label: 'Code source', href: GITHUB_URL, external: true },
    ],
  },
  {
    title: 'Compte',
    links: [
      { label: 'Se connecter', href: '/login' },
      { label: 'Créer un compte', href: '/signup' },
      { label: 'Mot de passe oublié', href: '/forgot-password' },
    ],
  },
  {
    title: 'Légal',
    links: [
      { label: 'Conditions d’utilisation', href: '/legal/conditions' },
      { label: 'Politique de confidentialité', href: '/legal/confidentialite' },
      { label: 'Politique de cookies', href: '/legal/cookies' },
    ],
  },
];

function GitHubIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.38-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

// Deux tons : sombre (accueil, pages légales) ou clair, de la couleur de
// l'en-tête blanc (centre d'aide).
const TONES = {
  dark: {
    footer: 'bg-[#1F1D1A] text-white/70',
    strong: 'text-white',
    hover: 'hover:text-white',
    line: 'border-white/10',
  },
  light: {
    footer: 'bg-white text-[#6B655C] border-t border-[rgba(60,52,40,0.08)]',
    strong: 'text-[#2B2A27]',
    hover: 'hover:text-[#2B2A27]',
    line: 'border-[rgba(60,52,40,0.08)]',
  },
};

export function SiteFooter({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const t = TONES[tone];
  return (
    <footer className={t.footer}>
      <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-14 pb-10">
        <div className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 pb-10 border-b ${t.line}`}>
          <Link href="/" className={`flex items-center gap-2 ${t.strong}`} aria-label="Saturn, accueil">
            <SaturnLogo size={40} tone={tone === 'dark' ? 'light' : 'dark'} />
            <span className="font-display font-semibold text-xl tracking-tight">Saturn</span>
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center justify-center gap-2 self-start sm:self-auto px-7 py-3.5 rounded-full text-white font-bold bg-[#C17629] hover:bg-[#D48E45] transition-colors"
          >
            Créer un compte
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10 pt-10">
          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className={`font-display text-[15px] font-semibold ${t.strong}`}>{col.title}</h2>
              <ul className="mt-4 space-y-3 text-[15px]">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.external ? (
                      <a href={l.href} target="_blank" rel="noopener noreferrer" className={`${t.hover} transition-colors`}>
                        {l.label}
                      </a>
                    ) : (
                      <Link href={l.href} className={`${t.hover} transition-colors`}>
                        {l.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      <div className={`border-t ${t.line}`}>
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row sm:items-center gap-4 text-sm">
          <p>© {new Date().getFullYear()} Saturn, un projet personnel de Franck.</p>
          <Link href="/legal/conditions" className={`${t.hover} transition-colors`}>
            Conditions et confidentialité
          </Link>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Saturn sur GitHub"
            title="Saturn sur GitHub"
            className={`sm:ml-auto ${t.hover} transition-colors`}
          >
            <GitHubIcon />
          </a>
        </div>
      </div>
    </footer>
  );
}
