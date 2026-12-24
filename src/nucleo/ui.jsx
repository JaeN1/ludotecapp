// Piezas de interfaz comunes a la biblioteca y a las salas
import { useEffect, useRef, useState } from 'preact/hooks';
import { enGrupo, grupos, hayHueco, asientosDe } from './asientos.js';
import { limpiarPin } from './salas.js';

// El logo lleva al inicio. Con `onDoble` (dentro de una sala), dos toques seguidos hacen otra cosa,
// así que un solo toque espera un momento antes de salir, por si llega el segundo.
const DOBLE_TOQUE = 350;
export function Marca({ onDoble, titulo }) {
  const espera = useRef(null);
  const activo = !!onDoble;
  useEffect(() => () => { clearTimeout(espera.current); espera.current = null; }, [activo]);
  const tocar = (e) => {
    if (!activo || e.ctrlKey || e.metaKey || e.shiftKey) return; // abrir en otra pestaña, como cualquier enlace
    e.preventDefault();
    if (espera.current) { clearTimeout(espera.current); espera.current = null; onDoble(); return; }
    espera.current = setTimeout(() => { espera.current = null; location.hash = '#/'; }, DOBLE_TOQUE);
  };
  return (
    <a class="brand" href="#/" onClick={tocar} title={titulo}>
      <img src="./icon.svg" alt="" draggable={false} /><span>LudotecAPP</span>
    </a>
  );
}

// Pantalla completa (móvil, tablet o tele). Si el navegador no la permite (p. ej. Safari en iPhone), no se muestra.
const fsElemento = () => document.fullscreenElement || document.webkitFullscreenElement || null;
const fsPosible = () => typeof document !== 'undefined' && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);

export function BotonPantallaCompleta({ flotante }) {
  const [activa, setActiva] = useState(() => !!fsElemento());
  useEffect(() => {
    const cambio = () => setActiva(!!fsElemento());
    document.addEventListener('fullscreenchange', cambio);
    document.addEventListener('webkitfullscreenchange', cambio);
    return () => { document.removeEventListener('fullscreenchange', cambio); document.removeEventListener('webkitfullscreenchange', cambio); };
  }, []);
  if (!fsPosible()) return null;
  const alternar = () => {
    const d = document.documentElement;
    const p = fsElemento()
      ? (document.exitFullscreen || document.webkitExitFullscreen).call(document)
      : (d.requestFullscreen || d.webkitRequestFullscreen).call(d, { navigationUI: 'hide' });
    Promise.resolve(p).catch(() => {});
  };
  const texto = activa ? 'Salir de pantalla completa' : 'Pantalla completa';
  return (
    <button class={`fs-btn${flotante ? ' flotante' : ' link'}${activa ? ' activa' : ''}`} data-act="pantalla-completa"
      onClick={alternar} title={texto} aria-label={texto} aria-pressed={activa}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {activa
          ? <path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" />
          : <path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" />}
      </svg>
      {flotante && <span>{activa ? 'Salir' : 'Pantalla completa'}</span>}
    </button>
  );
}

// Lienzo de tamaño fijo (1920×1080 por defecto) que se escala para caber entero en la pantalla.
// En la tele se ve todo sin scroll y con la misma distribución, sea cual sea su resolución
// o el tamaño que el navegador de la tele le diga a la página (muchas dicen 960×540).
export function Lienzo({ ancho = 1920, alto = 1080, class: cls = '', children }) {
  const calcular = () => Math.min(window.innerWidth / ancho, window.innerHeight / alto) || 1;
  const [k, setK] = useState(calcular);
  useEffect(() => {
    const on = () => setK(calcular());
    on();
    window.addEventListener('resize', on);
    window.visualViewport?.addEventListener('resize', on);
    return () => { window.removeEventListener('resize', on); window.visualViewport?.removeEventListener('resize', on); };
  }, [ancho, alto]);
  return (
    <div class="tele-marco">
      <div class={`tele-lienzo ${cls}`} data-escala={k.toFixed(3)}
        style={{ width: `${ancho}px`, height: `${alto}px`, transform: `translate(-50%, -50%) scale(${k})` }}>
        {children}
      </div>
    </div>
  );
}

export function Mensaje({ title, text, action }) {
  return (
    <main class="screen center">
      <img class="big-icon" src="./icon.svg" alt="" />
      {title && <h1>{title}</h1>}
      <p class="hint">{text}</p>
      {action && <button class="btn btn-primary" onClick={action[1]}>{action[0]}</button>}
    </main>
  );
}

export function Modal({ onClose, children }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  return (
    <>
      <div class="backdrop" onClick={onClose} />
      <div class="dialog" role="dialog" aria-modal="true">
        <button class="close" onClick={onClose} aria-label="Cerrar">×</button>
        {children}
      </div>
    </>
  );
}

// Botón que pide una segunda pulsación para confirmar (acciones destructivas)
export function BotonConfirmar({ class: cls = 'btn btn-small', label, confirm, onConfirm, disabled, act }) {
  const [armed, setArmed] = useState(false);
  const t = useRef(null);
  useEffect(() => () => clearTimeout(t.current), []);
  return (
    <button class={`${cls}${armed ? ' danger' : ''}`} disabled={disabled} data-act={act}
      onClick={() => {
        if (armed) { clearTimeout(t.current); setArmed(false); onConfirm(); return; }
        setArmed(true); t.current = setTimeout(() => setArmed(false), 4000);
      }}>
      {armed ? confirm : label}
    </button>
  );
}

// Asientos de una sala según el tipo del juego (equipos, individual, duelo)
export function Asientos({ room, ficha, uid, admin, onSit, onKick, onScreen, playing, destacados = [], etiquetaDestacado = '' }) {
  const gs = grupos(ficha, room.settings);
  const me = room.players?.[uid];
  const banned = room.banned?.[uid];
  const lateOk = !playing || ficha.entrarConLaPartidaEmpezada;
  return (
    <div class={`seats seats-${gs.length}`}>
      {gs.map((g) => {
        const list = enGrupo(room.players, g.id);
        const canSit = onSit && !banned && lateOk && me?.team !== g.id && hayHueco(room.players, ficha, g.id, room.settings);
        return (
          <div class={`seat-col seat-${g.id}`} key={g.id}>
            <h4>
              {asientosDe(ficha, room.settings).tipo === 'equipos' && <span class={`tag tag-${g.id}`}>{g.id}</span>}
              {g.label} <small>{list.length}/{g.max}</small>
            </h4>
            <ul>
              {list.map((p) => (
                <li key={p.uid} class={p.online === false ? 'off' : ''}>
                  <span class="dot" />
                  <span class="pname">
                    {p.name}{p.uid === uid && <em>tú</em>}
                    {playing && destacados.includes(p.uid) && <em>{etiquetaDestacado}</em>}
                  </span>
                  {admin && onScreen && p.uid !== uid && (
                    <BotonConfirmar class="link" label="📺" confirm="¿Usar como pantalla?" onConfirm={() => onScreen(p.uid)} />
                  )}
                  {admin && onKick && p.uid !== uid && (
                    <BotonConfirmar class="link" label="Expulsar"
                      confirm={playing && list.length - 1 < g.min ? '¿Expulsar? (el grupo se queda corto)' : '¿Expulsar?'}
                      onConfirm={() => onKick(p.uid)} />
                  )}
                </li>
              ))}
              {!list.length && <li class="hint">Libre</li>}
            </ul>
            {canSit && (
              <button class="btn btn-small" data-sit={g.id} onClick={() => onSit(g.id)}>
                {me ? 'Cambiarme aquí' : 'Sentarme aquí'}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

// Opciones de la sala que define cada juego (solo las cambia el anfitrión)
export function Opciones({ ficha, settings, editable, onChange }) {
  if (!ficha.opciones?.length) return null;
  const v = { ...(ficha.opcionesPorDefecto || {}), ...(settings || {}) };
  return (
    <div class="room-opts">
      {ficha.opciones.map((o) => (o.tipo === 'si-no' ? (
        <label key={o.id} title={o.ayuda}>
          <input type="checkbox" data-opt={o.id} checked={!!v[o.id]} disabled={!editable}
            onChange={(e) => onChange(o.id, e.currentTarget.checked)} /> {o.etiqueta}
        </label>
      ) : (
        <label key={o.id}>{o.etiqueta}{' '}
          {/* valores: números (tipo 'numero') o { v, t } con valor y texto (tipo 'elegir') */}
          <select data-opt={o.id} value={v[o.id]} disabled={!editable}
            onChange={(e) => onChange(o.id, o.tipo === 'elegir' ? e.currentTarget.value : Number(e.currentTarget.value))}>
            {o.valores.map((n) => (typeof n === 'object'
              ? <option key={n.v} value={n.v}>{n.t}</option>
              : <option key={n} value={n}>{n}</option>))}
          </select>
        </label>
      )))}
    </div>
  );
}

// Pantallas de la sala (tele, tablet): el admin las conecta con el código de la tele, las activa o las quita
export function Pantallas({ room, code, admin, onPair, onApprove, onRemove }) {
  const [pin, setPin] = useState('');
  const list = Object.entries(room.screens || {});
  const base = `${location.host}${location.pathname.replace(/index\.html$/, '')}`;
  const link = `${base}#/pantalla/${code}`;
  if (!list.length && !admin) return null;
  const pair = (e) => {
    e.preventDefault();
    if (pin.length !== 4) return;
    Promise.resolve(onPair(pin)).finally(() => setPin(''));
  };
  return (
    <div class="screens">
      <h4>📺 Pantallas</h4>
      {list.map(([uid, sc]) => (
        <div class="screen-row" key={uid}>
          <span>{sc.name}</span>
          <span class={sc.approved ? 'ok' : 'pending'}>{sc.approved ? 'activa' : 'pendiente'}</span>
          {admin && !sc.approved && <button class="link" onClick={() => onApprove(uid)}>Activar</button>}
          {admin && <BotonConfirmar class="link" label="Quitar" confirm="¿Quitar?" onConfirm={() => onRemove(uid)} />}
        </div>
      ))}
      {admin && onPair && (
        <form class="pair-tv" onSubmit={pair}>
          <input name="pin" placeholder="Código de la tele" maxLength={4} autocomplete="off" autocapitalize="characters" spellcheck={false}
            value={pin} onInput={(e) => setPin(limpiarPin(e.currentTarget.value))} />
          <button class="btn btn-small" type="submit" data-act="pair-tv" disabled={pin.length !== 4}>Conectar tele</button>
        </form>
      )}
      {admin && (
        <p class="hint">Para añadir una tele o tablet, abre en ella <b>{base}tv</b> y escribe aquí el código de 4 letras que aparece.
          {' '}También vale abrir <a href={`#/pantalla/${code}`}>{link}</a> y activarla.</p>
      )}
    </div>
  );
}
