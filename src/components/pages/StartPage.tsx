import { galleri, kontakt } from '../../config/siteData';
import { poster, Print3dTips, visDato } from '../PostListe';

const innganger = [
  { id: 'produkter', navn: 'Produkter og tjenester', tekst: 'Sport, portrett, drone, prosjekt og film', bilde: 'studio.jpg', alt: 'Katt på hvit bakgrunn i fotostudio' },
  { id: 'priser', navn: 'Priser', tekst: 'Kr 1 300,- per time, med fornøydgaranti', bilde: 'hopp.jpg', alt: 'Konfirmant i dress svever på terrengsykkel' },
  { id: 'om', navn: 'Om fotografen', tekst: 'Svein Sæterbø, Byåsen', bilde: 'svein.jpg', alt: 'Svein Sæterbø med kamera' },
];

export function StartPage() {
  return (
    <>
      {/* Karusellen henter bildene fra mappen «Forside» i Google Drive. Toppen med hjelpeknapper beskjæres bort. */}
      <div className="relative overflow-hidden h-[70vw] max-h-[calc(100svh-13rem)] min-h-72">
        <iframe src={galleri.forside} title="Utvalgte bilder" className="absolute inset-x-0 -top-8 w-full h-[calc(100%+2rem)] border-0" />
      </div>

      <section className="ramme pt-10 md:pt-14 grid lg:grid-cols-[1.6fr_1fr] gap-8 lg:items-end">
        <div>
          <h1 className="tittel">Behov for sportsfotograf på Byåsen/Trondheim?</h1>
          <p className="broed mt-5 md:text-xl">Sport, portrett, konfirmant, eller kanskje sporty konfirmant?</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-7 gap-y-4 lg:justify-end">
          <a href="#kontakt" className="knapp">Kontakt Svein</a>
          <a href={`tel:+47${kontakt.telefon.replace(/\s/g, '')}`} className="lenke text-lg whitespace-nowrap">{kontakt.telefon}</a>
        </div>
      </section>

      <section className="ramme mt-20 md:mt-28 grid sm:grid-cols-3 gap-8" aria-label="Snarveier">
        {innganger.map((i) => (
          <a key={i.id} href={`#${i.id}`} className="group">
            <img src={`./bilder/${i.bilde}`} alt={i.alt} className="w-full aspect-[4/3] object-cover opacity-90 group-hover:opacity-100 transition-opacity" />
            <h2 className="text-xl mt-4 group-hover:text-gronn transition-colors">{i.navn}</h2>
            <p className="text-dempet mt-1">{i.tekst}</p>
          </a>
        ))}
      </section>

      <section className="ramme mt-20 md:mt-28">
        <div className="flex items-baseline justify-between border-b border-linje pb-4 mb-8">
          <h2 className="undertittel">Nyheter</h2>
          {poster.length > 0 && <a href="#nyheter" className="lenke">Alle nyheter</a>}
        </div>
        {poster.length === 0 ? (
          <Print3dTips />
        ) : (
          <ul>
            {poster.slice(0, 3).map((p) => (
              <li key={p.id} className="border-b border-linje">
                <a href="#nyheter" className="group grid sm:grid-cols-[11rem_1fr] gap-1 py-5">
                  <span className="text-dempet">{visDato(p.dato)}</span>
                  <span className="text-xl group-hover:text-gronn transition-colors">{p.tittel}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
