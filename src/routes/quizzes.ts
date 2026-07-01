import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { Quiz } from '../models/Quiz';

const router = Router();
router.use(authMiddleware);

// GET /api/quizzes → lista de temas disponibles (sin preguntas ni respuestas).
router.get('/', async (_req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const quizzes = await Quiz.find({}).sort({ createdAt: -1 }).lean();
    const data = quizzes.map((q) => ({
      _id: String(q._id),
      title: q.title,
      slug: q.slug,
      description: q.description,
      icon: q.icon,
      color: q.color,
      difficulty: q.difficulty ?? null,
      questionCount: q.questions?.length ?? 0,
    }));
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// GET /api/quizzes/:id → tema + preguntas SIN correctIndex (no se filtra la respuesta).
router.get('/:id', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const quiz = await Quiz.findById(req.params['id']).lean();
    if (!quiz) {
      res.status(404).json({ error: 'Quiz not found' });
      return;
    }
    res.json({
      _id: String(quiz._id),
      title: quiz.title,
      slug: quiz.slug,
      description: quiz.description,
      icon: quiz.icon,
      color: quiz.color,
      difficulty: quiz.difficulty ?? null,
      questionCount: quiz.questions.length,
      questions: quiz.questions.map((q, index) => ({
        index,
        text: q.text,
        options: q.options,
      })),
    });
  } catch (err) {
    next(err);
  }
});

const CheckSchema = z.object({
  questionIndex: z.number().int().min(0),
  selectedIndex: z.number().int().min(0).max(3),
});

// POST /api/quizzes/:id/check → corrige una respuesta del desafío individual.
router.post('/:id/check', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const body = CheckSchema.parse(req.body);
    const quiz = await Quiz.findById(req.params['id']).lean();
    if (!quiz) {
      res.status(404).json({ error: 'Quiz not found' });
      return;
    }
    const question = quiz.questions[body.questionIndex];
    if (!question) {
      res.status(400).json({ error: 'questionIndex out of range' });
      return;
    }
    res.json({
      correct: body.selectedIndex === question.correctIndex,
      correctIndex: question.correctIndex,
      explanation: question.explanation ?? null,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
