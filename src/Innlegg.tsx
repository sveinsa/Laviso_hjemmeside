import { useEffect, useRef, useState, type MouseEvent } from 'react';
import type { Post } from './innhold';

const visDato = (iso: string) =>
  iso && new Date(iso).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Oslo' });

/** Animerte bilder har et stillbilde med samme navn, til dem som har bedt om mindre bevegelse */
const rolig = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Innlegg({ post: inn, visBilde }: { post: Post; visBilde: (bilder: string[], nr: number, tittel: string) => void }) {
  const post = rolig ? { ...inn, bilder: inn.bilder.map((b) => b.replace('-animert.webp', '.jpg')).filter((b, i, alle) => alle.indexOf(b) === i) } : inn;
  const tekst = useRef<HTMLDivElement>(null);
  const [aapen, setAapen] = useState(false);
  const [lang, setLang] = useState(false);

  useEffect(() => {
    const el = tekst.current;
    if (!el || aapen) return;
    const maal = () => setLang(el.scrollHeight > el.clientHeight + 4);
    const obs = new ResizeObserver(maal);
    obs.observe(el);
    return () => obs.disconnect();
  }, [aapen]);

  // Bilder som er satt inn i teksten, åpnes også stort
  const iTekst = (e: MouseEvent<HTMLDivElement>) => {
    const b = e.target;
    if (!(b instanceof HTMLImageElement) || b.closest('a')) return;
    const alle = [...e.currentTarget.querySelectorAll('img')].filter((x) => !x.closest('a'));
    visBilde(alle.map((x) => x.src), alle.indexOf(b), post.tittel);
  };

  return (
    <article className="flex gap-4 md:gap-6 py-6 border-b border-[#2a2a2a]">
      <div className="flex-1 min-w-0">
        <p className="text-[13px] leading-5 text-[#aaa]">
          {visDato(post.dato)}
          {post.test && <span className="ml-2 border border-[#666] rounded-sm px-1.5 text-[11px]">Test</span>}
        </p>
        <h2 className="text-white text-xl leading-7 mt-0.5">{post.tittel}</h2>
        <div ref={tekst} onClick={iTekst} className={`post mt-1.5 ${aapen ? '' : 'kort max-h-[72px] overflow-hidden'}`} dangerouslySetInnerHTML={{ __html: post.html }} />
        {lang && (
          <button onClick={() => setAapen(!aapen)} aria-expanded={aapen} className="mt-1 py-1 text-gronn hover:underline cursor-pointer">
            {aapen ? 'Vis mindre' : 'Les mer'}
          </button>
        )}
      </div>
      {post.bilder.length > 0 && (
        <button onClick={() => visBilde(post.bilder, 0, post.tittel)} aria-label={`Vis ${post.bilder.length > 1 ? 'bildene' : 'bildet'} til «${post.tittel}»`} className="group relative shrink-0 self-start mt-1 cursor-zoom-in overflow-hidden rounded-sm">
          <img src={post.bilder[0]} alt="" loading="lazy" className="w-24 h-24 md:w-44 md:h-[118px] object-cover transition-transform duration-300 group-hover:scale-105" />
          {post.bilder.length > 1 && <span className="absolute right-1.5 bottom-1.5 rounded-full bg-black/80 px-2 text-[13px] leading-6 text-white">{post.bilder.length} bilder</span>}
        </button>
      )}
    </article>
  );
}
