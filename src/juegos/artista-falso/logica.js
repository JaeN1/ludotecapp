// Reglas de Artista falso como funciones puras sobre el estado de la sala.
// Cada función devuelve el estado nuevo, o undefined si la acción no vale en ese momento
// (así sirven directamente como función de una transacción).
//
// Información oculta: ni el título ni quién es el artista falso están en el estado.
// Quien reparte (state.dealer) escribe a cada jugador su carta en secrets/{sala}/{uid}:
//   artista → { key, role: 'artist', category, title, idx }
//   falso   → { key, role: 'fake', category }   (sin category si la sala la oculta)
//   cómplice → { key, role: 'accomplice', category, title, idx, fake }   (variante «El cómplice»)
//   Maestro → { key, role: 'qm', category, title, idx, fake, accomplice }
// El falso recibe además `accomplice` si lo hay. Al contar los votos, un móvil que conoce los papeles
// (el del falso, el del cómplice o el del Maestro) los desvela.

export const DEFAULT_SETTINGS = { autoTitulo: false, mostrarCategoria: true, complice: false, vueltas: 2, target: 5 };

// ¿Se enseña la categoría a todos (también al falso)? Es lo oficial; ocultarla lo pone más difícil al falso
export const categoriaVisible = (s) => s?.cfg?.mostrarCategoria !== false;

// Con cómplice hacen falta al menos 4 artistas (falso, cómplice y dos más); si no, la ronda se juega sin él
export const MIN_ARTISTAS_COMPLICE = 4;

// Rotuladores (un color por jugador; máx. 10 jugadores)
export const COLORES = [
  { hex: '#e63946', nombre: 'rojo' },
  { hex: '#1d4ed8', nombre: 'azul' },
  { hex: '#16a34a', nombre: 'verde' },
  { hex: '#f97316', nombre: 'naranja' },
  { hex: '#7c3aed', nombre: 'morado' },
  { hex: '#db2777', nombre: 'rosa' },
  { hex: '#8b5a2b', nombre: 'marrón' },
  { hex: '#0891b2', nombre: 'turquesa' },
  { hex: '#111827', nombre: 'negro' },
  { hex: '#ca8a04', nombre: 'mostaza' },
];

// ---------- consultas ----------

export function seated(players) {
  return Object.entries(players || {})
    .filter(([, p]) => p?.team)
    .map(([uid, p]) => ({ uid, ...p }))
    .sort((a, b) => (a.joinedAt ?? 0) - (b.joinedAt ?? 0) || a.uid.localeCompare(b.uid));
}

// Los artistas de la ronda en orden de turno (se guarda como texto: «uid1,uid2,…»)
export const orderOf = (s) => (s?.order ? s.order.split(',') : []);
export const roundKey = (s) => `${s.gameId}-${s.round}-${s.retry ?? 0}`;
export const totalTurns = (s) => orderOf(s).length * (s.cfg?.vueltas || DEFAULT_SETTINGS.vueltas);
export const lap = (s) => Math.floor((s.turnIdx ?? 0) / Math.max(1, orderOf(s).length)) + 1;
export const colorOf = (s, uid) => COLORES[(s?.colors?.[uid] ?? 0) % COLORES.length];
export const nameOf = (s, players, uid) => players?.[uid]?.name || s?.names?.[uid] || '¿?';
export const winnersOf = (s) => (s?.winners ? s.winners.split(',') : []);

// ---------- ronda ----------

const partir = (t) => (t ? t.split(',') : []);

export function mezclar(lista, azar = Math.random) {
  const m = [...lista];
  for (let i = m.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [m[i], m[j]] = [m[j], m[i]]; }
  return m;
}

// Saca a uno al azar entre los que aún no han salido (`han` = «uid,uid,…»). Cuando han salido todos, se empieza
// otra vuelta sin repetir al último. Devuelve a quién le toca y la lista puesta al día.
export function sacar(han, uids, azar = Math.random) {
  let ya = partir(han);
  let libres = uids.filter((u) => !ya.includes(u));
  if (!libres.length) {
    const ultimo = ya[ya.length - 1];
    libres = uids.length > 1 ? uids.filter((u) => u !== ultimo) : uids;
    ya = [];
  }
  const quien = libres[Math.floor(azar() * libres.length)] || null;
  return { quien, han: [...ya, quien].join(',') };
}

// Prepara una ronda: Maestro y orden de dibujo al azar, colores y marcador.
// `maestros` y `abrieron` recuerdan a quién le ha tocado ya ser Maestro y dibujar el primero.
export function setupRound(s, players, round, retry = 0, azar = Math.random) {
  const list = seated(players);
  const uids = list.map((p) => p.uid);
  const auto = !!s.cfg?.autoTitulo;
  // Si la ronda se repite porque ha salido alguien, siguen el mismo Maestro y el mismo primero (si están)
  const elegir = (han, posibles, antes) => {
    if (retry && posibles.includes(antes)) return { quien: antes, han };
    return sacar(retry ? partir(han).slice(0, -1).join(',') : han, posibles, azar);
  };
  let qm = null;
  let maestros = s.maestros || null;
  if (!auto && uids.length) ({ quien: qm, han: maestros } = elegir(maestros, uids, s.qm));
  const artistas = uids.filter((u) => u !== qm);
  let order = [];
  let abrieron = s.abrieron || null;
  if (artistas.length) {
    const r = elegir(abrieron, artistas, orderOf(s)[0]);
    abrieron = r.han;
    order = [r.quien, ...mezclar(artistas.filter((u) => u !== r.quien), azar)];
  }

  const colors = { ...(s.colors || {}) };
  const usedColors = new Set(Object.values(colors));
  for (const p of list) {
    if (colors[p.uid] !== undefined) continue;
    let c = 0;
    while (usedColors.has(c) && c < COLORES.length - 1) c++;
    colors[p.uid] = c;
    usedColors.add(c);
  }
  const names = { ...(s.names || {}) };
  const score = { ...(s.score || {}) };
  for (const p of list) { names[p.uid] = p.name || names[p.uid] || ''; score[p.uid] = score[p.uid] || 0; }

  return {
    phase: auto ? 'deal' : 'title',
    gameId: s.gameId,
    cfg: s.cfg,
    round,
    retry,
    qm,
    dealer: qm, // con Maestro reparte él; sin Maestro, el primer móvil que lo pide (claimDeal)
    order: order.join(','),
    maestros,
    abrieron,
    colors,
    names,
    score,
    used: s.used || null,
    history: s.history || null,
  };
}

export function startGame(players, settings, azar = Math.random) {
  const cfg = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  return setupRound({ gameId: Math.random().toString(36).slice(2, 8), cfg }, players, 1, 0, azar);
}

// Sin Maestro: un móvil cualquiera se ofrece para repartir (la transacción garantiza que solo uno)
export function claimDeal(s, uid) {
  if (!s || s.phase !== 'deal' || s.dealer) return undefined;
  return { ...s, dealer: uid };
}

// Tras escribir las cartas secretas, quien reparte abre la ronda de dibujo
export function startDrawing(s, uid, category, complice = false) {
  if (!s || (s.phase !== 'title' && s.phase !== 'deal') || s.dealer !== uid) return undefined;
  const order = orderOf(s);
  if (!order.length) return undefined;
  const cat = String(category || '').slice(0, 40) || null;
  // Con la categoría oculta no se guarda en el estado (el falso podría leerla): se desvela al final con el título
  return { ...s, phase: 'draw', category: categoriaVisible(s) ? cat : null, turnIdx: 0, turn: order[0], votes: null, complice: !!complice };
}

// El que tiene el turno ha hecho su trazo (o alguien salta el turno de un desconectado)
export function advanceTurn(s, n) {
  if (!s || s.phase !== 'draw' || (s.turnIdx ?? 0) !== n) return undefined;
  const next = n + 1;
  if (next >= totalTurns(s)) return { ...s, turnIdx: next, turn: null, phase: 'vote', votes: null };
  return { ...s, turnIdx: next, turn: orderOf(s)[next % orderOf(s).length] };
}

// ---------- votaciones ----------
// 1.ª votación (votes): todos los artistas buscan al falso.
// 2.ª votación (votes2, solo con cómplice y si el falso acierta el título): todos menos el falso buscan al cómplice.

export const voteKey = (s) => (s?.phase === 'vote2' || s?.phase === 'reveal2' ? 'votes2' : 'votes');
export const votersOf = (s) => (voteKey(s) === 'votes2' ? orderOf(s).filter((u) => u !== s.fake) : orderOf(s));
export const candidatesOf = (s, uid) => votersOf(s).filter((u) => u !== uid);

export function countVotes(s, key = voteKey(s)) {
  const voters = key === 'votes2' ? orderOf(s).filter((u) => u !== s.fake) : orderOf(s);
  const tally = {};
  for (const [voter, target] of Object.entries(s[key] || {})) {
    if (voters.includes(voter) && voters.includes(target)) tally[target] = (tally[target] || 0) + 1;
  }
  const max = Math.max(0, ...Object.values(tally));
  const leaders = max ? Object.keys(tally).filter((u) => tally[u] === max) : [];
  return { tally, leaders };
}

export const allVoted = (s) => votersOf(s).every((u) => s[voteKey(s)]?.[u]);

// Cada uno señala a quien cree (puede cambiar hasta que voten todos)
export function vote(s, uid, target) {
  if (!s || (s.phase !== 'vote' && s.phase !== 'vote2')) return undefined;
  const voters = votersOf(s);
  if (!voters.includes(uid) || !voters.includes(target) || uid === target) return undefined;
  const key = voteKey(s);
  const next = { ...s, [key]: { ...(s[key] || {}), [uid]: target } };
  return allVoted(next) ? { ...next, phase: s.phase === 'vote' ? 'reveal' : 'reveal2' } : next;
}

// El Maestro o el organizador cierran la votación si alguien no vota (p. ej. desconectado)
export function closeVotes(s) {
  if (!s || (s.phase !== 'vote' && s.phase !== 'vote2') || !Object.keys(s[voteKey(s)] || {}).length) return undefined;
  return { ...s, phase: s.phase === 'vote' ? 'reveal' : 'reveal2' };
}

// ---------- desvelar (lo hace un móvil que conoce los papeles: el falso, el cómplice o el Maestro) ----------
// `roles` = { fake, accomplice } tal y como los conoce ese móvil

const knows = (s, uid, roles) => uid === roles.fake || uid === s.qm || (roles.accomplice && uid === roles.accomplice);

// Fin de la 1.ª votación
export function resolveVotes(s, uid, roles) {
  if (!s || s.phase !== 'reveal' || !orderOf(s).includes(roles?.fake) || !knows(s, uid, roles)) return undefined;
  const { leaders } = countVotes(s, 'votes');
  const caught = leaders.length === 1 && leaders[0] === roles.fake;
  const st = { ...s, fake: roles.fake };
  return caught ? { ...st, phase: 'guess' } : finishRound(st, 'escapa', { accomplice: roles.accomplice });
}

// Pillado: dice el título en voz alta y cualquiera que lo conoce marca si ha acertado
export function judgeFake(s, uid, correct, title, idx, category = null) {
  if (!s || s.phase !== 'guess' || uid === s.fake) return undefined;
  if (!orderOf(s).includes(uid) && uid !== s.qm) return undefined;
  const st = { ...s, judgedBy: uid };
  if (!s.complice) return finishRound(st, correct ? 'adivina' : 'pillado', { title, idx, category });
  // Con cómplice: hay que saber quién es antes de repartir puntos (y si acierta, se le busca)
  return { ...st, phase: correct ? 'vote2' : 'settle', guessed: !!correct, saidTitle: title || null, saidIdx: Number.isInteger(idx) ? idx : null, saidCat: category || null, votes2: null };
}

// Fin de la ronda con cómplice: tras fallar el título (settle) o tras la 2.ª votación (reveal2)
export function settleAccomplice(s, uid, roles) {
  if (!s || (s.phase !== 'settle' && s.phase !== 'reveal2') || !s.complice) return undefined;
  if (roles?.fake !== s.fake || !orderOf(s).includes(roles.accomplice) || !knows(s, uid, roles)) return undefined;
  const opts = { title: s.saidTitle, idx: s.saidIdx, category: s.saidCat, accomplice: roles.accomplice };
  if (s.phase === 'settle') return finishRound(s, 'pillado', opts);
  const { leaders } = countVotes(s, 'votes2');
  const caught = leaders.length === 1 && leaders[0] === roles.accomplice;
  return finishRound(s, caught ? 'complicePillado' : 'adivina', opts);
}

export const OUTCOMES = ['escapa', 'adivina', 'pillado', 'complicePillado'];

function finishRound(s, outcome, { title = null, idx = null, category = null, accomplice = null } = {}) {
  const score = { ...(s.score || {}) };
  const gained = {};
  const add = (u, n) => { if (u) { score[u] = (score[u] || 0) + n; gained[u] = n; } };
  if (outcome === 'pillado' || outcome === 'complicePillado') {
    for (const u of orderOf(s)) if (u !== s.fake && u !== accomplice) add(u, 1);
  } else {
    add(s.fake, 2);
    add(accomplice, 2);
    add(s.qm, 2);
  }
  const result = {
    rk: roundKey(s),
    outcome,
    fake: s.fake,
    accomplice: accomplice || null,
    qm: s.qm || null,
    category: s.category || null,
    title: title || null,
    tally: countVotes(s, 'votes').tally,
    tally2: s.votes2 ? countVotes(s, 'votes2').tally : null,
    gained,
    judgedBy: s.judgedBy || null,
  };
  const history = { ...(s.history || {}), [roundKey(s)]: { round: s.round, ...result } };
  const target = s.cfg?.target || DEFAULT_SETTINGS.target;
  const winners = Object.keys(score).filter((u) => score[u] >= target);
  return withTitle({
    ...s,
    phase: winners.length ? 'gameEnd' : 'roundEnd',
    winners: winners.length ? winners.join(',') : null,
    score,
    result,
    history,
    turn: null,
    judgedBy: null,
    saidTitle: null,
    saidIdx: null,
    saidCat: null,
  }, title, idx, category);
}

function withTitle(s, title, idx, category = null) {
  if (!title) return s;
  const cat = s.result.category || category || null;
  const used = { ...(s.used || {}) };
  if (Number.isInteger(idx) && idx >= 0) used['w' + idx] = true;
  const rk = s.result.rk;
  return {
    ...s,
    used,
    result: { ...s.result, title, category: cat },
    history: { ...(s.history || {}), [rk]: { ...(s.history?.[rk] || {}), title, category: cat } },
  };
}

// Si el falso no ha sido pillado, nadie ha dicho el título: lo desvela un móvil que lo conoce
export function revealTitle(s, title, idx, category = null) {
  if (!s || (s.phase !== 'roundEnd' && s.phase !== 'gameEnd') || !s.result || s.result.title || !title) return undefined;
  return withTitle(s, title, idx, category);
}

export function nextRound(s, players, azar = Math.random) {
  if (!s || s.phase !== 'roundEnd') return undefined;
  return setupRound(s, players, (s.round || 1) + 1, 0, azar);
}

export const EN_RONDA = ['title', 'deal', 'draw', 'vote', 'reveal', 'guess', 'settle', 'vote2', 'reveal2'];

// Si sale (o expulsan) a alguien que juega la ronda, la ronda vuelve a empezar sin él
export function afterPlayerLeft(s, players, uid) {
  if (!s || !EN_RONDA.includes(s.phase)) return null;
  if (!orderOf(s).includes(uid) && s.qm !== uid) return null;
  return setupRound(s, players, s.round || 1, (s.retry || 0) + 1);
}

// ---------- trazos ----------
// Un trazo se guarda como texto: color (1 carácter base 36) + puntos (x e y de 0 a 1000, 2 caracteres base 36 cada uno)

export const MAX_POINTS = 1900;
const enc = (n) => Math.max(0, Math.min(1000, Math.round(n))).toString(36).padStart(2, '0');

export function encodeStroke({ c, pts }) {
  return c.toString(36) + pts.slice(0, MAX_POINTS).map(([x, y]) => enc(x) + enc(y)).join('');
}

export function decodeStroke(str) {
  if (!str || typeof str !== 'string') return null;
  const c = parseInt(str[0], 36) || 0;
  const pts = [];
  for (let i = 1; i + 4 <= str.length; i += 4) {
    pts.push([parseInt(str.slice(i, i + 2), 36), parseInt(str.slice(i + 2, i + 4), 36)]);
  }
  return pts.length ? { c, pts } : null;
}

// Trazos guardados de una ronda ({ t0, t1, … }) en orden
export function strokesInOrder(node) {
  return Object.entries(node || {})
    .filter(([k]) => /^t\d+$/.test(k))
    .sort(([a], [b]) => Number(a.slice(1)) - Number(b.slice(1)))
    .map(([, v]) => v);
}
