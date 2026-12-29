export function PriserPage() {
  return (
    <div className="ramme pt-10 md:pt-16">
      <div className="grid md:grid-cols-2 gap-10 md:gap-16 items-center">
        <div>
          <h1 className="tittel">Priser</h1>
          <p className="mt-8 text-dempet text-lg">Timepris</p>
          <p className="text-4xl md:text-5xl font-light mt-1">Kr 1 300,-</p>
          <p className="text-tekst text-lg mt-1">inkl. mva.</p>
        </div>
        <img src="./bilder/hopp.jpg" alt="Konfirmant i dress svever på terrengsykkel" width="1130" height="715" className="w-full" />
      </div>

      <div className="grid md:grid-cols-2 gap-10 md:gap-16 mt-16">
        <section>
          <h2 className="undertittel">Priseksempel</h2>
          <p className="broed mt-5">Vi avtaler fotografering av konfirmanten din som gjerne vil ha et motiv der han svever (i dress eller bunad) på sykkel over hoppet i Nilsbyen:</p>
          <table className="w-full mt-6 text-lg tabular-nums">
            <tbody>
              <tr className="border-y border-linje"><td className="py-3 pr-4 text-tekst">Rigging og fotografering</td><td className="py-3 text-right whitespace-nowrap">2 timer</td></tr>
              <tr className="border-b border-linje"><td className="py-3 pr-4 text-tekst">Etterbehandling og klargjøring</td><td className="py-3 text-right whitespace-nowrap">2 timer</td></tr>
              <tr className="font-bold"><td className="py-3 pr-4">Totalt 4 timer à kr 1 300,-</td><td className="py-3 text-right whitespace-nowrap">kr 5 200,-</td></tr>
            </tbody>
          </table>
          <p className="broed mt-4">I dette tilfellet vil du typisk få levert 5–10 høyoppløselige JPG-filer til fri egenbruk.</p>
        </section>
        <section className="bg-flate p-8 md:p-10 self-start">
          <h2 className="undertittel text-gronn">Fornøydgaranti</h2>
          <p className="broed mt-4">Jeg leverer kun bilder du er strålende fornøyd med – er du ikke fornøyd, koster det deg ingenting.</p>
          <a href="#kontakt" className="knapp mt-8">Avtal fotografering</a>
        </section>
      </div>
    </div>
  );
}
