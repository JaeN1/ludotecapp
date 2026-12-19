import { useEffect, useRef, useState } from 'preact/hooks';
import { ClueCard, PlayerList, TeamTag } from '../componentes.jsx';
import { LETTERS, TEAMS, secretKey, teamPlayers } from '../logica.js';
import { WORDS } from '../palabras.js';
import { clueWarning } from '../texto.js';
import { chooseMessage, ensureCard, saveDraft, secretInfo, submitClues } from '../acciones.js';

export function WriteScreen(props) {
  const { room, uid } = props;
  const s = room.state;
  const myTeam = room.players[uid].team;
  return s.insiders?.[myTeam] === uid ? <InsiderWrite {...props} team={myTeam} /> : <WaitingInsiders {...props} />;
}

function WaitingInsiders({ room, uid }) {
  const s = room.state;
  return (
    <main class="screen">
      <h1 class="round">Ronda {s.round}</h1>
      <p class="lead">Los Insiders están eligiendo su mensaje y escribiendo sus pistas.</p>
      <div class="card">
        {TEAMS.map((t) => (
          <div class="insider-status" key={t}>
            <TeamTag team={t} />
            <span>{room.players[s.insiders[t]]?.name || '—'}</span>
            <span class={s.submitted?.[t] ? 'ok' : 'pending'}>{s.submitted?.[t] ? '✓ listo' : 'escribiendo…'}</span>
          </div>
        ))}
      </div>
      <p class="hint">El primero que termine será el primer mensaje que se intente adivinar.</p>
      <div class="card">
        <h2>Tu equipo</h2>
        <PlayerList players={room.players} team={room.players[uid].team} uid={uid} highlight={{ [s.insiders[room.players[uid].team]]: 'Insider' }} />
      </div>
    </main>
  );
}

function InsiderWrite({ net, code, room, uid, secret, team }) {
  const s = room.state;
  const key = secretKey(s);
  const valid = secret?.key === key;
  const info = valid ? secretInfo(secret) : null;
  const drawing = useRef(false);
  const [clues, setClues] = useState({ A: '', B: '', C: '' });
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState(null);
  // Un solo móvil en el equipo: el móvil va pasando de mano y cada ronda lo coge el Insider.
  // Antes de enseñar la carta, una pantalla de paso para que no la vea quien lo tenía.
  const compartido = teamPlayers(room.players, team).length === 1;
  const [vistoKey, setVistoKey] = useState(null);
  const [verMsg, setVerMsg] = useState(false);

  // Roba carta al empezar la ronda (una sola vez)
  useEffect(() => {
    if (secret === undefined || valid || drawing.current) return;
    drawing.current = true;
    ensureCard(net, code, s, team, secret).catch((e) => setError(e.message)).finally(() => { drawing.current = false; });
  }, [secret, valid, key]);

  // Recupera el borrador guardado si se recarga la página
  useEffect(() => { if (info?.clues) setClues((c) => ({ ...c, ...info.clues })); }, [valid]);

  if (!info) return <main class="screen"><p class="hint center">Robando carta…</p></main>;

  if (compartido && vistoKey !== key && !info.done) {
    return (
      <main class="screen paso-movil">
        <h1 class="round">Ronda {s.round}</h1>
        <section class="card center">
          <div class="paso-icono" aria-hidden="true">📱 ➜ 🕵️</div>
          <p class="lead">Pasa el móvil a quien vaya a ser el <b>Insider</b> del <TeamTag team={team} /> en esta ronda.</p>
          <p class="hint">Turnaos para que cada ronda lo sea una persona distinta.{info.choice !== null ? ' Si alguien preparó la carta, le toca a él o a ella.' : ''}</p>
          <button class="btn btn-primary btn-big" data-act="soy-insider" onClick={() => setVistoKey(key)}>Soy el Insider: ver la carta</button>
        </section>
      </main>
    );
  }

  if (info.done) {
    return (
      <main class="screen">
        <h1 class="round">Ronda {s.round}</h1>
        <p class="lead">Pistas enviadas. Esperando al otro Insider…</p>
        {compartido && !verMsg ? (
          <section class="card center">
            <p>El mensaje y las pistas quedan ocultos: el móvil lo va a usar tu equipo para intentar interceptar a los rivales.</p>
            <button class="btn" data-act="ver-mensaje" onClick={() => setVerMsg(true)}>Ver mi mensaje (solo el Insider)</button>
          </section>
        ) : (
          <>
            <div class="card secret-card">
              <span class="label">Tu mensaje</span>
              <div class="secret-word">{info.message}</div>
            </div>
            <div class="clues">
              {LETTERS.map((l) => <ClueCard key={l} letter={l} text={info.clues[l]} mode="own" />)}
            </div>
            {compartido && <button class="btn btn-ghost" onClick={() => setVerMsg(false)}>Ocultar</button>}
          </>
        )}
      </main>
    );
  }

  const ready = info.choice !== null && LETTERS.every((l) => clues[l].trim());
  const send = async () => {
    setError(null);
    const clean = Object.fromEntries(LETTERS.map((l) => [l, clues[l].trim().slice(0, 40)]));
    try { await submitClues(net, code, s, team, secret, clean); } catch (e) { setError(e.message); }
  };

  return (
    <main class="screen insider">
      <h1 class="round">Ronda {s.round}</h1>
      <p class="lead">Eres el <b>Insider</b> del <TeamTag team={team} />. Que nadie vea tu pantalla.</p>

      <section class="card">
        <h2>1. Elige tu mensaje</h2>
        <div class="message-options">
          {info.cards.map((i) => (
            <button key={i} class={`option${info.choice === i ? ' selected' : ''}`}
              onClick={() => chooseMessage(net, code, i)}>
              <span>{WORDS[i].w}</span>
              <small>{WORDS[i].c}</small>
            </button>
          ))}
        </div>
      </section>

      <section class="card">
        <h2>2. Escribe 3 pistas</h2>
        <p class="hint">Que ninguna lo delate sola, pero que las tres juntas lleven al mensaje.</p>
        {LETTERS.map((l) => {
          const warn = clueWarning(clues[l], info.message);
          return (
            <label class="clue-input" key={l}>
              <span class="clue-letter">{l}</span>
              <input value={clues[l]} maxLength={40} placeholder={`Pista ${l}`} autocomplete="off"
                onInput={(e) => { const v = e.currentTarget.value; setClues((c) => ({ ...c, [l]: v })); setConfirm(false); }}
                onBlur={() => saveDraft(net, code, clues).catch(() => {})} />
              {warn && <small class="warn">{warn}</small>}
            </label>
          );
        })}
      </section>

      {!confirm ? (
        <button class="btn btn-primary btn-big" disabled={!ready} onClick={() => setConfirm(true)}>
          {info.choice === null ? 'Elige un mensaje' : 'Enviar pistas'}
        </button>
      ) : (
        <div class="confirm">
          <p>¿Enviar? Ya no podrás cambiarlas.</p>
          <div class="row">
            <button class="btn btn-ghost" onClick={() => setConfirm(false)}>Revisar</button>
            <button class="btn btn-primary" onClick={send}>Sí, enviar</button>
          </div>
        </div>
      )}
      {error && <p class="error" role="alert">{error}</p>}
    </main>
  );
}
