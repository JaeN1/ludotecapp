// Acciones del jugador: combinan la red con las reglas puras de logic.js
import * as L from './logica.js';
import { drawCard, WORDS } from './palabras.js';

const roomPath = (code) => `rooms/${code}`;

const tx = async (net, code, fn) => {
  const r = await net.transaction(`${roomPath(code)}/state`, fn);
  return r.committed;
};

// ---------- Insider: carta y pistas (en su nodo privado) ----------

const secretPath = (net, code) => `secrets/${code}/${net.uid}`;

export async function ensureCard(net, code, state, team, secret) {
  const key = L.secretKey(state);
  if (secret?.key === key) return;
  // Si había preparado una carta («Preparar mi próxima carta»), la usa con lo que ya tuviera pensado
  const prox = secret?.prox;
  if (prox?.cards && prox.team === team) {
    const used = state.used || {};
    const cards = prox.cards.split(',').filter(Boolean).map(Number);
    // Si alguna palabra ha salido mientras tanto, se cambia por otra de la misma categoría
    const fresh = drawCard(team, used);
    const final = cards.map((i) => (used['w' + i] ? fresh.find((j) => WORDS[j].c === WORDS[i].c) : i));
    const keep = prox.choice != null && final.includes(prox.choice);
    await net.set(secretPath(net, code), {
      key, cards: final.join(','), choice: keep ? prox.choice : null, clues: keep ? prox.clues || null : null,
    });
    return;
  }
  await net.set(secretPath(net, code), { key, cards: drawCard(team, state.used).join(',') });
}

// ---------- «Preparar mi próxima carta» (cualquier jugador, antes de que le toque) ----------
// Se guarda en secrets/{code}/{uid}/prox, que solo lee su dueño.
const proxPath = (net, code) => `${secretPath(net, code)}/prox`;

export const pedirProxima = (net, code, state, team) =>
  net.set(proxPath(net, code), { team, cards: drawCard(team, state.used).join(','), choice: null, clues: null });
export const elegirProxima = (net, code, idx) => net.set(`${proxPath(net, code)}/choice`, idx);
export const guardarProxima = (net, code, clues) => net.set(`${proxPath(net, code)}/clues`, clues);

export function proximaInfo(secret, team) {
  const p = secret?.prox;
  if (!p?.cards || p.team !== team) return null;
  const choice = p.choice ?? null;
  return {
    cards: p.cards.split(',').filter(Boolean).map(Number),
    choice,
    message: choice !== null ? WORDS[choice]?.w : null,
    clues: p.clues || {},
  };
}

export const chooseMessage = (net, code, idx) => net.set(`${secretPath(net, code)}/choice`, idx);
export const saveDraft = (net, code, clues) => net.set(`${secretPath(net, code)}/clues`, clues);

export async function submitClues(net, code, state, team, secret, clues) {
  await net.update({
    [`${secretPath(net, code)}/clues`]: clues,
    [`${secretPath(net, code)}/done`]: true,
  });
  const category = WORDS[secret.choice]?.c;
  return tx(net, code, (s) => L.submitClues(s, team, net.uid, category));
}

export function secretInfo(secret) {
  if (!secret) return null;
  const cards = (secret.cards || '').split(',').filter(Boolean).map(Number);
  const choice = secret.choice ?? null;
  return {
    cards,
    choice,
    message: choice !== null ? WORDS[choice]?.w : null,
    category: choice !== null ? WORDS[choice]?.c : null,
    clues: secret.clues || {},
    done: !!secret.done,
  };
}

// ---------- adivinanza ----------

export const requestReveal = (net, code, team, letter) =>
  tx(net, code, (s) => L.requestReveal(s, net.uid, team, letter));

// La ejecuta el móvil del Insider del turno al ver una petición de destapar
export async function fulfilReveal(net, code, state, secret) {
  const letter = state.request?.letter;
  const text = secret?.clues?.[letter];
  if (!letter || !text) return;
  await net.set(`${roomPath(code)}/public/${L.turnKey(state)}/${letter}`, text);
  await tx(net, code, (s) => L.applyReveal(s, net.uid, letter));
}

export const lockGuess = (net, code, team, name, text) =>
  tx(net, code, (s) => L.lockGuess(s, net.uid, team, name, text));

export function judge(net, code, correct, secret) {
  const info = secretInfo(secret);
  return tx(net, code, (s) => L.judge(s, net.uid, correct, {
    message: info.message, category: info.category, clues: info.clues, cards: info.cards,
  }));
}

export const continueAfterTurn = (net, code, room) =>
  tx(net, code, (s) => L.continueAfterTurn(s, room.players));

// Equipo con un solo móvil: el Insider destapa la última pista (la ven todos) y da el veredicto
export async function soloRevealLast(net, code, state, players, secret) {
  const letter = L.LETTERS.find((l) => !L.revealedOf(state).includes(l));
  const text = secret?.clues?.[letter];
  if (!letter || !text) return;
  await net.set(`${roomPath(code)}/public/${L.turnKey(state)}/${letter}`, text);
  await tx(net, code, (s) => L.soloReveal(s, net.uid, players));
}

export function soloVerdict(net, code, players, correct, secret) {
  const info = secretInfo(secret);
  return tx(net, code, (s) => L.soloVerdict(s, net.uid, players, correct, {
    message: info.message, category: info.category, clues: info.clues, cards: info.cards,
  }));
}

// Modo «A viva voz»: el Insider marca si la respuesta dicha en voz alta es correcta
export function judgeAloud(net, code, correct, secret) {
  const info = secretInfo(secret);
  return tx(net, code, (s) => L.judgeAloud(s, net.uid, correct, {
    message: info.message, category: info.category, clues: info.clues, cards: info.cards,
  }));
}
