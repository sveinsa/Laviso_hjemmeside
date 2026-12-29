import { om } from '../../config/siteData';

export function OmPage() {
  return (
    <div className="ramme pt-10 md:pt-16 grid md:grid-cols-2 gap-10 md:gap-16 items-center">
      <img src="./bilder/svein.jpg" alt="Svein Sæterbø med kamera på friidrettsbanen" width="900" height="880" className="w-full" />
      <div>
        <h1 className="tittel">Om</h1>
        <div className="broed mt-8 space-y-5">
          {om.map((avsnitt) => <p key={avsnitt}>{avsnitt}</p>)}
        </div>
      </div>
    </div>
  );
}
