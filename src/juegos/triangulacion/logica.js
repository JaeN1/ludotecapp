// Reglas del juego como funciones puras sobre el estado de la sala.
// Cada función devuelve el estado nuevo, o undefined si la acción no es válida
// en ese momento (así sirven directamente como función de una transacción).

export const TEAMS = ['A', 'B'];
export const LETTERS = ['A', 'B', 'C'];
export const other = (t) => (t === 'A' ? 'B' : 'A');

// Pistas que deben estar destapadas antes de poder responder en cada fase del turno
const NEEDED = { opp1: 1, opp2: 2, team: 3, last: 3 };

export const DEFAULT_SETTINGS = { casual: false, lastChance: false, vivaVoz: false, target: 4 };

// Texto que se guarda cuando la respuesta se dice en voz alta
export const ALOUD = '(en voz alta)';

// ---------- consultas ----------

export function teamPlayers(players, team) {
  return Object.entries(players || {})
    .filter(([, p]) => p.team === team)
    .map(([uid, p]) => ({ uid, ...p }))
    .sort((a, b) => (a.joinedAt ?? 0) - (b.joinedAt ?? 0) || a.uid.localeCompare(b.uid));
}

export function teamSizes(players) {
  return { A: teamPlayers(players, 'A').length, B: teamPlayers(players, 'B').length };
}

// El Insider rota dentro de cada equipo por orden de llegada
export function pickInsiders(players, round) {
  const out = {};
  for (const t of TEAMS) {
    const list = teamPlayers(players, t);
    out[t] = list.length ? list[(round - 1) % list.length].uid : null;
  }
  return out;
}

export const insiderTeam = (s) => (s.order || '')[s.turnIdx ?? 0] || null;
// `retry` cambia si un socio reinicia la ronda (p. ej. al expulsar a un Insider): así se reparten cartas nuevas
export const turnKey = (s) => `${s.gameId}-${s.round}-${s.retry ?? 0}-${s.turnIdx ?? 0}`;
export const secretKey = (s) => `${s.gameId}-${s.round}-${s.retry ?? 0}`;
export const revealedOf = (s) => s.revealedOrder || '';
export const needed = (s) => NEEDED[s.stage] ?? 3;

export function guessingTeam(s) {
  const t = insiderTeam(s);
  if (!t) return null;
  return s.stage === 'team' ? t : other(t);
}

// Qué le toca hacer ahora al equipo que responde: 'reveal' | 'waitReveal' | 'guess' | 'waitVerdict'
export function guessStep(s) {
  if (s.guess) return 'waitVerdict';
  if (s.request) return 'waitReveal';
  return revealedOf(s).length < needed(s) ? 'reveal' : 'guess';
}

// ---------- transiciones ----------

// Estado inicial al lanzar la partida (lo usa el núcleo a través de la ficha)
export function startGame(players, settings) {
  return {
    phase: 'write',
    gameId: Math.random().toString(36).slice(2, 8),
    cfg: { ...DEFAULT_SETTINGS, ...(settings || {}) },
    round: 1,
    insiders: pickInsiders(players, 1),
    score: { A: 0, B: 0 },
  };
}

// Si sale (o expulsan) a un Insider en plena ronda, la ronda empieza de nuevo con otro Insider.
// `retry` cambia las claves de la ronda para que se repartan cartas nuevas.
export function afterPlayerLeft(s, players, uid) {
  if (!s || !Object.values(s.insiders || {}).includes(uid)) return null;
  const live = s.phase === 'write' || s.phase === 'guess' || (s.phase === 'turnEnd' && (s.turnIdx ?? 0) === 0);
  if (!live) return null;
  const round = s.round || 1;
  return {
    phase: 'write', gameId: s.gameId, cfg: s.cfg || null, round, retry: (s.retry || 0) + 1,
    insiders: pickInsiders(players, round), score: s.score || null, used: s.used || null, history: s.history || null,
  };
}

export function submitClues(s, team, uid, category) {
  if (!s || s.phase !== 'write') return undefined;
  if (s.insiders?.[team] !== uid) return undefined;
  if (s.submitted?.[team]) return undefined;
  const order = (s.order || '') + team;
  const next = {
    ...s,
    order,
    submitted: { ...(s.submitted || {}), [team]: true },
    categories: s.cfg?.casual && category ? { ...(s.categories || {}), [team]: category } : s.categories || null,
  };
  // El primero que termina es el 1.er Insider; cuando terminan los dos empieza la adivinanza
  return order.length === 2 ? beginTurn(next, 0) : next;
}

function beginTurn(s, idx) {
  const t = s.order[idx];
  return {
    ...s,
    phase: 'guess',
    turnIdx: idx,
    turnInsider: s.insiders[t],
    authority: s.insiders[t], // el núcleo solo deja publicar en rooms/{code}/public a la autoridad
    stage: 'opp1',
    revealedOrder: '',
    request: null,
    guess: null,
    log: null,
    result: null,
  };
}

export function requestReveal(s, uid, team, letter) {
  if (!s || s.phase !== 'guess') return undefined;
  if (uid === s.turnInsider || team !== guessingTeam(s)) return undefined;
  if (guessStep(s) !== 'reveal') return undefined;
  if (!LETTERS.includes(letter) || revealedOf(s).includes(letter)) return undefined;
  return { ...s, request: { letter, by: uid } };
}

// La ejecuta el móvil del Insider después de copiar el texto de la pista al nodo público
export function applyReveal(s, uid, letter) {
  if (!s || s.phase !== 'guess' || uid !== s.turnInsider) return undefined;
  if (s.request?.letter !== letter || revealedOf(s).includes(letter)) return undefined;
  return { ...s, revealedOrder: revealedOf(s) + letter, request: null };
}

export function lockGuess(s, uid, team, name, text) {
  const clean = (text || '').trim().slice(0, 60);
  if (!s || s.phase !== 'guess' || !clean) return undefined;
  if (uid === s.turnInsider || team !== guessingTeam(s)) return undefined;
  if (guessStep(s) !== 'guess') return undefined;
  return { ...s, guess: { team, text: clean, by: uid, name: name || '' } };
}

// El Insider dice si la respuesta es correcta. `secret` = { message, category, clues, cards }
// ¿El Insider es el único móvil de su equipo? (el resto juega en persona alrededor de él)
export function insiderAlone(s, players) {
  const T = insiderTeam(s);
  return !!T && teamPlayers(players, T).every((p) => p.uid === s.turnInsider);
}

// Turno del equipo con un solo móvil: el Insider destapa la última pista para todos…
export function soloReveal(s, uid, players) {
  if (!s || s.phase !== 'guess' || s.stage !== 'team' || uid !== s.turnInsider) return undefined;
  if (!insiderAlone(s, players) || s.guess || s.request) return undefined;
  const letter = LETTERS.find((l) => !revealedOf(s).includes(l));
  if (!letter) return undefined;
  return { ...s, revealedOrder: revealedOf(s) + letter };
}

// …y luego dice si su equipo ha acertado en voz alta
export function soloVerdict(s, uid, players, correct, secret) {
  if (!s || s.phase !== 'guess' || s.stage !== 'team' || uid !== s.turnInsider) return undefined;
  if (!insiderAlone(s, players) || revealedOf(s).length < 3 || s.guess) return undefined;
  const T = insiderTeam(s);
  return judge({ ...s, guess: { team: T, text: ALOUD, by: uid, name: '' } }, uid, correct, secret);
}

// Modo «A viva voz»: con las pistas ya destapadas, el equipo dice la respuesta y el Insider decide
export function judgeAloud(s, uid, correct, secret) {
  if (!s || s.phase !== 'guess' || !s.cfg?.vivaVoz || uid !== s.turnInsider) return undefined;
  if (guessStep(s) !== 'guess') return undefined;
  return judge({ ...s, guess: { team: guessingTeam(s), text: ALOUD, by: uid, name: '' } }, uid, correct, secret);
}

export function judge(s, uid, correct, secret) {
  if (!s || s.phase !== 'guess' || uid !== s.turnInsider || !s.guess) return undefined;
  const T = insiderTeam(s);
  const O = other(T);
  const logIdx = Object.keys(s.log || {}).length;
  const entry = { team: s.guess.team, text: s.guess.text, name: s.guess.name || '', ok: !!correct, shown: revealedOf(s).length };
  const st = { ...s, log: { ...(s.log || {}), ['g' + logIdx]: entry }, guess: null };

  switch (s.stage) {
    case 'opp1':
      return correct ? finishTurn(st, O, 'interceptada', secret) : { ...st, stage: 'opp2' };
    case 'opp2':
      return correct ? finishTurn(st, O, 'interceptada', secret) : { ...st, stage: 'team' };
    case 'team':
      if (correct) return finishTurn(st, T, 'acertada', secret);
      return s.cfg?.lastChance ? { ...st, stage: 'last' } : finishTurn(st, O, 'perdida', secret);
    case 'last':
      return finishTurn(st, correct ? O : null, correct ? 'robada' : 'nadie', secret);
    default:
      return undefined;
  }
}

function finishTurn(s, scorer, outcome, secret) {
  const T = insiderTeam(s);
  const score = { A: 0, B: 0, ...(s.score || {}) };
  if (scorer) score[scorer] += 1;
  const result = {
    team: T,
    insider: s.turnInsider,
    message: secret?.message || '?',
    category: secret?.category || null,
    clues: secret?.clues || null,
    outcome,
    scorer: scorer || null,
    log: s.log || null,
  };
  const used = { ...(s.used || {}) };
  for (const i of secret?.cards || []) used['w' + i] = true;
  const history = { ...(s.history || {}), [turnKey(s)]: result };
  const target = s.cfg?.target || DEFAULT_SETTINGS.target;
  const winner = scorer && score[scorer] >= target ? scorer : null;
  return {
    ...s,
    phase: winner ? 'gameEnd' : 'turnEnd',
    winner,
    score,
    result,
    used,
    history,
    request: null,
    guess: null,
  };
}

export function continueAfterTurn(s, players) {
  if (!s || s.phase !== 'turnEnd') return undefined;
  if ((s.turnIdx ?? 0) === 0) return beginTurn(s, 1);
  const round = (s.round || 1) + 1;
  return {
    phase: 'write',
    gameId: s.gameId,
    cfg: s.cfg,
    round,
    insiders: pickInsiders(players, round),
    score: s.score,
    used: s.used || null,
    history: s.history || null,
  };
}


// Próxima ronda en la que le tocaría ser Insider a `uid` (si el equipo no cambia), o null
export function proximaRondaInsider(s, players, uid) {
  const p = players?.[uid];
  if (!p || !TEAMS.includes(p.team)) return null;
  const list = teamPlayers(players, p.team);
  const i = list.findIndex((x) => x.uid === uid);
  if (i < 0) return null;
  const r = s?.round || 1;
  // La ronda en curso ya tiene sus Insiders: se mira a partir de la siguiente
  for (let R = r + 1; R <= r + list.length; R++) if ((R - 1) % list.length === i) return R;
  return null;
}
