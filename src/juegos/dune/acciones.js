// Acciones de Dune: cada una es una transacción sobre el estado con la regla pura de logica.js
import * as L from './logica.js';
import { FACCIONES } from './datos.js';

const tx = async (net, code, fn) => (await net.transaction(`rooms/${code}/state`, fn)).committed;
export const hacer = (net, code, fn, ...args) => tx(net, code, (s) => fn(s, ...args));

// Objetivo secreto: el móvil Atreides que lo apunta lo escribe en el secreto de los dos jugadores Atreides
export const miObjetivo = (secret, s) => (secret && s && secret.key === s.gameId && L.objetivoValido(secret.obj) ? secret.obj : null);

export async function apuntarObjetivo(net, code, room, obj) {
  const ok = await tx(net, code, (s) => L.marcarObjetivo(s, net.uid));
  if (!ok) return false;
  const atreides = Object.entries(room.players || {}).filter(([, p]) => FACCIONES.A.subs.includes(p.team)).map(([u]) => u);
  const key = room.state.gameId;
  for (const u of new Set([net.uid, ...atreides])) {
    // el compañero solo se puede escribir siendo `dealer` (las reglas de Firebase lo comprueban)
    await net.set(`secrets/${code}/${u}`, { key, obj }).catch((e) => console.warn('[dune] objetivo', u, e));
  }
  return true;
}
