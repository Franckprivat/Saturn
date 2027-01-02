/**
 * Données structurées (schema.org, JSON-LD) : elles décrivent la page aux
 * moteurs de recherche et aux assistants IA (organisation, application,
 * article, fil d'Ariane, questions fréquentes).
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  // « < » échappé : le contenu ne peut pas fermer la balise <script>
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
