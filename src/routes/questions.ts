import { Router, Request, Response } from 'express';

const router = Router();

export const CATEGORIES = [
  { id: 'historia', name: 'Historia', icon: '🏛️' },
  { id: 'ciencia', name: 'Ciencia y Naturaleza', icon: '🔬' },
  { id: 'deportes', name: 'Deportes', icon: '⚽' },
  { id: 'geografia', name: 'Geografía', icon: '🌍' },
  { id: 'arte', name: 'Arte', icon: '🎨' },
  { id: 'entretenimiento', name: 'Entretenimiento', icon: '🎬' },
  { id: 'libros', name: 'Libros y Literatura', icon: '📚' },
  { id: 'filosofia', name: 'Filosofía', icon: '🧠' },
  { id: 'politica', name: 'Política', icon: '🏛️' },
  { id: 'tecnologia', name: 'Tecnología', icon: '💻' },
  { id: 'matematicas', name: 'Matemáticas', icon: '➗' },
  { id: 'musica', name: 'Música', icon: '🎵' },
  { id: 'cine', name: 'Cine', icon: '🎬' },
  { id: 'mitologia', name: 'Mitología', icon: '🐉' },
];

router.get('/categories', (_req: Request, res: Response) => {
  res.json(CATEGORIES);
});

export default router;
