import { kontakt, oppdatert } from '../config/siteData';

export function Footer() {
  return (
    <footer className="mt-24 border-t border-linje">
      <div className="ramme py-10 flex flex-col md:flex-row md:items-end justify-between gap-6 text-dempet">
        <p className="leading-relaxed">
          <span className="text-white">SÆTERBØ FOTO</span>
          <br />
          laviso.no tilhører enkeltpersonforetaket, org. nr. 933 287 343
          <br />
          Oppdatert {oppdatert}
        </p>
        <p className="flex gap-6 text-white">
          <a className="lenke" href={`tel:+47${kontakt.telefon.replace(/\s/g, '')}`}>{kontakt.telefon}</a>
          <a className="lenke" href={kontakt.instagram} target="_blank" rel="noopener">Instagram</a>
        </p>
      </div>
    </footer>
  );
}
