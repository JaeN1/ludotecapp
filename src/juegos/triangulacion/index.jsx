// Pantallas de Triangulación una vez lanzada la partida.
// El núcleo se encarga de la sala, los asientos y el lanzamiento; aquí solo vive el juego.
import { useEffect, useRef } from 'preact/hooks';
import { ClueCard, Score, TeamTag, TEAM_NAME } from './componentes.jsx';
import { LETTERS, TEAMS, insiderTeam, other, revealedOf, turnKey } from './logica.js';
import { fulfilReveal } from './acciones.js';
import { WriteScreen } from './pantallas/Escribir.jsx';
import { GuessScreen } from './pantallas/Adivinar.jsx';
import { GameEnd, TurnEnd, TurnResult } from './pantallas/Resultados.jsx';
import { ProximaCarta } from './pantallas/Proxima.jsx';
import { PieSala } from '../../nucleo/PieSala.jsx';

export default function Triangulacion(props) {
  const { net, code, room, secret, uid } = props;
  const s = room.state || {};
  useInsiderDuty(net, code, s, secret);
  const team = room.players?.[uid]?.team;
  // «Preparar mi próxima carta»: en cualquier momento, salvo mientras escribes tus pistas de esta ronda
  const escribiendo = s.phase === 'write' && s.insiders?.[team] === uid && !s.submitted?.[team];
  const prox = ['write', 'guess', 'turnEnd'].includes(s.phase) && team && !escribiendo;
  return (
    <>
      {s.score && <div class="game-score"><Score score={s.score} target={s.cfg?.target} /></div>}
      {s.phase === 'write' && <WriteScreen {...props} />}
      {s.phase === 'guess' && <GuessScreen {...props} />}
      {s.phase === 'turnEnd' && <TurnEnd {...props} />}
      {s.phase === 'gameEnd' && <GameEnd {...props} />}
      {prox && <div class="screen prox-wrap"><ProximaCarta {...props} /></div>}
    </>
  );
}

// El móvil del Insider del turno responde a las peticiones de destapar pistas.
// Es lo que mantiene las pistas en secreto sin servidor propio.
function useInsiderDuty(net, code, state, secret) {
  const busy = useRef(null);
  const req = state?.phase === 'guess' && state.turnInsider === net?.uid ? state.request?.letter : null;
  const id = req ? `${turnKey(state)}-${req}` : null;
  useEffect(() => {
    if (!id || !secret || busy.current === id) return;
    busy.current = id;
    fulfilReveal(net, code, state, secret)
      .catch((e) => console.error('[insider] reveal', e))
      .finally(() => { if (busy.current === id) busy.current = null; });
  }, [id, secret]);
}

// ---------- Tablero para pantallas (tele, iPad en la mesa) ----------
// Solo muestra información pública: pistas destapadas, intentos y marcador.
const STAGE = {
  opp1: (T) => `Los rivales (${TEAM_NAME[other(T)]}) intentan interceptar · 1.er intento`,
  opp2: (T) => `Los rivales (${TEAM_NAME[other(T)]}) intentan interceptar · 2.º intento`,
  team: (T) => `Turno del ${TEAM_NAME[T]}: con las 3 pistas`,
  last: (T) => `Última oportunidad para el ${TEAM_NAME[other(T)]}`,
};

export function Tablero({ room, ficha, code }) {
  const s = room.state || {};
  const name = (uid) => room.players?.[uid]?.name || 'Insider';
  // En la franja de abajo: quién escribe y de quién es el mensaje que se está adivinando
  const marcas = {};
  if (s.phase === 'write') for (const t of TEAMS) if (s.insiders?.[t]) marcas[s.insiders[t]] = s.submitted?.[t] ? '✏️ listo' : '✏️ escribiendo';
  if (s.phase === 'guess' && s.turnInsider) marcas[s.turnInsider] = '🎯 adivinamos su mensaje';
  return (
    <div class="board">
      <div class="board-top">
        <span class="board-round">{s.round ? `Ronda ${s.round}` : ''}</span>
        {s.score && <Score score={s.score} target={s.cfg?.target} />}
      </div>

      {s.phase === 'write' && (
        <div class="board-center">
          <h1>Los Insiders están escribiendo sus pistas</h1>
          <div class="board-insiders">
            {TEAMS.map((t) => (
              <div key={t} class={`board-insider team-bg-${t}`}>
                <TeamTag team={t} /> <b>{name(s.insiders?.[t])}</b>
                <span>{s.submitted?.[t] ? '✓ listo' : 'escribiendo…'}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {s.phase === 'guess' && (() => {
        const T = insiderTeam(s);
        const texts = room.public?.[turnKey(s)] || {};
        const shown = revealedOf(s);
        return (
          <>
            <p class="board-who">Adivinamos el mensaje de <b>{name(s.turnInsider)}</b> <TeamTag team={T} />
              {s.cfg?.casual && s.categories?.[T] ? <span class="category">Categoría: {s.categories[T]}</span> : null}</p>
            <div class="clues board-clues">
              {LETTERS.map((l) => <ClueCard key={l} letter={l} text={texts[l]} mode={shown.includes(l) ? 'revealed' : 'hidden'} />)}
            </div>
            <div class={`stage-banner team-bg-${s.stage === 'team' ? T : other(T)}`}>{STAGE[s.stage]?.(T)}</div>
            {s.guess && <p class="board-guess"><TeamTag team={s.guess.team} /> responde «{s.guess.text}»… esperando al Insider</p>}
            {Object.values(s.log || {}).length > 0 && (
              <ul class="guess-log board-log">
                {Object.values(s.log).map((g, i) => (
                  <li key={i}><TeamTag team={g.team} /> {g.text.startsWith('(') ? g.text : `«${g.text}»`} <span class={g.ok ? 'ok' : 'bad'}>{g.ok ? '✓' : '✗'}</span></li>
                ))}
              </ul>
            )}
          </>
        );
      })()}

      {(s.phase === 'turnEnd' || s.phase === 'gameEnd') && (
        <div class="board-result">
          {s.phase === 'gameEnd' && <h1 class={`board-winner team-bg-${s.winner}`}>¡Gana el {TEAM_NAME[s.winner]}!</h1>}
          <TurnResult room={room} />
        </div>
      )}
      {s.phase !== 'gameEnd' && <PieSala room={room} ficha={ficha} code={code} marcas={marcas} />}
    </div>
  );
}
