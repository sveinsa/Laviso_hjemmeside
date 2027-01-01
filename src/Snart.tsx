/** Norsk dato i dag, som 2027-01-08 */
const idag = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' });
/** Stripe nederst på bildet av en vare som ikke har åpnet ennå. Den forsvinner av seg selv den dagen varen åpner. */
export const Snart = ({ apner, stor = false }: { apner?: string; stor?: boolean }) => (apner && idag() < apner ? <span className={`absolute inset-x-0 bottom-0 block bg-black/80 text-center font-semibold text-balance text-white ${stor ? 'rounded-b-md px-4 py-3 sm:text-lg' : 'px-2 py-1.5 text-[13px] leading-snug sm:text-sm'}`}>Ikke åpen for bestilling ennå</span> : null);
