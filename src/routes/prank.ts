import { Router, Response } from 'express';
import { z } from 'zod';
import { User } from '../models/User';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { getMessaging } from '../config/firebase';

const router = Router();

const fcmTokenSchema = z.object({
  token: z.string().min(1),
});

// POST /api/users/fcm-token  — save caller's FCM token
router.post('/fcm-token', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = fcmTokenSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'token required' });
    return;
  }

  await User.findByIdAndUpdate(req.user!.userId, { fcmToken: parsed.data.token });
  res.json({ ok: true });
});

// POST /api/prank/:friendId  — trigger prank on a friend's device
router.post('/:friendId', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  const friend = await User.findById(req.params['friendId']).select('fcmToken username');
  if (!friend) {
    res.status(404).json({ error: 'user not found' });
    return;
  }
  if (!friend.fcmToken) {
    res.status(409).json({ error: 'friend has no FCM token registered' });
    return;
  }

  try {
    await getMessaging().send({
      token: friend.fcmToken,
      data: { type: 'prank', senderId: req.user!.userId },
      android: { priority: 'high' },
    });
    res.json({ ok: true, target: friend.username });
  } catch (err: any) {
    if (err?.errorInfo?.code === 'messaging/registration-token-not-registered') {
      await User.findByIdAndUpdate(friend._id, { fcmToken: null });
      res.status(410).json({ error: 'token expired, friend must reopen app' });
      return;
    }
    throw err;
  }
});

export default router;
