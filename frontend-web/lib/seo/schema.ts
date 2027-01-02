import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl } from './site';

/** Organisation et site web (présents sur toutes les pages publiques) */
export function organizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organisation`,
    name: SITE_NAME,
    url: SITE_URL,
    logo: absoluteUrl('/icon.png'),
    sameAs: ['https://github.com/Franckprivat/Saturn'],
  };
}

export function websiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#site`,
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: 'fr-FR',
    publisher: { '@id': `${SITE_URL}/#organisation` },
  };
}

/** L'application elle-même (page d'accueil, fonctionnalités) */
export function softwareSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    '@id': `${SITE_URL}/#application`,
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    applicationCategory: 'CommunicationApplication',
    operatingSystem: 'Web, iOS, Android',
    inLanguage: 'fr-FR',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    featureList: [
      'Discussions privées en temps réel',
      'Groupes avec messages épinglés',
      'Communautés avec salons textuels et vocaux',
      'Appels audio et vidéo',
      'Messages vocaux et pièces jointes',
      'Thèmes clairs et sombres',
      'Application web et mobile synchronisées',
    ],
    publisher: { '@id': `${SITE_URL}/#organisation` },
  };
}

/** Fil d'Ariane : [['Accueil', '/'], ['Blog', '/blog'], …] */
export function breadcrumbSchema(items: [string, string][]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: absoluteUrl(path),
    })),
  };
}

/** Questions fréquentes affichées sur la page */
export function faqSchema(faq: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
}

/** Article (blog, centre d'aide) */
export function articleSchema(a: {
  path: string; title: string; description: string; date?: string; image?: string; type?: 'BlogPosting' | 'TechArticle'; keywords?: string[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': a.type ?? 'BlogPosting',
    headline: a.title,
    description: a.description,
    inLanguage: 'fr-FR',
    mainEntityOfPage: absoluteUrl(a.path),
    url: absoluteUrl(a.path),
    image: a.image ? absoluteUrl(a.image) : absoluteUrl(`${a.path}/opengraph-image`),
    ...(a.date ? { datePublished: a.date, dateModified: a.date } : {}),
    ...(a.keywords?.length ? { keywords: a.keywords.join(', ') } : {}),
    author: { '@id': `${SITE_URL}/#organisation` },
    publisher: { '@id': `${SITE_URL}/#organisation` },
  };
}
