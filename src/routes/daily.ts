import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { Question } from '../models/Question';
import { DailyChallenge } from '../models/DailyChallenge';

const router = Router();
router.use(authMiddleware);

const DAILY_SIZE = 20;

function todayStr(): string {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
}

// Construye la respuesta combinando preguntas (sin correctIndex de las no
// respondidas) con el estado de respuestas guardado.
async function buildPayload(challenge: { questionIds: Types.ObjectId[]; answers: any[]; completed: boolean; date: string }) {
  const qs = await Question.find({ _id: { $in: challenge.questionIds } });
  const byId = new Map(qs.map((q) => [String(q._id), q]));
  const questions = challenge.questionIds
    .map((id) => byId.get(String(id)))
    .filter(Boolean)
    .map((q) => ({
      id: String(q!._id),
      category: q!.category,
      text: q!.text,
      options: q!.options,
    }));
  const answers = challenge.answers.map((a) => ({
    questionId: String(a.questionId),
    selectedIndex: a.selectedIndex,
    correctIndex: a.correctIndex,
    correct: a.correct,
  }));
  return {
    date: challenge.date,
    total: questions.length,
    completed: challenge.completed,
    questions,
    answers,
  };
}

// GET /api/daily → obtiene (o crea) el reto del día para el usuario.
router.get('/', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = new Types.ObjectId(req.user!.userId);
    const date = todayStr();

    let challenge = await DailyChallenge.findOne({ userId, date });
    if (!challenge) {
      // Todas las preguntas ya servidas a este usuario en retos anteriores.
      const prior = await DailyChallenge.find({ userId }, { questionIds: 1 });
      const seen = prior.flatMap((c) => c.questionIds);

      // Muestreo aleatorio de categorías variadas, sin repetir.
      const sampled = await Question.aggregate([
        { $match: { _id: { $nin: seen } } },
        { $sample: { size: DAILY_SIZE } },
        { $project: { _id: 1 } },
      ]);
      const questionIds = sampled.map((q) => q._id);

      challenge = await DailyChallenge.create({ userId, date, questionIds, answers: [], completed: false });
    }

    res.json(await buildPayload(challenge));
  } catch (err) {
    next(err);
  }
});

const AnswerSchema = z.object({
  questionId: z.string().min(1),
  selectedIndex: z.number().int().min(0).max(3),
});

// POST /api/daily/answer → registra y corrige una respuesta del reto de hoy.
router.post('/answer', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const body = AnswerSchema.parse(req.body);
    const userId = new Types.ObjectId(req.user!.userId);
    const date = todayStr();

    const challenge = await DailyChallenge.findOne({ userId, date });
    if (!challenge) {
      res.status(404).json({ error: 'No hay reto activo hoy' });
      return;
    }
    const inSet = challenge.questionIds.some((id) => String(id) === body.questionId);
    if (!inSet) {
      res.status(400).json({ error: 'La pregunta no pertenece al reto de hoy' });
      return;
    }
    const already = challenge.answers.find((a) => String(a.questionId) === body.questionId);
    if (already) {
      res.json({ correct: already.correct, correctIndex: already.correctIndex });
      return;
    }

    const question = await Question.findById(body.questionId);
    if (!question) {
      res.status(404).json({ error: 'Pregunta no encontrada' });
      return;
    }

    const correct = body.selectedIndex === question.correctIndex;
    challenge.answers.push({
      questionId: question._id as Types.ObjectId,
      selectedIndex: body.selectedIndex,
      correctIndex: question.correctIndex,
      correct,
    });
    if (challenge.answers.length >= challenge.questionIds.length) {
      challenge.completed = true;
    }
    await challenge.save();

    res.json({ correct, correctIndex: question.correctIndex, completed: challenge.completed });
  } catch (err) {
    next(err);
  }
});

export default router;
