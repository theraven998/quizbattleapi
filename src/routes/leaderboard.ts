import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { User } from '../models/User';

const router = Router();
router.use(authMiddleware);

const TOP_SIZE = 50;

const ScopeSchema = z.enum(['global', 'country']).default('global');

// GET /api/leaderboard?scope=global|country
router.get('/', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const scope = ScopeSchema.parse(req.query['scope'] ?? 'global');

    const me = await User.findById(req.user!.userId).select('username elo country');
    if (!me) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const myCountry = me.country ?? '';
    let fallback = false;
    let filter: Record<string, unknown> = {};

    if (scope === 'country') {
      if (myCountry) {
        filter = { country: myCountry };
      } else {
        // No country on the caller's profile → fall back to global ranking.
        fallback = true;
      }
    }

    const users = await User.find(filter).sort({ elo: -1 }).limit(TOP_SIZE).select('username elo country');
    const top = users.map((u, i) => ({
      _id: String(u._id),
      username: u.username,
      elo: u.elo,
      country: u.country ?? '',
      rank: i + 1,
    }));

    // Caller rank = number of users (within scope) with strictly higher elo, +1.
    const rankFilter = { ...filter, elo: { $gt: me.elo } };
    const myRank = (await User.countDocuments(rankFilter)) + 1;

    res.json({
      scope,
      ...(fallback ? { fallback: true } : {}),
      me: {
        rank: myRank,
        elo: me.elo,
        username: me.username,
        country: myCountry,
      },
      top,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
