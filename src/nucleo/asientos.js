// Cómo se sienta la gente en una sala, según la ficha del juego.
// Todos los tipos se reducen a «grupos de asientos»; el grupo de cada jugador se guarda en `team`.
//   { tipo: 'equipos', equipos: ['A', 'B'], min: 1, max: 5 }  → un grupo por equipo
//   { tipo: 'individual', min: 3, max: 8 }                     → un único grupo «J»
//   { tipo: 'duelo' }                                          → dos grupos de un asiento: «1» y «2»
//   { tipo: 'grupos', grupos: [{ id, label, min, max }], comprobar(players, settings) }
//                                                              → grupos con nombre propio (p. ej. Dune: una
//                                                                subfacción por asiento); `comprobar` (opcional)
//                                                                devuelve el texto de lo que falta, o null
// Si los asientos dependen de las opciones de la sala, la ficha puede tener además
// `asientosSegun(settings)`, que devuelve la misma forma (p. ej. The Mind: 2–4, o 2–6 con la extensión).

export const asientosDe = (ficha, settings) =>
  ficha.asientosSegun ? ficha.asientosSegun({ ...(ficha.opcionesPorDefecto || {}), ...(settings || {}) }) : ficha.asientos;

export function grupos(ficha, settings) {
  const a = asientosDe(ficha, settings);
  if (a.tipo === 'equipos') {
    return a.equipos.map((id) => ({ id, label: `Equipo ${id}`, min: a.min, max: a.max }));
  }
  if (a.tipo === 'grupos') return a.grupos.map((g) => ({ ...g }));
  if (a.tipo === 'duelo') {
    return [{ id: '1', label: 'Jugador 1', min: 1, max: 1 }, { id: '2', label: 'Jugador 2', min: 1, max: 1 }];
  }
  return [{ id: 'J', label: 'Jugadores', min: a.min, max: a.max }];
}

export const enGrupo = (players, g) => Object.entries(players || {})
  .filter(([, p]) => p.team === g).map(([uid, p]) => ({ uid, ...p }))
  .sort((a, b) => (a.joinedAt ?? 0) - (b.joinedAt ?? 0) || a.uid.localeCompare(b.uid));

export const hayHueco = (players, ficha, g, settings) => enGrupo(players, g).length < grupos(ficha, settings).find((x) => x.id === g).max;

export const sePuedeLanzar = (players, ficha, settings) =>
  grupos(ficha, settings).every((g) => { const n = enGrupo(players, g.id).length; return n >= g.min && n <= g.max; })
  && !asientosDe(ficha, settings).comprobar?.(players, settings);

export function faltan(players, ficha, settings) {
  const gs = grupos(ficha, settings);
  const tipo = asientosDe(ficha, settings).tipo;
  if (gs.some((g) => enGrupo(players, g.id).length > g.max)) return `Sobran jugadores (máx. ${gs[0].max}${tipo === 'equipos' ? ' por equipo' : ''})`;
  const extra = asientosDe(ficha, settings).comprobar?.(players, settings);
  if (extra) return extra;
  if (tipo === 'duelo') return 'Faltan jugadores (2 asientos)';
  if (tipo === 'equipos') return `Faltan jugadores (mín. ${gs[0].min} por equipo)`;
  return `Faltan jugadores (mín. ${gs[0].min})`;
}

// Al cambiar de juego en la sala, quien está en un grupo que el juego nuevo no tiene (p. ej. de
// equipos A/B a individual) se recoloca solo. Todos calculan lo mismo: por orden de llegada, cada uno
// va al grupo con menos gente que tenga hueco. Devuelve el grupo nuevo de `uid`, null si no tiene que
// moverse o false si ya no cabe (se levanta y puede mirar o sentarse si alguien deja sitio).
export function recolocar(players, ficha, settings, uid) {
  const gs = grupos(ficha, settings);
  const ids = gs.map((g) => g.id);
  if (!players?.[uid] || ids.includes(players[uid].team)) return null;
  const cuenta = Object.fromEntries(ids.map((id) => [id, enGrupo(players, id).length]));
  const pendientes = Object.entries(players)
    .filter(([, p]) => !ids.includes(p.team))
    .map(([u, p]) => ({ u, t: p.joinedAt ?? 0 }))
    .sort((a, b) => a.t - b.t || a.u.localeCompare(b.u));
  for (const { u } of pendientes) {
    const libres = gs.filter((g) => cuenta[g.id] < g.max);
    if (!libres.length) { if (u === uid) return false; continue; }
    const g = libres.reduce((a, b) => (cuenta[b.id] < cuenta[a.id] ? b : a));
    cuenta[g.id]++;
    if (u === uid) return g.id;
  }
  return false;
}
