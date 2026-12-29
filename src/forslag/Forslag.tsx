import { useRef, useState } from 'react';
import { ExternalLink, Mail, Menu, Phone, X } from 'lucide-react';
import { enkeltbilder, galleri, kontakt, om, oppdatert, poster, print3d, priser, slikJobberJeg, start } from '../config/siteData';
import { InstagramIkon } from '../components/InstagramIkon';
import { Innlegg } from '../components/pages/AktueltPage';

const lenker = [
  ['bilder', 'Bilder'],
  ['tjenester', 'Tjenester'],
  ['priser', 'Priser'],
  ['3d-print', '3D-print'],
  ['aktuelt', 'Aktuelt'],
  ['om', 'Om'],
];

const tjenester = [
  ['Sport', 'Kamper, stevner og utøverbilder'],
  ['Portrett', 'Konfirmant, familie, foto av kidsa, lagfoto'],
  ['Drone*', 'Idrettsarrangementer, boliger, byggeplasser'],
  ['Prosjekt', 'Bygg, samferdsel og infrastruktur'],
  ['Film', 'Arrangementer og prosjekter'],
];

const tlf = `tel:+47${kontakt.telefon.replace(/\s/g, '')}`;

function Topp() {
  const [aapen, setAapen] = useState(false);
  return (
    <header className="sticky top-0 z-30 bg-black/95 border-b border-strek">
      <div className="bredde h-16 flex items-center justify-between gap-6">
        <a href="#topp" onClick={() => setAapen(false)}><img src="./bilder/logo.png" alt="laviso.no" width="196" height="42" /></a>
        <nav className="hidden lg:flex items-center gap-7" aria-label="Hovedmeny">
          {lenker.map(([id, navn]) => <a key={id} href={`#${id}`} className="text-white hover:text-gronn transition-colors">{navn}</a>)}
          <a href="#kontakt" className="knapp fylt min-h-10! px-5!">Kontakt</a>
        </nav>
        <button className="lg:hidden size-11 -mr-2 grid place-items-center text-white" onClick={() => setAapen(!aapen)} aria-expanded={aapen} aria-label={aapen ? 'Lukk meny' : 'Åpne meny'}>
          {aapen ? <X /> : <Menu />}
        </button>
      </div>
      {aapen && (
        <nav className="lg:hidden bredde pb-4" aria-label="Hovedmeny">
          {[...lenker, ['kontakt', 'Kontakt']].map(([id, navn]) => (
            <a key={id} href={`#${id}`} onClick={() => setAapen(false)} className="block py-3 text-xl text-white border-t border-strek">{navn}</a>
          ))}
        </nav>
      )}
    </header>
  );
}

export function Forslag() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [visGalleri, setVisGalleri] = useState(false);
  const [alle, setAlle] = useState(false);

  return (
    <div id="topp" className="pb-[calc(64px+env(safe-area-inset-bottom))] lg:pb-0">
      <Topp />

      {/* Åpning: bildet toner ut i det sorte, og teksten står i mørket ved siden av */}
      <section className="relative overflow-hidden">
        <img src="./bilder/hopp.jpg" alt="Konfirmant i dress svever på terrengsykkel" width="1130" height="715"
          className="w-[128%] max-w-none -ml-[14%] mt-2 lg:mt-0 lg:ml-0 lg:absolute lg:right-[max(-60px,calc(50%-760px))] lg:top-1/2 lg:-translate-y-1/2 lg:w-[min(66%,960px)]" />
        <div className="bredde relative pt-2 pb-16 lg:py-0 lg:min-h-[min(680px,calc(100svh-64px))] flex flex-col justify-center">
          <h1 className="text-white text-[42px] sm:text-6xl lg:text-[76px] lg:max-w-[8.5em]">Sports&shy;fotograf på Byåsen</h1>
          <p className="mt-5 text-lg md:text-xl max-w-[24em]">{start[1]}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#kontakt" className="knapp fylt">Avtal fotografering</a>
            <a href="#bilder" className="knapp ramme bg-black/60">Se bilder</a>
          </div>
        </div>
      </section>

      <section id="bilder" className="border-t border-strek pt-14 md:pt-20">
        <div className="bredde flex flex-wrap items-end justify-between gap-5">
          <h2 className="stor">Utvalgte bilder</h2>
          <button className="knapp ramme" onClick={() => { setVisGalleri(true); dialog.current?.showModal(); }}>Åpne hele galleriet</button>
        </div>
        <div className="relative overflow-hidden mt-8 mx-auto max-w-[1240px] h-[78vw] max-h-[78svh]">
          <iframe src={galleri.forside} title="Utvalgte bilder" loading="lazy" className="absolute inset-x-0 -top-7 w-full h-[calc(100%+28px)] border-0" />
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
            {tjenester.map(([navn, tekst]) => (
              <div key={navn} className="py-4 border-t border-strek sm:grid grid-cols-[10rem_1fr] items-baseline">
                <dt className="text-white text-2xl font-semibold">{navn}</dt>
                <dd>{tekst}</dd>
              </div>
            ))}
          </dl>
          <p className="pt-4 border-t border-strek text-[15px]">
            *Dronefoto utføres inntil videre gjennom{' '}
            <a className="text-white underline underline-offset-4" href="https://www.asplanviak.no/tjenester/landskapsarkitekt/dronetjenester/" target="_blank" rel="noopener">Asplan Viak AS</a>
          </p>
        </div>
        <img src="./bilder/studio.jpg" alt="Katt på hvit bakgrunn i fotostudio" width="726" height="725" loading="lazy" className="w-full max-w-[520px] mx-auto" />
        <div className="lg:col-span-2 grid md:grid-cols-2 gap-x-20 gap-y-8 lg:pt-6">
          <div className="space-y-4">
            <h3 className="text-white text-xl font-semibold">Slik jobber jeg</h3>
            {slikJobberJeg.map((t) => <p key={t}>{t}</p>)}
          </div>
          <div className="space-y-4">
            <h3 className="text-white text-xl font-semibold">Enkeltbilder og print</h3>
            {enkeltbilder.map((t) => <p key={t}>{t}</p>)}
          </div>
        </div>
      </section>

      <section id="priser" className="bredde pt-20 md:pt-32">
        <h2 className="stor">Priser</h2>
        <div className="mt-8 grid lg:grid-cols-2 gap-x-20 gap-y-12">
          <div>
            <p className="text-white font-semibold tracking-tight leading-none text-[64px] md:text-[96px] [font-stretch:118%]">1 300,-</p>
            <p className="mt-3 text-lg">per time, inkl. mva.</p>
            <div className="mt-10 border-l-4 border-gronn pl-5 max-w-[32em]">
              <h3 className="text-white text-xl font-semibold">Fornøydgaranti</h3>
              <p className="mt-1">{priser.garanti}</p>
            </div>
          </div>
          <div>
            <h3 className="text-white text-xl font-semibold">Eksempel</h3>
            <p className="mt-2">{priser.eksempel}</p>
            <table className="mt-5 w-full tabular-nums">
              <tbody>
                <tr className="border-t border-strek"><td className="py-3 pr-4">Rigging og fotografering</td><td className="text-right whitespace-nowrap">2 timer</td></tr>
                <tr className="border-t border-strek"><td className="py-3 pr-4">Etterbehandling og klargjøring</td><td className="text-right whitespace-nowrap">2 timer</td></tr>
                <tr className="border-t border-[#777] text-white font-semibold"><td className="py-3 pr-4">Totalt 4 timer</td><td className="text-right whitespace-nowrap">kr 5 200,-</td></tr>
              </tbody>
            </table>
            <p className="mt-3">{priser.levering}</p>
          </div>
        </div>
      </section>

      <section id="3d-print" className="lys mt-20 md:mt-32 py-16 md:py-28">
        <div className="bredde grid lg:grid-cols-[1.35fr_1fr] gap-x-16 gap-y-10 items-center">
          <img src="./bilder/print-bymarka.jpg" alt="3D-printet terrengmodell av Bymarka i svart ramme" width="1800" height="1013" loading="lazy" className="w-full h-auto rounded-md" />
          <div>
            <h2 className="stor">3D-print av steder du er glad i</h2>
            <p className="mt-5 text-lg">{print3d.innledning}</p>
            <a href="#kontakt" className="knapp mt-7 bg-blekk text-white hover:bg-black">Spør om 3D-print</a>
          </div>
          <div className="order-last lg:order-none">
            <h3 className="text-blekk text-xl font-semibold">Dette kan jeg lage</h3>
            <ul className="mt-3">
              {print3d.liste.map((t) => <li key={t} className="py-2.5 border-t border-[#cdc8bc]">{t}</li>)}
            </ul>
            <p className="pt-3 border-t border-[#cdc8bc]">{print3d.pris}</p>
          </div>
          <img src="./bilder/print-samling.jpg" alt="Puslespill av Bymarka, terrengmodell av Bymarka og bymodell av Trondheim" width="1800" height="811" loading="lazy" className="w-full h-64 lg:h-80 object-cover rounded-md" />
        </div>
      </section>

      <section id="aktuelt" className="bredde pt-20 md:pt-32 grid lg:grid-cols-[1fr_2fr] gap-x-20">
        <h2 className="stor mb-4">Aktuelt</h2>
        <div>
          {poster.slice(0, alle ? undefined : 3).map((p) => <Innlegg key={p.id} post={p} />)}
          {poster.length > 3 && <button onClick={() => setAlle(!alle)} className="knapp ramme mt-7">{alle ? 'Vis færre' : 'Vis flere'}</button>}
        </div>
      </section>

      <section id="om" className="bredde py-20 md:py-32 grid lg:grid-cols-2 gap-x-16 gap-y-6 items-center">
        <img src="./bilder/svein.jpg" alt="Svein Sæterbø med kamera på friidrettsbanen" width="900" height="880" loading="lazy" className="w-full max-w-[600px] mx-auto" />
        <div>
          <h2 className="stor">Svein Sæterbø</h2>
          <div className="mt-6 space-y-4">{om.map((t) => <p key={t}>{t}</p>)}</div>
        </div>
      </section>

      <section id="kontakt" className="lys py-16 md:py-28">
        <div className="bredde grid lg:grid-cols-[1fr_1.4fr] gap-x-16 gap-y-10 items-start">
          <div>
            <h2 className="stor">Ta kontakt</h2>
            <p className="mt-5 text-lg">Fyll ut skjemaet, så hører du fra meg om kort tid. Du kan også ringe.</p>
            <a href={tlf} className="mt-6 inline-block text-blekk text-[34px] md:text-[40px] font-semibold tracking-tight hover:underline underline-offset-8">{kontakt.telefon}</a>
            <p className="mt-4"><a href={kontakt.instagram} target="_blank" rel="noopener" className="inline-flex items-center gap-3 text-blekk text-lg hover:underline underline-offset-4"><InstagramIkon /> laviso.no</a></p>
          </div>
          <div>
            <iframe src={`${kontakt.skjema}?embedded=true`} title="Kontaktskjema" loading="lazy" className="block w-full h-[1060px] border-0" />
            <a href={kontakt.skjema} target="_blank" rel="noopener" className="inline-flex items-center gap-2 underline underline-offset-4">Åpne skjemaet i en ny fane <ExternalLink size={15} /></a>
          </div>
        </div>
      </section>

      <footer className="bredde py-10 text-[15px] flex flex-wrap justify-between gap-4">
        <p>SÆTERBØ FOTO &amp; PRINT, org. nr. 933 287 343</p>
        <p>Oppdatert {oppdatert}</p>
      </footer>

      {/* Fast kontaktlinje på mobil */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-20 bg-black border-t border-strek px-5 pt-2 pb-[calc(8px+env(safe-area-inset-bottom))] grid grid-cols-2 gap-3">
        <a href={tlf} className="knapp ramme px-3!"><Phone size={17} className="shrink-0" /> Ring</a>
        <a href="#kontakt" className="knapp fylt px-3!"><Mail size={17} className="shrink-0" /> Send melding</a>
      </div>
    </div>
  );
}
