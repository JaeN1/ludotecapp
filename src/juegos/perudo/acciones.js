// Acciones del jugador: combinan la red con las reglas puras de logica.js
import * as L from './logica.js';

const tx = async (net, code, fn) => (await net.transaction(`rooms/${code}/state`, fn)).committed;

const vale = (secret, s) => !!secret && !!s?.gameId && secret.key === L.roundKey(s);
// Mis dados de la ronda en curso, de menor a mayor (o null si aún no han llegado)
export const misDados = (secret, s) => (vale(secret, s) ? L.numeros(secret.dados).sort((a, b) => a - b) : null);
export const miParte = (secret, s) => (vale(secret, s) ? secret.parte : null);

// El primer móvil que lo consigue tira por todos, escribe lo de cada uno en su zona privada y abre las apuestas
export async function tirar(net, code) {
  const claimed = await net.transaction(`rooms/${code}/state`, (cur) => L.claimDeal(cur, net.uid));
  if (!claimed.committed) return false;
  const s = claimed.value;
  const key = L.roundKey(s);
  const updates = {};
  for (const [u, x] of Object.entries(L.repartir(s))) updates[`secrets/${code}/${u}`] = { key, ...x };
  await net.update(updates);
  return tx(net, code, (cur) => (cur && L.roundKey(cur) === key ? L.startBid(cur, net.uid) : undefined));
}

export const apostar = (net, code, n, v) => tx(net, code, (cur) => L.apostar(cur, net.uid, n, v));
export const dudar = (net, code, parte, cuantas) => tx(net, code, (cur) => L.dudar(cur, net.uid, parte, cuantas));
export const calzar = (net, code, parte, cuantas) => tx(net, code, (cur) => L.calzar(cur, net.uid, parte, cuantas));
export const destapar = (net, code, parte) => tx(net, code, (cur) => L.destapar(cur, net.uid, parte));
// `ronda`: la que estaba viendo quien pulsa. Si otro se ha adelantado, no se salta la siguiente
export const siguiente = (net, code, ronda) => tx(net, code, (cur) => (cur?.round === ronda ? L.siguienteRonda(cur) : undefined));
// Vuelve a tirar la ronda `key` (si ya se ha vuelto a tirar, no hace nada)
export const repetir = (net, code, key) => tx(net, code, (cur) => (cur?.gameId && L.roundKey(cur) === key ? L.repetirRonda(cur) : undefined));
