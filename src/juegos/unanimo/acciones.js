// Acciones del jugador: combinan la red con las reglas puras de logica.js
import * as L from './logica.js';
import { limpias } from './texto.js';

// Todas comprueban que seguimos en la misma carta que ve el jugador
const tx = async (net, code, s, fn) => (await net.transaction(`rooms/${code}/state`,
  (cur) => (cur?.gameId && L.cartaKey(cur) === L.cartaKey(s) ? fn(cur) : undefined))).committed;

export const miBorrador = (secret, s) => (secret && s?.gameId && secret.key === L.cartaKey(s) ? Object.values(secret.b || {}) : null);
export const misPalabras = (secret, s) => limpias(miBorrador(secret, s));

export const guardar = (net, code, s, b) => net.set(`secrets/${code}/${net.uid}`, { key: L.cartaKey(s), b });
export const contar = (net, code, n) => net.set(`rooms/${code}/state/van/${net.uid}`, n);
// Primero a mi zona privada y luego «ya he terminado» en el estado
export async function enviar(net, code, s, b) {
  await guardar(net, code, s, b);
  return tx(net, code, s, (c) => L.listo(c, net.uid, limpias(b).length));
}
export const incorporarme = (net, code, s, n) => tx(net, code, s, (c) => L.listo(c, net.uid, n));
export const seguirEscribiendo = (net, code, s) => tx(net, code, s, (c) => L.seguirEscribiendo(c, net.uid));
export const cerrarEscritura = (net, code, s, room) => tx(net, code, s, (c) => L.cerrarEscritura(c, room.players));

export const decir = (net, code, s, i, t) => tx(net, code, s, (c) => L.decir(c, net.uid, i, t));
// Solo si sigue en la mesa la misma palabra que yo estaba viendo
const misma = (c, s) => c.actual?.q === s.actual?.q && L.gruposDe(c).length === L.gruposDe(s).length
  && c.actual?.p?.[c.actual.q]?.i === s.actual?.p?.[s.actual.q]?.i;
export const yoTambien = (net, code, s, i, t) => tx(net, code, s, (c) => (misma(c, s) ? L.yoTambien(c, net.uid, i, t) : undefined));
export const quitar = (net, code, s, uid) => tx(net, code, s, (c) => (misma(c, s) ? L.quitar(c, uid) : undefined));
export const retirar = (net, code, s) => tx(net, code, s, (c) => (misma(c, s) ? L.retirar(c) : undefined));
export const cerrar = (net, code, s, room, anulada) => tx(net, code, s, (c) => (misma(c, s) ? L.cerrar(c, room.players, anulada) : undefined));
export const reabrir = (net, code, s) => tx(net, code, s, (c) => (L.gruposDe(c).length === L.gruposDe(s).length ? L.reabrir(c) : undefined));
export const sumarme = (net, code, s, k, i, t) => tx(net, code, s, (c) => L.sumarse(c, net.uid, k, i, t));
export const saltar = (net, code, s, room) => tx(net, code, s, (c) => (c.turno === s.turno ? L.saltar(c, room.players) : undefined));
export const terminarCarta = (net, code, s) => tx(net, code, s, L.terminarCarta);
// Al acabar la carta, cada uno enseña (tachadas) las que no llegó a decir
export const mostrarSobras = (net, code, s, sobras) => tx(net, code, s,
  (c) => (c.phase === 'cartaEnd' ? { ...c, sobras: { ...(c.sobras || {}), [net.uid]: sobras } } : undefined));
export const siguiente = (net, code, s, room) => tx(net, code, s, (c) => L.siguiente(c, room.players));
export const cambiarTema = (net, code, s, room) => tx(net, code, s, (c) => L.cambiarTema(c, room.players));
