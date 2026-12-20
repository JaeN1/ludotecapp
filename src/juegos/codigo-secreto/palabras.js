// Palabras de Código Secreto: lista propia (no es la del juego). Mejor si tienen varios sentidos
// (Banco, Gato, Planta…), son cortas para caber en la cuadrícula del móvil y se entienden solas.
// Añadir una = añadirla a la lista (sin repetir).
const TEXTO = `
Agente Agua Águila Aguja Ala Alambre Alfiler Alga Alma Ancla Ángel Anillo Antena Araña Árbol Arco Arena Armario
Asiento Ataque Avión Azúcar Bala Balón Ballena Banco Banda Bandera Baño Bar Barco Barra Base Bastón Batería Beso
Biblioteca Bigote Billete Blanco Bloque Boca Bola Bolsa Bomba Bombero Borde Bosque Bota Botón Brazo Bruja Burbuja
Burro Caballo Cabeza Cable Cabra Cadena Café Caja Calavera Calcetín Cama Cámara Camino Campana Campo Canal Cangrejo
Caña Capa Capitán Cara Carga Carta Casa Casco Castillo Cebolla Cepillo Cerdo Cerebro Cereza Cero Chocolate Cielo
Cine Cinta Círculo Cisne Ciudad Clave Clavo Cocina Coche Cohete Cola Columna Cometa Concha Copa Corazón Corbata
Corona Correo Corte Cristal Cruz Cuadro Cubo Cuchillo Cuello Cuerda Cuerno Cuervo Cueva Cura Dama Dedo Diamante
Diente Dinosaurio Disco Dragón Ducha Duende Eco Edad Enano Enchufe Escalera Escoba Escudo Espacio Espada Espejo
Espía Esponja Estación Estrella Fábrica Falda Fantasma Faro Fiesta Fila Flecha Flor Foca Foco Fondo Fuego Fuente
Gafas Gallina Gancho Gato Gigante Globo Gol Golpe Gorila Gorro Grano Grúa Guante Guerra Guía Guitarra Gusano
Hada Hielo Hierba Hilo Hoja Hombro Hongo Hormiga Horno Hospital Hotel Huella Hueso Huevo Humo Iglesia Isla Jabón
Jamón Jardín Jaula Jefe Jirafa Juego Juez Jugador Ladrón Lago Lámpara Lana Lápiz Láser Lata Lazo Leche León Letra
Libro Liga Lima Limón Línea Lino Llama Llave Lobo Lomo Loro Luna Luz Madera Mago Maleta Mancha Mano Manta Manzana
Mapa Máquina Mar Marca Marco Mariposa Martillo Máscara Masa Media Medalla Médico Melón Mente Mercado Mesa Metro
Micrófono Miel Mina Misil Mono Montaña Moneda Mono Mosca Motor Muela Muelle Muñeca Muro Música Nariz Nave Nido
Niebla Nieve Noche Nota Nube Nudo Número Ojo Ola Olimpo Onda Oro Orquesta Oso Oveja Pájaro Pala Palacio Palma
Palo Paloma Pan Panda Pantalla Papel Paracaídas Parque Pasta Pastel Pata Patata Pato Pavo Pecho Peine Pelo
Pelota Pera Perla Perro Pesca Pez Piano Pico Pie Piedra Piel Pila Piloto Pimienta Pino Pinza Pirata Pirámide
Pista Pistola Planeta Planta Plata Plátano Plato Playa Pluma Policía Pollo Polo Puente Puerta Pulpo Punta Punto
Queso Radio Raíz Rama Rana Rata Ratón Raya Rayo Red Regla Reina Reloj Rey Río Robot Roca Rodilla Rosa Rueda
Sable Sal Salto Sangre Sartén Selva Señal Serpiente Seta Silla Sirena Sobre Sol Soldado Sombra Sombrero Submarino
Taco Tambor Tanque Tarta Taza Teatro Teclado Techo Tela Teléfono Templo Tenedor Tiburón Tienda Tierra Tigre Tijeras
Tinta Tiro Toalla Tomate Toro Torre Tortuga Traje Tren Triángulo Trompa Trono Tubo Tuerca Unicornio Uña Uva Vaca
Vacuna Vampiro Vaso Vela Venda Ventana Verano Vestido Vía Viento Vino Violín Volcán Yate Yema Yogur Zapato Zorro
Atlas Bolígrafo Canguro Carnaval Chaqueta Coco Cuna Delfín Escorpión Estrella Hada Hamaca Imán Jaguar Kiwi Momia
Nevera Ninja Ola Orquídea Panal Parche Pingüino Plano Rascacielos Satélite Tobogán Trampa Trébol Trufa Vaquero
`;

export const PALABRAS = [...new Set(TEXTO.split(/\s+/).filter(Boolean))];
