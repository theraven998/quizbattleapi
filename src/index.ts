import './config/env';

import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';

import { connectDB } from './config/db';
import { errorMiddleware } from './middleware/error';

import authRouter, { meHandler } from './routes/auth';
import friendsRouter from './routes/friends';
import questionsRouter from './routes/questions';
import roomsRouter from './routes/rooms';
import matchesRouter from './routes/matches';
import prankRouter from './routes/prank';
import dailyRouter from './routes/daily';
import leaderboardRouter from './routes/leaderboard';

import { registerGameHandler } from './sockets/gameHandler';
import { authMiddleware } from './middleware/auth';

const app = express();
const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── REST routes ───────────────────────────────────────────────────────────────
app.use('/api/auth', authRouter);
app.get('/api/me', authMiddleware, meHandler);  // GET /api/me (spec)
app.use('/api/friends', friendsRouter);
app.use('/api', questionsRouter);               // GET /api/categories
app.use('/api/rooms', roomsRouter);
app.use('/api/matches', matchesRouter);
app.use('/api/daily', dailyRouter);
app.use('/api/leaderboard', leaderboardRouter);
app.use('/api/users', prankRouter);   // POST /api/users/fcm-token
app.use('/api/prank', prankRouter);   // POST /api/prank/:friendId

// ── Socket.IO ─────────────────────────────────────────────────────────────────
registerGameHandler(io);

// ── Error middleware (must be last) ───────────────────────────────────────────
app.use(errorMiddleware);

// ── Boot ──────────────────────────────────────────────────────────────────────
const PORT = Number(process.env['PORT'] ?? 4000);

connectDB()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((err: Error) => {
    console.error('Failed to connect to DB:', err.message);
    process.exit(1);
  });

export { app, io };
