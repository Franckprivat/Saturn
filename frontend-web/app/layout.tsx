import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";

// Polices auto-hébergées (fichiers variables, sous-ensemble latin, licence OFL) :
// le build ne dépend plus de Google Fonts, dont une réponse inattendue faisait
// échouer `next build` en CI.

// Texte courant : Source Sans 3, humaniste et très lisible en petite taille
const sourceSans = localFont({
  variable: "--font-body",
  src: [
    { path: "./fonts/SourceSans3-Regular-latin.woff2", weight: "400 700", style: "normal" },
    { path: "./fonts/SourceSans3-Italic-latin.woff2", weight: "400 700", style: "italic" },
  ],
  display: "swap",
});

// Titres et marque : Montserrat, géométrique
const montserrat = localFont({
  variable: "--font-heading",
  src: [
    { path: "./fonts/Montserrat-Regular-latin.woff2", weight: "500 700", style: "normal" },
    { path: "./fonts/Montserrat-Italic-latin.woff2", weight: "500 700", style: "italic" },
  ],
  display: "swap",
});

// Adresse publique du site : les liens des images d'aperçu doivent être absolus
function siteUrl() {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_AUTH_URL || 'http://localhost:3000';
  try { return new URL(raw); } catch { return new URL('http://localhost:3000'); }
}

// Valeurs par défaut ; chaque page précise son titre (lib/og/pages.ts) et son
// image d'aperçu (opengraph-image.tsx dans le dossier de la page).
export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: 'Saturn · Messagerie, groupes, communautés et appels vidéo',
  description: 'Saturn réunit discussions privées, groupes, communautés et appels audio et vidéo dans une seule application, sur le web et sur mobile.',
  applicationName: 'Saturn',
  openGraph: { siteName: 'Saturn', locale: 'fr_FR', type: 'website' },
  twitter: { card: 'summary_large_image' },
};

// Téléphone : largeur de l'appareil, et contenu jusque sous l'encoche
// (les marges de sécurité sont gérées avec env(safe-area-inset-*))
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

// Anti-FOUC : applique le thème mémorisé avant le premier paint.
// Attention : les palettes ci-dessous doivent refléter store/themeStore.ts
const themeBootstrap = `(function(){try{
var raw=localStorage.getItem('saturn-theme');
var st=raw?(JSON.parse(raw).state||{}):{};var theme=st.theme||'amber';var accent=st.accent||'amber';
var T={
amber:['#F5F4EE','#EFEDE4','#FBFAF7','#FBFAF7','#EDEBE2','#E9E6DC','rgba(245,244,238,0.85)','rgba(120,90,60,0.14)','rgba(60,52,40,0.10)','rgba(60,52,40,0.16)','#2B2A27','#6B655C','#716B62',0],
light:['#F8FAFC','#FFFFFF','#FFFFFF','#FFFFFF','#F1F5F9','#E2E8F0','rgba(255,255,255,0.88)','rgba(37,99,235,0.12)','rgba(30,41,59,0.08)','rgba(30,41,59,0.14)','#1E293B','#5B6678','#64748B',0],
dark:['#0B0F19','#0F1623','#131C2B','#131C2B','#1C2638','#243044','rgba(19,28,43,0.85)','rgba(255,255,255,0.08)','rgba(255,255,255,0.07)','rgba(255,255,255,0.12)','#E8EDF5','#94A3B8','#8F9CB1',1],
midnight:['#0B0A1A','#110F26','#161334','#161334','#1F1A45','#2A2356','rgba(22,19,52,0.85)','rgba(124,58,237,0.18)','rgba(150,130,255,0.10)','rgba(150,130,255,0.18)','#EAE6FF','#A99FD6','#9C93CC',1],
solarized:['#002029','#002B36','#073642','#073642','#0A4351','#0E5160','rgba(7,54,66,0.85)','rgba(147,161,161,0.18)','rgba(147,161,161,0.12)','rgba(147,161,161,0.20)','#FDF6E3','#B0BCBC','#A3B0B0',1],
forest:['#0A1A0A','#0D1F0D','#142114','#142114','#1B2E1B','#233B23','rgba(20,33,20,0.85)','rgba(80,160,80,0.18)','rgba(80,160,80,0.12)','rgba(80,160,80,0.20)','#E8F5E8','#8FB98F','#8AB48A',1]};
var A={amber:['#9D5A14','#7A4410','rgba(157,90,20,0.22)'],clay:['#AB4F31','#843E26','rgba(171,79,49,0.22)'],blue:['#2060EB','#1148BF','rgba(32,96,235,0.22)'],purple:['#8040EE','#6015E1','rgba(128,64,238,0.22)'],green:['#0B7A55','#085E42','rgba(11,122,85,0.22)'],red:['#D51212','#A70E0E','rgba(213,18,18,0.22)'],orange:['#B24B05','#8A3B04','rgba(178,75,5,0.22)'],pink:['#CC156F','#9F1157','rgba(204,21,111,0.22)']};
var t=T[theme]||T.amber,a=A[accent]||A.amber,s=document.documentElement.style,P=function(k,v){s.setProperty(k,v)};
P('--sat-void',t[0]);P('--sat-main',t[0]);P('--sat-sidebar',t[1]);P('--sat-panel',t[2]);P('--sat-surface',t[3]);P('--sat-hover',t[4]);P('--sat-active',t[5]);P('--sat-glass',t[6]);P('--sat-glass-border',t[7]);P('--sat-border',t[8]);P('--sat-border-2',t[9]);P('--sat-text',t[10]);P('--sat-muted',t[11]);P('--sat-faint',t[12]);
P('--bg',t[0]);P('--surface',t[3]);P('--border',t[8]);P('--text',t[10]);P('--muted',t[11]);
P('--sat-accent',a[0]);P('--sat-accent2',a[1]);P('--sat-accent3',a[1]);P('--sat-accent-glow',a[2]);P('--accent',a[0]);P('--accent2',a[1]);P('--accent-hex',a[0]);
P('--logo-invert',t[13]?'0':'1');
s.colorScheme=t[13]?'dark':'light';document.documentElement.toggleAttribute('data-sat-dark',!!t[13]);
}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body className={`${sourceSans.variable} ${montserrat.variable} antialiased`} style={{ color: 'var(--sat-text)' }}>
        <a href="#contenu" className="sat-skip-link">Aller au contenu</a>
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
