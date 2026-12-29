import { useState, type FormEvent } from 'react';
import { kontakt, rot } from './innhold';

const felt = 'mt-1.5 block w-full min-h-12 rounded-lg border border-[#85887d] bg-white px-4 py-2.5 font-normal text-blekk';

/** Kontaktskjemaet på forsiden. Vises bare når serveren kan sende e-post. */
export function Kontaktskjema() {
  const [tilstand, setTilstand] = useState<'klar' | 'sender' | 'sendt'>('klar');
  const [feil, setFeil] = useState('');
  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setTilstand('sender'); setFeil('');
    try {
      const r = await fetch('./api/kontakt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const svar = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(svar.feil);
      setTilstand('sendt');
    } catch (x) {
      setFeil((x instanceof TypeError ? '' : (x as Error).message) || `Meldingen ble ikke sendt. Prøv igjen, eller skriv til ${kontakt.epost}.`);
      setTilstand('klar');
    }
  };
  if (tilstand === 'sendt') return <div role="status" className="text-blekk"><h3 className="text-2xl font-semibold">Takk, meldingen er sendt</h3><p className="mt-2 text-lg">Du får svar på e-post.</p></div>;
  return (
    <form onSubmit={send} className="grid sm:grid-cols-2 gap-x-5 gap-y-4 font-semibold text-blekk">
      <label className="sm:col-span-2">Navn<input name="navn" required maxLength={100} autoComplete="name" className={felt} /></label>
      <label>E-post<input name="epost" type="email" required maxLength={200} autoComplete="email" className={felt} /></label>
      <label>Telefon <span className="font-normal">(valgfritt)</span><input name="telefon" type="tel" maxLength={30} autoComplete="tel" className={felt} /></label>
      <label className="sm:col-span-2">Melding<textarea name="melding" required rows={5} maxLength={4000} className={felt} /></label>
      {/* Skjult felt som bare roboter fyller ut */}
      <label className="hidden" aria-hidden="true">La stå tomt<input name="nettside" tabIndex={-1} autoComplete="off" /></label>
      <div className="sm:col-span-2 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button disabled={tilstand === 'sender'} className="knapp bg-blekk text-white hover:bg-black disabled:opacity-60">{tilstand === 'sender' ? 'Sender …' : 'Send melding'}</button>
        <p className="text-[15px] font-normal text-[#45483f]">Opplysningene brukes til å svare deg. <a href={`${rot}shop/vilkar/#personvern`} className="underline underline-offset-4">Personvern</a></p>
      </div>
      <p role="alert" className="sm:col-span-2 font-normal text-[#a3271b] empty:hidden">{feil}</p>
    </form>
  );
}
