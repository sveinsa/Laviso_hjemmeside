import { useEffect, useRef, useState } from 'react';
import { poster, type Post } from '../../config/siteData';

const visDato = (iso: string) =>
  new Date(iso).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Oslo' });

export function Innlegg({ post }: { post: Post }) {
  const tekst = useRef<HTMLDivElement>(null);
  const [aapen, setAapen] = useState(false);
  const [lang, setLang] = useState(false);

  // Første bilde blir miniatyr, resten blir stående i teksten
  const bilde = post.html.match(/<img[^>]*\ssrc="([^"]+)"[^>]*>/);
  const html = bilde
    ? post.html.replace(bilde[0], '').replace(/<a\b[^>]*>\s*<\/a>/g, '').replace(/<p\b[^>]*>\s*<\/p>/g, '')
    : post.html;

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
        <div ref={tekst} className={`post mt-1.5 ${aapen ? '' : 'kort max-h-[72px] overflow-hidden'}`} dangerouslySetInnerHTML={{ __html: html }} />
        {lang && (
          <button onClick={() => setAapen(!aapen)} aria-expanded={aapen} className="mt-1 py-1 text-gronn hover:underline cursor-pointer">
            {aapen ? 'Vis mindre' : 'Les mer'}
          </button>
        )}
      </div>
      {bilde && (
        <a href={bilde[1]} target="_blank" rel="noopener" aria-label={`Åpne bildet til «${post.tittel}»`} className="shrink-0 mt-1">
          <img src={bilde[1]} alt="" loading="lazy" className="w-24 h-24 md:w-44 md:h-[118px] object-cover rounded-sm" />
        </a>
      )}
    </article>
  );
}

export function AktueltPage() {
  const [antall, setAntall] = useState(10);
  return (
    <main className="mx-auto w-[calc(100%-50px)] max-w-[720px] pt-6">
      <h1 className="tittel md:mt-3 mb-2">Aktuelt</h1>
      {/* HTML-en er renset av GitHub, og bare Sveins egne poster hentes inn */}
      {poster.slice(0, antall).map((p) => <Innlegg key={p.id} post={p} />)}
      {poster.length > antall && (
        <button onClick={() => setAntall(antall + 10)} className="mt-6 mx-auto block h-11 px-6 border border-[#666] text-white hover:border-white cursor-pointer">
          Vis eldre
        </button>
      )}
    </main>
  );
}
