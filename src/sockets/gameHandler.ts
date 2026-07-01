import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { Room, IRoom } from '../models/Room';
import { Question } from '../models/Question';
import { Quiz } from '../models/Quiz';
import { Match } from '../models/Match';
import { User } from '../models/User';
import { calcScore } from '../services/scoring';
import { updateElo } from '../services/elo';
import {
  initRoomState,
  getRoomState,
  clearRoomState,
  setRoomTimer,
  clearRoomTimer,
} from '../services/roomManager';
import { Types } from 'mongoose';

interface AuthPayload {
  userId: string;
  username: string;
}

interface SocketData {
  userId: string;
  username: string;
}

// Rooms to socket ids (roomCode -> Set<socketId>)
const roomSockets = new Map<string, Set<string>>();

function addSocketToRoom(code: string, socketId: string) {
  if (!roomSockets.has(code)) roomSockets.set(code, new Set());
  roomSockets.get(code)!.add(socketId);
}

function removeSocketFromRoom(code: string, socketId: string) {
  roomSockets.get(code)?.delete(socketId);
}

function roomHasConnections(code: string): boolean {
  return (roomSockets.get(code)?.size ?? 0) > 0;
}

export function registerGameHandler(io: Server): void {
  // JWT auth middleware for socket.io
  io.use((socket: Socket, next) => {
    const token = socket.handshake.auth['token'];
    if (!token) return next(new Error('No token'));
    try {
      const secret = process.env['JWT_SECRET'] ?? 'changeme';
      const payload = jwt.verify(token, secret) as AuthPayload;
      (socket.data as SocketData).userId = payload.userId;
      (socket.data as SocketData).username = payload.username;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const { userId, username } = socket.data as SocketData;
    let currentRoomCode: string | null = null;

    // ── join_room ─────────────────────────────────────────────────────────
    socket.on('join_room', async ({ code }: { code: string }) => {
      try {
        const room = await Room.findOne({ code });
        if (!room) {
          socket.emit('error', { msg: 'Room not found' });
          return;
        }
        if (room.status === 'finished') {
          socket.emit('error', { msg: 'Game already finished' });
          return;
        }

        // Join socket.io room
        socket.join(code);
        currentRoomCode = code;
        addSocketToRoom(code, socket.id);

        // Mark player as connected (add if not present)
        const player = room.players.find((p) => String(p.userId) === userId);
        if (player) {
          player.connected = true;
        } else if (room.status === 'lobby') {
          room.players.push({
            userId: new Types.ObjectId(userId),
            username,
            score: 0,
            ready: false,
            connected: true,
          });
        }
        await room.save();

        emitRoomState(io, room);
      } catch (err) {
        socket.emit('error', { msg: 'join_room failed' });
      }
    });

    // ── toggle_ready ──────────────────────────────────────────────────────
    socket.on('toggle_ready', async () => {
      if (!currentRoomCode) return;
      try {
        // Atomic flip of this player's ready flag to avoid lost updates when
        // multiple players toggle concurrently (read-modify-save would clobber).
        const cur = await Room.findOne(
          { code: currentRoomCode, status: 'lobby', 'players.userId': new Types.ObjectId(userId) },
          { 'players.$': 1 }
        );
        const curReady = cur?.players?.[0]?.ready ?? false;
        const room = await Room.findOneAndUpdate(
          { code: currentRoomCode, status: 'lobby', 'players.userId': new Types.ObjectId(userId) },
          { $set: { 'players.$.ready': !curReady } },
          { new: true }
        );
        if (!room) return;
        emitRoomState(io, room);

        // Auto-start when everyone connected is ready and min players met.
        await maybeAutoStart(io, currentRoomCode);
      } catch {
        socket.emit('error', { msg: 'toggle_ready failed' });
      }
    });

    // ── start_game ────────────────────────────────────────────────────────
    socket.on('start_game', async () => {
      if (!currentRoomCode) return;
      try {
        const room = await Room.findOne({ code: currentRoomCode });
        if (!room) return;

        if (String(room.host) !== userId) {
          socket.emit('error', { msg: 'Only the host can start the game' });
          return;
        }
        const result = await beginGame(io, currentRoomCode);
        if (result !== 'ok') socket.emit('error', { msg: result });
      } catch (err) {
        socket.emit('error', { msg: 'start_game failed' });
      }
    });

    // ── answer ────────────────────────────────────────────────────────────
    socket.on('answer', async ({ index, option }: { index: number; option: number }) => {
      if (!currentRoomCode) return;
      const state = getRoomState(currentRoomCode);
      if (!state) return;

      const now = Date.now();
      if (now > state.deadline) {
        socket.emit('answer_ack', { accepted: false });
        return;
      }
      if (state.answers.has(userId)) {
        socket.emit('answer_ack', { accepted: false });
        return;
      }

      const room = await Room.findOne({ code: currentRoomCode });
      if (!room || room.status !== 'playing' || room.currentIndex !== index) {
        socket.emit('answer_ack', { accepted: false });
        return;
      }

      const msRemaining = state.deadline - now;
      state.answers.set(userId, { optionIndex: option, msRemaining });
      socket.emit('answer_ack', { accepted: true });

      // Check if all connected players answered
      const connectedCount = room.players.filter((p) => p.connected).length;
      if (state.answers.size >= connectedCount) {
        // Everyone answered early — reveal immediately
        clearRoomTimer(currentRoomCode);
        await revealAndAdvance(io, currentRoomCode);
      }
    });

    // ── disconnect ────────────────────────────────────────────────────────
    socket.on('disconnect', async () => {
      if (!currentRoomCode) return;
      removeSocketFromRoom(currentRoomCode, socket.id);

      try {
        const room = await Room.findOne({ code: currentRoomCode });
        if (!room) return;

        const player = room.players.find((p) => String(p.userId) === userId);
        if (player) player.connected = false;
        await room.save();

        io.to(currentRoomCode).emit('player_left', { userId });

        if (!roomHasConnections(currentRoomCode) && room.status !== 'playing') {
          clearRoomState(currentRoomCode);
        }
      } catch {
        // ignore
      }
    });
  });
}

// ── helpers ──────────────────────────────────────────────────────────────────

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

// Preguntas de la partida en orden, desde el snapshot del quiz (embeddedQuestions)
// o, si no hay, desde la colección Question por los questionIds de la sala.
async function getRoomQuestions(
  room: IRoom
): Promise<Array<{ text: string; options: string[]; correctIndex: number }>> {
  if (room.embeddedQuestions && room.embeddedQuestions.length > 0) {
    return room.embeddedQuestions.map((q) => ({
      text: q.text,
      options: q.options,
      correctIndex: q.correctIndex,
    }));
  }
  const qs = await Question.find({ _id: { $in: room.questionIds } });
  return room.questionIds
    .map((id) => qs.find((q) => String(q._id) === String(id)))
    .filter(Boolean)
    .map((q) => ({ text: q!.text, options: q!.options, correctIndex: q!.correctIndex }));
}

// Atomically transition lobby -> playing and launch the first question.
// Returns 'ok' or an error message string. Uses a conditional update on
// status so concurrent start triggers (host button + auto-start) can't
// double-start the same room.
async function beginGame(io: Server, code: string): Promise<string> {
  const room = await Room.findOne({ code });
  if (!room) return 'Room not found';
  if (room.status !== 'lobby') return 'Game already started';

  const minPlayers = room.solo ? 1 : 2;
  if (room.players.length < minPlayers) {
    return `Need at least ${minPlayers} player(s) to start`;
  }

  // Dos fuentes de preguntas: un quiz temático (preguntas embebidas) o el
  // muestreo por categoría de la colección Question.
  let questions: Array<{ _id?: Types.ObjectId; text: string; options: string[]; correctIndex: number }>;
  let claim: Record<string, unknown>;

  if (room.quizId) {
    const quiz = await Quiz.findById(room.quizId).lean();
    if (!quiz || quiz.questions.length === 0) {
      return 'Quiz not found or empty';
    }
    questions = shuffle(quiz.questions)
      .slice(0, room.settings.numQuestions)
      .map((q) => ({ text: q.text, options: q.options, correctIndex: q.correctIndex }));
    claim = { status: 'playing', currentIndex: 0, questionIds: [], embeddedQuestions: questions };
  } else {
    questions = await Question.aggregate([
      { $match: { category: { $in: room.categories } } },
      { $sample: { size: room.settings.numQuestions } },
    ]);
    if (questions.length === 0) {
      return 'No questions found for selected categories';
    }
    claim = { status: 'playing', currentIndex: 0, questionIds: questions.map((q) => q._id), embeddedQuestions: [] };
  }

  // Conditional claim: only the call that flips lobby->playing proceeds.
  const claimed = await Room.findOneAndUpdate(
    { code, status: 'lobby' },
    { $set: claim },
    { new: true }
  );
  if (!claimed) return 'Game already started';

  // Reset scores/ready (separate write; status already claimed).
  claimed.players.forEach((p) => {
    p.score = 0;
    p.ready = false;
  });
  await claimed.save();

  io.to(code).emit('game_start', {
    totalQuestions: questions.length,
    settings: claimed.settings,
  });

  initRoomState(code, questions.length);
  await sendQuestion(io, claimed, questions);
  return 'ok';
}

// Start automatically when every connected player is ready and the minimum
// player count is met.
async function maybeAutoStart(io: Server, code: string): Promise<void> {
  const room = await Room.findOne({ code });
  if (!room || room.status !== 'lobby') return;

  const minPlayers = room.solo ? 1 : 2;
  const connected = room.players.filter((p) => p.connected);
  if (connected.length < minPlayers) return;
  if (!connected.every((p) => p.ready)) return;

  await beginGame(io, code);
}

function emitRoomState(io: Server, room: IRoom) {
  io.to(room.code).emit('room_state', {
    players: room.players,
    settings: room.settings,
    status: room.status,
    hostId: room.host,
    solo: room.solo,
  });
}

async function sendQuestion(
  io: Server,
  room: IRoom,
  questions: Array<{ text: string; options: string[]; correctIndex: number }>
) {
  const code = room.code;
  const idx = room.currentIndex;
  const q = questions[idx];
  if (!q) return;

  const state = getRoomState(code);
  if (!state) return;

  // Reset answers for this question
  state.answers = new Map();

  const deadline = Date.now() + room.settings.timePerQ;
  state.deadline = deadline;

  io.to(code).emit('question', {
    index: idx,
    total: questions.length,
    text: q.text,
    options: q.options,
    deadline,
  });

  // Set server-side deadline timer
  setRoomTimer(code, async () => {
    await revealAndAdvance(io, code);
  }, room.settings.timePerQ);
}

async function revealAndAdvance(io: Server, code: string) {
  const state = getRoomState(code);
  if (!state) return;

  const room = await Room.findOne({ code });
  if (!room || room.status !== 'playing') return;

  const questions = await getRoomQuestions(room);
  const question = questions[room.currentIndex];
  if (!question) return;

  const timePerQ = room.settings.timePerQ;

  // Score each player + recopilar la opción elegida por cada uno
  const scores: Array<{ userId: string; username: string; score: number; delta: number }> = [];
  const picks: Array<{ userId: string; username: string; optionIndex: number | null }> = [];
  for (const player of room.players) {
    const uid = String(player.userId);
    const ans = state.answers.get(uid);
    let delta = 0;
    if (ans && ans.optionIndex === question.correctIndex) {
      delta = calcScore(ans.msRemaining, timePerQ);
      state.correct.set(uid, (state.correct.get(uid) ?? 0) + 1);
    }
    player.score += delta;
    scores.push({ userId: uid, username: player.username, score: player.score, delta });
    picks.push({ userId: uid, username: player.username, optionIndex: ans ? ans.optionIndex : null });
  }

  await room.save();

  io.to(code).emit('reveal', {
    correctIndex: question.correctIndex,
    scores,
    picks,
  });

  const isLast = room.currentIndex >= questions.length - 1;

  if (isLast) {
    // Wait 3s then end game
    setRoomTimer(code, async () => {
      await endGame(io, code);
    }, 3000);
  } else {
    // Advance index and wait 3s before next question
    room.currentIndex += 1;
    await room.save();

    setRoomTimer(code, async () => {
      const freshRoom = await Room.findOne({ code });
      if (!freshRoom || freshRoom.status !== 'playing') return;
      const qs = await getRoomQuestions(freshRoom);
      if (!qs[freshRoom.currentIndex]) return;
      await sendQuestion(io, freshRoom, qs as Parameters<typeof sendQuestion>[2]);
    }, 3000);
  }
}

async function endGame(io: Server, code: string) {
  const room = await Room.findOne({ code });
  if (!room) return;

  room.status = 'finished';
  await room.save();

  // Aciertos por jugador y total de preguntas (estado en memoria de la partida)
  const state = getRoomState(code);
  const total = state?.total ?? (room.embeddedQuestions?.length || room.questionIds.length);
  const correctOf = (uid: string) => state?.correct.get(uid) ?? 0;

  // Build ranking
  const sorted = [...room.players].sort((a, b) => b.score - a.score);

  // Persist match with per-player correct counts and total questions.
  const results = sorted.map((p, i) => ({
    userId: p.userId,
    username: p.username,
    score: p.score,
    correct: correctOf(String(p.userId)),
    total,
    rank: i + 1,
  }));

  await Match.create({ roomId: room._id, results, finishedAt: new Date() });

  // Ranked rooms: recompute Elo from current ratings + final rank and persist.
  const eloDeltas = new Map<string, { elo: number; delta: number }>();
  if (room.ranked && sorted.length >= 2) {
    const users = await User.find({ _id: { $in: sorted.map((p) => p.userId) } }).select('elo');
    const eloOf = new Map(users.map((u) => [String(u._id), u.elo]));
    const input = sorted.map((p, i) => ({
      userId: String(p.userId),
      rank: i + 1,
      elo: eloOf.get(String(p.userId)) ?? 1000,
    }));
    const updated = updateElo(input);
    await User.bulkWrite(
      updated.map((u) => ({
        updateOne: { filter: { _id: u.userId }, update: { $set: { elo: u.elo } } },
      }))
    );
    for (const u of updated) eloDeltas.set(u.userId, { elo: u.elo, delta: u.delta });
  }

  const ranking = sorted.map((p, i) => {
    const uid = String(p.userId);
    const e = eloDeltas.get(uid);
    return {
      rank: i + 1,
      userId: uid,
      username: p.username,
      score: p.score,
      correct: correctOf(uid),
      total,
      elo: e?.elo ?? null,
      eloDelta: e?.delta ?? 0,
    };
  });

  io.to(code).emit('game_over', { ranked: room.ranked === true, ranking });

  clearRoomState(code);
}
