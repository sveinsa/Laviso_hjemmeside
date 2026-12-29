import { poster, Print3dTips, visDato } from '../PostListe';

export function NyheterPage() {
  return (
    <div className="ramme pt-10 md:pt-16">
      <h1 className="tittel">Nyheter</h1>
      <div className="mt-10 md:mt-14 border-t border-linje">
        {poster.length === 0 && <div className="py-12"><Print3dTips /></div>}
        {poster.map((p) => (
          <article key={p.id} className="grid md:grid-cols-[11rem_1fr] gap-x-10 gap-y-3 py-12 border-b border-linje">
            <time dateTime={p.dato} className="text-dempet md:pt-2">{visDato(p.dato)}</time>
            <div className="max-w-2xl min-w-0">
              <h2 className="undertittel">{p.tittel}</h2>
              {/* HTML-en er renset av GitHub, og bare Sveins egne poster hentes inn */}
              <div className="post mt-5" dangerouslySetInnerHTML={{ __html: p.html }} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
