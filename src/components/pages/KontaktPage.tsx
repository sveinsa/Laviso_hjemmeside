import { ExternalLink } from 'lucide-react';
import { kontakt } from '../../config/siteData';

export function KontaktPage() {
  return (
    <main className="relative mx-auto w-full md:w-[83%] max-w-[1130px] pt-6">
      <h1 className="sr-only">Kontakt</h1>
      <iframe src={`${kontakt.skjema}?embedded=true`} title="Kontaktskjema" className="block w-full md:w-[83%] ml-auto h-[1100px] border-0" />
      <a href={kontakt.skjema} target="_blank" rel="noopener" aria-label="Åpne skjemaet i en ny fane" title="Åpne skjemaet i en ny fane" className="hidden md:grid absolute top-6 right-[14px] size-[52px] place-items-center bg-[#666] hover:bg-[#777] text-white">
        <ExternalLink size={16} />
      </a>
    </main>
  );
}
