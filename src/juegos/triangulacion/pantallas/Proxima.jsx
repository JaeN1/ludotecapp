// «Preparar mi próxima carta»: cualquier jugador puede pedir su carta antes de que le toque ser Insider,
// verla en secreto e ir pensando el mensaje y las 3 pistas. Cuando le toque, la ronda empieza con esa carta
// y lo que hubiera escrito (lo puede cambiar antes de enviar). Así la partida va más rápida.
import { useEffect, useState } from 'preact/hooks';
import { LETTERS, proximaRondaInsider, teamPlayers } from '../logica.js';
import { WORDS } from '../palabras.js';
import { clueWarning } from '../texto.js';
import { elegirProxima, guardarProxima, pedirProxima, proximaInfo } from '../acciones.js';

export function ProximaCarta({ net, code, room, uid, secret }) {
  const s = room.state || {};
  const team = room.players?.[uid]?.team;
  const info = proximaInfo(secret, team);
  const [abierta, setAbierta] = useState(false);
  const [busy, setBusy] = useState(false);
  const [clues, setClues] = useState({ A: '', B: '', C: '' });
  const ronda = proximaRondaInsider(s, room.players, uid);
  // Recupera lo que tuviera escrito
  useEffect(() => { if (info?.clues) setClues((c) => ({ ...c, ...info.clues })); }, [!!info, abierta]);
  // Se cierra sola al cambiar de fase, para que nadie la vea por encima del hombro
  useEffect(() => { setAbierta(false); }, [s.phase, s.turnIdx]);

  if (!team || secret === undefined) return null;
  const compartido = teamPlayers(room.players, team).length === 1;
  const cuando = compartido
    ? `Para el próximo Insider de tu equipo (ronda ${ronda}): que la prepare él o ella`
    : ronda ? `Te toca ser Insider en la ronda ${ronda}` : 'Para cuando te toque ser Insider';

  if (!abierta) {
    return (
      <section class="card prox-carta">
        <div class="prox-cabecera">
          <span><b>🃏 Mi próxima carta</b><br /><small class="hint">{cuando}{info ? ' · ya la tienes' : ''}</small></span>
          <button class="btn" data-act="prox-abrir" disabled={busy} onClick={async () => {
            if (!info) { setBusy(true); try { await pedirProxima(net, code, s, team); } finally { setBusy(false); } }
            setAbierta(true);
          }}>{info ? 'Ver en secreto' : 'Pedir tarjeta'}</button>
        </div>
      </section>
    );
  }
  if (!info) return <section class="card prox-carta"><p class="hint center">Robando carta…</p></section>;

  const guardar = () => guardarProxima(net, code, Object.fromEntries(LETTERS.map((l) => [l, clues[l].trim().slice(0, 40)]))).catch(() => {});
  return (
    <section class="card prox-carta insider" data-prox="abierta">
      <div class="prox-cabecera">
        <span><b>🃏 Mi próxima carta</b><br /><small class="hint">{cuando}. Que nadie vea tu pantalla.</small></span>
        <button class="btn btn-ghost" data-act="prox-cerrar" onClick={() => { guardar(); setAbierta(false); }}>Ocultar</button>
      </div>
      <h2>1. Elige tu mensaje</h2>
      <div class="message-options">
        {info.cards.map((i) => (
          <button key={i} class={`option${info.choice === i ? ' selected' : ''}`} onClick={() => elegirProxima(net, code, i)}>
            <span>{WORDS[i].w}</span>
            <small>{WORDS[i].c}</small>
          </button>
        ))}
      </div>
      <h2>2. Ve pensando las 3 pistas</h2>
      {LETTERS.map((l) => {
        const warn = clueWarning(clues[l], info.message);
        return (
          <label class="clue-input" key={l}>
            <span class="clue-letter">{l}</span>
            <input value={clues[l]} maxLength={40} placeholder={`Pista ${l}`} autocomplete="off" name={`prox-${l}`}
              onInput={(e) => { const v = e.currentTarget.value; setClues((c) => ({ ...c, [l]: v })); }}
              onBlur={guardar} />
            {warn && <small class="warn">{warn}</small>}
          </label>
        );
      })}
      <p class="hint">Se guarda sola. Cuando te toque, empezarás con esta carta y estas pistas (podrás cambiarlas antes de enviar).</p>
    </section>
  );
}
