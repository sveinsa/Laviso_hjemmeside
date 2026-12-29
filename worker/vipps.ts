// Vipps ePayment API: https://developer.vippsmobilepay.com/docs/APIs/epayment-api/
import type { Env } from './index';

const vert = (env: Env) => env.VIPPS_URL || (env.VIPPS_MILJO === 'produksjon' ? 'https://api.vipps.no' : 'https://apitest.vipps.no');
const nokler = (env: Env) => ({
  'Ocp-Apim-Subscription-Key': env.VIPPS_SUBSCRIPTION_KEY!,
  'Merchant-Serial-Number': env.VIPPS_MSN!,
  'Vipps-System-Name': 'laviso.no', 'Vipps-System-Version': '1.0.0',
  'Vipps-System-Plugin-Name': 'laviso-butikk', 'Vipps-System-Plugin-Version': '1.0.0',
});

let token = { verdi: '', utloper: 0 };
async function hentToken(env: Env) {
  if (token.utloper > Date.now()) return token.verdi;
  const s = await fetch(`${vert(env)}/accesstoken/get`, { method: 'POST', headers: { ...nokler(env), client_id: env.VIPPS_CLIENT_ID!, client_secret: env.VIPPS_CLIENT_SECRET! } });
  if (!s.ok) throw new Error(`Vipps-innlogging feilet (${s.status})`);
  const d = await s.json<any>();
  token = { verdi: d.access_token, utloper: Date.now() + Math.max(60, Number(d.expires_in ?? 3600) - 300) * 1000 };
  return token.verdi;
}

async function kall(env: Env, sti: string, metode = 'GET', kropp?: unknown, idempotens?: string) {
  const s = await fetch(`${vert(env)}/epayment/v1/payments${sti}`, {
    method: metode,
    headers: { ...nokler(env), Authorization: `Bearer ${await hentToken(env)}`, 'Content-Type': 'application/json', ...(idempotens && { 'Idempotency-Key': idempotens }) },
    body: kropp === undefined ? undefined : JSON.stringify(kropp),
  });
  const svar = await s.text();
  if (!s.ok) throw new Error(`Vipps svarte ${s.status}: ${svar.slice(0, 400)}`);
  return svar ? JSON.parse(svar) : {};
}

const nok = (value: number) => ({ currency: 'NOK', value });
export const opprett = (env: Env, ref: string, kropp: object) => kall(env, '', 'POST', kropp, ref);
export const hent = (env: Env, ref: string) => kall(env, `/${ref}`);
export const trekk = (env: Env, ref: string, ore: number) => kall(env, `/${ref}/capture`, 'POST', { modificationAmount: nok(ore) }, `${ref}-t`);
export const refunder = (env: Env, ref: string, ore: number, for_: number) => kall(env, `/${ref}/refund`, 'POST', { modificationAmount: nok(ore) }, `${ref}-r${for_}-${ore}`);
export const kanseller = (env: Env, ref: string) => kall(env, `/${ref}/cancel`, 'POST', undefined, `${ref}-k`);
