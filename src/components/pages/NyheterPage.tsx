import { Fragment } from 'react';
import { poster } from '../../config/siteData';

const visDato = (iso: string) =>
  new Date(iso).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Oslo' });

export function NyheterPage() {
  return (
    <main className="halv">
      {poster.length === 0 ? (
        // Vises til første nyhet er lagt inn
        <>
          <a href="#3d-print"><img src="./bilder/print-bymarka.jpg" alt="3D-printet terrengmodell av Bymarka" width="1800" height="1013" className="w-full h-auto" /></a>
          <div className="tekst">
            <h1 className="tittel md:mt-3">Nyheter</h1>
            <p>Nå kan du bestille 3D-print, som terrengmodeller, bymodeller og puslespill.</p>
            <p><a href="#3d-print">Se 3D-print</a></p>
          </div>
        </>
      ) : (
        <>
          <h1 className="tittel md:col-start-2 md:mt-3">Nyheter</h1>
          {poster.map((p) => {
            // Første bilde i posten legges til venstre, som på de andre sidene
            const bilde = p.html.match(/<img[^>]*\ssrc="([^"]+)"[^>]*>/);
            const html = bilde ? p.html.replace(bilde[0], '') : p.html;
            return (
              <Fragment key={p.id}>
                {bilde ? <img src={bilde[1]} alt="" className="w-full h-auto" /> : <div className="hidden md:block" />}
                <article className="pb-10">
                  <p>{visDato(p.dato)}</p>
                  <h2 className="text-white text-2xl leading-8 mt-1">{p.tittel}</h2>
                  {/* HTML-en er renset av GitHub, og bare Sveins egne poster hentes inn */}
                  <div className="post mt-4" dangerouslySetInnerHTML={{ __html: html }} />
                </article>
              </Fragment>
            );
          })}
        </>
      )}
    </main>
  );
}
