import { useEffect, useRef, useState } from 'react';
import { Mail, Menu, Phone, ShoppingBag, X } from 'lucide-react';
import { avsnitt, bilde, forside, galleri, kontakt, om, omtaleliste, omtaler, oppdatert, poster, print3d, printbilder, printliste, priser, prislinjer, tjenester, tjenesteliste } from './innhold';
import { InstagramIkon } from './InstagramIkon';
import { Innlegg } from './Innlegg';
import { Kontaktskjema } from './Kontaktskjema';
import { Printer } from './Printer';
import { Bildevisning, type Visning } from './Bildevisning';

const lenker = [
  ['bilder', 'Bilder'],
  ['tjenester', 'Tjenester'],
  ['priser', 'Priser'],
  ['3d-print', '3D-print'],
  ['shop', 'Nettbutikk'],
  ['aktuelt', 'Aktuelt'],
  ['om', 'Om'],
];

const adresse = (id: string) => (id === 'shop' ? './shop/' : `#${id}`);

const Navn = ({ id, navn }: { id: string; navn: string }) => (
  <>{navn}{id === 'shop' && ' '}{id === 'shop' && <span className="ml-0.5 text-[13px] text-[#ff6b5e]">nyhet</span>}</>
);

const epost = `mailto:${kontakt.epost}`;
const tlf = `tel:+47${kontakt.telefon.replace(/\s/g, '')}`;

/** Tekst fra redigeringsverktøyet, med avsnitt og lenker */
const Tekst = ({ html, className = '' }: { html: string; className?: string }) => (
  <div className={`brodtekst ${className}`} dangerouslySetInnerHTML={{ __html: html }} />
);

function Topp() {
  const [aapen, setAapen] = useState(false);
  return (
    <header className="sticky top-0 z-30 bg-black/95 border-b border-strek">
      <div className="bredde h-16 flex items-center justify-between gap-6">
        <a href="#topp" onClick={() => setAapen(false)}><img src="./bilder/logo.png" alt="laviso.no" width="196" height="42" className="w-[132px] sm:w-[196px] h-auto" /></a>
        <nav className="hidden lg:flex items-center gap-4 xl:gap-7 whitespace-nowrap" aria-label="Hovedmeny">
          {lenker.map(([id, navn]) => <a key={id} href={adresse(id)} className="text-white hover:text-gronn transition-colors"><Navn id={id} navn={navn} /></a>)}
          <a href="#kontakt" className="knapp fylt min-h-10! px-5!">Kontakt</a>
        </nav>
        <div className="lg:hidden flex items-center gap-2">
          <a href={adresse('shop')} className="knapp ramme min-h-11! px-4! gap-1.5! text-[15px]!"><ShoppingBag size={17} />Nettbutikk</a>
          <button className="lg:hidden size-11 -mr-2 grid place-items-center text-white" onClick={() => setAapen(!aapen)} aria-expanded={aapen} aria-label={aapen ? 'Lukk meny' : 'Åpne meny'}>
            {aapen ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {aapen && (
        <nav className="lg:hidden bredde pb-4" aria-label="Hovedmeny">
          {[...lenker, ['kontakt', 'Kontakt']].map(([id, navn]) => (
            <a key={id} href={adresse(id)} onClick={() => setAapen(false)} className="block py-3 text-xl text-white border-t border-strek"><Navn id={id} navn={navn} /></a>
          ))}
        </nav>
      )}
    </header>
  );
}

const adresser = (
  <>
    <a href={epost} className="block w-fit text-[30px] md:text-[40px] font-semibold tracking-tight leading-tight hover:underline underline-offset-8">{kontakt.epost}</a>
    <a href={tlf} className="mt-4 block w-fit text-[30px] md:text-[40px] font-semibold tracking-tight leading-tight hover:underline underline-offset-8">{kontakt.telefon}</a>
    <a href={`https://www.instagram.com/${kontakt.instagram}`} target="_blank" rel="noopener" className="mt-6 inline-flex items-center gap-3 text-lg hover:underline underline-offset-4"><InstagramIkon /> {kontakt.instagram}</a>
  </>
);

export function App() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [visGalleri, setVisGalleri] = useState(false);
  const [antall, setAntall] = useState(4);
  const [visning, setVisning] = useState<Visning | null>(null);
  const [skjema, setSkjema] = useState(false);
  const [forbi, setForbi] = useState(false); // har bladd forbi åpningen
  const apning = useRef<HTMLElement>(null);
  useEffect(() => {
    fetch('./api/kontakt').then((r) => (r.ok ? r.json() : null)).then((s) => setSkjema(s?.apen === true)).catch(() => {});
    const o = new IntersectionObserver(([e]) => setForbi(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: '-64px 0px 0px' });
    o.observe(apning.current!);
    return () => o.disconnect();
  }, []);

  return (
    <div id="topp" className="pb-[calc(64px+env(safe-area-inset-bottom))] lg:pb-0">
      <Topp />

      {/* Åpning: bildet toner ut i det sorte, og teksten står i mørket ved siden av */}
      <section ref={apning} className="relative overflow-hidden">
        <img src={bilde(forside.bilde)} alt={forside.bildetekst} width="1130" height="715"
          className="w-[128%] max-w-none -ml-[14%] mt-2 lg:mt-0 lg:ml-0 lg:absolute lg:right-[max(-60px,calc(50%-760px))] lg:top-1/2 lg:-translate-y-1/2 lg:w-[min(66%,960px)]" />
        <div className="bredde relative pt-2 pb-16 lg:py-0 lg:min-h-[min(680px,calc(100svh-64px))] flex flex-col justify-center">
          <h1 className="text-white text-[42px] sm:text-6xl lg:text-[62px] xl:text-[76px] lg:max-w-[8.5em]">{String(forside.overskrift).replace(/3D-/g, '3D\u2011')}</h1>
          <p className="mt-5 text-lg md:text-xl max-w-[24em]">{String(forside.ingress).replace(/3D-/g, '3D\u2011')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#kontakt" className="knapp fylt">Avtal fotografering</a>
            <a href={adresse('shop')} className="knapp ramme bg-black/60">Se 3D-print</a>
          </div>
          {forside.kart_bilde && forside.kart_tekst && (
            <a href={`${adresse('shop')}#vare/ditt-eget-kart`} className="group mt-8 w-fit flex items-center gap-4 pr-5 rounded-xl overflow-hidden border border-strek bg-black/80 hover:border-white transition-colors lg:absolute lg:right-0 lg:bottom-8 lg:mt-0">
              <img src={bilde(forside.kart_bilde)} alt="Kart over Bymarka i relieff, i svart ramme" width="480" height="488" className="size-24 lg:size-32 object-cover" />
              <span>
                <span className="block text-white font-semibold text-lg leading-snug group-hover:underline underline-offset-4">{forside.kart_tekst}</span>
                <span className="block mt-1">{forside.kart_pris}</span>
              </span>
            </a>
          )}
        </div>
      </section>

      <section id="bilder" className="border-t border-strek pt-14 md:pt-20">
        <div className="bredde flex flex-wrap items-end justify-between gap-5">
          <h2 className="stor">Utvalgte bilder</h2>
          <button className="knapp ramme" onClick={() => { setVisGalleri(true); dialog.current?.showModal(); }}>Åpne hele galleriet</button>
        </div>
        <div className="mt-8 mx-auto max-w-[1240px] h-[78vw] max-h-[78svh]">
          <iframe src={galleri.forside} title="Utvalgte bilder" loading="lazy" className="block size-full border-0" />
        </div>
      </section>

      <dialog ref={dialog} onClose={() => setVisGalleri(false)} aria-label="Galleri" className="m-0 w-full h-dvh max-w-none max-h-none bg-black">
        <div className="h-full flex flex-col">
          <div className="h-14 shrink-0 px-5 md:px-12 flex items-center justify-between text-white">
            <span className="font-semibold">Galleri</span>
            <button onClick={() => dialog.current?.close()} className="flex items-center gap-2 h-11 cursor-pointer hover:text-gronn">Lukk <X size={20} /></button>
          </div>
          {visGalleri && <iframe src={galleri.alle} title="Bildegalleri" allow="fullscreen" className="flex-1 w-full border-0" />}
        </div>
      </dialog>

      <section id="tjenester" className="bredde pt-20 md:pt-32 grid lg:grid-cols-[1.25fr_1fr] gap-x-20 gap-y-10 items-center">
        <div>
          <h2 className="stor">Tjenester</h2>
          <dl className="mt-8">
            {tjenesteliste.map(({ navn, tekst }) => (
              <div key={navn} className="py-4 border-t border-strek sm:grid grid-cols-[10rem_1fr] items-baseline">
                <dt className="text-white text-2xl font-semibold">{navn}</dt>
                <dd>{tekst}</dd>
              </div>
            ))}
          </dl>
          <Tekst html={tjenester.merknad_html} className="pt-4 border-t border-strek text-[15px]" />
        </div>
        <img src={bilde(tjenester.bilde)} alt={tjenester.bildetekst} width="726" height="725" loading="lazy" className="w-full max-w-[520px] mx-auto" />
        <div className="lg:col-span-2 grid md:grid-cols-2 gap-x-20 gap-y-8 lg:pt-6">
          {avsnitt.map((a) => (
            <div key={a.overskrift} className="space-y-4 only:md:col-span-2 only:md:[&_.brodtekst]:columns-2 only:md:[&_.brodtekst]:gap-x-20 only:md:[&_p]:break-inside-avoid">
              <h3 className="text-white text-xl font-semibold">{a.overskrift}</h3>
              <Tekst html={a.tekst_html} />
            </div>
          ))}
        </div>
      </section>

      {omtaleliste.length > 0 && (
        <section id="omtaler" className="bredde pt-16 md:pt-24">
          <h2 className="text-white text-2xl font-semibold">{omtaler.overskrift}</h2>
          <div className="mt-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-x-10">
            {omtaleliste.map((o) => (
              <figure key={o.oppdrag + o.sitat} className="py-4 border-t border-strek">
                <blockquote>«{o.sitat}»</blockquote>
                <figcaption className="mt-2 text-[15px] text-white">{o.oppdrag}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <section id="priser" className="bredde pt-20 md:pt-32">
        <h2 className="stor">Priser</h2>
        <div className="mt-8 grid lg:grid-cols-2 gap-x-20 gap-y-12">
          <div>
            <p className="text-white font-semibold tracking-tight leading-none text-[64px] md:text-[96px]">{priser.pris}</p>
            <p className="mt-3 text-lg">{priser.enhet}</p>
            <div className="mt-10 border-l-4 border-gronn pl-5 max-w-[32em]">
              <h3 className="text-white text-xl font-semibold">{priser.garanti_overskrift}</h3>
              <p className="mt-1">{priser.garanti}</p>
            </div>
          </div>
          <div>
            <h3 className="text-white text-xl font-semibold">Eksempel</h3>
            <p className="mt-2">{priser.eksempel}</p>
            <table className="mt-5 w-full tabular-nums">
              <tbody>
                {prislinjer.map((l) => (
                  <tr key={l.tekst} className="border-t border-strek"><td className="py-3 pr-4">{l.tekst}</td><td className="text-right whitespace-nowrap">{l.verdi}</td></tr>
                ))}
                <tr className="border-t border-[#777] text-white font-semibold"><td className="py-3 pr-4">{priser.sum_tekst}</td><td className="text-right whitespace-nowrap">{priser.sum_verdi}</td></tr>
              </tbody>
            </table>
            <p className="mt-3">{priser.levering}</p>
          </div>
        </div>
      </section>

      <section id="3d-print" className="relative mt-20 md:mt-32 pt-24 pb-20 md:pt-40 md:pb-32">
        <Printer />
        <div className="bredde relative grid lg:grid-cols-[1.35fr_1fr] gap-x-16 gap-y-10 items-center">
          {printbilder[0] && <img src={bilde(printbilder[0].bilde)} alt={printbilder[0].bildetekst} loading="lazy" className="w-full h-auto rounded-md" />}
          <div>
            <h2 className="stor">{print3d.overskrift}</h2>
            <p className="mt-5 text-lg">{print3d.ingress}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="./shop/" className="knapp fylt">Gå til nettbutikken</a>
              <a href="#kontakt" className="knapp ramme bg-black/60">Spør om 3D-print</a>
            </div>
          </div>
          <div className="lg:col-span-2 grid grid-cols-3 gap-x-3 sm:gap-x-8 gap-y-8 lg:grid-cols-[1.25fr_1fr_1fr_1fr]">
            <div className="order-last col-span-3 lg:col-span-1 lg:order-none self-start">
              <h3 className="text-white text-xl font-semibold">Dette kan lages</h3>
              <ul className="mt-3">
                {printliste.map((t) => <li key={t} className="py-1.5 leading-snug border-t border-[#454941]">{t}</li>)}
              </ul>
              <p className="pt-3 border-t border-[#454941]">{print3d.pris}</p>
            </div>
            {printbilder.slice(1).map((b) => {
              const img = <img src={bilde(b.bilde)} alt={b.bildetekst} loading="lazy" className="w-full aspect-square sm:aspect-[4/3] object-cover rounded-md" />;
              return b.lenke
                ? <a key={b.bilde} href={`./${String(b.lenke).replace(/^\.?\//, '')}`} className="group block">{img}<span className="mt-2 sm:mt-3 inline-block text-[15px] sm:text-base leading-snug text-white underline underline-offset-4 decoration-gronn group-hover:text-gronn">{b.lenketekst || 'Se mer'}</span></a>
                : <div key={b.bilde}>{img}</div>;
            })}
          </div>
        </div>
      </section>

      <section id="aktuelt" className="bredde pt-20 md:pt-32 grid lg:grid-cols-[1fr_2fr] gap-x-20">
        <h2 className="stor mb-4">Aktuelt</h2>
        <div>
          {poster.slice(0, antall).map((p) => <Innlegg key={p.id} post={p} visBilde={(bilder, nr, tittel) => setVisning({ bilder, nr, tittel })} />)}
          {poster.length > 4 && (
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              {antall < poster.length && <button onClick={() => setAntall(antall < 10 ? 10 : antall + 10)} className="knapp ramme">Vis flere</button>}
              {antall > 4 && <button onClick={() => { setAntall(4); document.getElementById('aktuelt')?.scrollIntoView(); }} className="knapp ramme">Vis færre</button>}
              <span className="text-[15px]">Viser {Math.min(antall, poster.length)} av {poster.length} saker</span>
            </div>
          )}
        </div>
      </section>

      <section id="om" className="bredde py-20 md:py-32 grid lg:grid-cols-2 gap-x-16 gap-y-6 items-center">
        <img src={bilde(om.bilde)} alt={om.bildetekst} loading="lazy" className="w-full max-w-[600px] mx-auto" />
        <div>
          <h2 className="stor">{om.overskrift}</h2>
          <Tekst html={om.tekst_html} className="mt-6" />
        </div>
      </section>

      <section id="kontakt" className="lys py-16 md:py-28">
        <div className="bredde grid lg:grid-cols-2 gap-x-16 gap-y-8 items-start">
          <div>
            <h2 className="stor">{kontakt.overskrift}</h2>
            <p className="mt-5 text-lg max-w-[26em]">{kontakt.tekst}</p>
            {skjema && <div className="mt-8 text-blekk">{adresser}</div>}
          </div>
          {skjema ? <Kontaktskjema /> : <div className="text-blekk">{adresser}</div>}
        </div>
      </section>

      <Bildevisning visning={visning} sett={setVisning} />

      <footer className="bredde py-10 text-[15px] flex flex-wrap justify-between gap-4">
        <p>SÆTERBØ FOTO &amp; PRINT, org. nr. 933 287 343</p>
        <p>Oppdatert {oppdatert}</p>
      </footer>

      {/* Fast kontaktlinje på mobil */}
      <div inert={!forbi} className={`lg:hidden fixed inset-x-0 bottom-0 z-20 transition-transform duration-300 ${forbi ? '' : 'translate-y-full'} bg-black border-t border-strek px-5 pt-2 pb-[calc(8px+env(safe-area-inset-bottom))] grid grid-cols-2 gap-3`}>
        <a href={tlf} className="knapp ramme px-3!"><Phone size={17} className="shrink-0" /> Ring</a>
        <a href={epost} className="knapp fylt px-3!"><Mail size={17} className="shrink-0" /> Send e-post</a>
      </div>
    </div>
  );
}
