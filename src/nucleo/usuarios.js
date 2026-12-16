// Altas y cambios de usuarios (owner y admins). La contraseña solo la conoce Firebase Auth: nunca se guarda en la base de datos.
import { cleanName } from './salas.js';

export const MIN_CLAVE = 6; // mínimo de Firebase
const USUARIO_RE = /^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])$/;
const EMAIL_RE = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/;

export const esEmail = (s) => (s || '').includes('@');
export const limpiarUsuario = (s) => (s || '').trim().toLowerCase();

// Devuelve el texto del error o '' si vale
export function errorUsuario(s) {
  const u = limpiarUsuario(s);
  if (esEmail(u)) return EMAIL_RE.test(u) && u.length <= 100 ? '' : 'Ese email no parece correcto.';
  if (u.length < 3 || u.length > 30) return 'El usuario debe tener entre 3 y 30 caracteres.';
  if (!USUARIO_RE.test(u) || u.includes('..')) return 'En el usuario usa solo letras sin tilde ni ñ, números, puntos o guiones (sin espacios).';
  return '';
}

// Contraseña fácil de dictar: sin caracteres que se confundan (0/o, 1/l/i)
const LETRAS = 'abcdefghjkmnpqrstuvwxyz23456789';
export function generarClave() {
  const n = [];
  while (n.length < 12) for (const x of crypto.getRandomValues(new Uint8Array(24))) if (x < 248 && n.length < 12) n.push(LETRAS[x % 31]);
  return [0, 4, 8].map((i) => n.slice(i, i + 4).join('')).join('-');
}

export async function crearUsuario(net, { nombre, usuario, clave, rol }) {
  const n = cleanName(nombre);
  const u = limpiarUsuario(usuario);
  if (!n) throw new Error('Escribe el nombre.');
  const mal = errorUsuario(u);
  if (mal) throw new Error(mal);
  if ((clave || '').length < MIN_CLAVE) throw new Error(`La contraseña debe tener al menos ${MIN_CLAVE} caracteres.`);
  await net.crearCuenta(u, clave, (uid) => net.set(`usuarios/${uid}`, { nombre: n, usuario: u, rol, activo: true, creado: net.stamp(), por: net.uid }));
  return { nombre: n, usuario: u, clave, rol };
}

export const cambiarRol = (net, uid, rol) => net.set(`usuarios/${uid}/rol`, rol);
export const activarUsuario = (net, uid, activo) => net.set(`usuarios/${uid}/activo`, activo);

const ERRORES = {
  'auth/invalid-credential': 'Usuario o contraseña incorrectos.',
  'auth/wrong-password': 'Usuario o contraseña incorrectos.',
  'auth/user-not-found': 'Usuario o contraseña incorrectos.',
  'auth/invalid-email': 'Ese usuario no es válido.',
  'auth/user-disabled': 'Esta cuenta está desactivada.',
  'auth/too-many-requests': 'Demasiados intentos. Espera un poco y vuelve a probar.',
  'auth/network-request-failed': 'Sin conexión. Revisa tu red.',
  'auth/email-already-in-use': 'Ese usuario ya existe. Si está desactivado, actívalo en la lista; si no aparece, elige otro.',
  'auth/weak-password': `Esa contraseña es demasiado fácil. Usa al menos ${MIN_CLAVE} caracteres.`,
  'auth/password-does-not-meet-requirements': 'La contraseña no cumple los requisitos. Prueba con una más larga.',
  'auth/operation-not-allowed': 'Firebase no permite crear cuentas desde la app: hay que activar el registro con email y contraseña en la consola.',
  'auth/admin-restricted-operation': 'Firebase no permite crear cuentas desde la app: hay que activar el registro con email y contraseña en la consola.',
  PERMISSION_DENIED: 'No tienes permiso para hacer esto.',
};
export function textoError(e, porDefecto = 'No se pudo completar. Inténtalo otra vez.') {
  const c = e?.code || '';
  if (ERRORES[c]) return ERRORES[c];
  if (/permission[_ ]denied/i.test(`${c} ${e?.message || ''}`)) return ERRORES.PERMISSION_DENIED;
  return c ? porDefecto : e?.message || porDefecto;
}
