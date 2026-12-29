import { print3d } from '../../config/siteData';

export function Print3dPage() {
  return (
    <div className="ramme pt-10 md:pt-16">
      <div className="grid md:grid-cols-2 gap-10 md:gap-16 items-center">
        <div>
          <h1 className="tittel">3D-print</h1>
          <p className="broed mt-6 md:text-xl">
            Nå kan du også få 3D-print hos meg. Jeg lager modeller i flere farger, fra små figurer til terreng og byer du kan ha i hylla.
          </p>
          <a href="#kontakt" className="knapp mt-8">Spør om 3D-print</a>
        </div>
        <figure>
          <img src="./bilder/terreng.svg" alt="Tegning av en lagdelt terrengmodell med en rød løype" width="990" height="520" className="w-full" />
          <figcaption className="text-dempet mt-2">Illustrasjon av en lagdelt terrengmodell med løype</figcaption>
        </figure>
      </div>

      <section className="mt-20">
        <h2 className="undertittel">Dette kan jeg lage</h2>
        <dl className="mt-6 grid md:grid-cols-2 gap-x-16 border-t border-linje">
          {print3d.map((p) => (
            <div key={p.navn} className="py-6 border-b border-linje">
              <dt className="text-xl">{p.navn}</dt>
              <dd className="text-tekst text-lg leading-relaxed mt-2">{p.tekst}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-16 max-w-2xl">
        <h2 className="undertittel">Pris</h2>
        <p className="broed mt-4">Prisen avhenger av størrelse, antall farger og hvor mye som må tegnes. Du får en pris før jeg setter i gang.</p>
      </section>
    </div>
  );
}
