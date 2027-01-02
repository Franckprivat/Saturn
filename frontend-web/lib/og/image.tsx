import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PAGES, type PageKey } from './pages';

/*
 * Image d'aperçu d'une page (1200 × 630), générée au build : le titre de la
 * page en grand, sur le fond papier de Saturn, avec le logo et un bandeau
 * dégradé ambre (une seule teinte). Texte encre sur papier, blanc sur ambre :
 * les deux sont lisibles (contraste ≥ 4,5:1).
 */
export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = 'image/png';

const INK = '#2B2A27';
const MUTED = '#6B655C';
const PAPER = '#F5F4EE';
const AMBER = '#9D5A14';
const AMBER_DEEP = '#7A4410';

const asset = (path: string) => readFile(join(process.cwd(), path));

export function ogAlt(key: PageKey) {
  return `${PAGES[key].title} · Saturn`;
}

/** Image d'aperçu d'une page connue. */
export function pageOgImage(key: PageKey) {
  const page = PAGES[key];
  return ogImage({ eyebrow: key === 'home' ? 'Saturn' : page.title, headline: page.headline, text: page.description });
}

/** Image d'aperçu libre (articles du blog, du centre d'aide…). */
export async function ogImage({ eyebrow, headline, text }: { eyebrow: string; headline: string; text?: string }) {
  const [heading, body, dark, light] = await Promise.all([
    asset('lib/og/Montserrat-SemiBold.ttf'),
    asset('lib/og/SourceSans3-Regular.ttf'),
    asset('public/logo-noir.png'),
    asset('public/logo.png'),
  ]);
  // Les deux fichiers du logo ont une large marge transparente autour du dessin
  const logo = `data:image/png;base64,${dark.toString('base64')}`;
  const logoWhite = `data:image/png;base64,${light.toString('base64')}`;
  // Titre long : police plus petite, pour rester sur deux lignes
  const size = headline.length > 44 ? 50 : headline.length > 28 ? 62 : 76;

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: PAPER, fontFamily: 'Source Sans 3' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '64px 72px', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} width={120} height={120} alt="" style={{ margin: '-34px 0 -34px -30px' }} />
            <span style={{ fontFamily: 'Montserrat', fontSize: 34, color: INK, letterSpacing: -0.5 }}>Saturn</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <span style={{ fontSize: 26, color: AMBER, fontFamily: 'Montserrat', textTransform: 'uppercase', letterSpacing: 2 }}>{eyebrow}</span>
            <span
              style={{
                fontFamily: 'Montserrat', fontSize: size, lineHeight: 1.08, color: INK, letterSpacing: -1.5,
                display: 'block', lineClamp: 2, overflow: 'hidden', maxWidth: 800,
              }}
            >
              {headline}
            </span>
            {text ? (
              <span style={{ fontSize: 30, lineHeight: 1.3, color: MUTED, maxWidth: 740, display: 'block', lineClamp: 2, overflow: 'hidden' }}>{text}</span>
            ) : null}
          </div>
        </div>
        {/* Bandeau dégradé : ambre vers ambre profond */}
        <div
          style={{
            width: 250, display: 'flex', alignItems: 'center', justifyContent: 'center',
            backgroundImage: `linear-gradient(160deg, ${AMBER} 0%, ${AMBER_DEEP} 100%)`,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoWhite} width={330} height={330} alt="" />
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: 'Montserrat', data: heading, style: 'normal', weight: 600 },
        { name: 'Source Sans 3', data: body, style: 'normal', weight: 400 },
      ],
    },
  );
}
