import { POSTS } from '@/lib/blog';
import { HELP_ARTICLES } from '@/lib/help';
import { absoluteUrl, SITE_DESCRIPTION } from '@/lib/seo/site';

export const dynamic = 'force-static';

/*
 * /llms.txt : résumé du site pour les assistants IA (format proposé sur
 * llmstxt.org). Généré à partir du contenu, il reste à jour tout seul.
 */
export function GET() {
  const link = (title: string, path: string, note?: string) => `- [${title}](${absoluteUrl(path)})${note ? `: ${note}` : ''}`;
  const body = [
    '# Saturn',
    '',
    `> ${SITE_DESCRIPTION}`,
    '',
    'Saturn réunit en un seul endroit ce que l’on répartit d’habitude entre plusieurs applications : les discussions privées, les groupes, les communautés organisées en salons textuels et vocaux avec rôles et modération, et les appels audio et vidéo. L’application s’utilise dans le navigateur, sans installation, et sur iOS et Android. Elle s’adresse aux proches, aux équipes, aux associations, aux clubs et aux communautés. Saturn n’affiche pas de publicité et n’utilise pas de traceurs tiers.',
    '',
    '## Produit',
    link('Accueil', '/', 'présentation de Saturn et questions fréquentes'),
    link('Fonctionnalités', '/fonctionnalites', 'discussions, groupes, communautés, appels, personnalisation'),
    link('Nouveautés', '/nouveautes', 'historique des évolutions'),
    link('Créer un compte', '/signup'),
    '',
    '## Blog',
    ...POSTS.map((p) => link(p.title, `/blog/${p.slug}`, p.excerpt)),
    '',
    '## Help Center',
    ...HELP_ARTICLES.map((a) => link(a.title, `/aide/${a.slug}`, a.summary)),
    '',
    '## Informations légales',
    link('Politique de confidentialité', '/legal/confidentialite'),
    link('Conditions d’utilisation', '/legal/conditions'),
    link('Politique de cookies', '/legal/cookies'),
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
