import { Router, Response, NextFunction } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { Match } from '../models/Match';

const router = Router();

router.use(authMiddleware);

router.get('/', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const matches = await Match.find({ 'results.userId': req.user!.userId })
      .sort({ finishedAt: -1 })
      .limit(50);
    res.json(matches);
  } catch (err) {
    next(err);
  }
});

export default router;
