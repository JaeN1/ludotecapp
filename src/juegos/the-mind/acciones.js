// Acciones del jugador: combinan la red con las reglas puras de logica.js
import * as L from './logica.js';

const tx = async (net, code, fn) => (await net.transaction(`rooms/${code}/state`, fn)).committed;

// Mano repartida a este jugador en el nivel en curso (o null si aún no ha llegado)
export function miMano(secret, s) {
  return secret && s?.gameId && secret.key === L.roundKey(s) ? L.numeros(secret.mano) : null;
}

// El primer móvil que lo consigue baraja, escribe la mano de cada uno en su zona privada y abre el nivel
export async function repartir(net, code) {
  const claimed = await net.transaction(`rooms/${code}/state`, (cur) => L.claimDeal(cur, net.uid));
  if (!claimed.committed) return false;
  const s = claimed.value;
  const key = L.roundKey(s);
  const manos = L.repartir(s);
  const updates = {};
  for (const [u, mano] of Object.entries(manos)) updates[`secrets/${code}/${u}`] = { key, mano: mano.join(',') };
  await net.update(updates);
  return tx(net, code, (cur) => (cur && L.roundKey(cur) === key ? L.startLevel(cur, net.uid) : undefined));
}

export const empezarCuenta = (net, code) => tx(net, code, (cur) => L.empezarCuenta(cur, net.uid));
export const finCuenta = (net, code, n) => tx(net, code, (cur) => L.finCuenta(cur, net.uid, n));
export const alto = (net, code) => tx(net, code, (cur) => L.alto(cur, net.uid));
export const jugar = (net, code, mano) => tx(net, code, (cur) => L.jugar(cur, net.uid, mano));
export const fallo = (net, code, mano) => tx(net, code, (cur) => L.fallo(cur, net.uid, mano));
export const proponerEstrella = (net, code) => tx(net, code, (cur) => L.proponerEstrella(cur, net.uid));
export const votarEstrella = (net, code, si) => tx(net, code, (cur) => L.votarEstrella(cur, net.uid, si));
export const descartarEstrella = (net, code, mano) => tx(net, code, (cur) => L.descartarEstrella(cur, net.uid, mano));
export const siguienteNivel = (net, code, room) => tx(net, code, (cur) => L.siguienteNivel(cur, room.players));
export const empezarCiego = (net, code, room) => tx(net, code, (cur) => L.empezarCiego(cur, room.players));
export const repetirNivel = (net, code, room) => tx(net, code, (cur) => L.repetirNivel(cur, room.players));
