// Acciones del jugador: combinan la red con las reglas puras de logica.js
import * as L from './logica.js';
import { PALABRAS } from './palabras.js';

const T = PALABRAS.length;
// Todas comprueban que seguimos en la misma carta que ve el jugador
const tx = async (net, code, s, fn) => (await net.transaction(`rooms/${code}/state`,
  (cur) => (cur?.gameId && L.cartaKey(cur) === L.cartaKey(s) ? fn(cur) : undefined))).committed;

export const palabra = (s) => L.palabraDe(s, PALABRAS);
export const palabraN = (i) => PALABRAS[Number(i)] ?? '¿?';

export const elegir = (net, code, s, k) => tx(net, code, s, (c) => L.elegir(c, net.uid, k));
export const otraPalabra = (net, code, s) => tx(net, code, s, (c) => (c.elegida === s.elegida ? L.otraPalabra(c, net.uid, T) : undefined));
export const escribir = (net, code, s, textos, room) => tx(net, code, s, (c) => L.escribir(c, net.uid, textos, room.players, PALABRAS));
export const seguirSinEsperar = (net, code, s) => tx(net, code, s, (c) => L.seguirSinEsperar(c, PALABRAS));
export const tachar = (net, code, s, k) => tx(net, code, s, (c) => L.tachar(c, net.uid, k));
export const ensenar = (net, code, s) => tx(net, code, s, (c) => L.ensenar(c, net.uid));
export const adivinar = (net, code, s, r) => tx(net, code, s, (c) => L.adivinar(c, net.uid, r, PALABRAS));
export const pasar = (net, code, s) => tx(net, code, s, (c) => L.pasar(c, net.uid));
export const darPorBuena = (net, code, s) => tx(net, code, s, (c) => L.darPorBuena(c, net.uid));
export const siguiente = (net, code, s, room) => tx(net, code, s, (c) => L.siguiente(c, room.players, T));
export const repetirCarta = (net, code, s, room) => tx(net, code, s, (c) => L.repetirCarta(c, room.players, T));
export const otraPartida = (net, code, s, room) => (net.transaction(`rooms/${code}/state`,
  (c) => (c?.gameId === s.gameId ? L.otraPartida(c, room.players, room.settings, T) : undefined)));
