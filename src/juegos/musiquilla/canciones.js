// Mazo de Musiquilla: año|título|artista, una canción por línea. Acaban en «|es» las que se cantan en español.
// El año es el de la primera publicación de esa grabación, en single o en disco (no el de remasterizaciones,
// recopilatorios ni reediciones, que es el que suele enseñar Spotify). Añadir una canción = añadir una línea
// (y poner al día los totales de mazos.js; si no, avisa el test).
import { mazoDe } from './mazos.js';

const LISTA = String.raw`
1947|La vie en rose|Édith Piaf
1954|Rock Around the Clock|Bill Haley & His Comets
1955|Tutti Frutti|Little Richard
1956|Que Será, Será|Doris Day
1957|Jailhouse Rock|Elvis Presley
1957|Great Balls of Fire|Jerry Lee Lewis
1958|Johnny B. Goode|Chuck Berry
1958|La Bamba|Ritchie Valens|es
1958|Nel blu, dipinto di blu (Volare)|Domenico Modugno
1960|Non, je ne regrette rien|Édith Piaf
1961|Stand by Me|Ben E. King
1961|Hit the Road Jack|Ray Charles
1961|Can't Help Falling in Love|Elvis Presley
1962|Love Me Do|The Beatles
1963|Twist and Shout|The Beatles
1963|Surfin' U.S.A.|The Beach Boys
1964|Oh, Pretty Woman|Roy Orbison
1964|The House of the Rising Sun|The Animals
1964|The Girl from Ipanema|Stan Getz y Astrud Gilberto
1965|(I Can't Get No) Satisfaction|The Rolling Stones
1965|Yesterday|The Beatles
1965|I Got You (I Feel Good)|James Brown
1965|Feeling Good|Nina Simone
1965|California Dreamin'|The Mamas & the Papas
1966|Paint It, Black|The Rolling Stones
1966|Black Is Black|Los Bravos
1966|Yo soy aquél|Raphael|es
1966|Strangers in the Night|Frank Sinatra
1966|I'm a Believer|The Monkees
1966|Un sorbito de champagne|Los Brincos|es
1967|Respect|Aretha Franklin
1967|What a Wonderful World|Louis Armstrong
1968|Hey Jude|The Beatles
1968|La, la, la|Massiel|es
1968|Mrs. Robinson|Simon & Garfunkel
1968|Born to Be Wild|Steppenwolf
1969|My Way|Frank Sinatra
1969|Fortunate Son|Creedence Clearwater Revival
1969|Space Oddity|David Bowie
1969|Here Comes the Sun|The Beatles
1969|Sweet Caroline|Neil Diamond
1969|María Isabel|Los Payos|es
1969|Cuéntame|Fórmula V|es
1970|Let It Be|The Beatles
1970|Un rayo de sol|Los Diablos|es
1971|Imagine|John Lennon
1971|Stairway to Heaven|Led Zeppelin
1971|Take Me Home, Country Roads|John Denver
1971|Mediterráneo|Joan Manuel Serrat|es
1972|Smoke on the Water|Deep Purple
1972|Superstition|Stevie Wonder
1972|Libre|Nino Bravo|es
1973|Knockin' on Heaven's Door|Bob Dylan
1973|Eres tú|Mocedades|es
1973|Piano Man|Billy Joel
1973|Jolene|Dolly Parton
1974|Waterloo|ABBA
1974|Sweet Home Alabama|Lynyrd Skynyrd
1974|Porque te vas|Jeanette|es
1975|Bohemian Rhapsody|Queen
1975|Saca el güisqui, cheli|Desmadre 75|es
1976|Dancing Queen|ABBA
1976|Hotel California|Eagles
1977|Gavilán o paloma|Pablo Abraira|es
1977|Stayin' Alive|Bee Gees
1977|We Will Rock You|Queen
1977|"Heroes"|David Bowie
1977|Yes Sir, I Can Boogie|Baccara
1977|Soy un truhán, soy un señor|Julio Iglesias|es
1978|I Will Survive|Gloria Gaynor
1978|Y.M.C.A.|Village People
1978|Roxanne|The Police
1978|Vivir así es morir de amor|Camilo Sesto|es
1978|Rasputin|Boney M.
1978|Sultans of Swing|Dire Straits
1978|You're the One That I Want|John Travolta y Olivia Newton-John
1978|Pedro Navaja|Rubén Blades y Willie Colón|es
1979|Another Brick in the Wall, Pt. 2|Pink Floyd
1979|Highway to Hell|AC/DC
1979|Don't Stop 'Til You Get Enough|Michael Jackson
1979|Gimme! Gimme! Gimme!|ABBA
1979|London Calling|The Clash
1979|La leyenda del tiempo|Camarón de la Isla|es
1980|Back in Black|AC/DC
1980|Another One Bites the Dust|Queen
1980|Chica de ayer|Nacha Pop|es
1980|Horror en el hipermercado|Alaska y los Pegamoides|es
1980|Santa Lucía|Miguel Ríos|es
1981|Don't Stop Believin'|Journey
1981|Under Pressure|Queen y David Bowie
1981|Tainted Love|Soft Cell
1981|Hoy no me puedo levantar|Mecano|es
1981|In the Air Tonight|Phil Collins
1981|Maneras de vivir|Leño|es
1982|Billie Jean|Michael Jackson
1982|Eye of the Tiger|Survivor
1982|Africa|Toto
1982|Me colé en una fiesta|Mecano|es
1982|Bienvenidos|Miguel Ríos|es
1982|¿Y cómo es él?|José Luis Perales|es
1983|Malos tiempos para la lírica|Golpes Bajos|es
1983|Cadillac solitario|Loquillo y los Trogloditas|es
1983|Every Breath You Take|The Police
1983|Sweet Dreams (Are Made of This)|Eurythmics
1983|Girls Just Want to Have Fun|Cyndi Lauper
1983|Karma Chameleon|Culture Club
1983|Vamos a la playa|Righeira|es
1983|Flashdance... What a Feeling|Irene Cara
1983|Sunday Bloody Sunday|U2
1983|99 Luftballons|Nena
1984|Like a Virgin|Madonna
1984|Wake Me Up Before You Go-Go|Wham!
1984|Forever Young|Alphaville
1984|Ghostbusters|Ray Parker Jr.
1984|Escuela de calor|Radio Futura|es
1984|Ni tú ni nadie|Alaska y Dinarama|es
1985|Money for Nothing|Dire Straits
1985|Devuélveme a mi chica|Hombres G|es
1985|Everybody Wants to Rule the World|Tears for Fears
1985|Running Up That Hill|Kate Bush
1985|Agradecido|Rosendo|es
1986|Cruz de navajas|Mecano|es
1986|A quién le importa|Alaska y Dinarama|es
1986|La puerta de Alcalá|Ana Belén y Víctor Manuel|es
1986|Livin' on a Prayer|Bon Jovi
1986|The Final Countdown|Europe
1986|Walk Like an Egyptian|The Bangles
1986|Take My Breath Away|Berlin
1986|Al calor del amor en un bar|Gabinete Caligari|es
1987|Never Gonna Give You Up|Rick Astley
1987|With or Without You|U2
1987|I Wanna Dance with Somebody|Whitney Houston
1987|Sweet Child O' Mine|Guns N' Roses
1987|(I've Had) The Time of My Life|Bill Medley y Jennifer Warnes
1987|Bamboléo|Gipsy Kings|es
1987|Lucha de gigantes|Nacha Pop|es
1987|Barcelona|Freddie Mercury y Montserrat Caballé
1987|Camino Soria|Gabinete Caligari|es
1988|Sabor de amor|Danza Invisible|es
1988|Mujer contra mujer|Mecano|es
1988|Don't Worry, Be Happy|Bobby McFerrin
1989|Like a Prayer|Madonna
1989|Lambada|Kaoma
1989|Voy a pasármelo bien|Hombres G|es
1990|Nothing Compares 2 U|Sinéad O'Connor
1990|Ice Ice Baby|Vanilla Ice
1990|U Can't Touch This|MC Hammer
1990|Enjoy the Silence|Depeche Mode
1990|Wind of Change|Scorpions
1990|Burbujas de amor|Juan Luis Guerra|es
1990|Veneno en la piel|Radio Futura|es
1990|Entre dos tierras|Héroes del Silencio|es
1991|Smells Like Teen Spirit|Nirvana
1991|Losing My Religion|R.E.M.
1991|Black or White|Michael Jackson
1991|Así me gusta a mí|Chimo Bayo|es
1992|I Will Always Love You|Whitney Houston
1992|Rhythm Is a Dancer|Snap!
1992|Amigos para siempre|Los Manolos|es
1992|Killing in the Name|Rage Against the Machine
1992|Creep|Radiohead
1993|What Is Love|Haddaway
1993|Macarena|Los del Río|es
1993|Mi tierra|Gloria Estefan|es
1994|La soledad|Laura Pausini|es
1994|Zombie|The Cranberries
1994|All I Want for Christmas Is You|Mariah Carey
1994|Siete vidas|Antonio Flores|es
1995|Wonderwall|Oasis
1995|Gangsta's Paradise|Coolio
1995|Lemon Tree|Fool's Garden
1996|Wannabe|Spice Girls
1996|Killing Me Softly With His Song|Fugees
1996|La flaca|Jarabe de Palo|es
1996|So payaso|Extremoduro|es
1997|Barbie Girl|Aqua
1997|My Heart Will Go On|Céline Dion
1997|Bitter Sweet Symphony|The Verve
1997|Torn|Natalie Imbruglia
1997|Corazón partío|Alejandro Sanz|es
1997|Desátame|Mónica Naranjo|es
1998|...Baby One More Time|Britney Spears
1998|Believe|Cher
1998|Ciega, sordomuda|Shakira|es
1998|La vida es un carnaval|Celia Cruz|es
1999|19 días y 500 noches|Joaquín Sabina|es
1999|Livin' la Vida Loca|Ricky Martin
1999|Smooth|Santana y Rob Thomas
1999|All Star|Smash Mouth
1999|I Want It That Way|Backstreet Boys
1999|Mambo No. 5|Lou Bega
1999|Californication|Red Hot Chili Peppers
1999|La raja de tu falda|Estopa|es
2000|It's My Life|Bon Jovi
2000|Yellow|Coldplay
2000|Bye Bye Bye|*NSYNC
2000|Who Let the Dogs Out|Baha Men
2000|In the End|Linkin Park
2000|One More Time|Daft Punk
2000|Fiesta pagana|Mägo de Oz|es
2000|La bomba|King África|es
2000|La playa|La Oreja de Van Gogh|es
2001|Can't Get You Out of My Head|Kylie Minogue
2001|Suerte|Shakira|es
2001|Yo quiero bailar|Sonia y Selena|es
2001|Sin miedo a nada|Álex Ubago|es
2002|Aserejé|Las Ketchup|es
2002|Lose Yourself|Eminem
2002|Ave María|David Bisbal|es
2002|A Dios le pido|Juanes|es
2002|Sin ti no soy nada|Amaral|es
2002|Obsesión|Aventura|es
2003|Crazy in Love|Beyoncé y Jay-Z
2003|Seven Nation Army|The White Stripes
2003|Hey Ya!|OutKast
2003|Bring Me to Life|Evanescence
2003|Mr. Brightside|The Killers
2003|Dragostea din tei|O-Zone
2003|Rosas|La Oreja de Van Gogh|es
2004|Gasolina|Daddy Yankee|es
2004|Yeah!|Usher
2004|La camisa negra|Juanes|es
2004|Boulevard of Broken Dreams|Green Day
2004|Antes muerta que sencilla|María Isabel|es
2005|La tortura|Shakira y Alejandro Sanz|es
2005|Hung Up|Madonna
2005|Feel Good Inc.|Gorillaz
2005|Zapatillas|El Canto del Loco|es
2005|Caminando por la vida|Melendi|es
2005|El universo sobre mí|Amaral|es
2006|Hips Don't Lie|Shakira y Wyclef Jean
2006|Rehab|Amy Winehouse
2006|Crazy|Gnarls Barkley
2006|Me voy|Julieta Venegas|es
2007|Umbrella|Rihanna
2008|Viva la Vida|Coldplay
2008|Poker Face|Lady Gaga
2008|I'm Yours|Jason Mraz
2008|Baila el Chiki-chiki|Rodolfo Chikilicuatre|es
2008|Colgando en tus manos|Carlos Baute y Marta Sánchez|es
2009|I Gotta Feeling|The Black Eyed Peas
2010|Waka Waka (Esto es África)|Shakira|es
2010|Rolling in the Deep|Adele
2010|Danza Kuduro|Don Omar y Lucenzo|es
2010|Solamente tú|Pablo Alborán|es
2011|Party Rock Anthem|LMFAO
2011|Ai se eu te pego|Michel Teló
2011|Somebody That I Used to Know|Gotye y Kimbra
2011|Moves Like Jagger|Maroon 5 y Christina Aguilera
2011|Call Me Maybe|Carly Rae Jepsen
2011|Titanium|David Guetta y Sia
2012|Gangnam Style|PSY
2012|Ho Hey|The Lumineers
2013|Get Lucky|Daft Punk y Pharrell Williams
2013|Wake Me Up|Avicii
2013|Happy|Pharrell Williams
2013|Vivir mi vida|Marc Anthony|es
2013|Take Me to Church|Hozier
2014|Bailando|Enrique Iglesias|es
2014|Shake It Off|Taylor Swift
2014|Uptown Funk|Mark Ronson y Bruno Mars
2014|Thinking Out Loud|Ed Sheeran
2015|Hello|Adele
2015|Lean On|Major Lazer y DJ Snake
2015|El mismo sol|Álvaro Soler|es
2015|Ginza|J Balvin|es
2016|La bicicleta|Carlos Vives y Shakira|es
2016|Duele el corazón|Enrique Iglesias y Wisin|es
2016|Me rehúso|Danny Ocean|es
2017|Despacito|Luis Fonsi y Daddy Yankee|es
2017|Shape of You|Ed Sheeran
2017|Havana|Camila Cabello
2017|Mi gente|J Balvin y Willy William|es
2018|Malamente|Rosalía|es
2018|Lo malo|Aitana y Ana Guerra|es
2018|Shallow|Lady Gaga y Bradley Cooper
2018|Calma|Pedro Capó|es
2019|Bad Guy|Billie Eilish
2019|Blinding Lights|The Weeknd
2019|Dance Monkey|Tones and I
2019|Con altura|Rosalía y J Balvin|es
2019|Tusa|Karol G y Nicki Minaj|es
2020|Levitating|Dua Lipa
2020|Dákiti|Bad Bunny y Jhay Cortez|es
2020|Tú me dejaste de querer|C. Tangana|es
2021|Todo de ti|Rauw Alejandro|es
2022|As It Was|Harry Styles
2022|Quevedo: Bzrp Music Sessions, Vol. 52|Bizarrap y Quevedo|es
2022|Despechá|Rosalía|es
2022|Tití me preguntó|Bad Bunny|es
2023|Flowers|Miley Cyrus
2023|Shakira: Bzrp Music Sessions, Vol. 53|Bizarrap y Shakira|es
2023|Ella baila sola|Eslabon Armado y Peso Pluma|es
2024|Espresso|Sabrina Carpenter
2024|Birds of a Feather|Billie Eilish
2024|Si antes te hubiera conocido|Karol G|es
2024|Beautiful Things|Benson Boone
2024|APT.|ROSÉ y Bruno Mars
2025|DtMF|Bad Bunny|es
2025|Golden|HUNTR/X
`;

const enlazable = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// El id sale del título y el artista: sirve como clave en la base de datos y no cambia al reordenar la lista
export const CANCIONES = LISTA.trim().split('\n').map((l) => {
  const [anio, titulo, artista, idioma] = l.split('|');
  return { id: `${enlazable(titulo).slice(0, 28)}--${enlazable(artista).slice(0, 16)}`, anio: Number(anio), titulo, artista, es: idioma === 'es' };
});

const INDICE = new Map(CANCIONES.map((c) => [c.id, c]));
export const cancionDe = (id) => INDICE.get(id) || null;

// Enlace normal que abre Spotify buscando la canción (no usa su API: quien pone la música le da al play)
export const enlaceSpotify = (c) => `https://open.spotify.com/search/${encodeURIComponent(`${c.titulo} ${c.artista.replace(/ y /g, ' ')}`.replace(/\//g, ' '))}`;

// Una canción al azar que no haya salido en esta partida y, si se puede, tampoco en las anteriores de este móvil
// `mazo`: las canciones elegidas en la sala. Si se acaban a mitad de partida, se sigue con el resto.
export function sacar(usadas, vistas = [], azar = Math.random, mazo = 'todas') {
  const quedan = CANCIONES.filter((c) => !usadas?.[c.id]);
  const delMazo = quedan.filter(mazoDe(mazo).vale);
  const libres = delMazo.length ? delMazo : quedan;
  const v = new Set(vistas);
  const nuevas = libres.filter((c) => !v.has(c.id));
  const de = nuevas.length ? nuevas : libres.length ? libres : CANCIONES;
  return de[Math.floor(azar() * de.length)].id;
}
