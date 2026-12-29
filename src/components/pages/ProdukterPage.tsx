import { enkeltbilder, oppdrag, slikJobberJeg } from '../../config/siteData';

export function ProdukterPage() {
  return (
    <main className="smal">
      <img src="./bilder/studio.jpg" alt="Katt på hvit bakgrunn i fotostudio, med softboks og paraply" width="726" height="725" className="w-full md:w-[77%]" />
      <div className="tekst">
        <h1 className="tittel md:mt-3">Produkter og tjenester</h1>
        <p className="mt-5!">Aktuelle oppdrag kan typisk være:</p>
        <ul className="list-[square] pl-5 mt-1.5! space-y-1.5">
          {oppdrag.map((o) => <li key={o}>{o}</li>)}
        </ul>
        <p>Slik jobber jeg:</p>
        {slikJobberJeg.map((t) => <p key={t}>{t}</p>)}
        <p className="mt-[34px]!">
          Enkeltbilder og print:
          <br />
          {enkeltbilder[0]}
        </p>
        <p>{enkeltbilder[1]}</p>
        <p className="mt-6!">
          *Dronefoto utføres inntil videre gjennom{' '}
          <a href="https://www.asplanviak.no/tjenester/landskapsarkitekt/dronetjenester/" target="_blank" rel="noopener">Asplan Viak AS</a>
        </p>
      </div>
    </main>
  );
}
