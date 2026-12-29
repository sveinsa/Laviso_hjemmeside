import { galleri, kontakt, start } from '../../config/siteData';

export function StartPage() {
  return (
    <>
      <main className="ramme pt-8 text-center">
        <h1>{start[0]}</h1>
        <p>{start[1]}</p>
        <p className="mt-6">
          Ta kontakt med Svein via
          <br />
          <a href="#kontakt" className="text-white underline">kontaktskjema</a> eller mobil{' '}
          <a href={`tel:+47${kontakt.telefon.replace(/\s/g, '')}`}>{kontakt.telefon}</a>
        </p>
      </main>
      {/* Karusellen henter bildene fra mappen «Forside» i Google Drive */}
      <div className="relative mx-auto mt-10 md:mt-[72px] w-full md:w-[68.5%] max-w-[934px] aspect-[4/3.4] md:aspect-[876/689]">
        <iframe src={galleri.forside} title="Utvalgte bilder" className="block size-full border-0" />
        {/* Dekker karusellens «</>»-knapp, som bare er til bruk i Google Sites */}
        <div className="absolute top-0 right-[22px] w-7 h-5 bg-black" />
      </div>
    </>
  );
}
