import { om } from '../../config/siteData';

export function OmPage() {
  return (
    <main className="halv">
      <img src="./bilder/svein.jpg" alt="Svein Sæterbø med kamera på friidrettsbanen" width="900" height="880" className="w-[78%] mx-auto" />
      <div>
        <h1 className="tittel md:mt-[18px]">Om</h1>
        <div className="tekst leading-[22px] mt-12">
          {om.map((avsnitt) => <p key={avsnitt}>{avsnitt}</p>)}
        </div>
      </div>
    </main>
  );
}
