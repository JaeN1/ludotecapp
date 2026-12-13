// Acciones de Dune: cada una es una transacción sobre el estado con la regla pura de logica.js
import * as L from './logica.js';

const tx = async (net, code, fn) => (await net.transaction(`rooms/${code}/state`, fn)).committed;
export const hacer = (net, code, fn, ...args) => tx(net, code, (s) => fn(s, ...args));

// ---------- Objetivo secreto ----------
// Vive en secrets/{sala}/{uid} de cada móvil Atreides (o de la mesa): solo lo lee ese móvil.
// Para escribirlo en el de otro, hay que ser `state.dealer` (lo comprueban las reglas de Firebase).
export const miObjetivo = (secret, s) => (secret && s && secret.key === s.gameId && L.objetivoValido(secret.obj) ? secret.obj : null);

async function repartirObjetivo(net, code, room, obj, uids) {
  const key = room.state.gameId;
  const ok = [];
  for (const u of uids) {
    try { await net.set(`secrets/${code}/${u}`, { key, obj }); ok.push(u); } catch (e) { console.warn('[dune] objetivo', u, e); }
  }
  if (ok.length) await tx(net, code, (s) => L.anotarConocen(s, ok));
  return ok.length > 0;
}

// Apuntar (o volver a apuntar con la carta) el objetivo: llega a todos los móviles que pueden guardarlo
export async function apuntarObjetivo(net, code, room, obj) {
  if (!(await tx(net, code, (s) => L.marcarObjetivo(s, net.uid, true)))) return false;
  return repartirObjetivo(net, code, room, obj, [...new Set([net.uid, ...L.movilesConObjetivo(room.players)])]);
}

// Un móvil que ya lo tiene se lo pasa a los móviles Atreides que han entrado después
export async function compartirObjetivo(net, code, room, obj, uids) {
  if (!uids.length || !(await tx(net, code, (s) => L.marcarObjetivo(s, net.uid, false)))) return false;
  return repartirObjetivo(net, code, room, obj, uids);
}

// Si este móvil deja de ser Atreides (p. ej. se cambia a Harkonnen), borra el objetivo que guardaba
export async function olvidarObjetivo(net, code) {
  await net.set(`secrets/${code}/${net.uid}`, null);
  await tx(net, code, (s) => L.anotarConocen(s, [net.uid], false));
}
