import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { Room } from '../models/Room';
import { generateRoomCode } from '../services/roomManager';

const router = Router();

router.use(authMiddleware);

const CreateRoomSchema = z
  .object({
    categories: z.array(z.string()).default([]),
    quizId: z.string().optional(),
    numQuestions: z.number().int().min(3).max(20).default(10),
    timePerQ: z.number().int().min(5000).max(60000).default(20000),
    solo: z.boolean().default(false),
    ranked: z.boolean().optional().default(false),
  })
  .refine((d) => !!d.quizId || d.categories.length >= 1, {
    message: 'Provide categories or a quizId',
  });

router.post('/', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const body = CreateRoomSchema.parse(req.body);
    const code = await generateRoomCode();
    const room = await Room.create({
      code,
      host: req.user!.userId,
      players: [
        {
          userId: req.user!.userId,
          username: req.user!.username,
          score: 0,
          ready: false,
          connected: true,
        },
      ],
      categories: body.categories,
      quizId: body.quizId,
      settings: { numQuestions: body.numQuestions, timePerQ: body.timePerQ },
      solo: body.solo,
      ranked: body.ranked,
      status: 'lobby',
    });
    res.status(201).json({ code: room.code, roomId: room._id });
  } catch (err) {
    next(err);
  }
});

const JoinRoomSchema = z.object({ code: z.string().length(6) });

router.post('/join', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { code } = JoinRoomSchema.parse(req.body);
    const room = await Room.findOne({ code });
    if (!room) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    if (room.status !== 'lobby') {
      res.status(400).json({ error: 'Game already in progress or finished' });
      return;
    }
    const alreadyIn = room.players.some((p) => String(p.userId) === req.user!.userId);
    if (!alreadyIn) {
      room.players.push({
        userId: req.user!.userId as unknown as import('mongoose').Types.ObjectId,
        username: req.user!.username,
        score: 0,
        ready: false,
        connected: true,
      });
      await room.save();
    }
    res.json({ roomId: room._id });
  } catch (err) {
    next(err);
  }
});

export default router;
