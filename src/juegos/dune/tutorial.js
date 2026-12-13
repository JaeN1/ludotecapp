// Guion del tutorial de Dune: La guerra de Arrakis (juego base, partida 2 contra 2).
// Resumen propio del reglamento; cada paso indica su página del reglamento oficial (inglés) y la
// figura que lo acompaña (dibujos propios en figuras.jsx, no las ilustraciones del reglamento).

export const REGLAMENTO = 'https://resources.cmon.com/Dune_Exclusive_Rulebook_web-updated.pdf';

export const PASOS_TUTORIAL = [
  // ---------- Introducción ----------
  { sec: 'Introducción', titulo: 'Dune: La guerra de Arrakis', fig: 'portada', pag: 7, puntos: [
    'Un juego de guerra asimétrico en el planeta desierto: los Atreides y sus aliados Fremen contra los Harkonnen y sus aliados Corrino.',
    'Hoy jugamos 2 contra 2: cada bando lo llevan dos jugadores, que juegan como si fueran uno.',
    'Este tutorial recorre el reglamento del juego base paso a paso. Cada paso indica su página del reglamento oficial.',
  ] },
  { sec: 'Introducción', titulo: 'Dos bandos, dos formas de ganar', fig: 'bandos', pag: 7, puntos: [
    'Harkonnen (Casa Harkonnen + Corrino): ganan al momento si su marcador de Supremacía llega al final del track (10).',
    'Suman Supremacía destruyendo Sietch Fremen (tanto como su rango) y haciendo Acopio de especia.',
    'Atreides (Casa Atreides + Fremen): ganan si, al final de una ronda, sus 3 marcadores de Presciencia llegan a lo que pide su Objetivo secreto.',
    'También ganan al momento si destruyen Arrakeen y con eso ya cumplen su objetivo.',
  ] },
  { sec: 'Introducción', titulo: 'Qué hay en la caja', fig: 'componentes', pag: 4, puntos: [
    'El tablero de Arrakis y el tablero de La especia debe manar.',
    'Tableros de jugador: para 2 contra 2 se usan los de 3-4 jugadores, uno por subfacción.',
    'Miniaturas: unidades, Líderes, vehículos Harkonnen y gusanos de arena.',
    'Dados de acción (4 Atreides, 8 Harkonnen) y dados de combate de cada bando.',
    'Cartas de Planificación (un mazo por subfacción), Presciencia, Objetivos secretos y vetos del Imperio, y muchas fichas.',
  ] },

  // ---------- El tablero ----------
  { sec: 'El tablero', titulo: 'Arrakis: Sectores y Áreas', fig: 'mapa', pag: 8, puntos: [
    'El tablero tiene 8 Sectores: 4 centrales alrededor del Polo Norte y 4 exteriores en los bordes.',
    'Cada Sector se divide en Áreas. El Polo Norte es una Montaña que forma parte de los 4 Sectores centrales.',
    'Hay 6 Asentamientos Harkonnen (Arrakeen, Carthag y 4 poblados) y 8 Sietch Fremen bocabajo: solo los Atreides conocen su rango.',
    'Un Área es «libre» para ti si no tiene unidades ni Asentamientos enemigos ni gusanos. Una con solo una Estación ecológica o una Cosechadora es libre para todos.',
  ] },
  { sec: 'El tablero', titulo: 'Tipos de terreno', fig: 'terrenos', pag: 8, puntos: [
    'Montaña: los gusanos nunca entran ni atacan.',
    'Meseta y Erg menor: se puede luchar, pero los ✦ de gusanos y tormentas no hacen daño extra.',
    'Desierto y Desierto profundo (el que toca el borde del tablero): ahí van las Cosechadoras y aparecen los gusanos.',
    'Los bordes gruesos rojos o blancos son infranqueables: esas Áreas no son adyacentes para moverse por tierra.',
  ] },
  { sec: 'El tablero', titulo: 'Zonas aéreas', fig: 'zonas', pag: 8, puntos: [
    'Círculos en la frontera entre dos Sectores. Solo los usan los Harkonnen, para Ornitópteros y Alas de acarreo (1 vehículo por zona).',
    'Una zona está conectada con todas las Áreas de los dos Sectores que toca, y todas conectan con el Polo Norte.',
    'Sirven para el Transporte de tropas, la Exploración y salvar Cosechadoras de los gusanos.',
  ] },
  { sec: 'El tablero', titulo: 'Supremacía y Presciencia', fig: 'marcadores', pag: 10, puntos: [
    'Supremacía (Harkonnen): de 0 a 10. Sus iconos marcan cuándo entran Thufir Hawat y Feyd-Rautha y cuándo los Atreides reciben tokens Bene Gesserit.',
    'Presciencia (Atreides): 3 marcadores, Kwisatz Haderach (verde), Moradores de la arena (naranja) y Yihad (rojo).',
    'Los pasos 3, 6 y 8 de la Presciencia traen nuevos Líderes y las Atómicas.',
  ], app: 'La tele enseña los dos tracks y la app aplica sola sus hitos.' },
  { sec: 'El tablero', titulo: 'La especia debe manar', fig: 'especia', pag: 11, puntos: [
    'Tablero de los Harkonnen con 3 marcadores del Imperio: CHOAM, Cofradía Espacial y Landsraad. Empiezan arriba del todo.',
    'La fila activa es la del marcador más bajo: dice cuántos dados de acción pierden los Harkonnen y cuántos vehículos colocan.',
    'Cuando un marcador baja, o si está abajo del todo, se activa su veto.',
  ] },
  { sec: 'El tablero', titulo: 'Unidades, Legiones y Líderes', fig: 'piezas', pag: 11, puntos: [
    'Unidades: Regulares (base redonda), Élite (cuadrada) y especiales (hexagonal): Sardaukar Harkonnen y Fedaykin Atreides.',
    'Las figuras de un bando en una misma Área forman una Legión.',
    'Líderes genéricos (Naib Fremen, Bashar Harkonnen) y Líderes de renombre, con carta y acción especial propias.',
    'Los Atreides despliegan fichas de Despliegue bocabajo, que cuentan como 1 unidad hasta que se revelan.',
    'Vehículos Harkonnen: Cosechadoras, Ornitópteros y Alas de acarreo. Los gusanos de arena los mueven los Atreides.',
  ] },

  // ---------- Preparación ----------
  { sec: 'Preparación', titulo: 'Preparar el tablero', fig: 'prep', pag: 14, puntos: [
    '8 Sietch bocabajo al azar; en cada uno, 1 ficha de Despliegue inicial Atreides y 1 Naib.',
    '6 Asentamientos, cada uno con 1 ficha de Despliegue inicial Harkonnen de cada tipo, que se cambian por sus figuras.',
    '6 Estaciones ecológicas bocabajo y las 16 Señales de gusano bocabajo en una reserva.',
    'Supremacía y Presciencia a 0, mazo de Presciencia barajado y los 3 marcadores del Imperio arriba.',
  ] },
  { sec: 'Preparación', titulo: 'Preparar a los jugadores', fig: 'prep-jugadores', pag: 38, puntos: [
    'Cada jugador coge el tablero de su subfacción y baraja su propio mazo de Planificación.',
    'Líderes en juego: Paul Atreides y Lady Jessica (Casa Atreides), Stilgar (Fremen), Barón Harkonnen y Bestia Rabban (Casa Harkonnen) y Capitán Aramsham (Corrino).',
    'Su carta va boca arriba en la casilla del resultado de su acción especial.',
    'Los Atreides roban 1 Objetivo secreto y empiezan con 1 token Bene Gesserit. Cada bando tiene 3 Conos de silencio.',
  ], app: 'Al empezar la partida, los móviles Atreides apuntan aquí el Objetivo secreto.' },

  // ---------- La ronda ----------
  { sec: 'La ronda', titulo: 'La ronda de juego', fig: 'ronda', pag: 15, puntos: [
    'Inicio: cada jugador roba 1 carta de su mazo y se revelan 3 cartas de Presciencia.',
    '1. Colocación de vehículos (Harkonnen).',
    '2. Resolución de acciones: tirada de dados y turnos alternos.',
    '3. Peligros del desierto: gusanos y tormentas.',
    '4. Cosecha de especia. Y al final, el Final de la ronda.',
  ], app: 'La tele y los móviles marcan siempre en qué paso estáis.' },
  { sec: 'La ronda', titulo: '1. Colocación de vehículos', fig: 'vehiculos', pag: 16, puntos: [
    'Los Harkonnen miran la fila activa de La especia debe manar.',
    'Ponen un dado en cada hueco de la primera columna, en esa fila y las de encima: esos dados no se usan esta ronda.',
    'Colocan los vehículos de la fila: Cosechadoras en Desiertos libres (1 por Área) y Ornitópteros y Alas en Zonas aéreas (1 por zona).',
    'Los vehículos nunca se mueven.',
  ], app: 'El paso «Vehículos» dice cuántos dados se apartan y cuántos vehículos tocan.' },
  { sec: 'La ronda', titulo: '2. Tirada de dados de acción', fig: 'dados', pag: 17, puntos: [
    'Los Atreides tiran 4 dados; los Harkonnen, 8 menos los apartados.',
    'Caras: Liderazgo, Estrategia, Despliegue, Mentat y Casa. Cada dado va a la casilla de su resultado.',
    'Después, primero los Harkonnen y luego los Atreides pueden poner 1 token Bene Gesserit como dado extra.',
  ] },
  { sec: 'La ronda', titulo: 'Los tableros en 2 contra 2', fig: 'tableros', pag: 39, puntos: [
    'Cada subfacción tiene solo algunas casillas: Casa Atreides (Liderazgo, Mentat, Casa), Fremen (Liderazgo, Estrategia, Despliegue), Casa Harkonnen (Liderazgo, Mentat, Casa) y Corrino (Estrategia, Despliegue, Mentat).',
    'Huecos por casilla: 1 en los tableros Atreides y 2 en los Harkonnen.',
    'Las unidades y Líderes del tablero son de todo el bando: cualquiera de los dos los usa. La acción especial de un Líder, solo su subfacción.',
  ] },
  { sec: 'La ronda', titulo: 'Repartir los dados entre compañeros', fig: 'reparto', pag: 39, puntos: [
    '1. Lo que solo está en un tablero va a ese tablero; lo que no cabe se aparta.',
    '2. Lo que está en los dos tableros se reparte para igualar cuántos dados tiene cada uno.',
    '3. Los apartados van a quien tenga menos dados, que 4. los cambia por el resultado de su tablero con menos dados.',
    'Los empates favorecen a la Casa. En el dibujo, el ejemplo del reglamento.',
  ], app: 'Apuntáis lo que ha salido y la app hace el reparto.' },
  { sec: 'La ronda', titulo: 'Turnos de acción', fig: 'turnos', pag: 17, puntos: [
    'Empiezan los Atreides y se alterna: 1 acción cada vez.',
    'Gastas 1 dado para hacer una acción de su casilla, o cualquier dado para jugar 1 carta de Planificación.',
    'En 2 contra 2, cualquiera de los dos compañeros puede actuar en el turno de su bando.',
    'Los efectos nunca son obligatorios. La fase acaba cuando los Harkonnen gastan su último dado: los Atreides pierden lo que les quede.',
  ], app: 'Tocáis el dado que gastáis y la app pasa el turno.' },
  { sec: 'La ronda', titulo: 'Las acciones de los Atreides', fig: 'acciones-A', pag: 17, puntos: [
    'Liderazgo: mover 2 Legiones distintas con Líder, o un ataque sorpresa con una Legión con Líder.',
    'Estrategia: mover 2 Legiones distintas, o atacar con 1.',
    'Despliegue: roba al azar 1 ficha de Despliegue, mírala y ponla bocabajo con 1 Líder (Naib o de renombre) en un Área con Sietch.',
    'Mentat: robar 2 cartas de Planificación. Casa: vale como cualquier otro resultado.',
  ] },
  { sec: 'La ronda', titulo: 'Las acciones de los Harkonnen', fig: 'acciones-H', pag: 17, puntos: [
    'Liderazgo y Estrategia: como los Atreides.',
    'Despliegue: 3 unidades Regulares y 1 Líder (Bashar o de renombre), repartidos entre uno o más Asentamientos.',
    'Mentat: robar 2 cartas de Planificación.',
    'Casa: cambiar 2 Regulares por 2 Élite, o colocar 2 vehículos a tu elección.',
  ] },
  { sec: 'La ronda', titulo: 'Poder del desierto', fig: 'poder', pag: 17, puntos: [
    'Acción Atreides que no gasta dado: solo si tienen menos dados sin usar que los Harkonnen (contando todo el bando).',
    'Elige: poner 2 Señales de gusano en Desiertos sin Señal, gusano ni Sietch (1 por Área), mover 2 gusanos distintos o atacar con 1 gusano.',
    'No hace avanzar el Tanque de regeneración.',
  ], app: 'El botón solo se enciende cuando podéis usarlo.' },
  { sec: 'La ronda', titulo: 'Acciones especiales de Líder', fig: 'especiales', pag: 18, puntos: [
    'Cada carta de Líder de renombre está en la casilla de un resultado: al gastar ese dado eliges la acción normal o la especial del Líder.',
    'Hecha la especial, la carta se gira bocabajo (gastada) hasta la ronda siguiente.',
    'Un Líder en el Tanque de regeneración no da acción especial.',
  ] },
  { sec: 'La ronda', titulo: 'Acciones libres y cartas', fig: 'libres', pag: 19, puntos: [
    'Las acciones libres se hacen en tu turno sin gastar dado, todas las veces que quieras, incluso a mitad de una acción.',
    'Entrenamiento de guerrilla (Atreides): revela fichas de Despliegue del tablero y cámbialas por sus unidades.',
    'Exploración (Harkonnen): quita 1 Ornitóptero para revelar el Sietch y las fichas de Despliegue de un Área de un Sector conectado.',
    'Las cartas de Planificación se descartan a la vista. Si un mazo se acaba, no se vuelve a barajar.',
  ] },

  // ---------- Movimiento ----------
  { sec: 'Movimiento', titulo: 'Mover Legiones', fig: 'movimiento', pag: 22, puntos: [
    'Una Legión se mueve a un Área adyacente libre: sin Asentamientos ni unidades enemigas ni gusanos.',
    'Nunca a través de un borde infranqueable.',
    'Puedes dividir la Legión y dejar parte atrás, pero un Líder nunca se queda ni se mueve solo.',
    'Si una acción mueve 2 Legiones, ninguna figura se mueve dos veces: los movimientos son simultáneos.',
  ] },
  { sec: 'Movimiento', titulo: 'Máximo 6 unidades por Área', fig: 'apilar', pag: 22, puntos: [
    'Cada Área admite 6 unidades como mucho. Los Líderes no cuentan; una ficha de Despliegue cuenta como 1.',
    'Si alguna vez hay más, su dueño quita las que sobren.',
    'Si una Legión cruza varias Áreas, el límite se mira al acabar el movimiento.',
    'Con el veto de CHOAM activo, el límite Harkonnen es 5.',
  ] },
  { sec: 'Movimiento', titulo: 'Cabalgar gusanos (Atreides)', fig: 'cabalgar', pag: 23, puntos: [
    'Una Legión Atreides junto a un Área con Señal de gusano o gusano puede cruzar todas las Áreas seguidas con Señales o gusanos.',
    'Acaba moviendo o atacando en un Área junto a una de ellas. El destino puede tener Señal, pero no gusano.',
    'No puede cruzar Áreas con Legiones enemigas; las Cosechadoras no estorban.',
  ] },
  { sec: 'Movimiento', titulo: 'Transporte de tropas (Harkonnen)', fig: 'transporte', pag: 23, puntos: [
    'Quita 1 Ornitóptero de una Zona aérea conectada al Sector donde empieza la Legión.',
    'La Legión mueve o ataca hasta 1 Área más lejos, ignorando bordes infranqueables, Legiones enemigas y gusanos.',
    'Solo 1 Transporte por Legión y turno.',
  ] },

  // ---------- Batallas ----------
  { sec: 'Batallas', titulo: 'Empezar una batalla', fig: 'batalla', pag: 24, puntos: [
    'Con Estrategia, o con Liderazgo para un ataque sorpresa, una Legión ataca a una enemiga en un Área adyacente. La atacante no se mueve durante la batalla.',
    'Si defiende un Sietch sin revelar, se gira y se ve su rango. También se revelan las fichas de Despliegue de la batalla.',
    'Los Atreides pueden atacar donde llegarían cabalgando gusanos; los Harkonnen, con Transporte de tropas.',
  ] },
  { sec: 'Batallas', titulo: 'La ronda de combate', fig: 'combate', pag: 24, puntos: [
    'Primero el atacante y luego el defensor pueden descartar cartas de Planificación: +1 dado cada una.',
    'Dados = unidades (no Líderes) + cartas descartadas. El defensor en un Asentamiento suma su rango. Nunca más de 6.',
    'Ataque sorpresa: +1 ✸ en la primera ronda.',
    '✸ = 1 impacto · ⛨ = anula 1 impacto rival · ✦ = habilidad de un Líder (si hay Líderes en la batalla).',
  ], app: 'La pestaña «Batalla» cuenta los dados de cada bando.' },
  { sec: 'Batallas', titulo: 'Líderes, Sardaukar y Fedaykin', fig: 'lideres-combate', pag: 25, puntos: [
    'Cada Líder genérico convierte 1 ✦ en 1 ✸.',
    'Cada Líder de renombre convierte 1 ✦ en lo que dice su carta (✸ y/o ⛨). Los ✦ que sobran son fallos.',
    'Justo antes de quitar bajas, cada Sardaukar o Fedaykin anula 1 ⛨ de la tirada rival (también los que salen de un ✦).',
  ] },
  { sec: 'Batallas', titulo: 'Quitar bajas', fig: 'bajas', pag: 26, puntos: [
    'Empieza el atacante. Por cada impacto recibido: quita 1 Regular, cambia 1 Élite (o especial) por 1 Regular, o quita 1 Líder.',
    'Si no quedan unidades, los Líderes que queden también se retiran.',
    'Las unidades y los Líderes genéricos vuelven a la reserva; los de renombre van al Tanque de regeneración.',
    'Los impactos y ⛨ que sobren se pierden.',
  ] },
  { sec: 'Batallas', titulo: '¿Seguir, retirarse o avanzar?', fig: 'seguir', pag: 26, puntos: [
    'El atacante decide si sigue. Contra un Asentamiento, para seguir tiene que encajar 1 impacto; si no, la batalla se acaba.',
    'Si sigue, el defensor puede retirarse: el rival lo mueve a un Área adyacente vacía o libre para él (si es Harkonnen, sin Señal de gusano).',
    'Gana el atacante si el defensor se retira o es eliminado, y puede avanzar al Área atacada o quedarse.',
    'Si una Legión Harkonnen avanza a un Área con Señal de gusano, la Señal se revela.',
  ] },
  { sec: 'Batallas', titulo: 'Destruir Asentamientos y Sietch', fig: 'destruir', pag: 27, puntos: [
    'Un Asentamiento se destruye ganando la batalla con una Legión y avanzando. Si está vacío, se gana sin tirar.',
    'Gusanos, tormentas y cartas no destruyen Asentamientos.',
    'Sietch destruido: los Harkonnen suman su rango a la Supremacía.',
    'Asentamiento Harkonnen destruido: las 3 Presciencias avanzan su rango (Arrakeen 3, Carthag 2, poblado 1).',
  ], app: 'Hay un botón para cada Asentamiento y para cada rango de Sietch.' },
  { sec: 'Batallas', titulo: 'El Tanque de regeneración', fig: 'tanque', pag: 27, puntos: [
    'Un Líder de renombre eliminado va a la primera casilla del Tanque de su tablero, y su carta no se puede usar.',
    'Si la casilla está ocupada, empuja al que hay ahí una casilla.',
    'Cada vez que su bando gasta un dado (o un token Bene Gesserit), todos los del Tanque avanzan 1. El Poder del desierto no cuenta.',
    'Al salir de la última casilla, el Líder vuelve a estar disponible desde el turno siguiente.',
  ], app: 'La app mueve el Tanque sola cada vez que gastáis un dado.' },

  // ---------- El desierto ----------
  { sec: 'El desierto', titulo: 'Señales de gusano', fig: 'senales', pag: 30, puntos: [
    'Fichas bocabajo con tres caras: Arena (falsa alarma), Gusano y Gusano excavador (que solo sale en Desierto profundo).',
    'Si una Legión Harkonnen entra en un Área con Señal, aunque sea avanzando tras una batalla, la Señal se revela y se resuelve.',
    'Las Legiones Atreides nunca revelan Señales. Tampoco se revela una Señal puesta directamente donde ya hay una Legión Harkonnen o una Cosechadora.',
  ] },
  { sec: 'El desierto', titulo: 'Gusanos de arena', fig: 'gusanos', pag: 31, puntos: [
    'Nadie puede entrar ni atacar en un Área con gusano (sí cruzarla cabalgando o con Transporte).',
    'Mover: hasta 2 Áreas de Desierto; el destino, sin figuras ni fichas (salvo Estaciones).',
    'Atacar: se quita el gusano y ataca un Área a 1 o 2 (si es a 2, la primera es Desierto). Nunca en Montaña.',
    '4 dados (6 el Hacedor Salvaje): ✸ = 1 impacto; ✦ = 2 en Desierto profundo, 1 en Desierto, 0 en Meseta o Erg.',
    'Si en el Área solo hay una Cosechadora, se quitan ella y el gusano sin tirar.',
  ] },
  { sec: 'El desierto', titulo: '3. Peligros del desierto', fig: 'peligros', pag: 20, puntos: [
    'Se descartan las Señales de las Áreas con Legión Atreides o gusano.',
    'Los Atreides ponen 1 Señal bocabajo, sin mirarla, en cada Desierto con Legión Harkonnen o Cosechadora que no tenga ya Señal ni gusano.',
    'Se giran todas. Como mucho aparecen 4 gusanos (5 con el Hacedor); los Atreides eligen cuáles sobran.',
    'Gusano con solo una Cosechadora: se quita, salvo que la salve un Ala de acarreo de una Zona conectada. Con Legión Harkonnen: se retira y, si no puede, el gusano la ataca.',
  ] },
  { sec: 'El desierto', titulo: 'Tormentas de coriolis', fig: 'coriolis', pag: 20, puntos: [
    'Afectan a Mesetas, Ergs menores y Desiertos, salvo las 5 Mesetas centrales.',
    'Por cada Legión Harkonnen expuesta, los Atreides tiran 2 dados de combate.',
    '✸ = 1 impacto; ✦ = 2 en Desierto profundo, 1 en Desierto, 0 en Meseta o Erg. Las Legiones Atreides no sufren tormentas.',
  ] },
  { sec: 'El desierto', titulo: '4. Cosecha de especia', fig: 'cosecha', pag: 21, puntos: [
    'Se quitan las Cosechadoras que quedan: dan 1 de especia en Desierto y 2 en Desierto profundo.',
    'Cada marcador del Imperio: 2 de especia lo mantiene y 3 lo sube un escalón; si no se paga, baja.',
    'Acopio: con Supremacía 5 o menos, 3 de especia dan +1 Supremacía (una vez por cosecha).',
    'Se puede guardar 1 de especia en la Reserva para la ronda siguiente.',
  ], app: 'La calculadora de cosecha lo cuenta y aplica los vetos.' },
  { sec: 'El desierto', titulo: 'Vetos del Imperio', fig: 'vetos', pag: 21, puntos: [
    'Al acabar la cosecha se activa el veto de cada marcador que ha bajado o que está abajo del todo (todos, según la FAQ 3.1).',
    'Duran hasta la cosecha siguiente y afectan a los dos jugadores Harkonnen.',
    'Lo que hace cada veto está en su carta. En resumen: CHOAM baja el límite de apilamiento a 5, la Cofradía impide la Exploración y el Landsraad impide descartar cartas para sumar dados de combate.',
  ] },

  // ---------- Presciencia y Líderes ----------
  { sec: 'Presciencia', titulo: 'Cartas de Presciencia', fig: 'presciencia', pag: 28, puntos: [
    'Cada ronda hay 3 a la vista; los Atreides pueden reclamar 2 como mucho.',
    'Unas se reclaman durante las acciones, en cuanto se cumple lo que piden (en cualquier turno), y otras al empezar el Final de la ronda.',
    'Si piden «gastar 1 dado», ese dado es vuestra acción del turno. Al reclamarla, avanzan los marcadores que indica.',
    'Al final de la ronda se retiran las reclamadas y las que queráis; el resto vuelve al mazo.',
  ], app: 'En «Marcadores» se reclama la carta y la app lleva la cuenta de las 2 por ronda.' },
  { sec: 'Presciencia', titulo: 'Avanzar la Presciencia', fig: 'hitos', pag: 29, puntos: [
    'También avanza con las Estaciones ecológicas: +1 al símbolo oculto cuando una Legión Atreides acaba en su Área.',
    'Y al destruir Asentamientos Harkonnen.',
    'Paso 3: entran Chani (Yihad), Paul-Muad’Dib (KH) y la Reverenda Madre Jessica (Arena).',
    'Paso 6: Alia. Paso 8: las Atómicas.',
  ] },
  { sec: 'Presciencia', titulo: 'Las Atómicas de la familia', fig: 'atomicas', pag: 29, puntos: [
    'Con un marcador de Presciencia en 8 o más, los Atreides pueden detonarlas una vez, como acción libre en su turno.',
    'Eligen 1 de 3 fichas (Roca Astillada, Agujero en la Roca o Muralla Oeste): esa Montaña pasa a ser Desierto.',
    'Las Legiones de esa Área se mueven a una adyacente libre que elige el rival; si no hay, se destruyen.',
    'Desde entonces, las Legiones Harkonnen de alrededor quedan expuestas a tormentas y gusanos.',
  ] },
  { sec: 'Presciencia', titulo: 'Líderes que llegan y se van', fig: 'lideres', pag: 32, puntos: [
    'Thufir Hawat y Feyd-Rautha entran con la Supremacía (iconos del track). Feyd sustituye a Bestia Rabban.',
    'Los Harkonnen pueden retirar a Thufir descartando 2 o 3 «Planes de Hawat»: entonces entra Gaius Helen Mohiam.',
    'Un sustituto (Muad’Dib, Reverenda Madre Jessica, Feyd) ocupa el sitio del anterior: tablero, Tanque y carta gastada o no.',
    'Gurney Halleck se pone directamente en el tablero y no tiene acción especial. El Hacedor Salvaje es un gusano gigante que llega con las cartas Shai-Hulud.',
  ], app: 'La pestaña «Líderes» los lleva: en juego, gastados o en el Tanque.' },
  { sec: 'Presciencia', titulo: 'Tokens Bene Gesserit', fig: 'bg', pag: 33, puntos: [
    'Tras tirar los dados, cada bando puede poner 1 token como dado temporal en el resultado de su tablero con menos dados (si hay empate, eliges).',
    'Vale para todo lo que pide gastar un dado. Después sale de la partida.',
    'Atreides: 1 al empezar y +1 cada vez que la Supremacía llega a un símbolo Bene Gesserit.',
    'Harkonnen: 1 cuando entra Gaius Helen Mohiam y otro con la carta Programa de cría.',
  ] },

  // ---------- 2 contra 2 y final ----------
  { sec: '2 contra 2', titulo: 'Hablar entre compañeros: Conos de silencio', fig: 'conos', pag: 39, puntos: [
    'Los compañeros hablan siempre en voz alta y no se enseñan las cartas.',
    'Para hablar en secreto (por ejemplo, saliendo de la sala) se gasta 1 Cono de silencio: 3 minutos. Cada bando tiene 3.',
    'Cada jugador roba y juega solo de su mazo, con un máximo de 4 cartas en la mano.',
    'FAQ 3.1: la Casa Atreides puede robar del mazo Fremen y pasarle la carta al jugador Fremen.',
  ], app: 'El botón del Cono pone la cuenta atrás en todos los móviles y en la tele.' },
  { sec: '2 contra 2', titulo: 'Final de la ronda', fig: 'final', pag: 16, puntos: [
    '1. Los Atreides reclaman las Presciencias de final de ronda y se comprueba su Objetivo secreto.',
    '2. Se quitan los Ornitópteros y las Alas de acarreo. 3. Primero los Harkonnen, se pueden cambiar Líderes de renombre del tablero por genéricos.',
    '4. Las cartas de Líder gastadas vuelven boca arriba. 5. Cada jugador descarta hasta quedarse con 4 cartas.',
    '6. Los Atreides retiran o barajan las Presciencias reveladas. 7. Se recuperan los dados y empieza otra ronda.',
  ] },
  { sec: 'Fin', titulo: 'Y ahora, a jugar', fig: 'app', pag: null, puntos: [
    'La tele marca la ronda, el paso, los dados, los marcadores y los vetos.',
    'Cada móvil lleva su bando: apunta la tirada, gasta dados, reclama Presciencia y hace la cosecha.',
    'La app lleva sola el turno, el Tanque, los hitos, los vetos y la victoria.',
    'Si algo no cuadra con la mesa, «Deshacer» o «Correcciones». ¡Que fluya la especia!',
  ] },
];

export const SECCIONES = [...new Set(PASOS_TUTORIAL.map((p) => p.sec))];
