import { kontakt } from '../../config/siteData';

export function KontaktPage() {
  return (
    <div className="ramme pt-10 md:pt-16 grid lg:grid-cols-[1fr_1.5fr] gap-10 lg:gap-16 items-start">
      <div className="lg:sticky lg:top-28">
        <h1 className="tittel">Kontakt</h1>
        <p className="broed mt-6">Fyll ut kontaktskjemaet, så hører du fra meg om kort tid. Du kan også ringe eller sende en melding.</p>
        <dl className="mt-8 space-y-5 text-lg">
          <div><dt className="text-dempet">Mobil</dt><dd className="text-2xl"><a className="lenke" href={`tel:+47${kontakt.telefon.replace(/\s/g, '')}`}>{kontakt.telefon}</a></dd></div>
          <div><dt className="text-dempet">Instagram</dt><dd className="text-2xl"><a className="lenke" href={kontakt.instagram} target="_blank" rel="noopener">laviso.no</a></dd></div>
        </dl>
      </div>
      <div>
        <iframe src={`${kontakt.skjema}?embedded=true`} title="Kontaktskjema" className="w-full h-[1000px] border-0 bg-white rounded-sm" />
        <p className="text-dempet mt-3">
          Vises ikke skjemaet? <a className="lenke text-white" href={kontakt.skjema} target="_blank" rel="noopener">Åpne det i en ny fane</a>
        </p>
      </div>
    </div>
  );
}
