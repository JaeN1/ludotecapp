// Acciones del jugador: combinan la red con las reglas puras de logica.js
import * as L from './logica.js';

const tx = async (net, code, fn) => (await net.transaction(`rooms/${code}/state`, fn)).committed;
// `mov`: la jugada que estaba viendo quien pulsa. Si ya se ha hecho (doble toque, reintento sin cobertura), no se repite
const jugada = (net, code, mov, fn) => tx(net, code, (cur) => (cur?.mov === mov ? fn(cur) : undefined));

export const comprar = (net, code, mov, sitios) => jugada(net, code, mov, (cur) => L.comprar(cur, net.uid, sitios));
export const cambiar = (net, code, mov, sitios, dejo) => jugada(net, code, mov, (cur) => L.cambiar(cur, net.uid, sitios, dejo));
export const picar = (net, code, mov) => jugada(net, code, mov, (cur) => L.picar(cur, net.uid));
export const vender = (net, code, mov, e, n) => jugada(net, code, mov, (cur) => L.vender(cur, net.uid, e, n));
export const servir = (net, code, mov, id) => jugada(net, code, mov, (cur) => L.servir(cur, net.uid, id));
export const siguiente = (net, code, jornada) => tx(net, code, (cur) => (cur?.jornada === jornada ? L.siguienteJornada(cur) : undefined));
export const repetir = (net, code, jornada) => tx(net, code, (cur) => (cur?.jornada === jornada ? L.repetirJornada(cur) : undefined));
