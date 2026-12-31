import Link from 'next/link';

export const GITHUB_URL = 'https://github.com/Franckprivat/Saturn';

// Colonnes du pied de page (modèle daisyUI « Footer with links and social icons »)
const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: 'Saturn',
    links: [
      { label: 'Fonctionnalités', href: '/#fonctionnalites' },
      { label: 'Aperçu', href: '/#apercu' },
      { label: 'Le projet', href: '/#projet' },
    ],
  },
  {
    title: 'Compte',
    links: [
      { label: 'Se connecter', href: '/login' },
      { label: 'Créer un compte', href: '/signup' },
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

export function SiteFooter() {
  return (
    <footer className="bg-[#FBFAF7] border-t border-[rgba(60,52,40,0.08)] text-[#6B655C]">
      <div className="footer grid-cols-2 sm:grid-cols-none sm:footer-horizontal max-w-6xl mx-auto px-5 sm:px-8 py-10">
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h6 className="footer-title text-[#2B2A27] opacity-100">{col.title}</h6>
            {col.links.map((l) => (
              <Link key={l.href} href={l.href} className="link link-hover hover:text-[#2B2A27]">
                {l.label}
              </Link>
            ))}
          </nav>
        ))}
        <nav aria-label="Réseaux">
          <h6 className="footer-title text-[#2B2A27] opacity-100">Réseaux</h6>
          <div className="grid grid-flow-col gap-4">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Saturn sur GitHub"
              title="Saturn sur GitHub"
              className="hover:text-[#2B2A27] transition-colors"
            >
              <GitHubIcon />
            </a>
          </div>
        </nav>
      </div>
      <div className="border-t border-[rgba(60,52,40,0.08)]">
        <aside className="footer footer-center max-w-6xl mx-auto px-5 sm:px-8 py-5 text-sm">
          <p>© {new Date().getFullYear()} Saturn, un projet personnel de Franck.</p>
        </aside>
      </div>
    </footer>
  );
}
