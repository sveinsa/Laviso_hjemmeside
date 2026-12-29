import { priser } from '../../config/siteData';

export function PriserPage() {
  return (
    <main className="halv">
      <img src="./bilder/hopp.jpg" alt="Konfirmant i dress svever på terrengsykkel" width="1130" height="715" className="w-full h-auto" />
      <div className="tekst md:pt-2">
        <h1>Priser</h1>
        <p>Timepris:<br />{priser.timepris}</p>
        <p>Priseksempel:<br />{priser.eksempel}</p>
        <p>
          {priser.regnestykke[0]}<br />
          {priser.regnestykke[1]}<br />
          {priser.regnestykke[2]} <span className="text-gronn">*</span>
        </p>
        <p>{priser.levering}</p>
        <p className="text-gronn"><strong className="font-bold">*Fornøydgaranti</strong><br />{priser.garanti}</p>
      </div>
    </main>
  );
}
