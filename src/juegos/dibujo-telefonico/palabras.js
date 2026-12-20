// Palabras para Dibujo telefónico: lista propia (no es la del juego). Cosas que se pueden dibujar,
// y algunas escenas y expresiones para que el teléfono se estropee con gracia. Separadas por comas.
// Añadir una = añadirla a la lista (sin repetir).
const TEXTO = `
Abeja, Abrazo, Acróbata, Aguacate, Alien, Ancla, Ángel, Araña, Arcoíris, Ardilla, Astronauta, Atasco, Aurora boreal,
Autobús, Avión de papel, Bailarina, Ballena, Balón de playa, Banana, Bañera, Barba, Barco pirata, Batido, Bebé,
Bicicleta, Bigote, Boda, Bombero, Bostezo, Botella con mensaje, Boxeador, Brujo, Búho, Buzo, Caballero, Cabra,
Cactus, Café, Caimán, Calabaza, Calcetín perdido, Camaleón, Camello, Campamento, Canguro, Caracol, Carrito de la compra,
Carta de amor, Casa encantada, Castillo de arena, Cebra, Cerdito, Chef, Chicle, Chimenea, Chiste malo, Churros,
Ciclista, Cine, Circo, Cocodrilo, Cohete, Columpio, Cometa, Concierto, Conejo, Corazón roto, Corona, Cowboy, Cuna,
Cumpleaños, Cupido, Delfín, Dentista, Detective, Diente, Dinosaurio, Disco, Dj, Dolor de cabeza, Dragón, Ducha,
Duende, Eclipse, Elefante, Ensalada, Erupción, Escalera, Esqueleto, Espantapájaros, Estornudo, Estrella fugaz,
Excursión, Faro, Fantasma, Flamenco, Foca, Fresa, Fuegos artificiales, Fuente, Gafas de sol, Galleta, Gallina,
Gamba, Gato negro, Gemelos, Gigante, Gimnasio, Girasol, Globo aerostático, Gnomo, Gorila, Granizo, Grúa, Guitarra,
Gusano, Hada, Hamaca, Hamburguesa, Helado, Helicóptero, Hielo, Hipo, Hipopótamo, Hombre lobo, Hormiga, Huevo frito,
Huracán, Iglú, Imán, Isla desierta, Jardín, Jirafa, Kárate, Koala, Laberinto, Ladrón, Lámpara mágica, Langosta,
Lavadora, León, Libro, Linterna, Llave, Lluvia, Lobo, Loro, Luna llena, Mago, Maleta, Manzana, Mapa del tesoro,
Mariposa, Mariquita, Martillo, Medusa, Melena, Mesa de ping-pong, Micrófono, Mimo, Mochila, Momia, Mono, Monstruo
debajo de la cama, Montaña rusa, Mosquito, Moto, Muñeco de nieve, Murciélago, Nadador, Naranja, Nariz, Navidad,
Nevera, Ninja, Nube, Ojo, Ola, Oreja, Oso panda, Oveja, Paella, Pájaro, Palomitas, Paracaídas, Paraguas, Pastel,
Patinete, Pato de goma, Payaso, Peluquero, Pescador, Pez globo, Piano, Picnic, Pijama, Piña, Pingüino, Pintor,
Pirámide, Pirata, Piscina, Pizza, Planeta, Playa, Pollito, Pulpo, Puente, Queso, Rana, Rascacielos, Ratón, Rayo,
Rey, Robot, Rosa, Saltamontes, Sandía, Selfi, Semáforo, Serpiente, Siesta, Sirena, Sofá, Sol, Sombrero de copa,
Submarino, Superhéroe, Surfista, Tarta, Taxi, Telaraña, Teléfono, Telescopio, Tenista, Tiburón, Tienda de campaña,
Tigre, Tijeras, Tirachinas, Tobogán, Tornado, Toro, Torre Eiffel, Tortuga, Tostadora, Tractor, Tren, Trineo,
Trompeta, Unicornio, Uvas, Vaca, Vacaciones, Vampiro, Velero, Ventilador, Viaje en el tiempo, Vikingo, Violín,
Volcán, Yoga, Yoyó, Zanahoria, Zapato, Zombi, Zorro, Zumo, Caer de culo, Hacer el pino, Tirar la toalla,
Estar en las nubes, Pájaro en mano, Llover a cántaros, Romper el hielo, Quedarse dormido, Perder el tren,
Comer como una lima, Cara de póker, Mundo al revés, Sacar la lengua, Tener mariposas en el estómago
`;

export const PALABRAS = [...new Set(TEXTO.replace(/\n/g, ' ').split(',').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean))];
