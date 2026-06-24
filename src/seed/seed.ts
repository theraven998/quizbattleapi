import '../config/env';

import mongoose from 'mongoose';
import { Question, Category } from '../models/Question';

interface SeedQuestion {
  category: Category;
  difficulty: 'easy' | 'medium' | 'hard';
  text: string;
  options: string[];
  correctIndex: number;
}

const seeds: SeedQuestion[] = [
  // ── Historia ──────────────────────────────────────────────────────────────
  {
    category: 'historia',
    difficulty: 'easy',
    text: '¿En qué año comenzó la Primera Guerra Mundial?',
    options: ['1905', '1914', '1918', '1939'],
    correctIndex: 1,
  },
  {
    category: 'historia',
    difficulty: 'easy',
    text: '¿Quién fue el primer presidente de los Estados Unidos?',
    options: ['Abraham Lincoln', 'Thomas Jefferson', 'George Washington', 'John Adams'],
    correctIndex: 2,
  },
  {
    category: 'historia',
    difficulty: 'medium',
    text: '¿En qué ciudad fue firmada la Declaración de Independencia de EE.UU.?',
    options: ['Boston', 'Nueva York', 'Washington D.C.', 'Filadelfia'],
    correctIndex: 3,
  },
  {
    category: 'historia',
    difficulty: 'medium',
    text: '¿Qué civilización construyó las pirámides de Giza?',
    options: ['Griega', 'Romana', 'Egipcia', 'Maya'],
    correctIndex: 2,
  },
  {
    category: 'historia',
    difficulty: 'hard',
    text: '¿En qué año cayó el Muro de Berlín?',
    options: ['1987', '1991', '1989', '1993'],
    correctIndex: 2,
  },
  {
    category: 'historia',
    difficulty: 'hard',
    text: '¿Qué tratado puso fin a la Primera Guerra Mundial?',
    options: ['Tratado de Versalles', 'Tratado de París', 'Tratado de Westfalia', 'Tratado de Utrecht'],
    correctIndex: 0,
  },
  {
    category: 'historia',
    difficulty: 'medium',
    text: '¿Quién lideró la Revolución Cubana junto a Fidel Castro?',
    options: ['Simón Bolívar', 'Che Guevara', 'Emiliano Zapata', 'Hugo Chávez'],
    correctIndex: 1,
  },

  // ── Ciencia y Naturaleza ─────────────────────────────────────────────────
  {
    category: 'ciencia',
    difficulty: 'easy',
    text: '¿Cuál es el planeta más grande del sistema solar?',
    options: ['Saturno', 'Neptuno', 'Júpiter', 'Urano'],
    correctIndex: 2,
  },
  {
    category: 'ciencia',
    difficulty: 'easy',
    text: '¿Cuál es el símbolo químico del oro?',
    options: ['Go', 'Or', 'Ag', 'Au'],
    correctIndex: 3,
  },
  {
    category: 'ciencia',
    difficulty: 'medium',
    text: '¿Cuántos cromosomas tiene una célula humana normal?',
    options: ['23', '46', '48', '44'],
    correctIndex: 1,
  },
  {
    category: 'ciencia',
    difficulty: 'medium',
    text: '¿A qué velocidad viaja la luz en el vacío (aproximadamente)?',
    options: ['150.000 km/s', '300.000 km/s', '500.000 km/s', '1.000.000 km/s'],
    correctIndex: 1,
  },
  {
    category: 'ciencia',
    difficulty: 'hard',
    text: '¿Cuál es el número atómico del carbono?',
    options: ['8', '4', '6', '12'],
    correctIndex: 2,
  },
  {
    category: 'ciencia',
    difficulty: 'hard',
    text: '¿Qué partícula subatómica no tiene carga eléctrica?',
    options: ['Protón', 'Electrón', 'Positrón', 'Neutrón'],
    correctIndex: 3,
  },
  {
    category: 'ciencia',
    difficulty: 'easy',
    text: '¿Qué órgano bombea la sangre en el cuerpo humano?',
    options: ['Pulmón', 'Hígado', 'Riñón', 'Corazón'],
    correctIndex: 3,
  },

  // ── Deportes ─────────────────────────────────────────────────────────────
  {
    category: 'deportes',
    difficulty: 'easy',
    text: '¿Cuántos jugadores tiene un equipo de fútbol en el campo?',
    options: ['9', '10', '11', '12'],
    correctIndex: 2,
  },
  {
    category: 'deportes',
    difficulty: 'easy',
    text: '¿En qué deporte se usa un "puck"?',
    options: ['Rugby', 'Hockey sobre hielo', 'Polo', 'Lacrosse'],
    correctIndex: 1,
  },
  {
    category: 'deportes',
    difficulty: 'medium',
    text: '¿En qué país se celebraron los Juegos Olímpicos de verano de 2016?',
    options: ['Argentina', 'México', 'Brasil', 'Colombia'],
    correctIndex: 2,
  },
  {
    category: 'deportes',
    difficulty: 'medium',
    text: '¿Cuántos sets gana un partido de tenis en Grand Slam masculino?',
    options: ['2 de 3', '3 de 5', '2 de 4', '3 de 6'],
    correctIndex: 1,
  },
  {
    category: 'deportes',
    difficulty: 'hard',
    text: '¿Qué país ha ganado más Copas del Mundo de fútbol?',
    options: ['Alemania', 'Argentina', 'Italia', 'Brasil'],
    correctIndex: 3,
  },
  {
    category: 'deportes',
    difficulty: 'hard',
    text: '¿Qué atleta ganó 8 medallas de oro en los Juegos Olímpicos de Pekín 2008?',
    options: ['Carl Lewis', 'Michael Phelps', 'Usain Bolt', 'Ian Thorpe'],
    correctIndex: 1,
  },
  {
    category: 'deportes',
    difficulty: 'easy',
    text: '¿Qué deporte se practica en Wimbledon?',
    options: ['Golf', 'Cricket', 'Tenis', 'Squash'],
    correctIndex: 2,
  },

  // ── Geografía ────────────────────────────────────────────────────────────
  {
    category: 'geografia',
    difficulty: 'easy',
    text: '¿Cuál es la capital de Francia?',
    options: ['Lyon', 'Marsella', 'París', 'Burdeos'],
    correctIndex: 2,
  },
  {
    category: 'geografia',
    difficulty: 'easy',
    text: '¿Cuál es el río más largo del mundo?',
    options: ['Amazonas', 'Nilo', 'Yangtsé', 'Misisipi'],
    correctIndex: 1,
  },
  {
    category: 'geografia',
    difficulty: 'medium',
    text: '¿Cuántos países forman América del Sur?',
    options: ['10', '11', '12', '13'],
    correctIndex: 2,
  },
  {
    category: 'geografia',
    difficulty: 'medium',
    text: '¿Cuál es el desierto más grande del mundo?',
    options: ['Sahara', 'Gobi', 'Antártico', 'Arábigo'],
    correctIndex: 2,
  },
  {
    category: 'geografia',
    difficulty: 'hard',
    text: '¿Cuál es el país más pequeño del mundo por área?',
    options: ['Mónaco', 'San Marino', 'Liechtenstein', 'Ciudad del Vaticano'],
    correctIndex: 3,
  },
  {
    category: 'geografia',
    difficulty: 'hard',
    text: '¿En qué océano se encuentra la Fosa de las Marianas?',
    options: ['Atlántico', 'Índico', 'Ártico', 'Pacífico'],
    correctIndex: 3,
  },
  {
    category: 'geografia',
    difficulty: 'easy',
    text: '¿Cuál es el país con mayor superficie del mundo?',
    options: ['China', 'Canadá', 'Estados Unidos', 'Rusia'],
    correctIndex: 3,
  },

  // ── Arte y Literatura ─────────────────────────────────────────────────────
  {
    category: 'arte',
    difficulty: 'easy',
    text: '¿Quién pintó la Mona Lisa?',
    options: ['Miguel Ángel', 'Rafael', 'Leonardo da Vinci', 'Botticelli'],
    correctIndex: 2,
  },
  {
    category: 'arte',
    difficulty: 'easy',
    text: '¿Quién escribió "Don Quijote de la Mancha"?',
    options: ['Lope de Vega', 'Francisco de Quevedo', 'Miguel de Cervantes', 'Calderón de la Barca'],
    correctIndex: 2,
  },
  {
    category: 'arte',
    difficulty: 'medium',
    text: '¿En qué país nació el escritor Gabriel García Márquez?',
    options: ['México', 'Venezuela', 'Argentina', 'Colombia'],
    correctIndex: 3,
  },
  {
    category: 'arte',
    difficulty: 'medium',
    text: '¿Qué movimiento artístico representó Salvador Dalí?',
    options: ['Cubismo', 'Surrealismo', 'Impresionismo', 'Dadaísmo'],
    correctIndex: 1,
  },
  {
    category: 'arte',
    difficulty: 'hard',
    text: '¿En qué año publicó Shakespeare "Hamlet"?',
    options: ['1590', '1601', '1615', '1623'],
    correctIndex: 1,
  },
  {
    category: 'arte',
    difficulty: 'hard',
    text: '¿Qué pintor holandés cortó su propia oreja?',
    options: ['Rembrandt', 'Vermeer', 'Van Gogh', 'Mondrian'],
    correctIndex: 2,
  },
  {
    category: 'arte',
    difficulty: 'easy',
    text: '¿Quién compuso la "Quinta Sinfonía"?',
    options: ['Mozart', 'Beethoven', 'Bach', 'Chopin'],
    correctIndex: 1,
  },

  // ── Entretenimiento ───────────────────────────────────────────────────────
  {
    category: 'entretenimiento',
    difficulty: 'easy',
    text: '¿Quién interpreta a Iron Man en el universo cinematográfico de Marvel?',
    options: ['Chris Evans', 'Chris Hemsworth', 'Robert Downey Jr.', 'Mark Ruffalo'],
    correctIndex: 2,
  },
  {
    category: 'entretenimiento',
    difficulty: 'easy',
    text: '¿Cómo se llama el mago protagonista de la saga de J.K. Rowling?',
    options: ['Ron Weasley', 'Neville Longbottom', 'Draco Malfoy', 'Harry Potter'],
    correctIndex: 3,
  },
  {
    category: 'entretenimiento',
    difficulty: 'medium',
    text: '¿En qué año se estrenó la primera película de "El señor de los anillos" de Peter Jackson?',
    options: ['1999', '2000', '2001', '2002'],
    correctIndex: 2,
  },
  {
    category: 'entretenimiento',
    difficulty: 'medium',
    text: '¿Qué banda lanzó el álbum "Thriller" en 1982?',
    options: ['The Beatles', 'Michael Jackson', 'Prince', 'Madonna'],
    correctIndex: 1,
  },
  {
    category: 'entretenimiento',
    difficulty: 'hard',
    text: '¿Qué director filmó "Pulp Fiction"?',
    options: ['Martin Scorsese', 'Quentin Tarantino', 'Coen Brothers', 'David Lynch'],
    correctIndex: 1,
  },
  {
    category: 'entretenimiento',
    difficulty: 'hard',
    text: '¿Cuántas temporadas tiene la serie "Breaking Bad"?',
    options: ['4', '5', '6', '7'],
    correctIndex: 1,
  },
  {
    category: 'entretenimiento',
    difficulty: 'easy',
    text: '¿De qué país es originaria la serie "Money Heist" (La Casa de Papel)?',
    options: ['Argentina', 'México', 'España', 'Colombia'],
    correctIndex: 2,
  },
];

async function seed() {
  const uri = process.env['MONGO_URI'];
  if (!uri) throw new Error('MONGO_URI not set');
  await mongoose.connect(uri);
  console.log('Connected to MongoDB');

  await Question.deleteMany({});
  console.log('Cleared existing questions');

  const docs = seeds.map((q) => ({ ...q, source: 'seed' as const, lang: 'es' }));
  await Question.insertMany(docs);
  console.log(`Seeded ${docs.length} questions`);

  await mongoose.disconnect();
  console.log('Done');
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
