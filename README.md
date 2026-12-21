# LudotecAPP

Juegos de mesa online para jugar en grupo desde el móvil, sin servidor propio:
**GitHub Pages** (web estática) + **Firebase** (Realtime Database y Auth, plan gratuito).

Publicada en <https://jaen1.github.io/biblioteca/>

## Cómo se usa

1. Cualquiera entra con **su nombre**, sin cuenta (sesión anónima).
2. Arriba se ve quién está **conectado** y qué hace: en espera, mirando un juego, sentado en una sala o jugando.
3. Cada juego se abre en una ventana con su descripción y sus **reglas**.
4. Quien organiza pulsa **Iniciar sesión** y entra con su cuenta (ver «Usuarios y roles»).
5. El organizador **abre una sala** de un juego; aparece en «Salas», debajo de los conectados.
6. Los jugadores **se sientan** (por equipos, individual o 1 contra 1, según el juego).
7. El admin ajusta las opciones y pulsa **Lanzar partida**: todos los sentados pasan al juego a la vez.

Cada sala tiene su enlace (`…/#/sala/K7M2QX`) y QR, para entrar directamente.

**Pantallas (tele, tablet en la mesa):** lo más cómodo es abrir en la tele `jaen1.github.io/ludotecapp/tv`
(sin pedir nombre): enseña un código de 4 letras y el admin lo escribe en la sala («📺 Pantallas» →
«Conectar tele»); la tele pasa sola a la sala, ya activa (`…/#/pantalla/K7M2QX/tele`). Si cierran la sala,
la tele enseña «Volver al inicio» con el foco puesto (basta el OK del mando) y vuelve a `#/tv` con un
código nuevo. `404.html` convierte `…/tv` en `…/#/tv`.
También vale que un dispositivo abra `…/#/pantalla/K7M2QX` y aparece en la
sala como pantalla pendiente; el admin la **activa**. También puede convertir en pantalla a un
dispositivo sentado (botón 📺). Una pantalla no juega: en la espera muestra el código, el QR y los
asientos en grande, y durante la partida el **tablero público** del juego (en Triangulación, las
pistas destapadas, los intentos y el marcador; nunca las pistas ocultas).
El modo pantalla no tiene cabecera, así que siempre enseña «✕ Salir» (pide confirmar): deja de ser pantalla y vuelve
a LudotecAPP, o al código si es una tele. Un invitado vuelve solo a su pantalla al abrir la web; una cuenta no, porque
usa el mismo uid en todos sus aparatos (`pantallaPropia` en `nucleo/salas.js`).
El admin también puede **expulsar** jugadores, **cerrar salas** (una a una o las vacías) y preparar
**otra partida** en la misma sala.

## Estructura

```
src/
  app.jsx                  nombre, presencia, navegación (#/, #/sala/CODIGO, #/usuarios), inicio de sesión
  nucleo/
    red/                   Firebase (firebase.js), modo demo (demo.js), configuración (config.js)
    asientos.js            tipos de asiento: equipos, individual, duelo
    salas.js               abrir, sentarse, lanzar, cambiar de juego, expulsar, cerrar… (común a todos los juegos)
    permisos.js            roles: quién abre salas y quién gestiona cada una (`gestiona(net, room)`)
    usuarios.js            altas, roles, contraseñas y textos de error
    ui.jsx                 piezas comunes: asientos, opciones, ventanas, confirmaciones y `Lienzo` (tele sin scroll)
  biblioteca/Biblioteca.jsx  conectados, salas y catálogo
  biblioteca/Usuarios.jsx  pantalla «Usuarios» y ventana «Mi cuenta»
  sala/Sala.jsx            sala de espera y, al lanzar, el juego
  sala/CambiarJuego.jsx    cambiar de juego sin cerrar la sala (los jugadores se recolocan solos)
  juegos/
    catalogo.js            lista de juegos
    triangulacion/
      ficha.js             metadatos, reglas, asientos, opciones, iniciar()
      index.jsx            pantallas del juego una vez lanzado
      logica.js            reglas como funciones puras
      palabras.js          más de 1.000 mensajes en 6 categorías (una de cada en cada carta)
      acciones.js, texto.js, componentes.jsx, pantallas/
    artista-falso/         dibujo a trazos con un artista falso (basado en «A Fake Artist Goes to New York»)
    wavelength/            dial compartido por equipos (basado en «Wavelength»); el objetivo vive en el secreto del Psíquico
      ficha.js, logica.js (reglas puras), acciones.js, palabras.js (mazo de títulos),
      Lienzo.jsx (cuadro compartido), componentes.jsx, pantallas.jsx, index.jsx (juego y tablero)
    seas-of-strife/        bazas al revés (reglas «Strife» del autor); cada mano vive en el secreto de su jugador
      ficha.js, logica.js (reglas puras), acciones.js, index.jsx (juego y tablero)
    the-mind/              cooperativo sin hablar (de Wolfgang Warsch); cada móvil avisa solo de los errores
      ficha.js, logica.js (reglas puras), acciones.js, index.jsx (juego y tablero)
    secret-hitler/         roles ocultos (CC BY-NC-SA 4.0); un «máster» (la tele o el primer móvil) guarda roles y mazo
      ficha.js, logica.js (reglas puras), maestro.js (roles, mazo y respuestas), acciones.js, index.jsx (juego y tablero)
    skull-king/            bazas con apuesta (Grandpa Beck's); manos en el secreto de cada jugador, apuestas ocultas hasta el final
      ficha.js, logica.js (reglas puras), acciones.js, index.jsx (juego y tablero)
    smart10/               preguntas con 10 respuestas, individual o de 2 a 4 equipos; las respuestas viajan con la app
      ficha.js, logica.js (reglas puras), preguntas.js (mazo propio), acciones.js, index.jsx (juego y tablero)
    dune/                  compañero de mesa para Dune: La guerra de Arrakis (2 contra 2): ronda, dados, Tanque,
                           marcadores, especia y vetos; asientos por móvil (bando o mesa); el Objetivo secreto va en el secreto de cada móvil Atreides
      ficha.js, datos.js, textos.js (chuleta y FAQ), logica.js (reglas puras), acciones.js, index.jsx (móviles y tele),
      tutorial.js (guion del reglamento), figuras.jsx (dibujos propios), Tutorial.jsx (tutorial y PanelSala)
    unanimo/               coincidir en las palabras (de Theo y Ora Coster); las de cada uno viven en su secreto hasta que las dice
      ficha.js, temas.js (lista propia), texto.js (sugerir coincidencias), logica.js (reglas puras), acciones.js, index.jsx (móviles y tele)
    perudo/                dados y faroles (el «dudo» peruano); los dados de cada uno viven en su secreto y bastan dos móviles
                           encendidos, los que sean, para destapar la mesa (`partir` y `juntar` en logica.js)
      ficha.js, logica.js (reglas puras), acciones.js, piezas.jsx (dado y cubilete), index.jsx (juego y tablero), perudo.css
    musiquilla/            ordenar canciones por año; el DJ del turno las abre en Spotify con un enlace normal (sin API),
                           en su móvil o en un «aparato de la música» conectado como pantalla. Uso privado
      ficha.js (`soloAdmin`), logica.js (reglas puras), acciones.js, canciones.js (300: una línea por canción), mazos.js (épocas y en español), index.jsx (juego y tablero)
    codigo-secreto/        dos equipos y 25 palabras (Codenames); la clave solo está en los secretos de los dos jefes: la reparte
                           el móvil de uno y cada palabra tocada la destapa el móvil de un jefe
      ficha.js, palabras.js (lista propia), logica.js (reglas puras), acciones.js, index.jsx (juego y tablero), codigo.css
    solo-una/              cooperativo de pistas (Just One); las iguales se tachan solas y la mesa revisa antes de enseñarlas.
                           Ni la tele ni el móvil de quien adivina enseñan la palabra ni las pistas antes de tiempo
      ficha.js, palabras.js (lista propia), logica.js (reglas puras), acciones.js, index.jsx (juego y tablero), solo-una.css
    dibujo-telefonico/     el teléfono escacharrado dibujando (Telestrations); todos a la vez, cada uno en un cuaderno, y galería
                           al final. Las páginas van en jugadas/{sala}/dt/{autor} (regla propia: cada uno escribe solo las suyas)
      ficha.js, palabras.js (lista propia), logica.js (reglas puras y reparto de páginas), acciones.js, Pizarra.jsx (dibujar con el dedo), index.jsx (juego y tablero)
    lonja/                 juego propio para dos: comprar con hielo en una cinta, cambiar y vender antes de que bajen los precios;
                           todo va en `state` (cada jugada, una transacción), así no depende del móvil del otro
      ficha.js, logica.js (reglas puras), acciones.js, piezas.jsx (dibujos propios), index.jsx (juego y tablero), lonja.css, portada.jpg
database.rules.json        reglas de seguridad (protegen todo)
tests/                     reglas (npm run test:rules) y recorrido completo en modo demo
```

## Añadir un juego

1. Crea `src/juegos/<id>/` con:
   - `ficha.js`: `id`, `titulo`, `resumen`, `jugadores`, `duracion`, `color`, `reglas[]`,
     `textoLanzar(opciones)` (opcional, texto del botón de lanzar), `asientos` (`equipos`, `individual`, `duelo` o `grupos` con nombre propio y `comprobar(jugadores, opciones)`), `opciones` y `opcionesPorDefecto`, `iniciar(jugadores, opciones)` → estado inicial
     (con `phase` distinto de `lobby`). Opcionales: `alSalirJugador(estado, jugadores, uid)`,
     `resumenEstado(estado)`, `entrarConLaPartidaEmpezada` y `soloAdmin` (solo lo ven en el catálogo el owner y los admins;
     a sus salas se sienta cualquiera).
   - `index.jsx`: componente por defecto que recibe `{ net, code, room, uid, secret, ficha, onVolverALaSala }`
     y, opcionalmente, `export function Tablero({ room, ficha, net, code })` para las pantallas (solo datos públicos).
     También opcional: `export function PanelSala({ net, code, room, ficha })`, un panel para los organizadores que siguen la
     partida desde la vista de sala sin estar sentados (lo usa el tutorial de Dune).
2. Regístralo en `src/juegos/catalogo.js`.
3. Juegos de cartas: para la tele, `src/nucleo/MesaRedonda.jsx` sienta a los jugadores alrededor de una mesa
   (J1, J2… a la misma distancia) y pone delante de cada uno la carta que ha bajado (lo usan Seas of Strife, The Mind, Skull King, Prey Another Day y Schadenfreude).
   Tableros con mucha información: `Lienzo` (`src/nucleo/ui.jsx`) es un lienzo de 1920×1080 que se escala para caber
   entero en la pantalla, así nunca hay scroll en la tele (muchas le dicen a la página que miden 960×540). Dentro,
   las medidas van en px del lienzo, no en `vw`. Lo usan Dune (partida y tutorial) y Perudo.
4. Portada (opcional) para el carrusel de la biblioteca: deja `portada.jpg` (o `.png` / `.webp`) en la carpeta
   del juego, en vertical 3:4 (p. ej. 600×800). Se detecta sola al compilar; si no hay, se dibuja una con el título y el color.

Tipos de asiento:

```js
asientos: { tipo: 'equipos', equipos: ['A', 'B'], min: 1, max: 5 }
asientos: { tipo: 'individual', min: 3, max: 8 }
asientos: { tipo: 'duelo' }
```

Si los asientos dependen de una opción de la sala, añade `asientosSegun(opciones)` con la misma forma
(p. ej. The Mind: 2–4 jugadores, o hasta 6 con la opción «Extensión 5–6 jugadores»).

Opciones de sala (`ficha.opciones`): `si-no` (casilla), `numero` (`valores: [3, 4, 5]`) o `elegir`
(`valores: [{ v: 'calavera', t: 'Rey Calavera' }, …]`, guarda el texto `v`).

### Datos de una sala y seguridad

```
rooms/{CODIGO}/  game, host, createdAt, settings, players/{uid}, screens/{uid}, banned/{uid}, state, public/…
secrets/{CODIGO}/{uid}     zona privada de cada jugador (solo la lee él)
jugadas/{CODIGO}/…         datos voluminosos de una partida (trazos de Artista falso), fuera de rooms/
lobby/{uid}                conectados a la biblioteca
members/{uid}              owner: solo se da de alta a mano en la consola
usuarios/{uid}             nombre, usuario, rol (admin | usuario), activo, creado, por (nunca la contraseña)
```

- Abren salas el owner, los admins y los usuarios activos; cada usuario gestiona solo las suyas.
- Cada jugador escribe solo su asiento y su zona privada.
- `state` lo modifican los jugadores sentados con funciones puras del juego (transacciones).
- Para revelar información oculta, el juego pone en `state.authority` el uid de quien puede
  publicarla en `rooms/{CODIGO}/public/…` (en Triangulación, el Insider del turno).
- Para repartir cartas ocultas, el juego pone en `state.dealer` el uid de quien reparte: puede **escribir**
  (no leer) la zona privada de cada jugador (en Artista falso, el Maestro o el móvil que reparte sin Maestro;
  en Seas of Strife y The Mind, el primer móvil que pide repartir la ronda o el nivel).
- `state.turn` es el uid de quien tiene el turno: solo él añade jugadas en `jugadas/{CODIGO}/{ronda}/t{n}`
  (sin poder cambiar las anteriores) y su trazo en directo en `jugadas/{CODIGO}/live`.

## Usuarios y roles

| | Owner | Admin | Usuario | Invitado |
|---|---|---|---|---|
| Entrar y jugar | sí | sí | sí | sí |
| Abrir salas | sí | sí | sí | no |
| Gestionar salas (lanzar, opciones, cambiar de juego, tele, expulsar, cerrar) | todas | todas | las suyas | no |
| Crear y desactivar usuarios | sí | sí | no | no |
| Nombrar, quitar y desactivar admins | sí | no | no | no |

El owner y los admins dan de alta en la web, en **Usuarios** (`#/usuarios`): nombre, usuario o email,
contraseña inicial y rol. Cada persona cambia su contraseña tocando su rol, arriba a la derecha.

- Los permisos los aplica `database.rules.json`; `permisos.js` solo decide qué botones se ven.
- Al desactivar a alguien pierde los permisos al momento, pero su cuenta sigue en Authentication
  (borrarla del todo se hace en la consola).
- Quien entra con un email real puede recuperar la contraseña por correo. Quien entra con un nombre de usuario
  (por dentro, `nombre@biblioteca.local`) no: si la olvida, hay que cambiarla en la consola o crearle otra cuenta.
- Cualquiera podría registrarse en Firebase Auth por su cuenta, pero sin ficha en `usuarios` es un invitado más.

**Dar de alta al owner** (solo en la consola): Authentication → **Agregar usuario**, copia su **UID** y añádelo en
Realtime Database → `members` → `UID: "Nombre"`. Todo el que esté en `members` es owner.

## Desarrollo

```bash
npm install
npm run dev              # http://localhost:5173/  (añade ?demo para jugar en local sin Firebase)
npm run test:rules       # reglas de seguridad
npm run test:logica      # reglas de cada juego (funciones puras)
npm run build && npx vite preview --port 4175
python tests/partida_demo.py http://localhost:4175/   # recorrido completo con 5 pestañas
python tests/partida_dos_moviles.py http://localhost:4175/   # un móvil por equipo
python tests/partida_viva_voz.py http://localhost:4175/     # modo «A viva voz»
python tests/partida_pantalla.py http://localhost:4175/     # pantallas (tele / tablet)
python tests/partida_usuarios.py http://localhost:4175/     # roles: altas, permisos por sala, desactivar y cambiar contraseña
python tests/partida_tele.py http://localhost:4175/         # tele con código de 4 letras (#/tv) y vuelta al inicio al cerrar la sala
python tests/partida_salir_pantalla.py http://localhost:4175/   # salir del modo pantalla; una cuenta no se queda atrapada en él
python tests/partida_artista.py http://localhost:4175/      # Artista falso: 2 rondas con Maestro y una sin él
python tests/partida_complice.py http://localhost:4175/     # Artista falso, variante «El cómplice»
python tests/partida_wavelength.py http://localhost:4175/   # Wavelength: 2 contra 2 con tele
python tests/partida_seas.py http://localhost:4175/         # Seas of Strife: una ronda entera a 4 con tele
python tests/partida_mind.py http://localhost:4175/         # The Mind: niveles, error, estrella, ¡Alto!, modo ciego y tele
python tests/partida_skull.py http://localhost:4175/        # Skull King: partida entera a 4 con tele y todas las avanzadas (SK_SEED=n para variar)
python tests/partida_prey.py http://localhost:4175/        # Prey Another Day: partida entera a 4 con tele (PAD_SEED=n para variar)
python tests/partida_schaden.py http://localhost:4175/     # Schadenfreude: ronda a 4 con tele, siguiente ronda y fin de partida
python tests/partida_smart10.py http://localhost:4175/    # Smart10: 3 equipos con tele, todos los tipos de pregunta, llegar tarde e individual (S10_TODAS=1 revisa que cada pregunta quepa en la tele)
python tests/partida_unanimo.py http://localhost:4175/     # Unánimo: partida a 4 con tele (sinónimos, despistes, desempate) y una carta a 12
python tests/partida_dune.py http://localhost:4175/        # Dune: 2 contra 2 con tele, una ronda, un móvil sin batería y otro nuevo, victoria al tomar Arrakeen
python tests/partida_dune_mesa.py http://localhost:4175/   # Dune: 4 personas con un solo móvil para todos
python tests/partida_dune_tutorial.py http://localhost:4175/ # Dune: tutorial lanzado por el admin; cada paso cabe en una tele de 960×540 (TUT_CAPTURAS=1 guarda la tele y el móvil de cada paso)
python tests/partida_perudo.py http://localhost:4175/      # Perudo: partida a 4 con tele y Calza, otra a 3 con los dados ocultos, móviles apagados al destapar y tele sin scroll (PE_SEED=n para variar)
python tests/partida_musiquilla.py http://localhost:4175/  # Musiquilla: a 4 con tele, robos, saltar, comprar, otro DJ, llegar tarde, equipos con un móvil, DJ fijo y tele llena a 10
python tests/partida_codigo.py http://localhost:4175/      # Código Secreto: ronda a 4 con tele (civil, regalo, pasar, recarga del jefe), asesino y un móvil por equipo con pista en voz alta
python tests/partida_solo_una.py http://localhost:4175/    # Solo una: 13 cartas a 4 con tele (repetidas, tachar a mano, otra palabra, darla por buena) y dos pistas cada uno a 3
python tests/partida_dibujo.py http://localhost:4175/      # Dibujo telefónico: a 4 con tele (deshacer, recarga con borrador, página en blanco, galería entera) y reparto a 5
python tests/partida_lonja.py http://localhost:4175/       # Lonja: partida entera a dos con tele, lo del rival oculto y visible, y empezar de nuevo la jornada (LO_SEED=n para variar)
python tests/partida_dune_tele.py http://localhost:4175/    # Dune: la tele sin scroll de 960×540 a 1920×1200, con vetos, Tanque, Cono y registro largo
```

En modo demo cada pestaña es una persona, y se entra como owner con cualquier usuario y la
contraseña `demo`. Con Firebase real, `?pestana` hace que cada pestaña sea un usuario distinto.

Cada `push` a `main` comprueba las reglas, compila y publica en GitHub Pages.
