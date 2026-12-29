import { useEffect, useRef, useState } from 'react';
import type { Post } from './innhold';

const visDato = (iso: string) =>
  iso && new Date(iso).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Oslo' });

export function Innlegg({ post }: { post: Post }) {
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

  return (
    <article className="flex gap-4 md:gap-6 py-6 border-b border-[#2a2a2a]">
      <div className="flex-1 min-w-0">
        <p className="text-[13px] leading-5 text-[#aaa]">
          {visDato(post.dato)}
          {post.test && <span className="ml-2 border border-[#666] rounded-sm px-1.5 text-[11px]">Test</span>}
        </p>
        <h2 className="text-white text-xl leading-7 mt-0.5">{post.tittel}</h2>
        <div ref={tekst} className={`post mt-1.5 ${aapen ? '' : 'kort max-h-[72px] overflow-hidden'}`} dangerouslySetInnerHTML={{ __html: post.html }} />
        {lang && (
          <button onClick={() => setAapen(!aapen)} aria-expanded={aapen} className="mt-1 py-1 text-gronn hover:underline cursor-pointer">
            {aapen ? 'Vis mindre' : 'Les mer'}
          </button>
        )}
      </div>
      {post.bilde && (
        <a href={post.bilde} target="_blank" rel="noopener" aria-label={`Åpne bildet til «${post.tittel}»`} className="shrink-0 mt-1">
          <img src={post.bilde} alt="" loading="lazy" className="w-24 h-24 md:w-44 md:h-[118px] object-cover rounded-sm" />
        </a>
      )}
    </article>
  );
}
