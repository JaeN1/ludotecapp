// Comprueba database.rules.json con el simulador targaryen (sin emulador ni red).
// Ejecutar con: npm run test:rules
const assert = require('assert');
const targaryen = require('targaryen');
const rules = require('../database.rules.json');

const CODE = 'K7M2QX';
const now = 1_800_000_000_000;
const base = {
  rooms: {
    [CODE]: {
      host: 'ana',
      createdAt: now,
      settings: { casual: false, lastChance: false, target: 4 },
      players: {
        ana: { name: 'Ana', team: 'A', joinedAt: now, online: true },
        beto: { name: 'Beto', team: 'B', joinedAt: now + 1, online: true },
      },
      game: 'triangulacion',
      state: { phase: 'guess', turnInsider: 'beto', authority: 'beto', round: 1 },
      public: { 'g1-1-0': { A: 'Rojo' } },
    },
  },
  members: { zoe: 'Zoe' }, // owner (solo se da de alta en la consola)
  usuarios: { ana: { nombre: 'Ana', usuario: 'ana', rol: 'usuario', activo: true, creado: now } }, // ana abrió la sala
  secrets: { [CODE]: { beto: { key: 'g1-1', cards: '1,3,5', choice: 3, clues: { A: 'Rojo', B: 'Cuento', C: 'Bosque' } } } },
};

const db = targaryen.database(rules, base, now);
const as = (uid) => db.as(uid ? { uid, provider: 'anonymous' } : null);
let n = 0;
const ok = (res, msg) => { n++; assert.ok(res.allowed, 'DEBERÍA PERMITIR: ' + msg + '\n' + res.info); };
const no = (res, msg) => { n++; assert.ok(!res.allowed, 'DEBERÍA DENEGAR: ' + msg); };

// Lectura
no(as(null).read(`/rooms/${CODE}`), 'sin autenticar no lee salas');
ok(as('zoe').read(`/rooms/${CODE}`), 'cualquiera autenticado con el código lee la sala');
ok(as('carla').read('/rooms'), 'cualquiera con sesión ve las salas abiertas (para sentarse)');
no(as(null).read('/rooms'), 'sin sesión no se ven las salas');
ok(as('beto').read(`/secrets/${CODE}/beto`), 'el Insider lee sus secretos');
no(as('ana').read(`/secrets/${CODE}/beto`), 'otro jugador NO lee los secretos del Insider');
no(as('ana').read(`/secrets/${CODE}`), 'nadie lee todos los secretos de la sala');

// Crear sala
const NEW = 'ABCDEF';
ok(as('zoe').write(`/rooms/${NEW}/host`, 'zoe'), 'un socio crea una sala libre');
no(as('carla').write(`/rooms/${NEW}/host`, 'carla'), 'quien no es socio NO crea salas');
ok(as('zoe').read('/members/zoe'), 'un socio comprueba que es socio');
no(as('carla').read('/members/zoe'), 'nadie lee la ficha de otro socio');
no(as('carla').write('/members/carla', 'Carla'), 'nadie se da de alta como socio desde la app');
no(as('zoe').write(`/rooms/${NEW}/host`, 'otro'), 'no se crea a nombre de otro');
no(as('zoe').write(`/rooms/${CODE}/host`, 'zoe'), 'no se roba una sala existente');
no(as('zoe').write('/rooms/abc123/host', 'zoe'), 'código con formato inválido');
no(as('zoe').write('/rooms/ABCDE0/host', 'zoe'), 'código con caracteres ambiguos');
const created = as('zoe').write(`/rooms/${NEW}/host`, 'zoe').newDatabase.as({ uid: 'zoe' });
ok(created.update('/', {
  [`rooms/${NEW}/createdAt`]: now,
  [`rooms/${NEW}/players/zoe`]: { name: 'Zoe', team: 'A', joinedAt: now, online: true },
  [`rooms/${NEW}/game`]: 'triangulacion',
  [`rooms/${NEW}/settings`]: { casual: false, lastChance: false, target: 4 },
  [`rooms/${NEW}/state`]: { phase: 'lobby' },
}), 'el anfitrión inicializa la sala en una sola escritura');

// Jugadores
ok(as('carla').write(`/rooms/${CODE}/players/carla`, { name: 'Carla', team: 'A', joinedAt: now, online: true }), 'unirse');
no(as('carla').write(`/rooms/${CODE}/players/ana`, { name: 'X', team: 'A', joinedAt: now }), 'no se edita a otro jugador');
no(as('carla').write(`/rooms/${CODE}/players/carla`, { name: 'Carla', team: '', joinedAt: now }), 'asiento vacío');
no(as('carla').write(`/rooms/${CODE}/players/carla`, { name: 'x'.repeat(21), team: 'A', joinedAt: now }), 'nombre demasiado largo');
no(as('carla').write('/rooms/QQQQQQ/players/carla', { name: 'C', team: 'A', joinedAt: now }), 'no se une a una sala inexistente');
ok(as('ana').update(`/rooms/${CODE}/players/ana`, { online: false }), 'marcar desconectado');
no(as('carla').update(`/rooms/${CODE}/players/carla`, { online: false }), 'no se crea un jugador fantasma solo con online');
ok(as('ana').write(`/rooms/${CODE}/players/ana`, null), 'salir de la sala');

// Opciones
ok(as('ana').write(`/rooms/${CODE}/settings/target`, 3), 'el anfitrión cambia opciones');
no(as('beto').write(`/rooms/${CODE}/settings/target`, 3), 'otro jugador no cambia opciones');
no(as('ana').write(`/rooms/${CODE}/settings/target`, { x: 1 }), 'opción con valor no válido');
no(as('beto').write(`/rooms/${CODE}/game`, 'otro'), 'nadie cambia el juego de una sala');

// Estado de la partida
ok(as('ana').write(`/rooms/${CODE}/state`, { phase: 'guess', turnInsider: 'beto', request: { letter: 'B', by: 'ana' } }), 'un jugador actualiza el estado');
no(as('carla').write(`/rooms/${CODE}/state`, { phase: 'lobby' }), 'alguien de fuera no toca el estado');

// Pistas destapadas: solo el Insider del turno
ok(as('beto').write(`/rooms/${CODE}/public/g1-1-0/B`, 'Cuento'), 'la autoridad del turno (el Insider) publica una pista');
no(as('ana').write(`/rooms/${CODE}/public/g1-1-0/B`, 'Falsa'), 'otro jugador no publica');
no(as('beto').write(`/rooms/${CODE}/public/g1-1-0/B`, { x: 1 }), 'solo textos');

// Secretos
ok(as('beto').write(`/secrets/${CODE}/beto/clues`, { A: '1', B: '2', C: '3' }), 'el Insider guarda sus pistas');
no(as('ana').write(`/secrets/${CODE}/beto/clues`, { A: 'x' }), 'nadie escribe los secretos de otro');

// Panel de la biblioteca (socios)
ok(as('zoe').read('/rooms'), 'un socio ve todas las salas');
ok(as('zoe').write(`/rooms/${CODE}`, null), 'un socio cierra una sala');
ok(as('zoe').write(`/secrets/${CODE}`, null), 'un socio borra los secretos de una sala cerrada');
no(as('beto').write(`/rooms/${CODE}`, null), 'un jugador normal no cierra la sala');
no(as('zoe').write(`/rooms/${CODE}`, { host: 'zoe' }), 'el permiso de socio solo sirve para borrar la sala, no para reescribirla');
no(as('zoe').read(`/secrets/${CODE}/beto`), 'un socio tampoco lee las pistas ocultas');
ok(as('zoe').update('/', {
  [`rooms/${CODE}/players/beto`]: null,
  [`rooms/${CODE}/banned/beto`]: true,
  [`rooms/${CODE}/state`]: { phase: 'write', round: 1 },
}), 'un socio expulsa a un jugador y reinicia la ronda');
no(as('beto').write(`/rooms/${CODE}/banned/ana`, true), 'un jugador normal no expulsa');
no(as('beto').write(`/rooms/${CODE}/players/ana`, null), 'un jugador normal no saca a otro');
const banned = as('zoe').write(`/rooms/${CODE}/banned/beto`, true).newDatabase.as({ uid: 'beto' });
no(banned.write(`/rooms/${CODE}/players/beto`, { name: 'Beto', team: 'B', joinedAt: now }), 'un expulsado no puede volver a entrar');

// Presencia en la biblioteca
ok(as('carla').write('/lobby/carla', { name: 'Carla', status: 'espera', at: now }), 'aparecer como conectado');
ok(as('carla').read('/lobby'), 'ver quién está conectado');
no(as(null).read('/lobby'), 'sin sesión no se ve quién está');
no(as('carla').write('/lobby/ana', { name: 'Falsa' }), 'no se suplanta a otro');
no(as('carla').write('/lobby/carla', { name: '' }), 'nombre vacío');
no(as('carla').write('/lobby/carla', { name: 'C', admin: true }), 'campos inventados');
ok(as('zoe').write('/lobby/carla', null), 'un socio puede quitar a alguien de la lista');

// Pantallas (dispositivos de visualización)
ok(as('tv').write(`/rooms/${CODE}/screens/tv`, { name: 'TV salón', approved: false, at: now }), 'una pantalla pide entrar');
no(as('tv').write(`/rooms/${CODE}/screens/tv`, { name: 'TV salón', approved: true, at: now }), 'una pantalla no se aprueba a sí misma');
no(as('tv').write(`/rooms/${CODE}/screens/otra`, { name: 'X', approved: false }), 'no se registra otra pantalla ajena');
ok(as('zoe').write(`/rooms/${CODE}/screens/tv`, { name: 'TV salón', approved: true }), 'un socio aprueba la pantalla');
no(as('beto').write(`/rooms/${CODE}/screens/tv`, { name: 'TV salón', approved: true }), 'un jugador normal no aprueba pantallas');
ok(as('zoe').update('/', { [`rooms/${CODE}/players/beto`]: null, [`rooms/${CODE}/screens/beto`]: { name: 'Beto', approved: true } }), 'un socio convierte a un jugador en pantalla');
ok(as('zoe').write(`/rooms/${CODE}/screens/tv`, null), 'un socio quita una pantalla');
ok(as('tv').write(`/rooms/${CODE}/screens/tv`, null), 'una pantalla deja de serlo ella misma (botón «Salir»)');
no(as('beto').write(`/rooms/${CODE}/screens/tv`, null), 'un jugador normal no quita pantallas ajenas');

// ---------- Artista falso: reparto de cartas secretas y trazos ----------
const AF = 'P4RT3S';
const af = targaryen.database(rules, {
  rooms: {
    [AF]: {
      host: 'zoe', createdAt: now, game: 'artista-falso',
      players: {
        ana: { name: 'Ana', team: 'J', joinedAt: now }, beto: { name: 'Beto', team: 'J', joinedAt: now + 1 },
        carla: { name: 'Carla', team: 'J', joinedAt: now + 2 }, dani: { name: 'Dani', team: 'J', joinedAt: now + 3 },
      },
      state: { phase: 'draw', qm: 'ana', dealer: 'ana', order: 'beto,carla,dani', turn: 'carla', turnIdx: 1 },
    },
  },
  members: { zoe: 'Zoe' },
  jugadas: { [AF]: { 'g-1-0': { t0: '0abcd' } } },
}, now);
const af_ = (uid) => af.as({ uid, provider: 'anonymous' });
ok(af_('ana').write(`/secrets/${AF}/beto`, { key: 'g-1-0', role: 'artist', title: 'León' }), 'quien reparte (el Maestro) escribe la carta de cada artista');
no(af_('ana').read(`/secrets/${AF}/beto`), 'quien reparte no puede leer después la carta de otro');
no(af_('beto').write(`/secrets/${AF}/carla`, { key: 'g-1-0', role: 'fake' }), 'un artista no escribe la carta de otro');
ok(af_('carla').write(`/jugadas/${AF}/g-1-0/t1`, '1abcd'), 'quien tiene el turno guarda su trazo');
no(af_('dani').write(`/jugadas/${AF}/g-1-0/t1`, '1abcd'), 'quien no tiene el turno no dibuja');
no(af_('carla').write(`/jugadas/${AF}/g-1-0/t0`, '1abcd'), 'no se sobrescribe un trazo ya hecho');
no(af_('carla').write(`/jugadas/${AF}/g-1-0/t2`, 'x'.repeat(8001)), 'trazo demasiado largo');
no(af_('carla').write(`/jugadas/${AF}/g-1-0/otra`, '1abcd'), 'clave de trazo inválida');
ok(af_('carla').write(`/jugadas/${AF}/live`, 'g-1-0|t1|1abcd'), 'quien tiene el turno enseña su trazo en directo');
no(af_('beto').write(`/jugadas/${AF}/live`, 'g-1-0|t1|1abcd'), 'otro no pinta en directo');
ok(af_('beto').read(`/jugadas/${AF}`), 'todos ven el cuadro');
ok(af_('zoe').write(`/jugadas/${AF}`, null), 'un socio borra los trazos al cerrar la sala');
no(af_('beto').write(`/jugadas/${AF}`, null), 'un jugador no borra el cuadro');

// Dibujo telefónico: cada jugador escribe sus páginas a la vez que los demás (sin turno), solo las suyas
ok(af_('beto').write(`/jugadas/${AF}/dt/beto/g1x2-3`, '0abcd|1efgh'), 'un jugador entrega su página');
ok(af_('beto').write(`/jugadas/${AF}/dt/beto/g1x2-3`, '0abcd'), 'y la puede volver a enviar (reintento)');
ok(af_('dani').write(`/jugadas/${AF}/dt/dani/g1x2-3`, 'Un gato'), 'otro a la vez, sin turno');
no(af_('beto').write(`/jugadas/${AF}/dt/carla/g1x2-3`, '0abcd'), 'nadie escribe páginas de otro');
no(af_('zoe').write(`/jugadas/${AF}/dt/zoe/g1x2-3`, '0abcd'), 'quien no está sentado no escribe');
no(af_('beto').write(`/jugadas/${AF}/dt/beto/g1x2-3`, 'x'.repeat(40001)), 'página demasiado larga');
no(af_('beto').write(`/jugadas/${AF}/dt/beto/G1/x`, '0abcd'), 'clave de página inválida');
no(af_('beto').write(`/jugadas/${AF}/dt/beto/g1x2-3`, 42), 'una página es texto');
ok(af_('carla').read(`/jugadas/${AF}/dt`), 'todos ven los cuadernos (galería)');

// Wavelength: el dial compartido se escribe como hijo de state; el objetivo, en el secreto del Psíquico
ok(as('ana').write(`/rooms/${CODE}/state/dial`, 42.5), 'un jugador mueve el dial compartido');
no(as('carla').write(`/rooms/${CODE}/state/dial`, 42.5), 'quien no está sentado no mueve el dial');
ok(as('ana').write(`/secrets/${CODE}/ana`, { key: 'g-1', objetivo: 37.2 }), 'el Psíquico guarda su objetivo');
no(as('beto').read(`/secrets/${CODE}/ana`), 'nadie más lee el objetivo');

// Secret Hitler: la tele (que no está sentada) hace de máster: escribe las cartas de todos,
// guarda sus datos privados y publica sus respuestas; no puede tocar el estado
const SH = 'SHSHSH';
const sh = targaryen.database(rules, {
  rooms: {
    [SH]: {
      host: 'zoe', game: 'secret-hitler',
      players: {
        ana: { name: 'Ana', team: 'J', joinedAt: now }, beto: { name: 'Beto', team: 'J', joinedAt: now + 1 },
      },
      screens: { tele: { name: 'Tele', approved: true } },
      state: { phase: 'nominar', gameId: 'g7', dealer: 'tele', authority: 'tele', order: 'ana,beto' },
    },
  },
  members: { zoe: 'Zoe' },
}, now);
const sh_ = (uid) => sh.as({ uid, provider: 'anonymous' });
ok(sh_('tele').write(`/secrets/${SH}/ana/carta`, { gk: 'g7', rol: 'F', equipo: 'beto:H' }), 'la tele máster escribe la carta de identidad');
ok(sh_('tele').write(`/secrets/${SH}/beto/mano`, { gk: 'g7', n: 3, cartas: 'FFL' }), 'la tele máster da las políticas al presidente');
ok(sh_('tele').write(`/secrets/${SH}/tele/m`, { gk: 'g7', roles: 'FH', mazo: 'LFF' }), 'la tele guarda roles y mazo en su zona privada');
ok(sh_('tele').read(`/secrets/${SH}/tele`), 'la tele relee sus datos al recargar');
no(sh_('ana').read(`/secrets/${SH}/tele`), 'un jugador no lee los datos del máster');
no(sh_('ana').read(`/secrets/${SH}/beto`), 'un jugador no lee las políticas de otro');
no(sh_('ana').write(`/secrets/${SH}/beto/mano`, { gk: 'g7', n: 3, cartas: 'LLL' }), 'un jugador no cambia las políticas de otro');
ok(sh_('tele').write(`/rooms/${SH}/public/g7/r3`, 'H'), 'la tele máster publica sus respuestas');
ok(sh_('tele').write(`/rooms/${SH}/public/g7/roles`, 'FH'), 'y los roles al final');
no(sh_('ana').write(`/rooms/${SH}/public/g7/r3`, 'H'), 'un jugador no se inventa respuestas del máster');
no(sh_('tele').write(`/rooms/${SH}/state/phase`, 'gameEnd'), 'la tele no toca el estado: lo aplican los móviles');
ok(sh_('ana').write(`/rooms/${SH}/state/phase`, 'votar'), 'los móviles aplican el estado');
// Musiquilla: una pantalla activa se apunta ella misma como aparato de la música (solo cambia su nombre)
ok(sh_('tele').write(`/rooms/${SH}/screens/tele/name`, '🎵 Música'), 'una pantalla activa se apunta como aparato de la música');
no(sh_('ana').write(`/rooms/${SH}/screens/tele/name`, '🎵 Música'), 'un jugador no cambia el nombre de una pantalla');

// ---------- Cambiar de juego sin cerrar la sala ----------
const CJ = 'C4MB10';
const cj = (phase) => targaryen.database(rules, {
  rooms: { [CJ]: { host: 'zoe', game: 'triangulacion', createdAt: now, settings: { casual: false },
    players: { ana: { name: 'Ana', team: 'A', joinedAt: now } }, state: { phase } } },
  members: { zoe: 'Zoe', yago: 'Yago' },
  secrets: { [CJ]: { ana: { key: 'x' } } },
}, now);
const cj_ = (phase, uid) => cj(phase).as({ uid, provider: 'anonymous' });
const cambio = (f) => ({ [`rooms/${CJ}/game`]: 'secret-hitler', [`rooms/${CJ}/settings`]: null, [`rooms/${CJ}/state`]: { phase: 'lobby' }, [`secrets/${CJ}`]: null, ...f });
ok(cj_('lobby', 'zoe').update('/', cambio()), 'quien abrió la sala cambia de juego en la sala de espera');
ok(cj_('lobby', 'yago').update('/', cambio()), 'otro socio también puede cambiar de juego');
no(cj_('guess', 'zoe').update('/', cambio()), 'con una partida en marcha no se cambia de juego');
no(cj_('lobby', 'ana').update('/', cambio()), 'un jugador no cambia el juego');
no(cj_('lobby', 'zoe').write(`/rooms/${CJ}/game`, 'x'.repeat(31)), 'nombre de juego demasiado largo');
ok(cj_('lobby', 'yago').write(`/rooms/${CJ}/settings/casual`, true), 'un socio ajusta las opciones');
no(cj_('lobby', 'ana').write(`/rooms/${CJ}/settings/casual`, true), 'un jugador no toca las opciones');
ok(cj_('lobby', 'ana').write(`/rooms/${CJ}/players/ana/team`, 'J'), 'cada jugador se recoloca en el juego nuevo');

// Emparejar una tele con un código de 4 letras (#/tv)
const em = targaryen.database(rules, {
  rooms: { [CODE]: base.rooms[CODE] },
  members: { zoe: 'Zoe' },
  emparejar: { WXYZ: { uid: 'tele2', name: 'Tele', at: now } },
}, now);
const em_ = (uid) => em.as({ uid, provider: 'anonymous' });
const tele = (uid) => ({ uid, name: 'Tele', at: now });
ok(em_('tele1').write('/emparejar/ABCD', tele('tele1')), 'una tele reserva un código libre');
no(em_('tele1').write('/emparejar/WXYZ', tele('tele1')), 'no se quita el código a otra tele');
no(em_('tele1').write('/emparejar/ABCD', tele('otra')), 'no se reserva un código a nombre de otro');
no(em_('tele1').write('/emparejar/ABC0', tele('tele1')), 'código con caracteres ambiguos');
no(em_('tele1').write('/emparejar/ABCDE', tele('tele1')), 'código de más de 4');
no(em_('tele1').write('/emparejar/ABCD', { ...tele('tele1'), extra: 1 }), 'sin campos extra');
ok(em_('tele2').write('/emparejar/WXYZ', null), 'la tele suelta su código');
no(em_('carla').write('/emparejar/WXYZ', null), 'otro jugador no borra el código de una tele');
ok(em_('carla').read('/emparejar/WXYZ'), 'con sesión se lee un código concreto');
no(em_('carla').read('/emparejar'), 'nadie lista todos los códigos');
ok(em_('zoe').update('/', {
  [`rooms/${CODE}/screens/tele2`]: { name: 'Tele', approved: true, at: now },
  'emparejar/WXYZ': null,
}), 'un socio conecta la tele a la sala con su código');
no(em_('carla').update('/', {
  [`rooms/${CODE}/screens/tele2`]: { name: 'Tele', approved: true, at: now },
  'emparejar/WXYZ': null,
}), 'quien no es socio no conecta teles');

// ---------- Roles: owner (members), admin y usuario (usuarios) ----------
const US = 'R0LES2'.replace('0', 'A'); // sala de uma (usuaria)
const OT = 'OTRA22'.replace('O', 'Q'); // sala de otra persona
const ficha = (nombre, rol, activo = true) => ({ nombre, usuario: nombre.toLowerCase(), rol, activo, creado: now, por: 'zoe' });
const sala = (host) => ({
  host, game: 'triangulacion', createdAt: now, settings: { casual: false }, state: { phase: 'lobby' },
  players: { beto: { name: 'Beto', team: 'A', joinedAt: now } }, screens: { tv: { name: 'TV', approved: false } },
});
const ro = targaryen.database(rules, {
  rooms: { [US]: sala('uma'), [OT]: sala('zoe'), BAJAS2: sala('baja') },
  members: { zoe: 'Zoe' },
  usuarios: { adan: ficha('Adan', 'admin'), alba: ficha('Alba', 'admin'), uma: ficha('Uma', 'usuario'), ugo: ficha('Ugo', 'usuario'), baja: ficha('Baja', 'usuario', false), exad: ficha('Exad', 'admin', false) },
  secrets: { [US]: { beto: { key: 'x' } }, [OT]: { beto: { key: 'x' } } },
  jugadas: { [US]: { g: { t0: 'a' } }, [OT]: { g: { t0: 'a' } } },
  emparejar: { WXYZ: { uid: 'tele2', name: 'Tele', at: now } },
}, now);
const ro_ = (uid) => ro.as(uid ? { uid, provider: 'password' } : null);

// Abrir salas
ok(ro_('adan').write(`/rooms/${NEW}/host`, 'adan'), 'un admin abre salas');
ok(ro_('uma').write(`/rooms/${NEW}/host`, 'uma'), 'un usuario abre salas');
no(ro_('baja').write(`/rooms/${NEW}/host`, 'baja'), 'un usuario desactivado no abre salas');
no(ro_('exad').write(`/rooms/${NEW}/host`, 'exad'), 'un admin desactivado no abre salas');
no(ro_('beto').write(`/rooms/${NEW}/host`, 'beto'), 'un invitado no abre salas');
no(ro_('cuentasuelta').write(`/rooms/${NEW}/host`, 'cuentasuelta'), 'una cuenta que no ha dado de alta nadie no abre salas');

// Gestionar salas: el usuario solo la suya; owner y admin, todas
const gestion = (code) => [
  ['cerrar la sala', { [`rooms/${code}`]: null, [`secrets/${code}`]: null }],
  ['borrar los trazos', { [`jugadas/${code}`]: null }],
  ['cambiar de juego', { [`rooms/${code}/game`]: 'the-mind', [`rooms/${code}/settings`]: { x: true }, [`rooms/${code}/state`]: { phase: 'lobby' }, [`secrets/${code}`]: null }],
  ['cambiar opciones', { [`rooms/${code}/settings/casual`]: true }],
  ['expulsar', { [`rooms/${code}/players/beto`]: null, [`rooms/${code}/banned/beto`]: true }],
  ['lanzar', { [`rooms/${code}/state`]: { phase: 'write' } }],
  ['activar una pantalla', { [`rooms/${code}/screens/tv/approved`]: true }],
  ['emparejar la tele', { [`rooms/${code}/screens/tele2`]: { name: 'Tele', approved: true, at: now }, 'emparejar/WXYZ': null }],
  ['convertir en pantalla', { [`rooms/${code}/players/beto`]: null, [`rooms/${code}/screens/beto`]: { name: 'Beto', approved: true } }],
];
for (const [que, cambios] of gestion(US)) {
  for (const u of ['zoe', 'adan', 'uma']) ok(ro_(u).update('/', cambios), `${u}: ${que} en la sala de uma`);
  for (const u of ['ugo', 'baja', 'exad', 'invitado']) no(ro_(u).update('/', cambios), `${u}: ${que} en la sala de uma`);
}
for (const [que, cambios] of gestion(OT)) {
  ok(ro_('adan').update('/', cambios), `admin: ${que} en una sala ajena`);
  no(ro_('uma').update('/', cambios), `usuario: ${que} en una sala ajena`);
}
for (const [que, cambios] of gestion('BAJAS2').filter(([q]) => q !== 'borrar los trazos')) no(ro_('baja').update('/', cambios), `desactivado: ${que} en la sala que abrió antes`);
ok(ro_('adan').write('/lobby/uma', null), 'un admin quita a alguien de conectados');
no(ro_('uma').write('/lobby/adan', null), 'un usuario no quita a nadie de conectados');

// Ver la lista
ok(ro_('zoe').read('/usuarios'), 'el owner ve los usuarios');
ok(ro_('adan').read('/usuarios'), 'un admin ve los usuarios');
no(ro_('uma').read('/usuarios'), 'un usuario no ve la lista');
ok(ro_('uma').read('/usuarios/uma'), 'un usuario lee su propia ficha');
no(ro_('uma').read('/usuarios/adan'), 'un usuario no lee la ficha de otro');
no(ro_('exad').read('/usuarios'), 'un admin desactivado no ve la lista');
no(ro_(null).read('/usuarios'), 'sin sesión no se ve la lista');

// Altas
ok(ro_('zoe').write('/usuarios/n1', ficha('Nuevo', 'usuario')), 'el owner crea usuarios');
ok(ro_('zoe').write('/usuarios/n1', ficha('Nuevo', 'admin')), 'el owner crea admins');
ok(ro_('adan').write('/usuarios/n1', ficha('Nuevo', 'usuario')), 'un admin crea usuarios');
no(ro_('adan').write('/usuarios/n1', ficha('Nuevo', 'admin')), 'un admin no crea admins');
no(ro_('uma').write('/usuarios/n1', ficha('Nuevo', 'usuario')), 'un usuario no crea usuarios');
no(ro_('intruso').write('/usuarios/intruso', ficha('Intruso', 'usuario')), 'nadie se da de alta a sí mismo');
no(ro_('zoe').write('/usuarios/n1', ficha('Nuevo', 'owner')), 'el rol owner no se da desde la app');
no(ro_('zoe').write('/usuarios/n1', { nombre: 'Nuevo', rol: 'usuario', activo: true }), 'ficha incompleta');
no(ro_('zoe').write('/usuarios/n1', { ...ficha('Nuevo', 'usuario'), clave: 'x' }), 'campos inventados (nunca se guarda la contraseña)');

// Cambiar roles y desactivar
ok(ro_('zoe').write('/usuarios/uma/rol', 'admin'), 'el owner nombra admin');
ok(ro_('zoe').write('/usuarios/adan/rol', 'usuario'), 'el owner quita un admin');
ok(ro_('zoe').write('/usuarios/adan/activo', false), 'el owner desactiva a un admin');
ok(ro_('adan').write('/usuarios/uma/activo', false), 'un admin desactiva a un usuario');
ok(ro_('adan').write('/usuarios/baja/activo', true), 'un admin reactiva a un usuario');
no(ro_('adan').write('/usuarios/uma/rol', 'admin'), 'un admin no nombra admins');
no(ro_('adan').write('/usuarios/alba/activo', false), 'un admin no desactiva a otro admin');
no(ro_('adan').write('/usuarios/alba/rol', 'usuario'), 'un admin no degrada a otro admin');
no(ro_('adan').write('/usuarios/uma', null), 'un admin no borra fichas');
no(ro_('uma').write('/usuarios/uma/rol', 'admin'), 'un usuario no se sube el rol');
no(ro_('baja').write('/usuarios/baja/activo', true), 'un desactivado no se reactiva');
no(ro_('exad').write('/usuarios/exad/activo', true), 'un admin desactivado no se reactiva');
no(ro_('exad').write('/usuarios/uma/activo', false), 'un admin desactivado no gestiona usuarios');
for (const u of ['adan', 'uma']) {
  no(ro_(u).write('/members/zoe', null), `${u} no quita al owner`);
  no(ro_(u).write(`/members/${u}`, 'Yo'), `${u} no se hace owner`);
}
no(ro_('zoe').write('/members/adan', 'Adan'), 'ni siquiera el owner crea otro owner desde la app');

console.log(`Reglas OK: ${n} comprobaciones`);
