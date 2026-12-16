// Pantalla «Usuarios» (#/usuarios, owner y admins) y ventana «Mi cuenta»
import { useEffect, useState } from 'preact/hooks';
import { esAdmin, puedeEditar, ROLES } from '../nucleo/permisos.js';
import { activarUsuario, cambiarRol, crearUsuario, esEmail, generarClave, MIN_CLAVE, textoError } from '../nucleo/usuarios.js';
import { BotonConfirmar, Mensaje, Modal } from '../nucleo/ui.jsx';

const ORDEN = { admin: 0, usuario: 1 };

export function Usuarios({ net }) {
  const [lista, setLista] = useState(undefined);
  const [fallo, setFallo] = useState('');
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [nuevo, setNuevo] = useState(false);
  const permitido = esAdmin(net);

  useEffect(() => {
    if (!permitido) return;
    setFallo('');
    return net.subscribe('usuarios', (v) => { setLista(v || {}); setFallo(''); }, (e) => setFallo(textoError(e)));
  }, [permitido]);

  if (!permitido) return <Mensaje title="Usuarios" text="Esta página es solo para el owner y los admins." action={['Volver a LudotecAPP', () => { location.hash = '#/'; }]} />;

  const act = async (p, ok) => {
    setError(''); setAviso('');
    try { await p; if (ok) setAviso(ok); } catch (e) { setError(textoError(e)); }
  };
  const filas = Object.entries(lista || {}).filter(([, f]) => f?.nombre)
    .sort(([, a], [, b]) => (b.activo ? 1 : 0) - (a.activo ? 1 : 0) || ORDEN[a.rol] - ORDEN[b.rol] || a.nombre.localeCompare(b.nombre, 'es'));

  return (
    <main class="screen usuarios">
      <div class="section-head"><h1>Usuarios</h1>
        <button class="btn btn-small btn-primary" data-act="nuevo-usuario" onClick={() => { setNuevo(true); setAviso(''); setError(''); }}>Nuevo usuario</button>
      </div>
      <p class="hint">Los <b>usuarios</b> abren salas y gestionan las suyas. Los <b>admins</b> gestionan todas las salas y dan de alta a usuarios. Para jugar no hace falta cuenta.</p>
      {fallo && <p class="error" role="alert">No se puede ver la lista. {fallo} Comprueba que las reglas nuevas están publicadas en Firebase.</p>}
      {error && <p class="error" role="alert">{error}</p>}
      {aviso && <p class="hint" role="status">{aviso}</p>}
      {lista === undefined && !fallo && <p class="hint">Cargando…</p>}
      {lista && !filas.length && <p class="card hint">Todavía no hay usuarios. Crea el primero con «Nuevo usuario».</p>}
      {filas.map(([uid, f]) => (
        <article class={`card usuario${f.activo ? '' : ' baja'}`} key={uid} data-usuario={f.usuario}>
          <div class="usuario-datos">
            <b>{f.nombre}</b>{uid === net.uid && <em>(tú)</em>}
            <span class={`badge-admin rol-${f.activo ? f.rol : 'baja'}`}>{f.activo ? ROLES[f.rol].toLowerCase() : 'desactivado'}</span>
            <span class="usuario-login">{f.usuario}</span>
          </div>
          {puedeEditar(net, uid, f) && (
            <div class="row actions">
              {net.rol === 'owner' && f.activo && (
                <BotonConfirmar label={f.rol === 'admin' ? 'Quitar admin' : 'Hacer admin'} confirm={f.rol === 'admin' ? '¿Dejar como usuario?' : '¿Dar permisos de admin?'}
                  onConfirm={() => act(cambiarRol(net, uid, f.rol === 'admin' ? 'usuario' : 'admin'))} />
              )}
              {f.activo && esEmail(f.usuario) && (
                <BotonConfirmar label="Restablecer contraseña" confirm="¿Enviarle el correo?"
                  onConfirm={() => act(net.recuperarClave(f.usuario), `Correo enviado a ${f.usuario} para poner una contraseña nueva.`)} />
              )}
              {f.activo
                ? <BotonConfirmar label="Desactivar" confirm="¿Quitarle los permisos?" onConfirm={() => act(activarUsuario(net, uid, false))} />
                : <button class="btn btn-small" onClick={() => act(activarUsuario(net, uid, true))}>Activar</button>}
            </div>
          )}
        </article>
      ))}
      {nuevo && <NuevoUsuario net={net} onClose={() => setNuevo(false)} />}
    </main>
  );
}

function NuevoUsuario({ net, onClose }) {
  const [v, setV] = useState(() => ({ nombre: '', usuario: '', clave: generarClave(), rol: 'usuario' }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [hecho, setHecho] = useState(null);
  const poner = (k) => (e) => setV({ ...v, [k]: e.currentTarget.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { setHecho(await crearUsuario(net, v)); } catch (err) { setError(textoError(err, 'No se pudo crear el usuario.')); }
    setBusy(false);
  };
  if (hecho) return <Creado datos={hecho} onClose={onClose} />;
  return (
    <Modal onClose={onClose}>
      <h2>Nuevo usuario</h2>
      <form onSubmit={submit} autocomplete="off">
        <label class="field"><span>Nombre</span><input name="nombre" maxLength={20} autocomplete="off" value={v.nombre} onInput={poner('nombre')} required /></label>
        <label class="field"><span>Usuario o email, para iniciar sesión</span>
          <input name="usuario" maxLength={100} autocomplete="off" autocapitalize="none" spellcheck={false} value={v.usuario} onInput={poner('usuario')} required /></label>
        <p class="hint">Con un email real podrá recuperar la contraseña si la olvida.</p>
        <label class="field"><span>Contraseña inicial</span>
          <input name="clave" minLength={MIN_CLAVE} autocomplete="off" autocapitalize="none" spellcheck={false} value={v.clave} onInput={poner('clave')} required /></label>
        {net.rol === 'owner' && (
          <label class="field"><span>Rol</span>
            <select name="rol" value={v.rol} onChange={poner('rol')}>
              <option value="usuario">Usuario (sus salas)</option>
              <option value="admin">Admin (todo, menos admins)</option>
            </select></label>
        )}
        <button class="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Creando…' : 'Crear usuario'}</button>
        {error && <p class="error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}

// La contraseña no se guarda en ningún sitio: es el único momento en que se puede copiar
function Creado({ datos, onClose }) {
  const [copiado, setCopiado] = useState('');
  const web = `${location.origin}${location.pathname}`;
  const texto = `LudotecAPP: ${web}\nUsuario: ${datos.usuario}\nContraseña: ${datos.clave}\nPulsa «Iniciar sesión». Puedes cambiar la contraseña tocando tu rol, arriba a la derecha.`;
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); setCopiado('¡Copiado!'); } catch { setCopiado('No se pudo copiar: apúntalos a mano'); }
  };
  return (
    <Modal onClose={onClose}>
      <h2>{datos.nombre} ya puede entrar</h2>
      <p class="hint">Pásale estos datos ahora: la contraseña no se volverá a mostrar.</p>
      <dl class="credenciales">
        <dt>Usuario</dt><dd data-dato="usuario">{datos.usuario}</dd>
        <dt>Contraseña</dt><dd data-dato="clave">{datos.clave}</dd>
      </dl>
      <button class="btn btn-primary" onClick={copiar}>{copiado || 'Copiar datos'}</button>
      <button class="btn" data-act="hecho" onClick={onClose}>Hecho</button>
    </Modal>
  );
}

const PUEDES = {
  owner: 'Puedes hacerlo todo, también nombrar admins.',
  admin: 'Puedes gestionar todas las salas y dar de alta a usuarios.',
  usuario: 'Puedes abrir salas y gestionar las que abras tú.',
  '': 'Esta cuenta está desactivada: puedes jugar, pero no abrir salas.',
};

export function Cuenta({ net, onLogout, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    setBusy(true); setError(''); setOk(false);
    try { await net.cambiarClave(f.actual.value, f.nueva.value); setOk(true); f.reset(); } catch (err) {
      setError(/invalid-credential|wrong-password/.test(err.code || '') ? 'La contraseña actual no es correcta.' : textoError(err));
    }
    setBusy(false);
  };
  return (
    <Modal onClose={onClose}>
      <h2>Mi cuenta</h2>
      <p>{net.nombreCuenta && <b>{net.nombreCuenta} · </b>}{ROLES[net.rol] || 'Sin permisos'}</p>
      <p class="hint">{PUEDES[net.rol]}</p>
      <details class="cambiar-clave">
        <summary>Cambiar contraseña</summary>
        <form onSubmit={submit}>
          <label class="field"><span>Contraseña actual</span><input name="actual" type="password" autocomplete="current-password" required /></label>
          <label class="field"><span>Contraseña nueva (mínimo {MIN_CLAVE} caracteres)</span><input name="nueva" type="password" minLength={MIN_CLAVE} autocomplete="new-password" required /></label>
          <button class="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar contraseña'}</button>
        </form>
      </details>
      {error && <p class="error" role="alert">{error}</p>}
      {ok && <p class="hint" role="status">Contraseña cambiada.</p>}
      <button class="btn" data-act="cerrar-sesion" onClick={onLogout}>Cerrar sesión</button>
    </Modal>
  );
}
