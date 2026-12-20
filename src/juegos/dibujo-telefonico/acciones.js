// Acciones del jugador: combinan la red con las reglas puras de logica.js
import * as L from './logica.js';

// Todas comprueban que seguimos en la misma partida que ve el jugador
const tx = async (net, code, s, fn) => (await net.transaction(`rooms/${code}/state`,
  (cur) => (cur?.gameId && cur.gameId === s.gameId ? fn(cur) : undefined))).committed;

export const rutaDt = (code) => `jugadas/${code}/dt`;

// Primero la página (solo la escribe su autor) y luego «ya he entregado» en el estado
export async function entregar(net, code, s, j, contenido) {
  await net.set(`${rutaDt(code)}/${net.uid}/${L.claveDe(s, j)}`, contenido);
  return tx(net, code, s, (c) => L.entregar(c, net.uid, j));
}
export const seguirSinEsperar = (net, code, s) => tx(net, code, s, (c) => L.seguirSinEsperar(c, s.paso));
export const siguientePagina = (net, code, s) => tx(net, code, s, (c) => (sameVer(c, s) ? L.siguientePagina(c) : undefined));
export const paginaAnterior = (net, code, s) => tx(net, code, s, (c) => (sameVer(c, s) ? L.paginaAnterior(c) : undefined));
export const irA = (net, code, s, l) => tx(net, code, s, (c) => L.mover(c, l, 0));
export const otraPartida = (net, code, s, room) => tx(net, code, s, (c) => L.otraPartida(c, room.players));

// Para que dos toques a la vez no se salten una página
const sameVer = (c, s) => c.phase === s.phase && c.ver?.l === s.ver?.l && c.ver?.p === s.ver?.p;

// Borrador local de la página en curso (si se recarga el móvil, no se pierde)
const claveBorrador = (s) => `dt-borrador-${s.gameId}-${s.paso}`;
export function leerBorrador(s) {
  try { return localStorage.getItem(claveBorrador(s)) || ''; } catch { return ''; }
}
export function guardarBorrador(s, v) {
  try { localStorage.setItem(claveBorrador(s), v); } catch { /* sin almacenamiento */ }
}
