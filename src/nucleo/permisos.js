// Roles y permisos. Aquí solo se decide qué se enseña: quien manda es database.rules.json.
//  owner    members/{uid}, solo se da de alta en la consola de Firebase. Puede todo.
//  admin    usuarios/{uid}.rol = 'admin'. Gestiona todas las salas y a los usuarios normales.
//  usuario  usuarios/{uid}.rol = 'usuario'. Abre salas y gestiona solo las suyas.
//  ''       invitado (sin cuenta) o cuenta desactivada: solo juega.
export const ROLES = { owner: 'Owner', admin: 'Admin', usuario: 'Usuario' };

export const rolDe = (owner, ficha) => (owner ? 'owner' : ficha?.activo === true && (ficha.rol === 'admin' || ficha.rol === 'usuario') ? ficha.rol : '');

export const esAdmin = (net) => net.rol === 'owner' || net.rol === 'admin';
export const puedeAbrir = (net) => !!net.rol;
export const gestiona = (net, room) => esAdmin(net) || (!!net.rol && !!room?.host && room.host === net.uid);

// ¿Puedo cambiar esta ficha? Un admin solo a los usuarios normales; a uno mismo, nadie.
export const puedeEditar = (net, uid, ficha) => uid !== net.uid && (net.rol === 'owner' || (net.rol === 'admin' && ficha?.rol === 'usuario'));
