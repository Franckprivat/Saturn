'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import { searchArticles, topicOf } from '@/lib/help';

/**
 * Recherche dans les articles d'aide, avec la liste des résultats sous le
 * champ. Flèches haut et bas pour choisir, Entrée pour ouvrir, Échap pour fermer.
 */
export function HelpSearch({ size = 'lg', onNavigate }: { size?: 'sm' | 'lg'; onNavigate?: () => void }) {
  const router = useRouter();
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const results = useMemo(() => searchArticles(query).slice(0, 6), [query]);
  const show = open && query.trim().length > 1;

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  function go(slug: string) {
    setOpen(false);
    setQuery('');
    onNavigate?.();
    router.push(`/aide/${slug}`);
  }

  const big = size === 'lg';

  return (
    <div ref={boxRef} className="relative w-full">
      <label
        className={`input w-full rounded-full border-[rgba(60,52,40,0.14)] focus-within:border-[#C17629] focus-within:outline-[#C17629]/30 ${
          big ? 'bg-white input-xl h-16 px-6 text-[17px] shadow-[0_10px_30px_-12px_rgba(120,80,30,0.35)]' : 'bg-[#F5F4EE]'
        }`}
      >
        <Search size={big ? 22 : 17} className="text-[#9C968B] shrink-0" aria-hidden="true" />
        <input
          type="search"
          role="combobox"
          aria-expanded={show}
          aria-controls={listId}
          aria-label="Rechercher dans l’aide"
          placeholder={big ? 'Rechercher un article d’aide…' : 'Rechercher…'}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(0); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
            if (!results.length) return;
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % results.length); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i - 1 + results.length) % results.length); }
            if (e.key === 'Enter') { e.preventDefault(); go(results[active].slug); }
          }}
          className="grow min-w-0 bg-transparent border-0! shadow-none! outline-none! ring-0! [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} aria-label="Effacer" className="text-[#9C968B] hover:text-[#2B2A27]">
            <X size={big ? 20 : 16} />
          </button>
        )}
      </label>

      {show && (
        <div
          id={listId}
          role="listbox"
          className="absolute z-40 left-0 right-0 mt-2 rounded-2xl bg-white border border-[rgba(60,52,40,0.10)] shadow-xl overflow-hidden help-fade-in"
        >
          {results.length ? (
            <ul className="py-2">
              {results.map((a, i) => (
                <li key={a.slug} role="option" aria-selected={i === active}>
                  <Link
                    href={`/aide/${a.slug}`}
                    onClick={(e) => { e.preventDefault(); go(a.slug); }}
                    onMouseEnter={() => setActive(i)}
                    className={`flex items-center gap-3 px-4 py-3 transition-colors ${i === active ? 'bg-[#FBF3E8]' : ''}`}
                  >
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold text-[15px] text-[#2B2A27] truncate">{a.title}</span>
                      <span className="block text-[13px] text-[#8A8378] truncate">{topicOf(a.topic).title} · {a.summary}</span>
                    </span>
                    <ChevronRight size={18} className="text-[#C17629] shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-5 text-[15px] text-[#6B655C]">
              Aucun article ne parle de « {query.trim()} ». Essaie avec un autre mot, ou parcours les rubriques.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
