import { useEffect, useRef, useState } from 'react';
import { Lock, Mail, Menu, Phone, ShoppingBag, X } from 'lucide-react';
import { avsnitt, bilde, forside, galleri, kontakt, om, omtaleliste, omtaler, oppdatert, poster, priser, prislinjer, tjenester, tjenesteliste } from './innhold';
import { InstagramIkon } from './InstagramIkon';
import { Innlegg } from './Innlegg';
import { Kontaktskjema } from './Kontaktskjema';
import { Printer } from './Printer';
import { Snart } from './Snart';
import utvalgFil from './utvalg.json';
import { Bildevisning, type Visning } from './Bildevisning';

const lenker = [
  ['bilder', 'Bilder'],
  ['tjenester', 'Foto/film'],
  ['priser', 'Priser'],
  ['aktuelt', 'Aktuelt'],
  ['om', 'Om'],
  ['shop', 'Nettbutikk'],
];

const utvalg = utvalgFil as { id: string; tittel: string; bilde: string; pris: string; apner?: string }[];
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

/** Felles for de to halvdelene av åpningen */
const overskrift = 'relative px-5 pt-6 max-lg:mt-2 lg:pt-7 text-white text-[40px] sm:text-5xl xl:text-[58px]';
const ingress = 'relative mx-auto mt-3 max-w-[25em] px-5 text-lg text-balance';
const knapper = 'relative mt-7 flex flex-wrap justify-center gap-3 px-5';

export function App() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [visGalleri, setVisGalleri] = useState(false);
  const [antall, setAntall] = useState(4);
  const [visning, setVisning] = useState<Visning | null>(null);
  const [skjema, setSkjema] = useState(false);
  const [robotsperre, setRobotsperre] = useState('');
  const [forbi, setForbi] = useState(false); // har bladd forbi åpningen
  const apning = useRef<HTMLElement>(null);
  useEffect(() => {
    fetch('./api/kontakt').then((r) => (r.ok ? r.json() : null)).then((s) => { setRobotsperre(s?.robotsperre || ''); setSkjema(s?.apen === true); }).catch(() => {});
    const o = new IntersectionObserver(([e]) => setForbi(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: '-64px 0px 0px' });
    o.observe(apning.current!);
    return () => o.disconnect();
  }, []);

  return (
    <div id="topp" className="pb-[calc(64px+env(safe-area-inset-bottom))] lg:pb-0">
      <Topp />

      {/* Delt åpning: foto i mørket til venstre, nettbutikken på byggeplaten til høyre. Radene er felles, så alt står likt i høyden. */}
      <div className="grid text-center lg:grid-cols-2 lg:grid-rows-[1fr_auto_auto_auto] lg:min-h-[min(780px,calc(100svh-64px))]">
        <section ref={apning} aria-label="Fotograf" className="relative overflow-hidden pb-12 lg:pb-14 lg:row-span-4 lg:grid lg:grid-rows-subgrid">
          <div className="relative lg:min-h-[300px]">
            <img src={bilde(forside.bilde)} alt={forside.bildetekst} width="1130" height="715" fetchPriority="high"
              className="w-[124%] max-w-none -ml-[12%] mt-1 lg:absolute lg:inset-0 lg:size-full lg:ml-0 lg:mt-0 lg:object-cover lg:object-[46%_0%]" />
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/4 max-lg:hidden bg-linear-to-t from-black to-transparent" />
          </div>
          <h1 className={overskrift}>{forside.overskrift}</h1>
          <p className={ingress}>{forside.ingress}</p>
          <div className={knapper}>
            <a href="#kontakt" className="knapp fylt">Avtal fotografering</a>
            <a href="#bilder" className="knapp ramme bg-black/60">Se bilder</a>
          </div>
        </section>
        <section id="3d-print" aria-label={forside.butikk_overskrift} className="relative overflow-hidden flex flex-col pb-12 lg:pb-14 lg:row-span-4 lg:grid lg:grid-rows-subgrid">
          <Printer />
          <ul className="relative max-lg:order-last max-lg:mt-9 flex gap-3 overflow-x-auto px-5 md:px-12 [scrollbar-width:none] lg:mx-auto lg:w-full lg:max-w-[640px] lg:self-center lg:px-10 lg:pt-8 lg:grid lg:grid-cols-3 lg:gap-x-4 lg:gap-y-5">
            {utvalg.slice(0, 6).map((v) => (
              <li key={v.id} className="w-[41vw] max-w-[220px] shrink-0 lg:w-auto lg:max-w-none lg:[@media(max-height:760px)]:nth-[n+4]:hidden">
                <a href={`./shop/#vare/${v.id}`} className="group block">
                  <span className="relative block overflow-hidden rounded-md"><img src={bilde(v.bilde)} alt="" width="400" height="300" className="w-full aspect-[4/3] object-cover bg-[#282b26]" /><Snart apner={v.apner} /></span>
                  <span className="mt-2 block text-balance lg:max-xl:text-[15px] leading-snug text-white font-semibold group-hover:underline underline-offset-4">{v.tittel}</span>
                  <span className="block text-[15px]">{v.pris}</span>
                </a>
              </li>
            ))}
          </ul>
          <h2 className={overskrift}>{forside.butikk_overskrift}</h2>
          <p className={ingress}>{String(forside.butikk_ingress).replace(/3D-/g, '3D\u2011')}</p>
          <div className={knapper}>
            <a href="./shop/" className="knapp fylt">Se alle varene</a>
            <a href="#kontakt" className="knapp ramme bg-black/60">Spør om 3D&#8209;print</a>
          </div>
        </section>
      </div>

      <section id="bilder" className="border-t border-strek pt-9 md:pt-12">
        <div className="bredde flex flex-wrap items-end justify-between gap-5">
          <h2 className="stor">Utvalgte bilder</h2>
          <button className="knapp ramme" onClick={() => { setVisGalleri(true); dialog.current?.showModal(); }}>Åpne hele galleriet</button>
        </div>
        <div className="mt-6 mx-auto max-w-[1240px] h-[78vw] max-h-[78svh]">
          <iframe src={galleri.forside} title="Utvalgte bilder" className="block size-full border-0" />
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
          <h2 className="stor">{tjenester.overskrift || 'Foto/film av'}</h2>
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
          {skjema ? <Kontaktskjema robotsperre={robotsperre} /> : <div className="text-blekk">{adresser}</div>}
        </div>
      </section>

      <Bildevisning visning={visning} sett={setVisning} />

      <footer className="bredde py-10 text-[15px] flex flex-wrap items-center justify-between gap-4">
        <p>SÆTERBØ FOTO &amp; PRINT, org. nr. 933 287 343</p>
        <p className="flex items-center gap-6"><span>Oppdatert {oppdatert}</span><a href={'./admin/'} rel="nofollow" className="inline-flex items-center gap-1.5 py-1 hover:text-white"><Lock size={14} aria-hidden="true" /> Admin</a></p>
      </footer>

      {/* Fast kontaktlinje på mobil */}
      <div inert={!forbi} className={`lg:hidden fixed inset-x-0 bottom-0 z-20 transition-transform duration-300 ${forbi ? '' : 'translate-y-full'} bg-black border-t border-strek px-5 pt-2 pb-[calc(8px+env(safe-area-inset-bottom))] grid grid-cols-2 gap-3`}>
        <a href={tlf} className="knapp ramme px-3!"><Phone size={17} className="shrink-0" /> Ring</a>
        <a href={epost} className="knapp fylt px-3!"><Mail size={17} className="shrink-0" /> Send e-post</a>
      </div>
    </div>
  );
}
