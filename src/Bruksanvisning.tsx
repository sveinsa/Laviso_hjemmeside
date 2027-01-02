// Bruksanvisningen på laviso.no/admin. Endres noe i admin, ordrelisten eller oppsettet, skal teksten her endres samtidig.
import { ArrowDown, ArrowLeft, Printer } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { FAKTURAFRIST } from '../delt/butikk';

const LENKER = {
  drive: 'https://drive.google.com/drive/folders/1LoRK6yGPm88XWR5ZUlUjNpBZ1i5XXcam',
  github: 'https://github.com/sveinsa/Laviso_hjemmeside/commits/main',
  cloudflare: 'https://dash.cloudflare.com/',
  resend: 'https://resend.com/emails',
};
const KAPITLER = [
  ['oversikt', 'Slik henger alt sammen'],
  ['ordre', 'Fra bestilling til betalt'],
  ['innhold', 'Endre nettsiden'],
  ['varer', 'Varer, priser og lager'],
  ['angre', 'Kansellering, angring og penger tilbake'],
  ['feil', 'Når noe ikke virker'],
  ['steder', 'Hvor ligger hva'],
] as const;

const U = ({ til, children }: { til: string; children: ReactNode }) => <a href={til} {...(/^http/.test(til) && { target: '_blank', rel: 'noreferrer' })} className="text-blekk underline underline-offset-4">{children}</a>;
const K = ({ children }: { children: ReactNode }) => <strong className="font-semibold text-blekk">{children}</strong>;
const Del = ({ id, children }: { id: string; children: ReactNode }) => (
  <section id={`b-${id}`} className="mt-14 scroll-mt-6">
    <h2 className="text-2xl text-blekk">{KAPITLER.find(([k]) => k === id)![1]}</h2>
    {children}
  </section>
);
const Oppskrift = ({ navn, children }: { navn: string; children: ReactNode }) => <div className="mt-7 break-inside-avoid"><h3 className="text-lg font-semibold text-blekk">{navn}</h3><div className="mt-1.5 grid gap-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:mt-1">{children}</div></div>;

/* Farger: svart = det du gjør, hvit = systemene, grønn = kunden */
type Hvem = 'du' | 'auto' | 'kunde';
const FYLL: Record<Hvem, [string, string, string]> = { du: ['#1b1d1a', '#1b1d1a', '#fff'], auto: ['#fff', '#8d8a80', '#1b1d1a'], kunde: ['#dcebd2', '#6f9159', '#1b1d1a'] };
const Forklaring = () => (
  <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[15px]">
    {([['du', 'Du'], ['auto', 'Går av seg selv'], ['kunde', 'Kunden']] as const).map(([h, t]) => <li key={h} className="inline-flex items-center gap-2"><span className="size-4 rounded-sm border" style={{ background: FYLL[h][0], borderColor: FYLL[h][1] }} />{t}</li>)}
  </ul>
);

const NODER: [x: number, y: number, b: number, hvem: Hvem, navn: string, ...linjer: string[]][] = [
  [0, 0, 160, 'du', 'Google Drive', 'Bilder til galleriet'],
  [180, 0, 160, 'du', 'Admin', 'Tekst, varer, nyheter'],
  [0, 110, 160, 'auto', 'Galleriet', 'Henter bildene'],
  [180, 110, 160, 'auto', 'GitHub', 'Lagrer alt innhold'],
  [0, 220, 340, 'auto', 'laviso.no', 'Nettsiden og nettbutikken, hos Cloudflare'],
  [0, 330, 160, 'kunde', 'Kunden', 'Ser, spør og bestiller'],
  [180, 330, 160, 'auto', 'Butikkserveren', 'Ordrer og lagertall'],
  [0, 440, 160, 'auto', 'Resend', 'Sender e-postene'],
  [180, 440, 160, 'du', 'Ordrer og lager', 'Følg opp ordrene'],
];
const PILER: [vei: string, tekst?: string, x?: number, y?: number][] = [
  ['M80 56V106'], ['M260 56V106', 'Lagre', 268, 85],
  ['M80 166V216', 'med en gang', 88, 195], ['M260 166V216', 'et par min', 268, 195],
  ['M80 326V280'], ['M260 276V326', 'bestilling', 268, 305],
  ['M260 386V436'], ['M260 436V390'],
  ['M180 372H172V468H164', undefined], ['M80 436V390', 'kvittering', 8, 417],
];
const Kart = () => (
  <svg viewBox="-2 -2 344 500" role="img" aria-labelledby="kart-t kart-b" className="mt-4 w-full max-w-[480px]" style={{ fontFamily: 'inherit' }}>
    <title id="kart-t">Flytskjema over nettsiden og nettbutikken</title>
    <desc id="kart-b">Bilder i Google Drive går til galleriet og vises på laviso.no. Endringer i admin lagres i GitHub, og laviso.no bygges på nytt. Kunden bestiller på laviso.no. Butikkserveren lagrer ordren, og Resend sender e-post til kunden og deg. Du følger opp under Ordrer og lager.</desc>
    <defs><marker id="spiss" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="#45483f" /></marker></defs>
    {PILER.map(([d, t, x, y]) => <g key={d}><path d={d} fill="none" stroke="#45483f" strokeWidth="1.5" markerEnd="url(#spiss)" />{t && <text x={x} y={y} fontSize="12" fill="#45483f">{t}</text>}</g>)}
    {NODER.map(([x, y, b, h, navn, ...l]) => (
      <g key={navn}><rect x={x} y={y} width={b} height="56" rx="8" fill={FYLL[h][0]} stroke={FYLL[h][1]} /><text textAnchor="middle" fill={FYLL[h][2]}><tspan x={x + b / 2} y={y + 24} fontSize="15" fontWeight="600">{navn}</tspan>{l.map((t, i) => <tspan key={t} x={x + b / 2} y={y + 43 + i * 14} fontSize="12.5">{t}</tspan>)}</text></g>
    ))}
  </svg>
);

const Steg = ({ h, navn, children }: { h: Hvem; navn: string; children?: ReactNode }) => (
  <div className="break-inside-avoid rounded-lg border px-4 py-3" style={{ background: FYLL[h][0], borderColor: FYLL[h][1], color: FYLL[h][2] }}><p className="font-semibold">{navn}</p>{children && <p className="text-[15px] leading-snug">{children}</p>}</div>
);
const Pil = () => <ArrowDown size={22} aria-hidden="true" className="mx-auto my-1.5" />;
const Ordreflyt = () => (
  <div className="mt-4">
    <Steg h="kunde" navn="Kunden bestiller">Velger varer, post eller henting, og faktura eller betaling ved henting.</Steg><Pil />
    <Steg h="auto" navn="Ordren lagres som «Ny»">Lageret telles ned. Kunden får ordrebekreftelse med vilkår og angreskjema.</Steg><Pil />
    <Steg h="auto" navn="Du får e-posten «Ny ordre»">Den viser hva som skal lages, farger, adresse og filer til printeren.</Steg><Pil />
    <Steg h="du" navn="Lag og pakk varen">Åpne Ordrer og lager. «Tas fra lager» betyr at den allerede er laget.</Steg><Pil />
    <div className="grid grid-cols-2 gap-3">
      <Steg h="du" navn="Sendes i posten">Send pakken. Trykk «Sendt, lag faktura», og skriv sporingsnummeret hvis du har det.</Steg>
      <Steg h="du" navn="Hentes">Trykk «Klar til henting». Når kunden har hentet, trykker du på knappen som begynner med «Hentet».</Steg>
    </div><Pil />
    <Steg h="auto" navn="Ordren blir «Fullført»">Faktura sendes på e-post, med {FAKTURAFRIST} dagers frist. Betalte kunden ved henting, er du ferdig her.</Steg><Pil />
    <Steg h="du" navn="Send fakturaen på SMS">Trykk «Åpne SMS med fakturaen» på mobilen. Teksten er ferdig, men du må sende den selv.</Steg><Pil />
    <Steg h="kunde" navn="Kunden betaler til kontoen din" /><Pil />
    <Steg h="du" navn="Trykk «Fakturaen er betalt»">Systemet ser ikke bankkontoen, så dette må du sjekke selv. Ubetalte fakturaer får «FORFALT» i ordrelisten.</Steg>
  </div>
);

const Tabell = ({ hode, rader }: { hode: string[]; rader: ReactNode[][] }) => (
  <dl className="mt-4 divide-y divide-[#d6d2c6] rounded-xl bg-white px-5" aria-label={hode.join(' og ')}>
    {rader.map((r, i) => <div key={i} className="break-inside-avoid py-3.5 sm:grid sm:grid-cols-[13rem_1fr] sm:gap-5"><dt className="font-semibold text-blekk">{r[0]}</dt><dd>{r[1]}</dd></div>)}
  </dl>
);

export function Bruksanvisning({ del }: { del?: string }) {
  useEffect(() => { if (del) document.getElementById(`b-${del}`)?.scrollIntoView({ behavior: 'instant' }); }, [del]);
  return (
    <article className="leading-relaxed" style={{ printColorAdjust: 'exact' }}>
      <a href="#" className="inline-flex min-h-11 items-center gap-2 text-blekk print:hidden"><ArrowLeft size={18} />Alt innhold</a>
      <h1 className="mt-2 text-3xl text-blekk">Bruksanvisning</h1>
      <p className="mt-3">Hvordan nettsiden og nettbutikken virker, og hva du gjør når.</p>
      <nav aria-label="Innhold" className="mt-5 print:hidden"><ul className="divide-y divide-[#d6d2c6] rounded-xl bg-white">{KAPITLER.map(([id, n]) => <li key={id}><a href={`#bruksanvisning:${id}`} onClick={() => document.getElementById(`b-${id}`)?.scrollIntoView({ behavior: 'instant' })} className="flex min-h-12 items-center px-5 text-blekk underline-offset-4 hover:underline">{n}</a></li>)}</ul></nav>
      <button type="button" onClick={() => print()} className="mt-4 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-blekk bg-white px-4 font-semibold text-blekk print:hidden"><Printer size={18} />Skriv ut eller lagre som PDF</button>

      <Del id="oversikt">
        <p className="mt-2">Du bruker tre steder: Admin, Ordrer og lager, og Google Drive. Resten går av seg selv.</p>
        <Forklaring /><Kart />
        <ul className="mt-5 grid list-disc gap-2 pl-5">
          <li><K>Innhold:</K> Når du lagrer i admin, går endringen til GitHub. Cloudflare bygger så nettsiden på nytt.</li>
          <li><K>Bilder i galleriet:</K> Disse går utenom admin. Legg dem i Google Drive, så vises de.</li>
          <li><K>Ordrer:</K> Disse ligger bare hos butikkserveren i Cloudflare, aldri i GitHub.</li>
          <li><K>E-post:</K> Resend sender ut. Post til hei@laviso.no tas imot av Cloudflare og sendes videre til din egen innboks.</li>
        </ul>
      </Del>

      <Del id="ordre"><Forklaring /><Ordreflyt /><p className="mt-5">Kontonummeret må være lagret i <U til="../ordrer/">Ordrer og lager</U> før du kan lage faktura. Vipps i kassen vises som «kommer» til Vipps-nøklene er lagt inn i Cloudflare.</p></Del>

      <Del id="innhold">
        <Oppskrift navn="Endre tekst, pris på foto eller bilder på forsiden"><ol><li>Gå til <U til="#">Alt innhold</U> og velg delen, for eksempel «Åpningen» eller «Priser».</li><li>Endre, og trykk «Lagre og publiser».</li><li>Vent et par minutter. Du får beskjed øverst når endringen er ute.</li></ol></Oppskrift>
        <Oppskrift navn="Skrive en nyhet"><p>Trykk <U til="#aktuelt:ny">Skriv en nyhet</U>. Fyll ut overskrift og tekst, og legg til bilder. Du kan skjule en gammel nyhet uten å slette den.</p></Oppskrift>
        <Oppskrift navn="Legge bilder i galleriet"><p>Åpne <U til={LENKER.drive}>mappen i Google Drive</U>. Hver undermappe er en kategori. Bildene i mappen «Forside» vises øverst på nettsiden.</p></Oppskrift>
        <Oppskrift navn="Angre en endring"><p>Alt som er lagret, finnes i <U til={LENKER.github}>historikken på GitHub</U>. Be Claude hente tilbake en tidligere versjon, og si omtrent når den var riktig.</p></Oppskrift>
      </Del>

      <Del id="varer">
        <Oppskrift navn="Legge ut en vare"><ol><li>Trykk <U til="#produkter:ny">Legg til en vare</U>.</li><li>Fyll ut navn, pris, kort beskrivelse, bilder og kategori.</li><li>Fyll ut mål og vekt for ferdig pakke under «Flere innstillinger». Portoen regnes ut fra dem.</li><li>Trykk «Lagre og publiser».</li></ol><p>Står prisen tom, vises «Pris etter avtale».</p></Oppskrift>
        <Oppskrift navn="Stoppe salget av en vare"><ul><li><K>Kan ikke bestilles:</K> varen vises, men er utsolgt.</li><li><K>Skjul varen:</K> varen forsvinner fra nettbutikken.</li><li><K>Kan bestilles fra dato:</K> varen vises nå og åpner av seg selv den dagen.</li></ul></Oppskrift>
        <Oppskrift navn="Rette lagertallet"><p>Gjør det under «Lager» i <U til="../ordrer/">Ordrer og lager</U>, ikke på varen. Tallet på varen brukes bare første gang den legges ut. Kunder kan bestille selv om lageret er tomt. Da står det hvor mange du må lage.</p></Oppskrift>
        <Oppskrift navn="Legge inn filer til printeren"><p>Last opp 3MF-filene nederst i <U til="../ordrer/">Ordrer og lager</U>. De følger med i e-posten når noen bestiller. Skilt som kunden lager selv, får filen laget automatisk. Egne kart gir deg bare utsnittet, så selve kartet bygger du før print.</p></Oppskrift>
        <Oppskrift navn="Endre porto, leveringstid eller betalingsmåter"><p>Velg <U til="#butikk">Nettbutikk - oppsett</U>. Sjekk portoen mot Posten når satsene endres, for den oppdateres ikke av seg selv.</p></Oppskrift>
        <Oppskrift navn="Stenge butikken, for eksempel i ferien"><p>Slå av «Nettbutikken er åpen» i <U til="#butikk">Nettbutikk - oppsett</U>, og skriv når den åpner igjen. Varene vises fortsatt, men ingen kan bestille.</p></Oppskrift>
      </Del>

      <Del id="angre">
        <Tabell hode={['Situasjon', 'Hva du gjør']} rader={[
          ['Ordren skal ikke leveres', 'Trykk «Kanseller». Lageret telles opp igjen, og kunden får e-post.'],
          ['Kunden angrer', 'Du får e-post, og meldingen ligger øverst i ordrelisten. Avtal retur, og trykk «Merk som behandlet». Varer som er laget spesielt til kunden, har ikke angrerett.'],
          ['Fakturaen er ikke betalt', 'Trykk «Krediter fakturaen». Kunden får kreditnota. Kommer varen tilbake, må du selv øke lagertallet.'],
          ['Kunden har betalt', 'Betal pengene tilbake selv, med Vipps eller fra banken. Trykk deretter «Registrer tilbakebetaling». Knappen flytter ingen penger.'],
        ]} />
        <p className="mt-4">Pengene skal være betalt tilbake innen 14 dager. Du kan vente til varen er kommet, eller til kunden har vist at den er sendt.</p>
      </Del>

      <Del id="feil">
        <Tabell hode={['Problem', 'Hva du gjør']} rader={[
          ['Endringen vises ikke', <>Vent fem minutter og last siden på nytt. Hjelper det ikke, åpner du <U til={LENKER.cloudflare}>Cloudflare</U> {"> Workers & Pages > laviso > Deployments"} og ser om siste bygging feilet.</>],
          ['Får ikke lagret i admin', 'Står det at GitHub ikke godtar nøkkelen, har den gått ut. Lag en ny i GitHub, og bytt GITHUB_NOKKEL i Cloudflare.'],
          ['«Endret et annet sted»', 'Noen andre, eller Claude, har lagret imens. Kopier teksten din, last siden på nytt og lim inn.'],
          ['Kunden fikk ikke e-post', <>Be kunden sjekke søppelpost. Se også i <U til={LENKER.resend}>Resend</U> om den ble levert. Ordrebekreftelser som feiler, prøves på nytt av seg selv det første døgnet.</>],
          ['Kunden kan ikke bestille', <>Åpne <U til="../ordrer/">Ordrer og lager</U>. Er butikken stengt, står det øverst hva som mangler.</>],
          ['Du får ikke post på hei@laviso.no', 'Sjekk søppelpost først. Videresendingen styres i Cloudflare under Email Routing.'],
          ['Kunden får ikke sendt skjemaet', 'Robotsperren kan ha stoppet en ekte kunde. Be kunden prøve igjen, eller skrive til hei@laviso.no.'],
          ['Galleriet er tomt', 'Sjekk at mappen i Google Drive fortsatt er delt, og at bildene ligger i riktig undermappe.'],
        ]} />
      </Del>

      <Del id="steder">
        <Tabell hode={['Sted', 'Hva det brukes til']} rader={[
          [<U til="#">Admin</U>, 'Alt innhold på nettsiden og varene i nettbutikken.'],
          [<U til="../ordrer/">Ordrer og lager</U>, 'Ordrer, faktura, lagertall, kontonummer og 3MF-filer. Samme nøkkel som her.'],
          [<U til={LENKER.drive}>Google Drive</U>, 'Bildene i galleriet.'],
          [<U til={LENKER.github}>GitHub</U>, 'Koden, innholdet og historikken. Legg aldri noe hemmelig her.'],
          [<U til={LENKER.cloudflare}>Cloudflare</U>, 'Kjører nettsiden og butikkserveren. Her ligger også ordrene, de hemmelige nøklene, robotsperren og videresending av e-post.'],
          [<U til={LENKER.resend}>Resend</U>, 'Sender e-post fra nettbutikken og kontaktskjemaet.'],
          ['Sircon', 'Domenet laviso.no. Må fornyes for at siden skal virke.'],
        ]} />
        <Oppskrift navn="Hemmelige nøkler"><p>De ligger i {"Cloudflare > Workers & Pages > laviso > Settings > Variables and Secrets."} Lim dem aldri inn i tekster, nyheter eller chat.</p><ul><li><K>ADMIN_NOKKEL:</K> passordet til admin og ordrelisten. Bytt den hvis noen andre kan ha sett den.</li><li><K>GITHUB_NOKKEL:</K> lar admin lagre. Har en utløpsdato du valgte selv.</li><li><K>RESEND_API_KEY:</K> lar nettsiden sende e-post.</li><li><K>TURNSTILE_SECRET:</K> robotsperren i kontaktskjemaet.</li></ul></Oppskrift>
      </Del>
    </article>
  );
}
