import { pageMetadata } from '@/lib/og/pages';

// Titre de l'onglet et aperçu du lien (la page elle-même est un composant client)
export const metadata = pageMetadata('forgotPassword');

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
