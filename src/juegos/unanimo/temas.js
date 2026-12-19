// Temas de Unánimo: lista propia, conceptos cotidianos de los que a cualquiera le salen 8 palabras.
export const TEMAS = `Viaje|Playa|Montaña|Granja|Circo|Hospital|Colegio|Aeropuerto|Cocina|Restaurante|Boda|Cumpleaños|Navidad|Halloween|Carnaval|Verano
Invierno|Otoño|Primavera|Lluvia|Nieve|Tormenta|Desierto|Selva|Bosque|Río|Isla|Volcán|Espacio|Luna|Sol|Mar
Barco|Avión|Tren|Coche|Bicicleta|Moto|Autobús|Metro|Camión|Taxi|Gasolinera|Carretera|Semáforo|Mapa|Hotel|Camping
Perro|Gato|Caballo|Vaca|Cerdo|Gallina|León|Elefante|Mono|Serpiente|Tiburón|Ballena|Abeja|Araña|Mariposa|Zoo
Dinosaurio|Dragón|Pirata|Princesa|Bruja|Vampiro|Fantasma|Robot|Superhéroe|Extraterrestre|Momia|Castillo|Tesoro|Magia|Vikingo|Caballero
Médico|Dentista|Bombero|Policía|Ladrón|Cárcel|Juez|Payaso|Cocinero|Camarero|Profesor|Peluquería|Astronauta|Detective|Pintor|Agricultor
Fútbol|Baloncesto|Tenis|Golf|Ciclismo|Piscina|Gimnasio|Boxeo|Esquí|Ajedrez|Olimpiadas|Maratón|Surf|Pesca|Estadio|Entrenador
Música|Guitarra|Piano|Concierto|Discoteca|Flamenco|Baile|Teatro|Cine|Televisión|Radio|Periódico|Libro|Biblioteca|Museo|Fotografía
Pizza|Hamburguesa|Paella|Tortilla|Queso|Chocolate|Helado|Café|Vino|Cerveza|Pan|Huevo|Fruta|Ensalada|Desayuno|Barbacoa
Supermercado|Mercado|Farmacia|Panadería|Banco|Oficina|Fábrica|Iglesia|Cementerio|Parque|Plaza|Ayuntamiento|Pueblo|Ciudad|Rascacielos|Puente
Casa|Salón|Dormitorio|Baño|Jardín|Garaje|Ventana|Escalera|Ascensor|Mudanza|Limpieza|Lavadora|Nevera|Sofá|Cama|Espejo
Ropa|Zapatos|Sombrero|Gafas|Joyas|Maquillaje|Perfume|Bolso|Uniforme|Costura|Reloj|Paraguas|Teléfono|Ordenador|Internet|Videojuego
Familia|Abuela|Bebé|Vecinos|Amistad|Amor|Beso|Miedo|Sueño|Risa|Suerte|Secreto|Dinero|Vacaciones|Lunes|Domingo
España|Francia|Italia|Japón|México|Egipto|Estados Unidos|Australia|Londres|París|Roma|Nueva York|Sevilla|Madrid|Barcelona|África
Fuego|Agua|Hielo|Noche|Fiesta|Guerra|Reciclaje|Electricidad|Accidente|Examen|Juego de mesa|Feria|Semana Santa|Reyes Magos|Lotería|Siesta`
  .split(/[|\n]/).map((x) => x.trim()).filter(Boolean);
