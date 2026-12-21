// Preguntas de Smart10: propias, escritas para LudotecAPP. Solo datos que no cambian con el tiempo.
// Para añadir una, basta una línea del tipo que toque (siempre 10 respuestas; el id no se repite ni se cambia):
//   V verdadero/falso: [verdaderas], [falsas]          O orden: las 10, de la 1.ª a la 10.ª
//   N número, S siglo, D década, C color: 'texto|valor'   A abierta: 'texto|respuesta|otra forma válida|…'
// Las de número y las abiertas se dicen en voz alta y las juzga la mesa; las otras formas válidas se enseñan al destapar.
// Las respuestas se barajan solas (siempre igual para todos los móviles).

export const TIPOS = {
  vf: { nombre: 'Verdadero o falso', color: '#ff9326', ayuda: 'Elige solo las verdaderas' },
  numero: { nombre: 'Número', color: '#ffd640', ayuda: 'Di el número exacto' },
  orden: { nombre: 'Orden', color: '#4cc76a', ayuda: 'Di en qué puesto va' },
  siglo: { nombre: 'Siglo', color: '#7c8cff', ayuda: 'Di el siglo' },
  decada: { nombre: 'Década', color: '#7c8cff', ayuda: 'Di la década' },
  color: { nombre: 'Color', color: '#ff5fb0', ayuda: 'Di el color' },
  abierta: { nombre: 'Abierta', color: '#45c1f5', ayuda: 'Di la palabra o el nombre' },
};

export const COLORES = {
  rojo: '#e5383b', naranja: '#ff8c1a', amarillo: '#ffd60a', verde: '#2fb457', azul: '#2f7de1', morado: '#8e44ad',
  rosa: '#ff7eb6', marrón: '#8b5a2b', negro: '#111111', gris: '#8d8d8d', blanco: '#ffffff',
};

const semilla = (t) => [...t].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
function barajar(id, lista) {
  const l = [...lista];
  let h = semilla(id);
  for (let i = l.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((h / 4294967296) * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}
const hacer = (tipo, id, pregunta, respuestas) => ({ id, tipo, pregunta, respuestas: barajar(id, respuestas) });
const par = (x) => x.split('|');
const V = (id, q, si, no) => hacer('vf', id, q, [...si.map((t) => ({ t, v: true })), ...no.map((t) => ({ t, v: false }))]);
const O = (id, q, l) => hacer('orden', id, q, l.map((t, i) => ({ t, v: i + 1 })));
const N = (id, q, l) => hacer('numero', id, q, l.map((x) => { const [t, v] = par(x); return { t, v: Number(v) }; }));
const S = (id, q, l) => hacer('siglo', id, q, l.map((x) => { const [t, v] = par(x); return { t, v }; }));
const D = (id, q, l) => hacer('decada', id, q, l.map((x) => { const [t, v] = par(x); return { t, v: Number(v) }; }));
const C = (id, q, l) => hacer('color', id, q, l.map((x) => { const [t, v] = par(x); return { t, v }; }));
const A = (id, q, l) => hacer('abierta', id, q, l.map((x) => { const [t, v, ...alt] = par(x); return { t, v, alt }; }));

export const PREGUNTAS = [
  // ---------- Verdadero o falso ----------
  V('capitales', '¿Qué ciudades son la capital de su país?', ['Liubliana', 'Ottawa', 'Canberra', 'Wellington', 'Berna', 'Ankara'], ['Sídney', 'Estambul', 'Zúrich', 'Toronto']),
  V('mediterraneo', '¿Qué países tienen costa en el Mediterráneo?', ['Argelia', 'Croacia', 'Egipto', 'Albania', 'Líbano', 'Eslovenia'], ['Portugal', 'Bulgaria', 'Jordania', 'Serbia']),
  V('sin-mar', '¿Qué países no tienen salida al mar?', ['Bolivia', 'Paraguay', 'Suiza', 'Mongolia', 'Nepal', 'Austria', 'Chad'], ['Ecuador', 'Uruguay', 'Bélgica']),
  V('elementos', '¿Cuáles son elementos químicos?', ['Helio', 'Cobalto', 'Selenio', 'Kriptón', 'Wolframio'], ['Bronce', 'Acero', 'Latón', 'Amoniaco', 'Vibranio']),
  V('shakespeare', '¿Qué obras escribió Shakespeare?', ['Hamlet', 'Macbeth', 'Otelo', 'La tempestad', 'El rey Lear', 'Noche de reyes'], ['Fausto', 'Don Juan Tenorio', 'Cyrano de Bergerac', 'Tartufo']),
  V('spielberg', '¿Qué películas dirigió Steven Spielberg?', ['Tiburón', 'E. T.', 'Parque Jurásico', 'La lista de Schindler', 'Atrápame si puedes', 'La terminal'], ['Regreso al futuro', 'Titanic', 'Gremlins', 'Los Goonies']),
  V('pixar', '¿Qué películas son de Pixar?', ['Buscando a Nemo', 'Up', 'Ratatouille', 'Coco', 'Cars', 'WALL·E', 'Luca'], ['Shrek', 'Ice Age', 'Frozen']),
  V('andalucia', '¿Cuáles son provincias andaluzas?', ['Huelva', 'Jaén', 'Almería', 'Cádiz', 'Córdoba'], ['Badajoz', 'Murcia', 'Ciudad Real', 'Ceuta', 'Albacete']),
  V('mamiferos', '¿Qué animales son mamíferos?', ['Delfín', 'Murciélago', 'Ornitorrinco', 'Orca', 'Canguro', 'Erizo'], ['Pingüino', 'Iguana', 'Tiburón ballena', 'Avestruz']),
  V('huevos', '¿Qué animales ponen huevos?', ['Ornitorrinco', 'Cocodrilo', 'Pulpo', 'Equidna', 'Tortuga', 'Pingüino', 'Rana'], ['Delfín', 'Murciélago', 'Koala']),
  V('primos', '¿Qué números son primos?', ['2', '17', '29', '53', '97'], ['1', '51', '57', '87', '91']),
  V('knizia', '¿Qué juegos de mesa son de Reiner Knizia?', ['Tigris y Éufrates', 'Exploradores (Lost Cities)', 'Samurai', 'Ra', 'Modern Art', 'Medici'], ['Catan', 'Carcassonne', 'Agricola', 'Azul']),
  V('con-dados', '¿En qué juegos de mesa se tiran dados (juego base)?', ['Catan', 'Monopoly', 'Parchís', 'Risk', 'Backgammon'], ['Carcassonne', 'Ajedrez', 'Código Secreto', 'Dixit', '¡Aventureros al tren!']),
  V('cuerda', '¿Cuáles son instrumentos de cuerda?', ['Violonchelo', 'Arpa', 'Laúd', 'Banjo', 'Ukelele', 'Contrabajo'], ['Oboe', 'Fagot', 'Trombón', 'Clarinete']),
  V('viento-madera', '¿Cuáles son instrumentos de viento madera?', ['Flauta travesera', 'Oboe', 'Fagot', 'Clarinete', 'Saxofón'], ['Trompeta', 'Trombón', 'Tuba', 'Trompa', 'Corneta']),
  V('mundial-futbol', '¿Qué selecciones ganaron algún Mundial masculino de fútbol antes de 2026?', ['Uruguay', 'Italia', 'Inglaterra', 'Francia', 'España', 'Argentina'], ['Países Bajos', 'Portugal', 'Hungría', 'Suecia']),
  V('sedes-olimpicas', '¿Qué ciudades han sido sede de unos Juegos Olímpicos de verano?', ['Barcelona', 'Múnich', 'Montreal', 'Seúl', 'Helsinki', 'Ciudad de México', 'Estocolmo'], ['Madrid', 'Estambul', 'Milán']),
  V('lunas-jupiter', '¿Cuáles son lunas de Júpiter?', ['Ío', 'Europa', 'Ganímedes', 'Calisto', 'Amaltea'], ['Titán', 'Fobos', 'Tritón', 'Encélado', 'Caronte']),
  V('huesos-brazo', '¿Qué huesos están en el brazo, el antebrazo o la mano?', ['Húmero', 'Radio', 'Cúbito', 'Metacarpianos'], ['Tibia', 'Peroné', 'Rótula', 'Fémur', 'Astrágalo', 'Calcáneo']),
  V('tildes', 'Están escritas sin tilde. ¿Cuáles deberían llevarla?', ['examenes', 'arbol', 'heroe', 'raiz', 'camion'], ['examen', 'fue', 'ti', 'imagen', 'joven']),
  V('haches', '¿Qué palabras empiezan por hache?', ['_ueso', '_ormiga', '_ilo', '_uérfano', '_ermético'], ['_orfandad', '_oquedad', '_óseo', '_ermita', '_óvalo']),
  V('nobel-literatura', '¿Quiénes ganaron el Nobel de Literatura?', ['Gabriel García Márquez', 'Camilo José Cela', 'Ernest Hemingway', 'Pablo Neruda', 'Bob Dylan', 'Gabriela Mistral', 'Winston Churchill'], ['Jorge Luis Borges', 'Federico García Lorca', 'James Joyce']),
  V('cervantes', '¿Qué obras son de Cervantes?', ['La Galatea', 'Novelas ejemplares', 'Persiles y Sigismunda', 'Viaje del Parnaso', 'El cerco de Numancia'], ['La Celestina', 'Lazarillo de Tormes', 'El Buscón', 'Fuenteovejuna', 'La vida es sueño']),
  V('velazquez', '¿Qué cuadros pintó Velázquez?', ['Las meninas', 'La rendición de Breda', 'Las hilanderas', 'La fragua de Vulcano', 'Los borrachos'], ['La maja desnuda', 'Guernica', 'El jardín de las delicias', 'El caballero de la mano en el pecho', 'Saturno devorando a su hijo']),
  V('van-gogh', '¿Qué cuadros pintó Van Gogh?', ['Los girasoles', 'La noche estrellada', 'Los comedores de patatas', 'El dormitorio en Arlés', 'Almendro en flor'], ['El grito', 'Impresión, sol naciente', 'El beso', 'La persistencia de la memoria', 'Nenúfares']),
  V('volante-derecha', '¿En qué países se conduce por la izquierda?', ['Japón', 'Australia', 'India', 'Irlanda', 'Malta', 'Sudáfrica', 'Tailandia'], ['Islandia', 'Argentina', 'China']),
  V('espanol-oficial', '¿En qué países es oficial el español?', ['Guinea Ecuatorial', 'Paraguay', 'Costa Rica', 'Cuba', 'Bolivia', 'Panamá'], ['Belice', 'Filipinas', 'Brasil', 'Andorra']),
  V('frontera-alemania', '¿Qué países tienen frontera con Alemania?', ['Dinamarca', 'Polonia', 'Chequia', 'Austria', 'Luxemburgo', 'Bélgica'], ['Italia', 'Hungría', 'Eslovaquia', 'Liechtenstein']),
  V('frontera-brasil', '¿Qué países tienen frontera con Brasil?', ['Perú', 'Colombia', 'Uruguay', 'Surinam', 'Bolivia', 'Venezuela', 'Guyana'], ['Chile', 'Ecuador', 'Panamá']),
  V('frutos', '¿Cuáles son frutos para un botánico?', ['Tomate', 'Pepino', 'Berenjena', 'Calabaza', 'Aceituna', 'Pimiento'], ['Zanahoria', 'Espinaca', 'Apio', 'Patata']),
  V('quesos', '¿Qué quesos son españoles?', ['Manchego', 'Cabrales', 'Idiazábal', 'Mahón', 'Tetilla', 'Torta del Casar'], ['Gouda', 'Camembert', 'Feta', 'Gruyer']),
  V('pasta', '¿Cuáles son tipos de pasta?', ['Farfalle', 'Orecchiette', 'Rigatoni', 'Linguine', 'Conchiglie'], ['Risotto', 'Focaccia', 'Burrata', 'Bresaola', 'Pancetta']),
  V('rios-atlantico', '¿Qué ríos desembocan en el Atlántico?', ['Tajo', 'Duero', 'Guadalquivir', 'Guadiana', 'Miño'], ['Ebro', 'Júcar', 'Segura', 'Turia', 'Ter']),
  V('star-wars', '¿Qué personajes son de Star Wars?', ['Lando Calrissian', 'Jabba el Hutt', 'Boba Fett', 'Qui-Gon Jinn', 'Grogu', 'Padmé Amidala'], ['Spock', 'Ellen Ripley', 'Neo', 'Paul Atreides']),
  V('casas-got', '¿Qué casas son de Juego de Tronos?', ['Stark', 'Lannister', 'Baratheon', 'Tyrell', 'Greyjoy', 'Martell'], ['Atreides', 'Slytherin', 'Corleone', 'Medici']),
  V('dc', '¿Qué personajes son de DC Comics?', ['Batman', 'Flash', 'Aquaman', 'Wonder Woman', 'Harley Quinn', 'Linterna Verde'], ['Lobezno', 'Ojo de Halcón', 'Daredevil', 'Deadpool']),
  V('nintendo', '¿Qué consolas son de Nintendo?', ['GameCube', 'Wii', 'Switch', 'Game Boy', 'Virtual Boy', 'Super NES'], ['Dreamcast', 'Game Gear', 'PlayStation', 'Master System']),
  V('programacion', '¿Cuáles son lenguajes de programación?', ['Python', 'Rust', 'COBOL', 'Kotlin', 'Haskell', 'Ada'], ['Photoshop', 'Linux', 'Bluetooth', 'Firefox']),
  V('hemisferio-sur', '¿Qué ciudades están en el hemisferio sur?', ['Lima', 'Sídney', 'Johannesburgo', 'Yakarta', 'São Paulo', 'Buenos Aires'], ['Bogotá', 'Singapur', 'Caracas', 'Manila']),
  V('dioses-griegos', '¿Cuáles son nombres griegos de dioses griegos?', ['Ares', 'Hermes', 'Afrodita', 'Deméter', 'Hefesto'], ['Marte', 'Júpiter', 'Venus', 'Anubis', 'Odín']),
  V('dioses-nordicos', '¿Cuáles son dioses de la mitología nórdica?', ['Odín', 'Loki', 'Freya', 'Thor', 'Balder', 'Heimdall'], ['Ra', 'Shiva', 'Poseidón', 'Quetzalcóatl']),
  V('arabismos', '¿Qué palabras vienen del árabe?', ['Almohada', 'Aceite', 'Azúcar', 'Alcalde', 'Naranja', 'Ojalá', 'Albañil'], ['Guerra', 'Chocolate', 'Tenedor']),
  V('nahuatlismos', '¿Qué palabras vienen del náhuatl, la lengua de los aztecas?', ['Chocolate', 'Aguacate', 'Tomate', 'Chicle', 'Coyote'], ['Huracán', 'Canoa', 'Cóndor', 'Hamaca', 'Gorila']),
  V('razas-perro', '¿Cuáles son razas de perro?', ['Beagle', 'Akita', 'Samoyedo', 'Corgi', 'Pomerania', 'Shar pei'], ['Siamés', 'Persa', 'Percherón', 'Merina']),
  V('ecuador', '¿Por qué países pasa el ecuador?', ['Ecuador', 'Brasil', 'Kenia', 'Indonesia', 'Colombia', 'Uganda'], ['Perú', 'Nigeria', 'Panamá', 'Tanzania']),
  V('estrellas-bandera', '¿Qué banderas tienen alguna estrella?', ['China', 'Chile', 'Vietnam', 'Cuba', 'Marruecos', 'Somalia', 'Panamá'], ['Japón', 'Colombia', 'Canadá']),
  V('antes-1900', '¿Qué existía ya antes de 1900?', ['El teléfono', 'La bombilla', 'El cine', 'La radiografía', 'La anestesia con éter', 'La bicicleta'], ['La televisión', 'La penicilina', 'El nailon', 'El radar']),
  V('oscar-pelicula', '¿Qué películas ganaron el Óscar a la mejor película?', ['Gladiator', 'Titanic', 'Parásitos', 'Forrest Gump', 'Casablanca', 'El silencio de los corderos'], ['Pulp Fiction', 'Avatar', 'Ciudadano Kane', 'La La Land']),
  V('james-bond', '¿Quiénes han hecho de James Bond en la saga oficial de cine?', ['Sean Connery', 'Roger Moore', 'Timothy Dalton', 'Pierce Brosnan', 'Daniel Craig', 'George Lazenby'], ['Hugh Grant', 'Clive Owen', 'Michael Caine', 'Jude Law']),
  V('queen', '¿Qué canciones son de Queen?', ['Bohemian Rhapsody', 'Radio Ga Ga', "Don't Stop Me Now", 'We Are the Champions', 'Somebody to Love', 'Killer Queen'], ['Imagine', 'The Final Countdown', 'Africa', 'Hotel California']),
  V('mecano', '¿Qué canciones son de Mecano?', ['Hijo de la Luna', 'Me colé en una fiesta', 'Mujer contra mujer', 'La fuerza del destino', 'Maquillaje', 'Cruz de navajas'], ['Escuela de calor', 'La chica de ayer', 'Devuélveme a mi chica', 'Ni tú ni nadie']),
  V('golf', '¿Qué términos son de golf?', ['Birdie', 'Bogey', 'Búnker', 'Green', 'Calle (fairway)', 'Albatros'], ['Gambito', 'Touchdown', 'Ippon', 'Melé']),

  // ---------- Orden ----------
  O('superficie-mundo', 'Países por superficie (1 = el más grande)', ['Rusia', 'Canadá', 'Brasil', 'Australia', 'India', 'Argentina', 'Argelia', 'México', 'Mongolia', 'España']),
  O('superficie-europa', 'Países europeos por superficie (1 = el más grande)', ['Ucrania', 'España', 'Suecia', 'Alemania', 'Italia', 'Rumanía', 'Grecia', 'Portugal', 'Suiza', 'Luxemburgo']),
  O('reyes-espana', 'Reyes de España por el comienzo de su reinado (1 = el primero)', ['Carlos I', 'Felipe II', 'Felipe III', 'Felipe IV', 'Carlos II', 'Felipe V', 'Fernando VI', 'Carlos III', 'Carlos IV', 'Fernando VII']),
  O('inventos', 'Inventos por antigüedad (1 = el más antiguo)', ['La rueda', 'El papel', 'La imprenta de Gutenberg', 'El telescopio', 'La máquina de vapor de Watt', 'La fotografía', 'El teléfono', 'El avión', 'La televisión', 'La World Wide Web']),
  O('disney', 'Clásicos de Disney por estreno (1 = el más antiguo)', ['Blancanieves', 'Pinocho', 'Dumbo', 'Bambi', 'La Cenicienta', 'Peter Pan', 'La bella durmiente', '101 dálmatas', 'El libro de la selva', 'La sirenita']),
  O('pixar-orden', 'Películas de Pixar por estreno (1 = la más antigua)', ['Toy Story', 'Bichos', 'Monstruos, S. A.', 'Buscando a Nemo', 'Los Increíbles', 'Cars', 'Ratatouille', 'WALL·E', 'Up', 'Brave (Indomable)']),
  O('numero-atomico', 'Elementos por número atómico (1 = el más bajo)', ['Hidrógeno', 'Helio', 'Carbono', 'Oxígeno', 'Sodio', 'Calcio', 'Hierro', 'Plata', 'Oro', 'Uranio']),
  O('montanas', 'Montañas por altitud (1 = la más alta)', ['Everest', 'K2', 'Aconcagua', 'Denali', 'Kilimanjaro', 'Mont Blanc', 'Fuji', 'Teide', 'Mulhacén', 'Vesubio']),
  O('historia-espana', 'Historia de España (1 = lo más antiguo)', ['Llegada de los musulmanes a la península', 'Batalla de Las Navas de Tolosa', 'Toma de Granada', 'Armada Invencible', 'Guerra de Sucesión', 'Levantamiento del 2 de mayo', 'Pérdida de Cuba', 'Proclamación de la Segunda República', 'Constitución actual', 'Entrada en la Comunidad Europea']),
  O('sistema-solar', 'Distancia al Sol (1 = el más cercano)', ['Mercurio', 'Venus', 'Tierra', 'Marte', 'Ceres', 'Júpiter', 'Saturno', 'Urano', 'Neptuno', 'Plutón']),
  O('longitudes', 'Unidades de longitud (1 = la más corta)', ['Nanómetro', 'Micrómetro', 'Milímetro', 'Centímetro', 'Pulgada', 'Pie', 'Yarda', 'Metro', 'Kilómetro', 'Milla']),
  O('juegos-mesa', 'Juegos de mesa por publicación (1 = el más antiguo)', ['Monopoly', 'Cluedo', 'Risk', 'Catan', 'Carcassonne', 'Agricola', 'Pandemic', '7 Wonders', 'Código Secreto', 'Wingspan']),
  O('consolas', 'Consolas por su primer lanzamiento (1 = la más antigua)', ['Atari 2600', 'NES (Famicom)', 'Mega Drive', 'Super Nintendo', 'PlayStation', 'Nintendo 64', 'Dreamcast', 'Xbox', 'Wii', 'Nintendo Switch']),
  O('alfabeto-griego', 'Letras del alfabeto griego (1 = la primera)', ['Alfa (α)', 'Beta (β)', 'Gamma (γ)', 'Delta (δ)', 'Épsilon (ε)', 'Dseta (ζ)', 'Eta (η)', 'Zeta (θ)', 'Iota (ι)', 'Kappa (κ)']),
  O('fechas-ano', 'Fechas señaladas a lo largo del año, desde enero (1 = la primera)', ['Día de Reyes', 'San Valentín', 'San José (Día del Padre en España)', 'Día del Trabajo', 'San Juan', 'Santiago Apóstol', 'Asunción de la Virgen', 'Fiesta Nacional de España', 'Halloween', 'Día de la Constitución española']),
  O('mundiales', 'Mundiales masculinos de fútbol por país organizador (1 = el más antiguo)', ['Uruguay', 'Suiza', 'Suecia', 'Chile', 'Inglaterra', 'Argentina', 'España', 'Corea del Sur y Japón', 'Sudáfrica', 'Rusia']),
  O('olimpiadas', 'Juegos Olímpicos de verano por sede (1 = los más antiguos)', ['Helsinki', 'Múnich', 'Montreal', 'Moscú', 'Seúl', 'Barcelona', 'Atlanta', 'Sídney', 'Pekín', 'Río de Janeiro']),
  O('prefijos', 'Prefijos de medida (1 = el más pequeño)', ['Nano', 'Micro', 'Mili', 'Centi', 'Deca', 'Kilo', 'Mega', 'Giga', 'Tera', 'Peta']),
  O('nacimientos', 'Personajes por nacimiento (1 = el más antiguo)', ['Julio César', 'Carlomagno', 'Leonardo da Vinci', 'Miguel de Cervantes', 'Isaac Newton', 'Mozart', 'Napoleón', 'Charles Darwin', 'Marie Curie', 'Albert Einstein']),
  O('norte-sur-espana', 'Ciudades españolas de norte a sur (1 = la más al norte)', ['Santander', 'Burgos', 'Zaragoza', 'Salamanca', 'Madrid', 'Cuenca', 'Toledo', 'Badajoz', 'Sevilla', 'Cádiz']),
  O('norte-sur-europa', 'Capitales europeas de norte a sur (1 = la más al norte)', ['Helsinki', 'Estocolmo', 'Copenhague', 'Berlín', 'Bruselas', 'París', 'Budapest', 'Roma', 'Madrid', 'Atenas']),
  O('nolan', 'Películas de Christopher Nolan por estreno (1 = la más antigua)', ['Memento', 'Insomnio', 'Batman Begins', 'El truco final (El prestigio)', 'El caballero oscuro', 'Origen', 'Interstellar', 'Dunkerque', 'Tenet', 'Oppenheimer']),
  O('poker', 'Jugadas de póker (1 = la más alta)', ['Escalera real', 'Escalera de color', 'Póker', 'Full', 'Color', 'Escalera', 'Trío', 'Doble pareja', 'Pareja', 'Carta alta']),
  O('presidentes-eeuu', 'Presidentes de Estados Unidos (1 = el primero)', ['John F. Kennedy', 'Lyndon B. Johnson', 'Richard Nixon', 'Gerald Ford', 'Jimmy Carter', 'Ronald Reagan', 'George Bush padre', 'Bill Clinton', 'George W. Bush', 'Barack Obama']),

  // ---------- Siglo ----------
  S('siglo-nacimiento', '¿En qué siglo nació?', ['Leonardo da Vinci|XV', 'Miguel de Cervantes|XVI', 'Francisco de Goya|XVIII', 'Mozart|XVIII', 'Pablo Picasso|XIX', 'Isaac Newton|XVII', 'Albert Einstein|XIX', 'Cristóbal Colón|XV', 'Juana de Arco|XV', 'William Shakespeare|XVI']),
  S('siglo-cuadros', '¿En qué siglo se pintó?', ['La Gioconda|XVI', 'El nacimiento de Venus|XV', 'Las meninas|XVII', 'La joven de la perla|XVII', 'El 3 de mayo en Madrid (Goya)|XIX', 'La noche estrellada|XIX', 'Guernica|XX', 'El grito|XIX', 'El beso (Klimt)|XX', 'La última cena (Leonardo)|XV']),
  S('siglo-historia', '¿En qué siglo ocurrió?', ['Caída de Constantinopla|XV', 'Revolución francesa|XVIII', 'Primer viaje de Colón a América|XV', 'Batalla de Lepanto|XVI', 'Llegada de la peste negra a Europa|XIV', 'Vuelta al mundo de Magallanes y Elcano|XVI', 'Revolución rusa|XX', 'Independencia de Estados Unidos|XVIII', 'Batalla de Trafalgar|XIX', 'Primera cruzada|XI']),
  S('siglo-libros', '¿En qué siglo se publicó?', ['Don Quijote de la Mancha|XVII', 'Tirant lo Blanch|XV', 'Lazarillo de Tormes|XVI', 'Frankenstein|XIX', 'Drácula|XIX', 'La Regenta|XIX', 'Robinson Crusoe|XVIII', 'Cien años de soledad|XX', 'Los viajes de Gulliver|XVIII', '1984|XX']),
  S('siglo-obras', '¿En qué siglo empezaron las obras?', ['Sagrada Familia|XIX', 'Torre Eiffel|XIX', 'Torre de Pisa|XII', 'Notre Dame de París|XII', 'Monasterio de El Escorial|XVI', 'Taj Mahal|XVII', 'Catedral de Burgos actual|XIII', 'Empire State|XX', 'Basílica de San Pedro actual|XVI', 'Palacio Real de Madrid|XVIII']),
  S('siglo-inventos', '¿En qué siglo se inventó o descubrió?', ['La penicilina|XX', 'La vacuna de la viruela|XVIII', 'El telescopio|XVII', 'El termómetro de mercurio|XVIII', 'Las gafas|XIII', 'La dinamita|XIX', 'El pararrayos|XVIII', 'El horno microondas|XX', 'La fotografía|XIX', 'El globo aerostático|XVIII']),

  // ---------- Década ----------
  D('decada-cine', '¿En qué década se estrenó?', ['Casablanca|1940', 'Psicosis|1960', 'El padrino|1970', 'Grease|1970', 'Regreso al futuro|1980', 'Matrix|1990', 'Avatar|2000', 'Ben-Hur (Charlton Heston)|1950', 'Lo que el viento se llevó|1930', 'Parque Jurásico|1990']),
  D('decada-canciones', '¿De qué década es la canción?', ['Imagine (John Lennon)|1970', 'Thriller (Michael Jackson)|1980', 'Smells Like Teen Spirit (Nirvana)|1990', 'Waterloo (ABBA)|1970', 'Like a Virgin (Madonna)|1980', 'Wannabe (Spice Girls)|1990', 'Macarena (Los del Río)|1990', 'Despacito (Luis Fonsi)|2010', 'Satisfaction (The Rolling Stones)|1960', 'Rolling in the Deep (Adele)|2010']),
  D('decada-tecnologia', '¿En qué década salió?', ['El iPhone|2000', 'El Walkman|1970', 'El disco compacto (CD)|1980', 'Google|1990', 'YouTube|2000', 'Instagram|2010', 'El cubo de Rubik|1970', 'Tetris|1980', 'Pac-Man|1980', 'WhatsApp|2000']),
  D('decada-historia', '¿En qué década ocurrió?', ['Llegada del ser humano a la Luna|1960', 'Caída del Muro de Berlín|1980', 'Accidente de Chernóbil|1980', 'Hundimiento del Titanic|1910', 'Fin de la Segunda Guerra Mundial|1940', 'Atentado de las Torres Gemelas|2000', 'Muerte de Franco|1970', 'Primeros billetes de euro|2000', 'Mandela, presidente de Sudáfrica|1990', 'Crac de la bolsa de Nueva York|1920']),
  D('decada-juegos', '¿En qué década se publicó el juego?', ['Monopoly|1930', 'Cluedo|1940', 'Risk|1950', 'UNO|1970', 'Carcassonne|2000', 'Azul|2010', 'Magic: The Gathering|1990', 'Dungeons & Dragons|1970', 'Dixit|2000', 'Catan|1990']),
  D('decada-series', '¿En qué década se estrenó la serie?', ['Friends|1990', 'Los Simpson|1980', 'Breaking Bad|2000', 'Juego de Tronos|2010', 'Cuéntame cómo pasó|2000', 'Médico de familia|1990', 'Verano azul|1980', 'Stranger Things|2010', 'Perdidos (Lost)|2000', 'El equipo A|1980']),

  // ---------- Número ----------
  N('cuantos-hay', '¿Cuántos hay?', ['Planetas en el sistema solar|8', 'Jugadores de un equipo de fútbol en el campo|11', 'Casillas en un tablero de ajedrez|64', 'Cuerdas de una guitarra española|6', 'Patas de una araña|8', 'Huesos de una persona adulta|206', 'Signos del zodiaco|12', 'Comunidades autónomas en España|17', 'Dientes de un adulto, con las muelas del juicio|32', 'Teclas de un piano estándar|88']),
  N('jugadores', '¿Cuántos jugadores tiene un equipo en juego? (portero incluido)', ['Baloncesto|5', 'Fútbol sala|5', 'Balonmano|7', 'Rugby unión|15', 'Rugby seven|7', 'Waterpolo|7', 'Voleibol|6', 'Béisbol, en defensa|9', 'Hockey sobre hielo|6', 'Fútbol americano|11']),
  N('provincias', '¿Cuántas provincias tiene?', ['Andalucía|8', 'Castilla y León|9', 'Castilla-La Mancha|5', 'Cataluña|4', 'Galicia|4', 'Aragón|3', 'País Vasco|3', 'Comunidad Valenciana|3', 'Extremadura|2', 'Canarias|2']),
  N('anos', '¿En qué año ocurrió?', ['Llegada de Colón a América|1492', 'Toma de la Bastilla|1789', 'Llegada del ser humano a la Luna|1969', 'Caída del Muro de Berlín|1989', 'Comienzo de la Guerra Civil española|1936', 'Referéndum de la Constitución española actual|1978', 'Hundimiento del Titanic|1912', 'Comienzo de la Primera Guerra Mundial|1914', 'Expo de Sevilla|1992', 'Accidente de Chernóbil|1986']),
  N('atomicos', '¿Cuál es su número atómico?', ['Hidrógeno|1', 'Helio|2', 'Carbono|6', 'Nitrógeno|7', 'Oxígeno|8', 'Sodio|11', 'Aluminio|13', 'Hierro|26', 'Cobre|29', 'Oro|79']),
  N('romanos', '¿Qué número romano es?', ['XIV|14', 'XL|40', 'XC|90', 'LV|55', 'CD|400', 'MCM|1900', 'DCC|700', 'MMXX|2020', 'CXI|111', 'XLIX|49']),
  N('juegos-numeros', '¿Cuántos son?', ['Fichas de un dominó clásico|28', 'Cartas de la baraja francesa, sin comodines|52', 'Casillas numeradas del juego de la oca|63', 'Piezas de cada jugador en ajedrez|16', 'Fichas de cada jugador en las damas españolas|12', 'Puntuación máxima en una partida de bolos|300', 'Hoyos de un campo de golf completo|18', 'Bolas numeradas del billar americano (bola 8)|15', 'Cartas con las que se juega al mus|40', 'Fichas de cada jugador en el backgammon|15']),
  N('temporadas', '¿Cuántas temporadas tiene la serie?', ['Friends|10', 'Breaking Bad|5', 'Juego de Tronos|8', 'Perdidos (Lost)|6', 'Los Soprano|6', 'The Office (EE. UU.)|9', 'Cómo conocí a vuestra madre|9', 'The Big Bang Theory|12', 'Sexo en Nueva York|6', 'Seinfeld|9']),
  N('calculo', 'Sin calculadora: ¿cuánto es?', ['7 × 8|56', '12 × 12|144', 'Raíz cuadrada de 169|13', 'El 15 % de 200|30', '2 elevado a 10|1024', '9 × 13|117', '1000 − 357|643', '5 al cubo|125', 'La mitad de 370|185', 'Grados que suman los ángulos de un triángulo|180']),
  N('banderas-numeros', '¿Cuántos tiene la bandera?', ['Estrellas, Estados Unidos|50', 'Franjas, Estados Unidos|13', 'Estrellas, Unión Europea|12', 'Estrellas, China|5', 'Puntas de la estrella, Israel|6', 'Estrellas, Australia|6', 'Estrellas, Nueva Zelanda|4', 'Franjas, Grecia|9', 'Estrellas, Brasil|27', 'Estrellas, Panamá|2']),

  // ---------- Color ----------
  C('personajes-color', '¿De qué color es?', ['Un pitufo|azul', 'Shrek|verde', 'Pikachu|amarillo', 'Bob Esponja|amarillo', 'Kirby|rosa', 'Hulk|verde', 'Garfield|naranja', 'El casco de Darth Vader|negro', 'Elmo|rojo', 'Sonic|azul']),
  C('metro-madrid', 'Metro de Madrid: ¿de qué color es la línea?', ['Línea 1|azul', 'Línea 2|rojo', 'Línea 3|amarillo', 'Línea 4|marrón', 'Línea 5|verde', 'Línea 6|gris', 'Línea 7|naranja', 'Línea 8|rosa', 'Línea 9|morado', 'Línea 10|azul']),
  C('minerales', '¿De qué color es (el más típico)?', ['Esmeralda|verde', 'Rubí|rojo', 'Zafiro|azul', 'Amatista|morado', 'Azabache|negro', 'Lapislázuli|azul', 'Azufre|amarillo', 'Malaquita|verde', 'Obsidiana|negro', 'Cinabrio|rojo']),
  C('deporte-color', '¿De qué color es?', ['Maillot del líder del Tour de Francia|amarillo', 'Maillot del líder del Giro de Italia|rosa', 'Maillot del líder de la Vuelta a España (hoy)|rojo', 'Tarjeta de expulsión en fútbol|rojo', 'Bola 8 de billar|negro', 'Cinturón de un principiante de judo|blanco', 'Chaqueta del ganador del Masters de golf|verde', 'Camiseta tradicional de los Países Bajos|naranja', 'Camiseta tradicional de Brasil|amarillo', 'Camiseta tradicional de Italia|azul']),
  C('banderas-color', '¿De qué color es en la bandera?', ['El círculo de Japón|rojo', 'La estrella de Vietnam|amarillo', 'La cruz de Suiza|blanco', 'La cruz de Finlandia|azul', 'La cruz de Suecia|amarillo', 'La cruz de Dinamarca|blanco', 'La estrella de Marruecos|verde', 'El círculo de Bangladés|rojo', 'La hoja de Canadá|rojo', 'La estrella de Somalia|blanco']),
  C('idiomas-color', '¿Qué color es en otro idioma?', ['Rot (alemán)|rojo', 'Schwarz (alemán)|negro', 'Vert (francés)|verde', 'Jaune (francés)|amarillo', 'Giallo (italiano)|amarillo', 'Nero (italiano)|negro', 'Grün (alemán)|verde', 'Blau (catalán)|azul', 'Purple (inglés)|morado', 'Grau (alemán)|gris']),

  // ---------- Abierta ----------
  A('capital-de', '¿Cuál es la capital?', ['Australia|Canberra', 'Canadá|Ottawa|Otawa', 'Turquía|Ankara', 'Marruecos|Rabat', 'Brasil|Brasilia', 'Noruega|Oslo', 'Perú|Lima', 'Vietnam|Hanói', 'Kenia|Nairobi', 'Nueva Zelanda|Wellington']),
  A('pintores', '¿Quién lo pintó?', ['La Gioconda|Leonardo da Vinci|Leonardo|Da Vinci', 'Guernica|Picasso|Pablo Picasso', 'El grito|Munch|Edvard Munch', 'La persistencia de la memoria|Dalí|Salvador Dalí', 'El beso (1908)|Klimt|Gustav Klimt', 'La joven de la perla|Vermeer|Johannes Vermeer|Jan Vermeer', 'La maja vestida|Goya|Francisco de Goya|Francisco Goya', 'El jardín de las delicias|El Bosco|Bosch|Hieronymus Bosch', 'El nacimiento de Venus|Botticelli|Sandro Botticelli', 'La ronda de noche|Rembrandt']),
  A('autores', '¿Quién lo escribió?', ['Cien años de soledad|Gabriel García Márquez|García Márquez|Gabo', 'Frankenstein|Mary Shelley|Shelley', '1984|George Orwell|Orwell', 'Don Quijote|Cervantes|Miguel de Cervantes|Miguel de Cervantes Saavedra', 'Orgullo y prejuicio|Jane Austen|Austen', 'La casa de Bernarda Alba|Federico García Lorca|Lorca|García Lorca', 'El principito|Saint-Exupéry|Antoine de Saint-Exupéry|Exupéry', 'Los miserables|Victor Hugo|Hugo', 'La Regenta|Clarín|Leopoldo Alas|Leopoldo Alas Clarín', 'La metamorfosis|Kafka|Franz Kafka']),
  A('directores', '¿Quién la dirigió?', ['Psicosis (1960)|Alfred Hitchcock|Hitchcock', 'Volver|Pedro Almodóvar|Almodóvar', 'Titanic (1997)|James Cameron|Cameron', 'Pulp Fiction|Quentin Tarantino|Tarantino', 'El resplandor|Stanley Kubrick|Kubrick', 'El Señor de los Anillos|Peter Jackson|Jackson', 'El día de la bestia|Álex de la Iglesia|De la Iglesia', 'Mar adentro|Alejandro Amenábar|Amenábar', 'Taxi Driver|Martin Scorsese|Scorsese', 'El padrino|Francis Ford Coppola|Coppola|Ford Coppola']),
  A('simbolos', '¿Qué elemento químico es?', ['Na|Sodio', 'Fe|Hierro', 'Au|Oro', 'Ag|Plata', 'K|Potasio', 'Pb|Plomo', 'Cu|Cobre', 'Hg|Mercurio', 'Sn|Estaño', 'P|Fósforo']),
  A('crias', '¿Cómo se llama su cría?', ['Vaca|Ternero|Ternera|Becerro|Becerra|Choto', 'Yegua|Potro|Potrillo|Potra', 'Oveja|Cordero|Borrego', 'Cabra|Cabrito|Chivo|Chivito', 'Cerda|Lechón|Cochinillo|Gorrino|Tostón', 'Gallina|Pollito|Pollo|Polluelo', 'Rana|Renacuajo', 'Leona|Cachorro|Leoncito', 'Jabalí|Jabato', 'Loba|Lobezno|Lobato|Lobito']),
  A('monedas', '¿Cómo se llama su moneda?', ['Japón|Yen', 'Reino Unido|Libra|Libra esterlina', 'India|Rupia', 'Rusia|Rublo', 'Suiza|Franco|Franco suizo', 'China|Yuan|Renminbi', 'Dinamarca|Corona|Corona danesa', 'Polonia|Zloty|Esloti', 'Turquía|Lira|Lira turca', 'Brasil|Real']),
  A('paises-monumentos', '¿En qué país está?', ['Machu Picchu|Perú', 'Petra|Jordania', 'Angkor Wat|Camboya', 'Chichén Itzá|México', 'Stonehenge|Reino Unido|Inglaterra|Gran Bretaña', 'Taj Mahal|India', 'Coliseo|Italia', 'Partenón|Grecia', 'Kilimanjaro|Tanzania', 'Isla de Pascua|Chile']),
  A('instrumentos', '¿Qué instrumento le hizo famoso?', ['Jimi Hendrix|Guitarra|Guitarra eléctrica', 'Louis Armstrong|Trompeta', 'Ringo Starr|Batería', 'Yo-Yo Ma|Violonchelo|Chelo|Cello', 'Paco de Lucía|Guitarra|Guitarra flamenca|Guitarra española', 'Niccolò Paganini|Violín', 'Frédéric Chopin|Piano', 'Paul McCartney, en los Beatles|Bajo|Bajo eléctrico', 'Pau Casals|Violonchelo|Chelo|Cello', 'John Coltrane|Saxofón|Saxo|Saxofón tenor|Saxo tenor']),
  A('actores', '¿Quién hizo el papel?', ['Forrest Gump|Tom Hanks|Hanks', 'Neo, en Matrix|Keanu Reeves|Reeves', 'Indiana Jones, en el cine|Harrison Ford', 'Terminator (1984)|Arnold Schwarzenegger|Schwarzenegger', 'Jack Sparrow|Johnny Depp|Depp', 'Hermione Granger, en el cine|Emma Watson', 'Rocky Balboa|Sylvester Stallone|Stallone', 'Vito Corleone, en El padrino|Marlon Brando|Brando', 'Rose, en Titanic|Kate Winslet|Winslet', 'Torrente|Santiago Segura']),
  A('ciudades-monumentos', '¿En qué ciudad está?', ['La Alhambra|Granada', 'La Giralda|Sevilla', 'La Sagrada Familia|Barcelona', 'La Puerta de Alcalá|Madrid', 'El Museo Guggenheim de Frank Gehry en España|Bilbao', 'La Torre Eiffel|París', 'El Big Ben|Londres', 'La Puerta de Brandeburgo|Berlín', 'Santa Sofía|Estambul', 'El puente Golden Gate|San Francisco']),
  A('cantantes', '¿Quién era o es la voz del grupo?', ['Queen|Freddie Mercury|Mercury', 'Nirvana|Kurt Cobain|Cobain', 'U2|Bono', 'The Rolling Stones|Mick Jagger|Jagger', 'Héroes del Silencio|Enrique Bunbury|Bunbury', 'The Doors|Jim Morrison|Morrison', 'Mecano|Ana Torroja|Torroja', 'Coldplay|Chris Martin', 'El Último de la Fila|Manolo García', 'The Police|Sting']),
  A('gentilicios', '¿Cómo se llama a sus habitantes?', ['Huelva|Onubense|Onubenses|Huelveño', 'Cádiz|Gaditano|Gaditanos', 'Jaén|Jiennense|Jienense|Giennense|Jaenero', 'Badajoz|Pacense|Pacenses|Badajocense', 'Ávila|Abulense|Abulenses', 'Ibiza|Ibicenco|Ibicencos|Eivissenc', 'Soria|Soriano|Sorianos', 'Cuenca|Conquense|Conquenses', 'San Sebastián|Donostiarra|Donostiarras|Easonense', 'Elche|Ilicitano|Ilicitanos']),
  A('dioses-romanos', '¿Cómo lo llamaban los romanos?', ['Zeus|Júpiter', 'Ares|Marte', 'Afrodita|Venus', 'Poseidón|Neptuno', 'Hermes|Mercurio', 'Atenea|Minerva', 'Hades|Plutón', 'Artemisa|Diana', 'Hera|Juno', 'Dioniso|Baco']),
  A('refranes', '¿Cuál es la última palabra del refrán?', ['Más vale pájaro en mano que ciento…|Volando', 'En casa del herrero, cuchillo de…|Palo', 'Perro ladrador, poco…|Mordedor', 'Ojos que no ven, corazón que no…|Siente', 'A caballo regalado no le mires el…|Diente|Dentado', 'A quien madruga, Dios le…|Ayuda', 'Dime con quién andas y te diré quién…|Eres', 'Cría cuervos y te sacarán los…|Ojos', 'No por mucho madrugar amanece más…|Temprano', 'Quien mucho abarca, poco…|Aprieta']),
  A('ciencias', '¿Qué estudia o trata?', ['Ornitología|Aves|Pájaros|Las aves', 'Entomología|Insectos', 'Sismología|Terremotos|Seísmos|Sismos', 'Botánica|Plantas|Vegetales', 'Numismática|Monedas', 'Cardiología|Corazón', 'Paleontología|Fósiles', 'Enología|Vino|Vinos', 'Micología|Hongos|Setas', 'Nefrología|Riñón|Riñones']),
  A('comunidades', '¿En qué comunidad autónoma está?', ['Teruel|Aragón', 'Cuenca|Castilla-La Mancha', 'Soria|Castilla y León', 'Lugo|Galicia', 'Huelva|Andalucía', 'Cáceres|Extremadura', 'Castellón|Comunidad Valenciana|Valencia|Comunitat Valenciana|País Valenciano', 'Girona|Cataluña|Catalunya', 'Álava|País Vasco|Euskadi', 'La isla de La Palma|Canarias|Islas Canarias']),
  A('rios', '¿Qué río pasa por la ciudad?', ['Sevilla|Guadalquivir', 'Zaragoza|Ebro', 'París|Sena', 'Londres|Támesis', 'Roma|Tíber', 'Valladolid|Pisuerga', 'Toledo|Tajo', 'Budapest|Danubio', 'Mérida (España)|Guadiana', 'El Cairo|Nilo']),
  A('fiestas', '¿En qué ciudad o pueblo se celebra?', ['Las Fallas más famosas|Valencia', 'Los Sanfermines|Pamplona|Iruña', 'La Feria de Abril más famosa|Sevilla', 'La Tomatina|Buñol', 'El Oktoberfest original|Múnich', 'El Palio de las contradas (Toscana)|Siena', 'El concurso de chirigotas del Falla|Cádiz', 'El Misteri, Patrimonio de la Humanidad|Elche|Elx', 'El festival de cine de la Concha de Oro|San Sebastián|Donosti|Donostia', 'El FIB, festival indie de la costa de Castellón|Benicàssim|Benicasim']),
  A('deportistas', '¿En qué deporte se hizo famoso?', ['Rafa Nadal|Tenis', 'Severiano Ballesteros|Golf', 'Ángel Nieto|Motociclismo|Motos|Moto', 'Miguel Induráin|Ciclismo', 'Pau Gasol|Baloncesto', 'Michael Phelps|Natación', 'Nadia Comaneci|Gimnasia|Gimnasia artística', 'Carolina Marín|Bádminton', 'Muhammad Ali|Boxeo', 'Usain Bolt|Atletismo|Velocidad']),
];

const POR_ID = Object.fromEntries(PREGUNTAS.map((p) => [p.id, p]));
export const preguntaDe = (id) => POR_ID[id] || null;

// ---------- opciones y textos ----------

const ROMANOS = ['XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];
// Entre qué se elige. Siglos y décadas: siempre los mismos, para no dar pistas.
export function opcionesDe(preg) {
  if (preg.tipo === 'orden') return Array.from({ length: 10 }, (_, i) => i + 1);
  if (preg.tipo === 'siglo') return ROMANOS;
  if (preg.tipo === 'decada') return Array.from({ length: 12 }, (_, i) => 1910 + i * 10);
  if (preg.tipo === 'color') return Object.keys(COLORES);
  return null;
}
export function textoValor(preg, v) {
  if (preg.tipo === 'vf') return v ? 'Verdadera' : 'Falsa';
  if (preg.tipo === 'orden') return `${v}.º`;
  if (preg.tipo === 'siglo') return `Siglo ${v}`;
  if (preg.tipo === 'decada') return `Años ${v < 2000 ? String(v).slice(2) : v}`;
  if (preg.tipo === 'color') return v[0].toUpperCase() + v.slice(1);
  return String(v);
}

// Pregunta al azar: que no haya salido en la partida, mejor si este móvil no la ha visto nunca
// y mejor aún si es de otro tipo que la anterior
export function elegir(usadas, vistas = [], anterior = null, azar = Math.random) {
  const sinSalir = PREGUNTAS.filter((p) => !usadas?.[p.id]);
  let l = sinSalir.filter((p) => !vistas.includes(p.id));
  if (!l.length) l = sinSalir.length ? sinSalir : PREGUNTAS.filter((p) => p.id !== anterior);
  const otro = l.filter((p) => p.tipo !== preguntaDe(anterior)?.tipo);
  if (otro.length) l = otro;
  return l[Math.floor(azar() * l.length)].id;
}

// Otras respuestas válidas de una abierta, sin las que solo acortan o alargan la principal («Picasso», «Pablo Picasso»)
export function tambienVale(r) {
  const n = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return (r.alt || []).filter((a) => !n(a).includes(n(r.v)) && !n(r.v).includes(n(a)));
}
