// Qué canciones pueden salir (opción de sala «Canciones»). Va aparte de canciones.js para que la ficha siga siendo ligera.
// `n` es el total de canciones de cada mazo: lo comprueba tests/musiquilla_logica.test.mjs.
const entre = (a, b) => (c) => c.anio >= a && c.anio <= b;

export const MAZOS = [
  { v: 'todas', t: 'Todas mezcladas', n: 300, vale: () => true },
  { v: 'hasta70', t: 'Hasta los 70', n: 83, vale: entre(0, 1979) },
  { v: 'a80', t: 'Años 80', n: 61, vale: entre(1980, 1989) },
  { v: 'a90', t: 'Años 90', n: 49, vale: entre(1990, 1999) },
  { v: 'a8090', t: 'Años 80 y 90', n: 110, vale: entre(1980, 1999) },
  { v: 'a2000', t: 'Años 2000', n: 48, vale: entre(2000, 2009) },
  { v: 'desde2010', t: 'De 2010 en adelante', n: 59, vale: entre(2010, 9999) },
  { v: 'desde2000', t: 'De 2000 en adelante', n: 107, vale: entre(2000, 9999) },
  { v: 'espanol', t: 'En español', n: 108, vale: (c) => c.es },
];
export const mazoDe = (v) => MAZOS.find((m) => m.v === v) || MAZOS[0];
