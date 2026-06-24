import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User } from '../models/User';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  username: z.string().min(3).max(20),
});

const LoginSchema = z
  .object({
    identifier: z.string().min(1).optional(), // email OR username
    email: z.string().min(1).optional(), // backward-compat
    password: z.string(),
  })
  .refine((d) => Boolean(d.identifier ?? d.email), {
    message: 'identifier (email or username) is required',
    path: ['identifier'],
  });

function signToken(userId: string, username: string): string {
  const secret = process.env['JWT_SECRET'] ?? 'changeme';
  return jwt.sign({ userId, username }, secret, { expiresIn: '7d' });
}

function safeUser(user: InstanceType<typeof User>) {
  return {
    id: user._id,
    email: user.email,
    username: user.username,
    avatar: user.avatar,
    elo: user.elo,
    country: user.country ?? '',
    createdAt: user.createdAt,
  };
}

router.post('/register', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = RegisterSchema.parse(req.body);
    const existing = await User.findOne({ $or: [{ email: body.email }, { username: body.username }] });
    if (existing) {
      res.status(409).json({ error: 'Email or username already taken' });
      return;
    }
    const passwordHash = await bcrypt.hash(body.password, 10);
    const user = await User.create({ email: body.email, passwordHash, username: body.username });
    const token = signToken(String(user._id), user.username);
    res.status(201).json({ token, user: safeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = LoginSchema.parse(req.body);
    const id = (body.identifier ?? body.email)!.trim();
    const user = await User.findOne({
      $or: [{ email: id.toLowerCase() }, { username: id }],
    });
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    const valid = await bcrypt.compare(body.password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    const token = signToken(String(user._id), user.username);
    res.json({ token, user: safeUser(user) });
  } catch (err) {
    next(err);
  }
});

async function meHandler(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await User.findById(req.user!.userId).select('-passwordHash');
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json(user);
  } catch (err) {
    next(err);
  }
}

router.get('/me', authMiddleware, meHandler);

export { meHandler };
export default router;
