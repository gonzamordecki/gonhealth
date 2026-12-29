'use strict';
// Listas genéricas. El plan personal NO va acá: se importa desde un archivo privado.
const DM = ['Desayuno', 'Merienda', 'Snack'], AC = ['Almuerzo', 'Cena'];
const G = (name, foods, moments) => ({ name, moments, foods: foods.split(', ').map(n => ({ n })) });
const FOODS = { groups: [
  G('Bebidas', 'Agua, Café, Café con leche, Mate, Té, Jugo de naranja, Refresco light'),
  G('Lácteos', 'Leche, Yogur, Queso, Queso de untar, Ricotta', DM),
  G('Panes y cereales', 'Pan, Tostada, Galletas de arroz, Galletas, Avena, Granola, Cereales', DM),
  G('Para untar', 'Mermelada, Dulce de leche, Manteca, Mantequilla de maní, Miel', DM),
  G('Frutas', 'Banana, Manzana, Naranja, Mandarina, Pera, Durazno, Frutillas, Kiwi, Uvas, Palta, Frutos secos'),
  G('Proteínas', 'Huevo, Jamón, Proteína en polvo, Barrita proteica', DM),
  G('Proteínas', 'Carne vacuna, Carne picada, Pollo, Pescado, Atún, Cerdo, Huevo, Tofu, Hamburguesa, Milanesa', AC),
  G('Hidratos', 'Arroz, Fideos, Papa, Boniato, Quinoa, Polenta, Lentejas, Garbanzos, Porotos, Pan, Pizza, Tarta, Empanadas', AC),
  G('Vegetales', 'Lechuga, Tomate, Zanahoria, Rúcula, Espinaca, Zapallo, Zapallitos, Brócoli, Morrón, Cebolla, Choclo', AC),
  G('Grasas y aderezos', 'Aceite de oliva, Aceitunas, Mayonesa, Mostaza, Kétchup, Salsa de soja', AC),
] };
const GYM = { groups: [
  G('Piernas y glúteos', 'Sentadilla con barra, Sentadilla en Smith, Sentadilla búlgara, Sentadilla con mancuerna, Prensa, Hack, Estocadas, Sillón de cuádriceps, Camilla de isquios, Peso muerto rumano, Hip thrust, Patada de glúteo, Aductores en máquina, Abductores en máquina, Subidas al cajón, Gemelos parado, Gemelos sentado'),
  G('Pecho', 'Pecho plano con barra, Pecho plano con mancuernas, Pecho inclinado con barra, Pecho inclinado con mancuernas, Pecho declinado, Pecho en máquina, Aperturas con mancuernas, Mariposa, Cruce de poleas, Fondos en paralelas, Flexiones de brazos'),
  G('Espalda', 'Dominadas, Polea al pecho, Remo con barra, Remo con mancuerna, Remo bajo en polea, Remo en máquina, Pullover en polea, Peso muerto, Espinales'),
  G('Hombros', 'Press militar con barra, Press de hombros con mancuernas, Press de hombros en máquina, Vuelos laterales, Vuelos frontales, Vuelos posteriores, Remo al mentón, Face pull, Encogimientos de trapecio'),
  G('Bíceps', 'Curl con barra, Curl con barra W, Curl alternado con mancuernas, Curl martillo, Banco Scott, Curl concentrado, Bíceps en polea'),
  G('Tríceps', 'Tríceps en polea, Tríceps con soga, Press francés, Tríceps tras nuca, Patada de tríceps, Fondos en banco, Pecho agarre cerrado'),
  G('Abdominales', 'Abdominales cortos, Abdominales bicicleta, Elevación de piernas, Plancha, Plancha lateral, Rueda abdominal, Abdominales en polea'),
  G('Cardio', 'Cinta, Bicicleta fija, Elíptico, Escalador, Remo ergómetro, Saltar la cuerda'),
] };
const SPORTS = { groups: [G('Deportes', 'Fútbol 5, Fútbol 7, Fútbol 11, Pádel, Tenis, Básquetbol, Vóleibol, Hándbol, Rugby, Hockey, Correr, Caminata, Bicicleta, Natación, Surf, Boxeo, Artes marciales, Crossfit, Yoga, Pilates, Escalada, Golf, Patín, Ping pong')] };
