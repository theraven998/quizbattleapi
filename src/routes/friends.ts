import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { User } from '../models/User';
import { FriendRequest } from '../models/User';

const router = Router();

router.use(authMiddleware);

router.get('/', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = await User.findById(req.user!.userId).populate('friends', '-passwordHash');
    res.json(user?.friends ?? []);
  } catch (err) {
    next(err);
  }
});

router.get('/requests', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const requests = await FriendRequest.find({
      to: req.user!.userId,
      status: 'pending',
    }).populate('from', 'username avatar elo');
    res.json(requests);
  } catch (err) {
    next(err);
  }
});

const RequestSchema = z.object({ username: z.string() });

router.post('/request', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { username } = RequestSchema.parse(req.body);
    const target = await User.findOne({ username });
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (String(target._id) === req.user!.userId) {
      res.status(400).json({ error: 'Cannot send request to yourself' });
      return;
    }
    const me = await User.findById(req.user!.userId);
    if (me?.friends.some((f) => String(f) === String(target._id))) {
      res.status(409).json({ error: 'Ya son amigos' });
      return;
    }
    const existing = await FriendRequest.findOne({
      from: req.user!.userId,
      to: target._id,
      status: 'pending',
    });
    if (existing) {
      res.status(409).json({ error: 'Request already sent' });
      return;
    }
    // Si el destinatario ya te envió solicitud pendiente, acéptala (amistad mutua).
    const reverse = await FriendRequest.findOne({
      from: target._id,
      to: req.user!.userId,
      status: 'pending',
    });
    if (reverse) {
      reverse.status = 'accepted';
      await reverse.save();
      await User.findByIdAndUpdate(reverse.from, { $addToSet: { friends: reverse.to } });
      await User.findByIdAndUpdate(reverse.to, { $addToSet: { friends: reverse.from } });
      res.status(200).json({ ok: true, accepted: true });
      return;
    }
    const fr = await FriendRequest.create({ from: req.user!.userId, to: target._id });
    res.status(201).json(fr);
  } catch (err) {
    next(err);
  }
});

const RespondSchema = z.object({
  requestId: z.string(),
  accept: z.boolean(),
});

router.post('/respond', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { requestId, accept } = RespondSchema.parse(req.body);
    const fr = await FriendRequest.findById(requestId);
    if (!fr || String(fr.to) !== req.user!.userId) {
      res.status(404).json({ error: 'Request not found' });
      return;
    }
    if (fr.status !== 'pending') {
      res.status(400).json({ error: 'Request already resolved' });
      return;
    }
    fr.status = accept ? 'accepted' : 'rejected';
    await fr.save();
    if (accept) {
      await User.findByIdAndUpdate(fr.from, { $addToSet: { friends: fr.to } });
      await User.findByIdAndUpdate(fr.to, { $addToSet: { friends: fr.from } });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
