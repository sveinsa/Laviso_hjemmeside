import { oppdrag } from '../../config/siteData';

export function ProdukterPage() {
  return (
    <div className="ramme pt-10 md:pt-16">
      <div className="grid md:grid-cols-[1.3fr_1fr] gap-10 md:gap-16 items-start">
        <div>
          <h1 className="tittel">Produkter og tjenester</h1>
          <p className="broed mt-6">Aktuelle oppdrag kan typisk være:</p>
          <dl className="mt-6 border-t border-linje">
            {oppdrag.map((o) => (
              <div key={o.navn} className="grid sm:grid-cols-[10rem_1fr] gap-x-6 gap-y-1 py-4 border-b border-linje">
                <dt className="text-xl">{o.navn}</dt>
                <dd className="text-tekst leading-relaxed sm:pt-0.5">{o.tekst}</dd>
              </div>
            ))}
          </dl>
          <p className="text-dempet mt-4">
            *Dronefoto utføres inntil videre gjennom{' '}
            <a className="lenke text-white" href="https://www.asplanviak.no/tjenester/landskapsarkitekt/dronetjenester/" target="_blank" rel="noopener">Asplan Viak AS</a>
          </p>
        </div>
        <img src="./bilder/studio.jpg" alt="Katt på hvit bakgrunn i fotostudio, med softboks og paraply" width="726" height="725" className="w-full order-first md:order-none" />
      </div>

      <div className="grid md:grid-cols-2 gap-10 md:gap-16 mt-20">
        <section>
          <h2 className="undertittel">Slik jobber jeg</h2>
          <div className="broed mt-5 space-y-4">
            <p>Jeg selger i utgangspunktet ikke enkeltbilder, men en helhetlig løsning på oppdraget. Før fotografering eller filming blir vi enige om et budsjett eller en fastpris basert på antatt tidsbruk.</p>
            <p>Jeg setter ingen begrensning på antall filer eller minutter med film du som kunde får levert. Tilgang til de digitale filene inngår alltid i prisen for oppdraget.</p>
          </div>
        </section>
        <section>
          <h2 className="undertittel">Enkeltbilder og print</h2>
          <div className="broed mt-5 space-y-4">
            <p>Det er også mulig å avtale rettigheter til å bruke enkeltbilder du finner på hjemmesiden eller andre steder. Ta bare kontakt dersom dette er aktuelt.</p>
            <p>Jeg kan også hjelpe deg med print av bilder hos en lokal leverandør her i Trondheim.</p>
            <p>Vil du ha noe i tre dimensjoner? Se <a className="lenke text-white" href="#3d-print">3D-print</a>.</p>
          </div>
        </section>
      </div>
    </div>
  );
}
