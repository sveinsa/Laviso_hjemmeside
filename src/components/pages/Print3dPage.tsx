import { print3d } from '../../config/siteData';

const bilder = [
  { fil: 'print-bymarka.jpg', alt: '3D-printet terrengmodell av Bymarka i svart ramme, med røde skiløyper og blå vann', b: 1800, h: 1013 },
  { fil: 'print-samling.jpg', alt: 'Puslespill av Bymarka, terrengmodell av Bymarka og bymodell av Trondheim på et bord', b: 1800, h: 810 },
];

export function Print3dPage() {
  return (
    <main className="halv">
      <div className="space-y-6">
        {bilder.map((b) => (
          <a key={b.fil} href={`./bilder/${b.fil}`} target="_blank" rel="noopener" className="block">
            <img src={`./bilder/${b.fil}`} alt={b.alt} width={b.b} height={b.h} className="w-full h-auto" />
          </a>
        ))}
      </div>
      <div className="tekst">
        <h1 className="tittel md:mt-3">3D-print</h1>
        <p>{print3d.innledning}</p>
        <p>Dette kan jeg lage:</p>
        <ul className="list-[square] pl-5 mt-1.5! space-y-1.5">
          {print3d.liste.map((t) => <li key={t}>{t}</li>)}
        </ul>
        <p>
          Pris:
          <br />
          {print3d.pris}
        </p>
        <p>Ta kontakt via <a href="#kontakt">kontaktskjema</a> og fortell hva du ønsker deg.</p>
      </div>
    </main>
  );
}
